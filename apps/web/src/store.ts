import { io, type Socket } from 'socket.io-client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api, ApiError, getAccess, refresh, setAccess, whenExpired } from './api';
import type { Channel, ChannelType, Look, Me, Message, Profile, Role, Server, User } from './types';

export type View = 'main' | 'voice' | 'profile' | 'look' | 'server';
export type Modal = { kind: 'channel'; type: ChannelType } | { kind: 'server' } | { kind: 'join'; code?: string } | { kind: 'invite' } | { kind: 'delete' } | { kind: 'leave' } | { kind: 'share' } | null;
interface History { list: Message[]; more: boolean; loading: boolean }

interface State {
  session: 'loading' | 'offline' | 'guest' | 'ready'; live: boolean;
  me: Me | null; servers: Server[]; history: Record<string, History>; typing: Record<string, Record<string, number>>;
  look: Look; lookDraft: Look | null; serverId: string | null; chanId: string | null; view: View; modal: Modal; nav: boolean; toast: string;
}
const fresh = { me: null, servers: [], history: {}, typing: {}, live: false, view: 'main' as View, modal: null, nav: false, lookDraft: null };
export const useApp = create<State>()(persist((): State => ({
  session: 'loading', ...fresh, look: { theme: 'cosmos', accent: '#3fe0c5', wall: 'none', size: 14, compact: false, anim: true }, serverId: null, chanId: null, toast: '',
}), { name: 'orbita-ui-v2', partialize: ({ look, serverId, chanId }) => ({ look, serverId, chanId }) }));

const set = useApp.setState, get = useApp.getState;
export const currentServer = (s: State): Server | undefined => s.servers.find((x) => x.id === s.serverId) ?? s.servers[0];
const firstText = (s?: Server) => (s?.channels.find((c) => c.name === 'космос-чат') ?? s?.channels.find((c) => c.type !== 'voice'))?.id ?? null;
const findChannel = (id: string) => get().servers.flatMap((s) => s.channels).find((c) => c.id === id);

let timer: ReturnType<typeof setTimeout> | undefined;
export function toast(text: string) { set({ toast: text }); clearTimeout(timer); timer = setTimeout(() => set({ toast: '' }), 3500); }
export const soon = (what: string) => toast(`${what}: ще не реалізовано`);
const say = (e: unknown) => toast(e instanceof Error ? e.message : 'Щось пішло не так');
/** Виконує дію, помилку показує людині. Повертає, чи вдалося. */
async function attempt(f: () => Promise<unknown>): Promise<boolean> { try { await f(); return true; } catch (e) { say(e); return false; } }

