import { randomBytes } from 'node:crypto';
import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, HttpCode, Inject, Injectable, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { UserId } from './auth.js';
import { Db } from './db.js';
import { Realtime } from './realtime.js';
import { channelBody, createServerBody, id, parse, profileBody, updateServerBody } from './validate.js';

export const publicUser = { id: true, username: true, name: true, status: true, bio: true, banner: true, color: true, avatar: true } as const;
const INVITE_MS = 7 * 86400_000;

/** Єдине місце, де вирішується, хто що може. */
@Injectable()
export class Access {
  constructor(@Inject(Db) private readonly db: Db) {}
  async server(userId: string, serverId: string, need: 'member' | 'owner' = 'member') {
    const s = await this.db.server.findFirst({ where: { id: parse(id, serverId), members: { some: { userId } } } });
    if (!s) throw new NotFoundException('Сервер не знайдено');
    if (need === 'owner' && s.ownerId !== userId) throw new ForbiddenException('Це може зробити лише власник сервера');
    return s;
  }
  async channel(userId: string, channelId: string) {
    const c = await this.db.channel.findFirst({ where: { id: parse(id, channelId), server: { members: { some: { userId } } }, OR: [{ locked: false }, { server: { ownerId: userId } }] }, include: { server: { select: { ownerId: true } } } });
    if (!c) throw new NotFoundException('Канал не знайдено');
    return c;
  }
}

