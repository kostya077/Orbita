import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { TokenVerifier } from 'livekit-server-sdk';
import { io, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { checkPassword, hashPassword } from './auth.js';
import { Db } from './db.js';

let app: INestApplication, url: string;
beforeAll(async () => { app = await createApp(true); await app.listen(0, '127.0.0.1'); url = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`; }, 30_000);
afterAll(() => app.close());

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
type Res = { status: number; body: any; cookie: string };
async function call(method: string, path: string, o: { token?: string; body?: unknown; cookie?: string; raw?: Buffer; type?: string } = {}): Promise<Res> {
  const r = await fetch(url + '/api' + path, { method, headers: { ...(o.token && { authorization: `Bearer ${o.token}` }), ...(o.cookie && { cookie: o.cookie }), ...(o.raw ? { 'content-type': o.type ?? 'image/png' } : o.body !== undefined && { 'content-type': 'application/json' }) }, body: o.raw ? new Uint8Array(o.raw) : o.body !== undefined ? JSON.stringify(o.body) : undefined });
  const text = await r.text(); let body: any = text; try { body = JSON.parse(text); } catch { /* не JSON */ }
  return { status: r.status, body, cookie: (r.headers.get('set-cookie') ?? '').split(';')[0]! };
}
let seq = 0;
async function person(prefix = 'user') {
  const username = `${prefix}${++seq}`, r = await call('POST', '/auth/register', { body: { username, email: `${username}@example.test`, password: 'correct horse' } });
  expect(r.status).toBe(201);
  const token = r.body.access as string, api = (m: string, p: string, body?: unknown) => call(m, p, { token, body });
  return { username, token, cookie: r.cookie, api, id: (await api('GET', '/bootstrap')).body.me.id as string };
}
type P = Awaited<ReturnType<typeof person>>;
const makeServer = async (p: P) => { const id = (await p.api('POST', '/servers', { name: 'Туманність', icon: 'galaxy', banner: 'nebula' })).body.id as string; const s = (await p.api('GET', '/bootstrap')).body.servers.find((x: any) => x.id === id); const find = (n: string) => s.channels.find((c: any) => c.name === n).id as string; return { id, chat: find('космос-чат'), news: find('оголошення'), voice: find('Горизонт подій') }; };
const join = async (owner: P, sid: string, guest: P) => { const { code } = (await owner.api('POST', `/servers/${sid}/invites`)).body; expect((await guest.api('POST', `/invites/${code}/join`)).status).toBe(201); };
const say = (p: P, ch: string, text: string, nonce = crypto.randomUUID()) => p.api('POST', `/channels/${ch}/messages`, { text, nonce });
const connect = (token: string) => new Promise<Socket>((ok, no) => { const s = io(url, { path: '/api/socket', auth: { token }, transports: ['websocket'], reconnection: false }); s.once('ready', () => ok(s)); s.once('denied', () => no(new Error('denied'))); s.once('connect_error', no); });
const next = (s: Socket, event: string) => new Promise<any>((ok, no) => { const t = setTimeout(() => no(new Error(`немає події ${event}`)), 2000); s.once(event, (d) => { clearTimeout(t); ok(d); }); });
const silent = async (s: Socket, event: string) => { let hit = false; s.once(event, () => { hit = true; }); await new Promise((r) => setTimeout(r, 250)); return !hit; };

describe('акаунти', () => {
  it('пароль зберігається як Argon2id з різною сіллю', async () => {
    const [a, b] = await Promise.all([hashPassword('x'), hashPassword('x')]);
    expect(a).toMatch(/^argon2id\$19456\$2\$1\$/); expect(a).not.toBe(b);
    expect(await checkPassword('x', a)).toBe(true); expect(await checkPassword('y', a)).toBe(false);
  });
  it('вхід логіном і поштою, однакова відмова для чужого пароля й невідомого логіна', async () => {
    const p = await person();
    for (const login of [p.username.toUpperCase(), `${p.username}@example.test`]) expect((await call('POST', '/auth/login', { body: { login, password: 'correct horse' } })).status).toBe(200);
    const bad = await call('POST', '/auth/login', { body: { login: p.username, password: 'wrong' } }), none = await call('POST', '/auth/login', { body: { login: 'nobody', password: 'wrong' } });
    expect(bad.status).toBe(401); expect(none.body).toEqual(bad.body);
  });
  it('відхиляє зайнятий логін і некоректні дані', async () => {
    const p = await person();
    expect((await call('POST', '/auth/register', { body: { username: p.username, email: 'z@example.test', password: 'correct horse' } })).status).toBe(409);
    for (const body of [{ username: 'a b', email: 'q@example.test', password: 'correct horse' }, { username: 'okname', email: 'no', password: 'correct horse' }, { username: 'okname', email: 'q@example.test', password: 'short' }, {}]) expect((await call('POST', '/auth/register', { body })).status).toBe(400);
  });
  it('refresh діє один раз, повтор після паузи закриває сеанс', async () => {
    const p = await person(), db = app.get(Db);
    const a = await call('POST', '/auth/refresh', { cookie: p.cookie }); expect(a.status).toBe(200);
    expect((await call('POST', '/auth/refresh', { cookie: p.cookie })).status).toBe(200); // друга вкладка
    await db.refreshToken.updateMany({ where: { userId: p.id, rotatedAt: { not: null } }, data: { rotatedAt: new Date(Date.now() - 60_000) } });
    expect((await call('POST', '/auth/refresh', { cookie: p.cookie })).status).toBe(401);
    expect((await call('POST', '/auth/refresh', { cookie: a.cookie })).status).toBe(401);
  });
  it('вихід відкликає сеанс; без токена все закрито', async () => {
    const p = await person(); await call('POST', '/auth/logout', { cookie: p.cookie });
    expect((await call('POST', '/auth/refresh', { cookie: p.cookie })).status).toBe(401);
    for (const [m, u] of [['GET', '/bootstrap'], ['POST', '/servers'], ['GET', '/voice/rooms'], ['POST', '/files']]) expect((await call(m!, u!)).status).toBe(401);
  });
});

describe('спільноти', () => {
  it('чужинець не бачить і не змінює сервер, учасник не має прав власника', async () => {
    const [a, b, c] = [await person(), await person(), await person()], s = await makeServer(a); await join(a, s.id, b);
    expect((await c.api('GET', `/channels/${s.chat}/messages`)).status).toBe(404); expect((await say(c, s.chat, 'x')).status).toBe(404);
    expect((await c.api('POST', `/servers/${s.id}/invites`)).status).toBe(404);
    const patch = { name: 'Hack', about: '', icon: 'mars', banner: 'mars', roles: [] };
    expect((await b.api('PATCH', `/servers/${s.id}`, patch)).status).toBe(403); expect((await b.api('DELETE', `/servers/${s.id}`)).status).toBe(403);
    expect((await b.api('POST', `/servers/${s.id}/channels`, { type: 'text', name: 'x', locked: false })).status).toBe(403);
    expect((await a.api('PATCH', `/servers/${s.id}`, { ...patch, name: 'Нова', roles: [{ name: 'Командири', color: '#3fe0c5' }] })).status).toBe(200);
    const seen = (await b.api('GET', '/bootstrap')).body.servers[0]; expect(seen.name).toBe('Нова'); expect(seen.roles).toHaveLength(1); expect(seen.members).toHaveLength(2);
    expect(JSON.stringify(seen)).not.toMatch(/email|passwordHash/);
  });
  it('приватний канал бачить лише власник, зокрема в подіях', async () => {
    const [a, b] = [await person(), await person()], s = await makeServer(a); await join(a, s.id, b);
    const { id } = (await a.api('POST', `/servers/${s.id}/channels`, { type: 'text', name: 'Таємний Канал', locked: true })).body;
    expect((await b.api('GET', '/bootstrap')).body.servers[0].channels.some((c: any) => c.id === id)).toBe(false);
    expect((await b.api('GET', `/channels/${id}/messages`)).status).toBe(404);
    const [sa, sb] = [await connect(a.token), await connect(b.token)]; const got = next(sa, 'message'), quiet = silent(sb, 'message');
    await say(a, id, 'секрет'); expect((await got).text).toBe('секрет'); expect(await quiet).toBe(true); sa.close(); sb.close();
  });
  it('вихід припиняє доступ і події, власник вийти не може', async () => {
    const [a, b] = [await person(), await person()], s = await makeServer(a); await join(a, s.id, b); const sb = await connect(b.token);
    expect((await a.api('POST', `/servers/${s.id}/leave`)).status).toBe(400); expect((await b.api('POST', `/servers/${s.id}/leave`)).status).toBe(204);
    const quiet = silent(sb, 'message'); await say(a, s.chat, 'x'); expect(await quiet).toBe(true); expect((await say(b, s.chat, 'x')).status).toBe(404); sb.close();
  });
});

describe('чат', () => {
  it('доставляє одразу, не дублює повтор, рахує непрочитане', async () => {
    const [a, b] = [await person(), await person()], s = await makeServer(a); await join(a, s.id, b); const sb = await connect(b.token);
    const got = next(sb, 'message'), nonce = crypto.randomUUID(), first = await say(a, s.chat, ' <b>привіт</b> ', nonce);
    expect(await got).toMatchObject({ id: first.body.id, text: '<b>привіт</b>', author: { username: a.username } });
    expect((await say(a, s.chat, 'привіт', nonce)).body.id).toBe(first.body.id);
    expect((await b.api('GET', `/channels/${s.chat}/messages`)).body.messages).toHaveLength(1);
    const unread = async () => (await b.api('GET', '/bootstrap')).body.servers[0].channels.find((c: any) => c.id === s.chat).unread;
    expect(await unread()).toBe(1); await b.api('POST', `/channels/${s.chat}/read`); expect(await unread()).toBe(0); sb.close();
  });
  it('гортає історію без пропусків', async () => {
    const a = await person(), s = await makeServer(a), at = new Date();
    await app.get(Db).message.createMany({ data: Array.from({ length: 120 }, (_, i) => ({ channelId: s.chat, authorId: a.id, nonce: crypto.randomUUID(), text: String(i), createdAt: new Date(at.getTime() + Math.floor(i / 3)) })) });
    const seen: string[] = []; let before = '', more = true, pages = 0;
    while (more) { const r = (await a.api('GET', `/channels/${s.chat}/messages${before && `?before=${before}`}`)).body; seen.unshift(...r.messages.map((m: any) => m.text)); more = r.more; before = r.messages[0].id; pages++; }
    expect(pages).toBe(3); expect(new Set(seen).size).toBe(120);
  });
  it('реакції та видалення з перевіркою прав', async () => {
    const [a, b] = [await person(), await person()], s = await makeServer(a); await join(a, s.id, b); const sb = await connect(b.token), mid = (await say(a, s.chat, 'x')).body.id;
    const r = next(sb, 'message:reacts'); expect((await b.api('PUT', `/messages/${mid}/reactions/${encodeURIComponent('❤️')}`)).status).toBe(204); expect((await r).reacts).toEqual([{ emoji: '❤️', users: [b.id] }]);
    expect((await b.api('PUT', `/messages/${mid}/reactions/abc`)).status).toBe(400); expect((await b.api('DELETE', `/messages/${mid}`)).status).toBe(403);
    const own = (await say(b, s.chat, 'y')).body.id, d = next(sb, 'message:deleted'); expect((await a.api('DELETE', `/messages/${own}`)).status).toBe(204); expect((await d).id).toBe(own); sb.close();
  });
  it('в оголошення пише лише власник; порожнє й задовге відхилено', async () => {
    const [a, b] = [await person(), await person()], s = await makeServer(a); await join(a, s.id, b);
    expect((await say(b, s.news, 'x')).status).toBe(403); expect((await say(a, s.news, 'x')).status).toBe(201);
    expect((await say(a, s.chat, '  ')).status).toBe(400); expect((await say(a, s.chat, 'x'.repeat(2001))).status).toBe(400);
  });
  it('присутність і «пише»', async () => {
    const [a, b] = [await person(), await person()], s = await makeServer(a); await join(a, s.id, b); const sa = await connect(a.token);
    const on = next(sa, 'presence'), sb = await connect(b.token); expect(await on).toEqual({ userId: b.id, online: true });
    const t = next(sa, 'typing'); sb.emit('typing', s.chat); expect(await t).toEqual({ channelId: s.chat, userId: b.id });
    const off = next(sa, 'presence'); sb.close(); expect(await off).toEqual({ userId: b.id, online: false }); sa.close();
    await expect(connect('bad')).rejects.toThrow();
  });
});

describe('файли й голос', () => {
  it('приймає лише справжні зображення', async () => {
    const a = await person(), up = await call('POST', '/files', { token: a.token, raw: PNG }); expect(up.status).toBe(201);
    const f = await fetch(url + up.body.url); expect(f.headers.get('content-type')).toBe('image/png'); expect(f.headers.get('x-content-type-options')).toBe('nosniff'); expect(Buffer.from(await f.arrayBuffer())).toEqual(PNG);
    expect((await call('POST', '/files', { token: a.token, raw: Buffer.from('<svg onload=alert(1)>') })).status).toBe(400);
    expect((await call('POST', '/files', { token: a.token, raw: Buffer.concat([PNG, Buffer.alloc(1_100_000)]) })).status).toBe(413);
    const base = { name: 'A', status: '', bio: '', banner: 'nebula', color: '#9b7dff' };
    expect((await a.api('PATCH', '/me', { ...base, avatar: up.body.url })).status).toBe(200); expect((await a.api('PATCH', '/me', { ...base, avatar: 'https://evil.test/x.png' })).status).toBe(400);
  });
  it('токен голосу лише для учасника й лише на один канал', async () => {
    const [a, b] = [await person(), await person()], s = await makeServer(a);
    expect((await b.api('POST', `/voice/${s.voice}/token`)).status).toBe(404); expect((await a.api('POST', `/voice/${s.chat}/token`)).status).toBe(400);
    const claims = await new TokenVerifier('key', 'secret-that-is-long-enough-for-hs256').verify((await a.api('POST', `/voice/${s.voice}/token`)).body.token);
    expect(claims.sub).toBe(a.id); expect(claims.video).toMatchObject({ room: s.voice, roomJoin: true }); expect(claims.video?.canPublishSources).toContain('screen_share'); expect(claims.video?.roomAdmin).toBeUndefined();
  });
});

it('спам обмежено для автора, але не для інших', async () => {
  const [a, b] = [await person(), await person()], s = await makeServer(a); await join(a, s.id, b);
  const codes = []; for (let i = 0; i < 17; i++) codes.push((await say(a, s.chat, String(i))).status);
  expect(codes.filter((c) => c === 201)).toHaveLength(15); expect(codes.at(-1)).toBe(429); expect((await say(b, s.chat, 'x')).status).toBe(201);
});

it('приєднання до сервера під час підключення не губить події', async () => {
  const a = await person(), s = await makeServer(a), { code } = (await a.api('POST', `/servers/${s.id}/invites`)).body, db = app.get(Db), real = db.serverMember.findMany;
  const b = await person();
  // затримуємо відповідь бази, щоб приєднання гарантовано сталося посередині підключення
  let reached = () => {}, release = () => {}; const inside = new Promise<void>((r) => { reached = r; }), gate = new Promise<void>((r) => { release = r; });
  Object.defineProperty(db.serverMember, 'findMany', { configurable: true, value: async (q: any) => { const rows = await real.call(db.serverMember, q); if (q.where?.userId === b.id) { reached(); await gate; } return rows; } });
  try {
    const pending = connect(b.token); await inside; await b.api('POST', `/invites/${code}/join`); release();
    const sb = await pending, got = next(sb, 'message'); await say(a, s.chat, 'чуєш?'); expect((await got).text).toBe('чуєш?'); sb.close();
  } finally { release(); Object.defineProperty(db.serverMember, 'findMany', { configurable: true, value: real }); }
});