/* ---------- повідомлення ---------- */
const empty: History = { list: [], more: false, loading: false };
const patchHistory = (cid: string, f: (h: History) => History) => set((s) => ({ history: { ...s.history, [cid]: f(s.history[cid] ?? empty) } }));
const patchChannel = (cid: string, f: (c: Channel) => Channel) => set((s) => ({ servers: s.servers.map((v) => (v.channels.some((c) => c.id === cid) ? { ...v, channels: v.channels.map((c) => (c.id === cid ? f(c) : c)) } : v)) }));
/** Обʼєднує за nonce: власне повідомлення приходить двічі (відповідь і подія), а після обриву може повторитися. */
export function merge(list: Message[], incoming: Message[]): Message[] {
  const map = new Map(list.map((m) => [m.author.id + m.nonce, m]));
  for (const m of incoming) map.set(m.author.id + m.nonce, m);
  return [...map.values()].sort((a, b) => Number(!!a.state) - Number(!!b.state) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}
async function loadLatest(cid: string) {
  patchHistory(cid, (h) => ({ ...h, loading: true }));
  try {
    const r = await api<{ more: boolean; messages: Message[] }>('GET', `/channels/${cid}/messages`);
    // свіжа сторінка замінює збережене (так зникають видалені), лишаємо тільки ще не відправлене
    patchHistory(cid, (h) => ({ list: merge(r.messages, h.list.filter((m) => m.state && !r.messages.some((x) => x.nonce === m.nonce))), more: r.more, loading: false }));
  } catch (e) { patchHistory(cid, (h) => ({ ...h, loading: false })); if (!(e instanceof ApiError && e.status === 404)) say(e); }
}
function markRead(cid: string) { patchChannel(cid, (c) => ({ ...c, unread: 0 })); void api('POST', `/channels/${cid}/read`).catch(() => {}); }
const looking = (cid: string) => { const s = get(); return s.view === 'main' && s.chanId === cid && !document.hidden; };
function openChannel(cid: string | null) { if (cid) { void loadLatest(cid); markRead(cid); } }
async function deliver(cid: string, m: Message) {
  try { const saved = await api<Message>('POST', `/channels/${cid}/messages`, { text: m.text, nonce: m.nonce }); patchHistory(cid, (h) => ({ ...h, list: merge(h.list, [saved]) })); }
  catch (e) { patchHistory(cid, (h) => ({ ...h, list: h.list.map((x) => (x.nonce === m.nonce ? { ...x, state: 'failed' } : x)) })); say(e); }
}

/* ---------- сеанс і події ---------- */
let socket: Socket | null = null;
let syncing: Promise<void> | null = null, again = false;
/** Події 'sync' можуть іти пачкою: одночасно працює один запит, і ще один після нього. */
function sync(): Promise<void> {
  if (syncing) { again = true; return syncing; }
  syncing = (async () => {
    do {
      again = false;
      const { me, servers } = await api<{ me: Me; servers: Server[] }>('GET', '/bootstrap');
      const s = get(), srv = servers.find((x) => x.id === s.serverId) ?? servers[0];
      const chanId = srv?.channels.some((c) => c.id === s.chanId && c.type !== 'voice') ? s.chanId : firstText(srv);
      const seen = s.view === 'main' && !document.hidden ? chanId : null;
      set({ me, servers: servers.map((v) => ({ ...v, channels: v.channels.map((c) => (c.id === seen ? { ...c, unread: 0 } : c)) })), serverId: srv?.id ?? null, chanId, ...(!srv && s.view === 'server' ? { view: 'main' as const } : {}) });
      if (chanId && chanId !== s.chanId) openChannel(chanId);
    } while (again);
  })().finally(() => { syncing = null; });
  return syncing;
}
function connect() {
  socket?.disconnect();
  const s = io({ path: '/api/socket', auth: (cb) => cb({ token: getAccess() }) });
  socket = s;
  s.on('ready', () => { set({ live: true }); void sync().then(() => openChannel(get().chanId), () => {}); }); // після обриву добираємо пропущене
  s.on('disconnect', (reason) => {
    set({ live: false });
    // сервер закрив зʼєднання, бо токен застарів: беремо новий і повертаємося
    if (reason === 'io server disconnect') void refresh().then((ok) => { if (socket !== s) return; if (ok) s.connect(); else end(); }, () => setTimeout(() => { if (socket === s) s.connect(); }, 5000));
  });
  s.on('sync', () => void sync().catch(() => {}));
  s.on('presence', ({ userId, online }: { userId: string; online: boolean }) => set((st) => ({ servers: st.servers.map((v) => ({ ...v, members: v.members.map((m) => (m.id === userId ? { ...m, online } : m)) })) })));
  s.on('message', (m: Message) => {
    if (get().history[m.channelId]) patchHistory(m.channelId, (h) => ({ ...h, list: merge(h.list, [m]) }));
    set((st) => { const { [m.author.id]: _, ...rest } = st.typing[m.channelId] ?? {}; return { typing: { ...st.typing, [m.channelId]: rest } }; });
    if (m.author.id === get().me?.id) return;
    if (looking(m.channelId)) markRead(m.channelId); else patchChannel(m.channelId, (c) => ({ ...c, unread: c.unread + 1 }));
  });
  s.on('message:deleted', ({ id, channelId }: { id: string; channelId: string }) => { if (get().history[channelId]) patchHistory(channelId, (h) => ({ ...h, list: h.list.filter((m) => m.id !== id) })); });
  s.on('message:reacts', ({ id, channelId, reacts }: Pick<Message, 'id' | 'channelId' | 'reacts'>) => { if (get().history[channelId]) patchHistory(channelId, (h) => ({ ...h, list: h.list.map((m) => (m.id === id ? { ...m, reacts } : m)) })); });
  s.on('typing', ({ channelId, userId }: { channelId: string; userId: string }) => {
    const at = Date.now();
    set((st) => ({ typing: { ...st.typing, [channelId]: { ...st.typing[channelId], [userId]: at } } }));
    setTimeout(() => set((st) => { const t = st.typing[channelId]; if (t?.[userId] !== at) return st; const { [userId]: _, ...rest } = t; return { typing: { ...st.typing, [channelId]: rest } }; }), 4000);
  });
}
const leaveHooks: (() => void)[] = [];
export const onSessionEnd = (f: () => void) => { leaveHooks.push(f); };
function end() { leaveHooks.forEach((f) => f()); socket?.disconnect(); socket = null; setAccess(null); set({ session: 'guest', ...fresh }); }
whenExpired(end);
async function begin() { await sync(); set({ session: 'ready' }); connect(); }
export const inviteCode = () => /^\/invite\/([\w-]{1,32})$/.exec(location.pathname)?.[1];

let typedAt = 0;
export const actions = {
  async start() {
    set({ session: 'loading' });
    try { if (await refresh()) await begin(); else set({ session: 'guest' }); }
    catch { set({ session: 'offline' }); }
  },
  async enter(kind: 'login' | 'register', body: object) { const { access } = await api<{ access: string }>('POST', `/auth/${kind}`, body); setAccess(access); await begin(); },
  async logout() { if (await attempt(() => api('POST', '/auth/logout'))) end(); },

  view: (view: View) => { set({ view, nav: false, lookDraft: null }); const c = get().chanId; if (view === 'main' && c && findChannel(c)?.unread) markRead(c); },
  modal: (modal: Modal) => set({ modal }),
  toggleNav: () => set((s) => ({ nav: !s.nav })),
  selectServer(sid: string) { const chanId = firstText(get().servers.find((x) => x.id === sid)); set({ serverId: sid, chanId, view: 'main', lookDraft: null }); openChannel(chanId); },
  selectChannel(cid: string) { set({ chanId: cid, view: 'main', nav: false }); openChannel(cid); },
  seen() { const c = get().chanId; if (c && looking(c) && findChannel(c)?.unread) markRead(c); },

  send(cid: string, text: string) {
    const me = get().me, t = text.trim();
    if (!me || !t) return;
    const m: Message = { id: crypto.randomUUID(), channelId: cid, nonce: crypto.randomUUID(), text: t, createdAt: new Date().toISOString(), author: me, reacts: [], state: 'sending' };
    patchHistory(cid, (h) => ({ ...h, list: merge(h.list, [m]) })); void deliver(cid, m);
  },
  retry(m: Message) { patchHistory(m.channelId, (h) => ({ ...h, list: h.list.map((x) => (x.nonce === m.nonce ? { ...x, state: 'sending' } : x)) })); void deliver(m.channelId, m); },
  discard: (m: Message) => patchHistory(m.channelId, (h) => ({ ...h, list: h.list.filter((x) => x.nonce !== m.nonce) })),
  remove: (m: Message) => attempt(() => api('DELETE', `/messages/${m.id}`)),
  react: (m: Message, emoji: string) => attempt(() => api(m.reacts.find((r) => r.emoji === emoji)?.users.includes(get().me!.id) ? 'DELETE' : 'PUT', `/messages/${m.id}/reactions/${encodeURIComponent(emoji)}`)),
  typing(cid: string) { if (Date.now() - typedAt > 2000) { typedAt = Date.now(); socket?.emit('typing', cid); } },
  async older(cid: string) {
    const h = get().history[cid], first = h?.list.find((m) => !m.state);
    if (!h?.more || h.loading || !first) return;
    patchHistory(cid, (x) => ({ ...x, loading: true }));
    try { const r = await api<{ more: boolean; messages: Message[] }>('GET', `/channels/${cid}/messages?before=${first.id}`); patchHistory(cid, (x) => ({ list: merge(x.list, r.messages), more: r.more, loading: false })); }
    catch (e) { patchHistory(cid, (x) => ({ ...x, loading: false })); say(e); }
  },

  addChannel: (c: { type: ChannelType; name: string; locked: boolean }) => attempt(async () => { const { id } = await api<{ id: string }>('POST', `/servers/${get().serverId}/channels`, c); await sync(); set({ modal: null }); if (c.type !== 'voice') actions.selectChannel(id); }),
  addServer: (s: { name: string; icon: string; banner: string }) => attempt(async () => { const { id } = await api<{ id: string }>('POST', '/servers', s); await sync(); set({ modal: null }); actions.selectServer(id); }),
  join: (code: string) => attempt(async () => { const { id } = await api<{ id: string }>('POST', `/invites/${encodeURIComponent(code)}/join`); await sync(); set({ modal: null }); actions.selectServer(id); }),
  deleteServer: () => attempt(async () => { await api('DELETE', `/servers/${get().serverId}`); set({ modal: null, view: 'main' }); await sync(); }),
  leaveServer: () => attempt(async () => { await api('POST', `/servers/${get().serverId}/leave`); set({ modal: null, view: 'main' }); await sync(); }),
  saveServer: ({ id, name, about, icon, banner, roles }: Server) => attempt(async () => { await api('PATCH', `/servers/${id}`, { name, about, icon, banner, roles: roles.map(({ name, color }: Role) => ({ name, color })) }); await sync(); toast('Зміни збережено'); }),
  saveProfile: ({ name, status, bio, banner, color, avatar }: Profile) => attempt(async () => { await api('PATCH', '/me', { name, status, bio, banner, color, avatar }); await sync(); toast('Зміни збережено'); }),
  saveLook: (look: Look) => { set({ look }); toast('Зміни збережено'); },
  previewLook: (lookDraft: Look | null) => set({ lookDraft }),
  async upload(f: File): Promise<string | null> { try { return (await api<{ url: string }>('POST', '/files', f)).url; } catch (e) { say(e); return null; } },
};
/** Автор у збережених повідомленнях може бути застарілим: беремо свіжі дані, якщо людина є на сервері. */
export const useAuthor = (u: User): User => useApp((s) => currentServer(s)?.members.find((m) => m.id === u.id) ?? u);
