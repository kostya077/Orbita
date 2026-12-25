import { Inject } from '@nestjs/common';
import { ConnectedSocket, MessageBody, type OnGatewayConnection, type OnGatewayDisconnect, SubscribeMessage, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server as Io, Socket } from 'socket.io';
import { Auth } from './auth.js';
import { Db } from './db.js';

type Client = Socket<any, any, any, { userId?: string }>;
export interface Audience { id: string; serverId: string; locked: boolean; server: { ownerId: string } }
const user = (id: string) => `user:${id}`, server = (id: string) => `server:${id}`;
/** Приватний канал поки бачить лише власник сервера. */
const roomFor = (c: Audience) => (c.locked ? user(c.server.ownerId) : server(c.serverId));

@WebSocketGateway({ path: '/api/socket' })
export class Realtime implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() private readonly io!: Io;
  private readonly online = new Map<string, number>();
  constructor(@Inject(Auth) private readonly auth: Auth, @Inject(Db) private readonly db: Db) {}

  async handleConnection(s: Client) {
    try {
      const { userId, expiresAt } = await this.auth.verify(String(s.handshake.auth.token ?? ''));
      // спершу особиста кімната: якщо людина приєднається до сервера під час запиту нижче, enter() її вже знайде
      await s.join(user(userId));
      const rows = await this.db.serverMember.findMany({ where: { userId }, select: { serverId: true } });
      if (!s.connected) return;
      s.data.userId = userId;
      await s.join(rows.map((r) => server(r.serverId)));
      // зʼєднання живе не довше за токен: клієнт перепідключиться з новим
      const t = setTimeout(() => s.disconnect(true), expiresAt - Date.now());
      s.once('disconnect', () => clearTimeout(t));
      const n = this.online.get(userId) ?? 0;
      this.online.set(userId, n + 1);
      if (!n) this.presence(userId, rows.map((r) => r.serverId), true);
      s.emit('ready');
    } catch { s.emit('denied'); s.disconnect(true); }
  }

  async handleDisconnect(s: Client) {
    const id = s.data.userId;
    if (!id) return;
    const n = (this.online.get(id) ?? 1) - 1;
    if (n > 0) { this.online.set(id, n); return; }
    this.online.delete(id);
    const rows = await this.db.serverMember.findMany({ where: { userId: id }, select: { serverId: true } }).catch(() => []);
    if (!this.online.has(id)) this.presence(id, rows.map((r) => r.serverId), false);
  }

  @SubscribeMessage('typing')
  async typing(@ConnectedSocket() s: Client, @MessageBody() channelId: unknown) {
    const now = Date.now(), last = (s.data as { typed?: number }).typed ?? 0;
    if (!s.data.userId || typeof channelId !== 'string' || !/^[0-9a-f-]{36}$/.test(channelId) || now - last < 1000) return;
    (s.data as { typed?: number }).typed = now;
    const c = await this.db.channel.findUnique({ where: { id: channelId }, include: { server: { select: { ownerId: true } } } });
    if (c && s.rooms.has(roomFor(c))) s.to(roomFor(c)).emit('typing', { channelId, userId: s.data.userId });
  }

  isOnline(id: string) { return this.online.has(id); }
  toChannel(c: Audience, event: string, data: unknown) { this.io.to(roomFor(c)).emit(event, data); }
  /** Склад сервера змінився: клієнти перечитують свій список. */
  changed(serverIds: string[], userIds: string[] = []) { const rooms = [...serverIds.map(server), ...userIds.map(user)]; if (rooms.length) this.io.to(rooms).emit('sync'); }
  enter(userId: string, serverId: string) { this.io.in(user(userId)).socketsJoin(server(serverId)); }
  exit(userId: string, serverId: string) { this.io.in(user(userId)).socketsLeave(server(serverId)); }
  private presence(userId: string, serverIds: string[], online: boolean) { if (serverIds.length) this.io.to(serverIds.map(server)).emit('presence', { userId, online }); }
}
