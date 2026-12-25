import { BadRequestException, Controller, Get, HttpCode, Inject, Injectable, Param, Post, ServiceUnavailableException } from '@nestjs/common';
import { AccessToken, RoomServiceClient, TrackSource } from 'livekit-server-sdk';
import { UserId } from './auth.js';
import { Access } from './community.js';
import { Db } from './db.js';

function credentials() {
  const { LIVEKIT_URL: url, LIVEKIT_API_KEY: key, LIVEKIT_API_SECRET: secret } = process.env;
  return url && key && secret ? { url, key, secret } : null;
}

@Injectable()
export class VoiceService {
  isConfigured() { return credentials() !== null; }

  async issue(room: string, identity: string, name: string) {
    const cfg = this.require();
    const token = new AccessToken(cfg.key, cfg.secret, { identity, name, ttl: '10m' });
    token.addGrant({
      roomJoin: true, room, canSubscribe: true, canPublish: true, canPublishData: false,
      canPublishSources: [TrackSource.MICROPHONE, TrackSource.CAMERA, TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO],
    });
    return { url: cfg.url, token: await token.toJwt() };
  }

  async occupancy(allowed: Set<string>): Promise<Record<string, { id: string; name: string }[]>> {
    const cfg = this.require();
    const client = new RoomServiceClient(cfg.url.replace(/^ws/, 'http'), cfg.key, cfg.secret);
    const rooms = (await client.listRooms()).filter((r) => allowed.has(r.name));
    return Object.fromEntries(await Promise.all(rooms.map(async (r) => [r.name, (await client.listParticipants(r.name)).map((p) => ({ id: p.identity, name: p.name }))] as const)));
  }

  private require() {
    const cfg = credentials();
    if (!cfg) throw new ServiceUnavailableException({ code: 'livekit_not_configured', message: 'LiveKit не налаштовано' });
    return cfg;
  }
}

@Controller('api/voice')
export class VoiceController {
  constructor(@Inject(VoiceService) private readonly voice: VoiceService, @Inject(Access) private readonly access: Access, @Inject(Db) private readonly db: Db) {}

  /** Хто зараз у голосових каналах, які бачить користувач. */
  @Get('rooms')
  async rooms(@UserId() me: string) {
    if (!this.voice.isConfigured()) return { configured: false, rooms: {} };
    const list = await this.db.channel.findMany({ where: { type: 'voice', server: { members: { some: { userId: me } } }, OR: [{ locked: false }, { server: { ownerId: me } }] }, select: { id: true } });
    return { configured: true, rooms: await this.voice.occupancy(new Set(list.map((c) => c.id))) };
  }

  @Post(':channel/token') @HttpCode(200)
  async token(@UserId() me: string, @Param('channel') cid: string) {
    const c = await this.access.channel(me, cid);
    if (c.type !== 'voice') throw new BadRequestException('Це не голосовий канал');
    const { name } = await this.db.user.findUniqueOrThrow({ where: { id: me }, select: { name: true } });
    return this.voice.issue(c.id, me, name);
  }
}
