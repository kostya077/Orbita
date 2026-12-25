import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, HttpCode, Inject, NotFoundException, Param, Post, Put, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { UserId } from './auth.js';
import { Access, publicUser } from './community.js';
import { Db } from './db.js';
import { Prisma } from './generated/client.js';
import { Realtime } from './realtime.js';
import { emoji as emojiSchema, id, messageBody, parse } from './validate.js';

const PAGE = 50;
const include = { author: { select: publicUser }, reactions: { select: { emoji: true, userId: true }, orderBy: { createdAt: 'asc' } } } as const satisfies Prisma.MessageInclude;
type Row = Prisma.MessageGetPayload<{ include: typeof include }>;

/** Реакції передаємо зі списком користувачів, тож одна подія підходить усім. */
function view(m: Row) {
  const reacts = new Map<string, string[]>();
  for (const r of m.reactions) reacts.set(r.emoji, [...(reacts.get(r.emoji) ?? []), r.userId]);
  return { id: m.id, channelId: m.channelId, nonce: m.nonce, text: m.text, createdAt: m.createdAt, author: m.author, reacts: [...reacts].map(([emoji, users]) => ({ emoji, users })) };
}

@Controller('api')
export class ChatController {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Access) private readonly access: Access, @Inject(Realtime) private readonly live: Realtime) {}

  private async textChannel(me: string, cid: string) {
    const c = await this.access.channel(me, cid);
    if (c.type === 'voice') throw new BadRequestException('У голосовому каналі немає чату');
    return c;
  }
  private async message(me: string, mid: string) {
    const m = await this.db.message.findUnique({ where: { id: parse(id, mid) } });
    if (!m) throw new NotFoundException('Повідомлення не знайдено');
    return { m, channel: await this.access.channel(me, m.channelId) };
  }

  @Get('channels/:id/messages')
  async history(@UserId() me: string, @Param('id') cid: string, @Query('before') before?: string) {
    const c = await this.textChannel(me, cid);
    let older: Prisma.MessageWhereInput = {};
    if (before) {
      const at = await this.db.message.findFirst({ where: { id: parse(id, before), channelId: c.id } });
      if (!at) throw new NotFoundException('Повідомлення не знайдено');
      older = { OR: [{ createdAt: { lt: at.createdAt } }, { createdAt: at.createdAt, id: { lt: at.id } }] };
    }
    const rows = await this.db.message.findMany({ where: { channelId: c.id, ...older }, include, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: PAGE + 1 });
    return { more: rows.length > PAGE, messages: rows.slice(0, PAGE).reverse().map(view) };
  }

  @Post('channels/:id/messages') @Throttle({ default: { limit: 15, ttl: 10_000 } })
  async send(@UserId() me: string, @Param('id') cid: string, @Body() body: unknown) {
    const c = await this.textChannel(me, cid);
    if (c.type === 'news' && c.server.ownerId !== me) throw new ForbiddenException('В оголошення пише лише власник сервера');
    const data = parse(messageBody, body);
    try {
      const m = view(await this.db.message.create({ data: { ...data, channelId: c.id, authorId: me }, include }));
      this.live.toChannel(c, 'message', m);
      return m;
    } catch (e) {
      // повторна відправка після обриву звʼязку: повертаємо вже збережене
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
      return view(await this.db.message.findUniqueOrThrow({ where: { authorId_nonce: { authorId: me, nonce: data.nonce } }, include }));
    }
  }

  @Delete('messages/:id') @HttpCode(204)
  async remove(@UserId() me: string, @Param('id') mid: string) {
    const { m, channel } = await this.message(me, mid);
    if (m.authorId !== me && channel.server.ownerId !== me) throw new ForbiddenException('Можна видаляти лише свої повідомлення');
    await this.db.message.deleteMany({ where: { id: m.id } });
    this.live.toChannel(channel, 'message:deleted', { id: m.id, channelId: channel.id });
  }

  @Put('messages/:id/reactions/:emoji') @HttpCode(204)
  react(@UserId() me: string, @Param('id') mid: string, @Param('emoji') e: string) { return this.setReaction(me, mid, e, true); }
  @Delete('messages/:id/reactions/:emoji') @HttpCode(204)
  unreact(@UserId() me: string, @Param('id') mid: string, @Param('emoji') e: string) { return this.setReaction(me, mid, e, false); }

  private async setReaction(me: string, mid: string, raw: string, on: boolean) {
    const emoji = parse(emojiSchema, raw), { m, channel } = await this.message(me, mid), key = { messageId: m.id, userId: me, emoji };
    if (on) {
      const kinds = await this.db.reaction.groupBy({ by: ['emoji'], where: { messageId: m.id } });
      if (kinds.length >= 20 && !kinds.some((k) => k.emoji === emoji)) throw new BadRequestException('Забагато різних реакцій');
      await this.db.reaction.upsert({ where: { messageId_userId_emoji: key }, create: key, update: {} });
    } else await this.db.reaction.deleteMany({ where: key });
    const fresh = await this.db.message.findUnique({ where: { id: m.id }, include });
    if (fresh) this.live.toChannel(channel, 'message:reacts', { id: m.id, channelId: channel.id, reacts: view(fresh).reacts });
  }

  @Post('channels/:id/read') @HttpCode(204)
  async read(@UserId() me: string, @Param('id') cid: string) {
    const c = await this.textChannel(me, cid), readAt = new Date();
    await this.db.channelRead.upsert({ where: { userId_channelId: { userId: me, channelId: c.id } }, create: { userId: me, channelId: c.id, readAt }, update: { readAt } });
  }
}