@Controller('api')
export class CommunityController {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Access) private readonly access: Access, @Inject(Realtime) private readonly live: Realtime) {}

  @Get('bootstrap')
  async bootstrap(@UserId() me: string) {
    const user = await this.db.user.findUnique({ where: { id: me }, select: { ...publicUser, email: true } });
    if (!user) throw new NotFoundException('Акаунт не знайдено');
    const [servers, unread] = await Promise.all([
      this.db.server.findMany({
        where: { members: { some: { userId: me } } }, orderBy: { createdAt: 'asc' },
        select: {
          id: true, name: true, about: true, icon: true, banner: true, ownerId: true,
          roles: { select: { id: true, name: true, color: true }, orderBy: { position: 'asc' } },
          channels: { where: { OR: [{ locked: false }, { server: { ownerId: me } }] }, select: { id: true, type: true, name: true, topic: true, locked: true }, orderBy: { position: 'asc' } },
          members: { select: { user: { select: publicUser } }, orderBy: { joinedAt: 'asc' } },
        },
      }),
      this.db.$queryRaw<{ id: string; n: number }[]>`
        SELECT m."channelId" AS id, count(*)::int AS n FROM "Message" m
        JOIN "Channel" c ON c.id = m."channelId"
        JOIN "ServerMember" sm ON sm."serverId" = c."serverId" AND sm."userId" = ${me}::uuid
        LEFT JOIN "ChannelRead" r ON r."channelId" = c.id AND r."userId" = ${me}::uuid
        WHERE m."authorId" <> ${me}::uuid AND m."createdAt" > coalesce(r."readAt", sm."joinedAt")
        GROUP BY m."channelId"`,
    ]);
    const counts = new Map(unread.map((u) => [u.id, u.n]));
    return {
      me: user,
      servers: servers.map((s) => ({ ...s, channels: s.channels.map((c) => ({ ...c, unread: counts.get(c.id) ?? 0 })), members: s.members.map((m) => ({ ...m.user, online: this.live.isOnline(m.user.id) })) })),
    };
  }

  @Patch('me')
  async profile(@UserId() me: string, @Body() body: unknown) {
    const user = await this.db.user.update({ where: { id: me }, data: parse(profileBody, body), select: { ...publicUser, email: true, memberships: { select: { serverId: true } } } });
    const { memberships, ...rest } = user;
    this.live.changed(memberships.map((m) => m.serverId), [me]);
    return rest;
  }

  @Post('servers')
  async create(@UserId() me: string, @Body() body: unknown) {
    const data = parse(createServerBody, body);
    if ((await this.db.server.count({ where: { ownerId: me } })) >= 20) throw new BadRequestException('Можна створити не більше 20 серверів');
    const channels = ([['text', 'ласкаво-просимо'], ['news', 'оголошення'], ['text', 'космос-чат'], ['voice', 'Горизонт подій'], ['voice', 'Глибокий космос']] as const).map(([type, name], position) => ({ type, name, position }));
    const s = await this.db.server.create({ data: { ...data, ownerId: me, members: { create: { userId: me } }, channels: { create: channels } }, select: { id: true } });
    this.live.enter(me, s.id); this.live.changed([], [me]);
    return s;
  }

  @Patch('servers/:id')
  async update(@UserId() me: string, @Param('id') sid: string, @Body() body: unknown) {
    await this.access.server(me, sid, 'owner');
    const { roles, ...data } = parse(updateServerBody, body);
    await this.db.server.update({ where: { id: sid }, data: { ...data, roles: { deleteMany: {}, create: roles.map((r, position) => ({ ...r, position })) } } });
    this.live.changed([sid]);
    return { ok: true };
  }

  @Delete('servers/:id') @HttpCode(204)
  async remove(@UserId() me: string, @Param('id') sid: string) {
    await this.access.server(me, sid, 'owner');
    await this.db.server.delete({ where: { id: sid } });
    this.live.changed([sid]);
  }

  @Post('servers/:id/leave') @HttpCode(204)
  async leave(@UserId() me: string, @Param('id') sid: string) {
    if ((await this.access.server(me, sid)).ownerId === me) throw new BadRequestException('Власник не може вийти: спершу видали сервер');
    await this.db.serverMember.delete({ where: { serverId_userId: { serverId: sid, userId: me } } });
    this.live.exit(me, sid); this.live.changed([sid], [me]);
  }

  @Post('servers/:id/channels')
  async addChannel(@UserId() me: string, @Param('id') sid: string, @Body() body: unknown) {
    await this.access.server(me, sid, 'owner');
    const data = parse(channelBody, body);
    const position = await this.db.channel.count({ where: { serverId: sid } });
    if (position >= 100) throw new BadRequestException('На сервері може бути не більше 100 каналів');
    const name = data.type === 'voice' ? data.name : data.name.toLowerCase().replace(/\s+/g, '-');
    const c = await this.db.channel.create({ data: { ...data, name, position, serverId: sid }, select: { id: true } });
    this.live.changed([sid]);
    return c;
  }

  @Post('servers/:id/invites')
  async invite(@UserId() me: string, @Param('id') sid: string) {
    await this.access.server(me, sid);
    const active = await this.db.invitation.findFirst({ where: { serverId: sid, createdById: me, expiresAt: { gt: new Date(Date.now() + 86400_000) } } });
    const inv = active ?? (await this.db.invitation.create({ data: { code: randomBytes(9).toString('base64url'), serverId: sid, createdById: me, expiresAt: new Date(Date.now() + INVITE_MS) } }));
    return { code: inv.code, expiresAt: inv.expiresAt };
  }

  private async findInvite(code: string) {
    const inv = await this.db.invitation.findFirst({ where: { code, expiresAt: { gt: new Date() } }, include: { server: { select: { id: true, name: true, about: true, icon: true, banner: true, _count: { select: { members: true } } } } } });
    if (!inv) throw new NotFoundException('Запрошення не існує або вже недійсне');
    return inv.server;
  }
  @Get('invites/:code') @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async preview(@Param('code') code: string) { const { _count, ...s } = await this.findInvite(code); return { ...s, total: _count.members }; }

  @Post('invites/:code/join') @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async join(@UserId() me: string, @Param('code') code: string) {
    const s = await this.findInvite(code);
    await this.db.serverMember.upsert({ where: { serverId_userId: { serverId: s.id, userId: me } }, create: { serverId: s.id, userId: me }, update: {} });
    this.live.enter(me, s.id); this.live.changed([s.id]);
    return { id: s.id };
  }
}
