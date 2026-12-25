import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Banner, bannerBody, Icon, isImage, Planet, type IconName } from '../art';
import type { Channel, Member, Server } from '../types';
import { actions, currentServer, soon, useApp } from '../store';
import { useVoice, voice } from '../voice';
import { Avatar, IconButton, MessageRow, ServerIcon } from './ui';
import { PersonAvatar, ShareButton, VoiceHead, VoiceRoom, VoiceScene } from './Voice';

const chIcon = (c: Channel): IconName => (c.locked ? 'lock' : ({ text: 'hash', news: 'mega', voice: 'volume', forum: 'forum' } as const)[c.type]);

function Rail() {
  const servers = useApp((s) => s.servers), active = useApp((s) => currentServer(s)?.id);
  return <nav className="rail" aria-label="Сервери">
    <button className="srv" aria-label="Orbita: головна" title="Orbita" onClick={() => actions.view('main')}><Planet kind="saturn" size={46} /></button><hr />
    {servers.map((s) => <button key={s.id} className={`srv ${s.id === active ? 'active' : ''}`} aria-label={s.name} title={s.name} aria-current={s.id === active} onClick={() => actions.selectServer(s.id)}><ServerIcon icon={s.icon} size={40} />{s.id !== active && s.channels.some((c) => c.unread) && <span className="unreaddot" />}</button>)}
    <button className="srv add" aria-label="Створити сервер" title="Створити сервер" onClick={() => actions.modal({ kind: 'server' })}><Icon name="plus" /></button>
    <button className="srv add alt" aria-label="Приєднатися за запрошенням" title="Приєднатися за запрошенням" onClick={() => actions.modal({ kind: 'join' })}><Icon name="compass" /></button></nav>;
}

function ChannelRow({ c }: { c: Channel }) {
  const active = useApp((s) => s.chanId === c.id);
  const here = useVoice((s) => s.channel?.id === c.id), live = useVoice((s) => s.people), seen = useVoice((s) => s.occupancy[c.id]);
  const inside = c.type !== 'voice' ? [] : here ? live : (seen ?? []).map((p) => ({ ...p, me: false, speaking: false, mic: true, screen: undefined }));
  const open = () => { if (c.type !== 'voice') actions.selectChannel(c.id); else if (here) actions.view('voice'); else { actions.view('main'); void voice.join({ id: c.id, name: c.name }); } };
  return <><button className={`chan ${active || here ? 'active' : ''} ${c.unread ? 'unread' : ''}`} onClick={open}><Icon name={chIcon(c)} size={16} /><span className="grow cut">{c.name}</span>{c.unread ? <span className="badge">{c.unread > 99 ? '99+' : c.unread}</span> : null}</button>
    {inside.map((p) => <div key={p.id} className={`vm ${p.speaking ? 'talk' : ''}`}><PersonAvatar p={p} size={22} /><span className="grow cut">{p.name}</span>{p.screen && <span className="livetag">ЕКРАН</span>}{here && <Icon name={p.mic ? 'mic' : 'micoff'} size={14} />}</div>)}</>;
}

function Category({ title, kind, list, owner }: { title: string; kind: 'text' | 'voice'; list: Channel[]; owner: boolean }) {
  const [open, setOpen] = useState(true);
  return <><div className="cat"><button aria-expanded={open} onClick={() => setOpen(!open)}><span style={{ transform: `rotate(${open ? 0 : -90}deg)` }}><Icon name="down" size={12} /></span>{title}</button>{owner && <IconButton icon="plus" label="Створити канал" onClick={() => actions.modal({ kind: 'channel', type: kind })} />}</div>{open && list.map((c) => <ChannelRow key={c.id} c={c} />)}</>;
}

function Sidebar({ srv }: { srv?: Server }) {
  const me = useApp((s) => s.me)!, live = useApp((s) => s.live), owner = srv?.ownerId === me.id;
  const { status, channel, deaf, people, configured } = useVoice();
  const self = people.find((p) => p.me), mic = !!self?.mic;
  return <aside className="side">
    {srv && <><button className="side-banner" aria-label={owner ? `Налаштування сервера ${srv.name}` : `Вийти із сервера ${srv.name}`} title={owner ? 'Налаштування сервера' : 'Вийти із сервера'} onClick={() => (owner ? actions.view('server') : actions.modal({ kind: 'leave' }))}><Banner kind={srv.banner} /><span className="grow"><b className="cut">{srv.name}</b><small>{srv.members.filter((m) => m.online).length} онлайн · {srv.members.length} учасн.</small></span><span><Icon name={owner ? 'down' : 'out'} size={16} /></span></button>
    <div className="invite"><button className="btn soft wide" onClick={() => actions.modal({ kind: 'invite' })}><Icon name="addu" size={16} />Запросити друзів</button></div></>}
    <div className="chans scroll">{srv && <><Category owner={owner} title="Текстові канали" kind="text" list={srv.channels.filter((c) => c.type !== 'voice')} /><Category owner={owner} title="Голосові канали" kind="voice" list={srv.channels.filter((c) => c.type === 'voice')} /></>}
      {configured === false && <p className="note">Щоб голос і показ екрана запрацювали, додай ключі LiveKit. Інструкція: docs/VOICE_SETUP.md</p>}</div>
    <div className="dock">{status !== 'idle' && <div className="vstat"><button className="grow" style={{ textAlign: 'left' }} onClick={() => actions.view('voice')}><b style={status === 'connected' ? undefined : { color: 'var(--yellow)' }}>{status === 'connected' ? 'Голос підключено' : status === 'connecting' ? 'Підключення…' : 'Відновлення…'}</b><span className="small muted cut" style={{ display: 'block' }}>{channel?.name}</span></button>
      {status === 'connected' && <IconButton icon="cam" className={self?.camera ? 'on' : ''} label={self?.camera ? 'Вимкнути камеру' : 'Увімкнути камеру'} onClick={() => void voice.toggleCamera()} />}<ShareButton /><IconButton icon="phone" className="danger" label="Відключитися" onClick={() => void voice.leave()} /></div>}
      <div className="me"><button className="who grow" aria-label="Профіль" onClick={() => actions.view('profile')}><Avatar id={me.id} src={me.avatar} size={36} status={live ? 'online' : 'away'} /><span className="grow"><b className="cut" style={{ display: 'block', fontSize: 13 }}>{me.name}</b><span className="small muted">{live ? 'У мережі' : 'Підключення…'}</span></span></button>
        <IconButton icon={mic ? 'mic' : 'micoff'} className={status === 'connected' && !mic ? 'off' : ''} label={mic ? 'Вимкнути мікрофон' : 'Увімкнути мікрофон'} onClick={() => void voice.toggleMic()} />
        <IconButton icon={deaf ? 'headoff' : 'head'} className={deaf ? 'off' : ''} label={deaf ? 'Увімкнути звук' : 'Вимкнути звук'} onClick={voice.toggleDeaf} /><IconButton icon="gear" label="Налаштування" onClick={() => actions.view('look')} /></div></div></aside>;
}

function wallpaper(kind: string): CSSProperties | undefined {
  if (kind === 'none') return undefined;
  const veil = 'color-mix(in srgb, var(--main) 78%, transparent)';
  const url = isImage(kind) ? kind : 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="496" viewBox="0 0 320 124">${bannerBody(kind)}</svg>`);
  return { background: `linear-gradient(${veil}, ${veil}), url("${url}") center / cover` };
}

function Typing({ cid }: { cid: string }) {
  const typing = useApp((s) => s.typing[cid]), members = useApp((s) => currentServer(s)?.members), names = Object.keys(typing ?? {}).map((id) => members?.find((m) => m.id === id)?.name).filter(Boolean);
  return <div className="typing small muted cut" aria-live="polite">{names.length === 1 ? `${names[0]} пише…` : names.length > 3 ? 'Кілька людей пишуть…' : names.length ? `${names.join(', ')} пишуть…` : ''}</div>;
}

/** key={ch.id}: чернетка, прокрутка й фокус свої для кожного каналу. */
function Chat({ ch, owner }: { ch: Channel; owner: boolean }) {
  const h = useApp((s) => s.history[ch.id]), me = useApp((s) => s.me?.id), look = useApp((s) => s.look);
  const [text, setText] = useState(''), box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), stick = useRef(true), height = useRef(0);
  const list = h?.list ?? [], closed = ch.type === 'news' && !owner;
  // нові повідомлення тримають низ, а старі, додані зверху, не зсувають те, що людина читає
  useLayoutEffect(() => { const el = box.current; if (!el) return; el.scrollTop = stick.current ? el.scrollHeight : el.scrollTop < 200 ? el.scrollTop + el.scrollHeight - height.current : el.scrollTop; height.current = el.scrollHeight; }, [list[0]?.id, list.length, list.at(-1)?.reacts]);
  useEffect(() => { const el = box.current; if (!el) return; const o = new ResizeObserver(() => { if (stick.current) el.scrollTop = el.scrollHeight; }); o.observe(el); return () => o.disconnect(); }, []);
  return <><div className="head line"><IconButton icon="menu" className="burger" label="Канали" onClick={actions.toggleNav} /><Icon name={chIcon(ch)} /><b className="cut">{ch.name}</b><span className="grow cut small muted">{ch.topic}</span><IconButton icon="bell" label="Сповіщення каналу" onClick={() => soon('Сповіщення')} /><IconButton icon="pin" label="Закріплені" onClick={() => soon('Закріплені повідомлення')} /><IconButton icon="search" label="Пошук у каналі" onClick={() => soon('Пошук повідомлень')} /></div>
    <div ref={box} className={`msgs scroll ${look.compact ? 'compact' : ''}`} style={wallpaper(look.wall)} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; if (el.scrollTop < 120) void actions.older(ch.id); }}>
      {h?.more && <button className="btn ghost older" disabled={h.loading} onClick={() => void actions.older(ch.id)}>{h.loading ? 'Завантаження…' : 'Показати старіші'}</button>}
      {list.length ? list.map((m) => <MessageRow key={m.nonce} m={m} live canDelete={owner || m.author.id === me} />) : h && !h.loading ? <div className="empty"><b>Тут поки тихо</b><p>{closed ? 'Тут зʼявляться оголошення власника сервера.' : `Напишіть перше повідомлення в «${ch.name}».`}</p></div> : <div className="empty" role="status">Завантаження…</div>}</div>
    <Typing cid={ch.id} />
    {closed ? <div className="composer closed">В оголошення пише лише власник сервера</div> : <form className="composer" onSubmit={(e) => { e.preventDefault(); stick.current = true; actions.send(ch.id, text); setText(''); }}><IconButton icon="plus" label="Додати" onClick={() => soon('Додавання вкладень')} /><input ref={input} id="msg" value={text} onChange={(e) => { setText(e.target.value); if (e.target.value) actions.typing(ch.id); }} autoComplete="off" maxLength={2000} aria-label="Повідомлення" placeholder={`Написати в «${ch.name}»`} /><IconButton icon="clip" label="Вкласти файл" onClick={() => soon('Вкладення файлів')} /><IconButton icon="smile" label="Додати емодзі" onClick={() => { setText(text + '🚀'); input.current?.focus(); }} /><IconButton icon="send" type="submit" className="on" label="Надіслати" /></form>}</>;
}

function Members({ srv }: { srv: Server }) {
  const [q, setQ] = useState(''), find = q.trim().toLowerCase();
  const shown = srv.members.filter((m) => m.name.toLowerCase().includes(find) || m.username.includes(find));
  const groups: [string, Member[]][] = [['У мережі', shown.filter((m) => m.online)], ['Не в мережі', shown.filter((m) => !m.online)]];
  return <aside className="right scroll"><label className="search"><Icon name="search" size={16} /><input placeholder="Пошук учасників" aria-label="Пошук учасників" value={q} onChange={(e) => setQ(e.target.value)} /></label>
    {shown.length ? groups.filter((g) => g[1].length).map(([t, list]) => <div key={t}><p className="lab">{t} · {list.length}</p>{list.map((m) => <div key={m.id} className={`mem ${m.online ? '' : 'away'}`} title={`@${m.username}`}><Avatar id={m.id} src={m.avatar} size={36} status={m.online ? 'online' : 'away'} /><div className="grow"><b className="cut">{m.name}</b><span className="small muted cut" style={{ display: 'block' }}>{m.id === srv.ownerId ? 'Власник' : ''}{m.id === srv.ownerId && m.status ? ' · ' : ''}{m.status || (m.id === srv.ownerId ? '' : `@${m.username}`)}</span></div></div>)}</div>) : <p className="lab">Нікого не знайдено</p>}</aside>;
}

const Welcome = () => <div className="empty welcome"><IconButton icon="menu" className="burger" label="Меню" onClick={actions.toggleNav} /><Planet kind="saturn" size={84} /><h1>Ласкаво просимо в Orbita</h1><p>Створи свій сервер або приєднайся до друзів за запрошенням.</p><div className="row"><button className="btn primary" onClick={() => actions.modal({ kind: 'server' })}><Icon name="plus" size={16} />Створити сервер</button><button className="btn soft" onClick={() => actions.modal({ kind: 'join' })}>У мене є запрошення</button></div></div>;

export function Shell() {
  const { view, nav, chanId } = useApp(), me = useApp((s) => s.me?.id), srv = useApp(currentServer), ch = srv?.channels.find((c) => c.id === chanId && c.type !== 'voice');
  const vid = useVoice((s) => s.channel?.id), full = view === 'voice' && !!vid;
  return <div className={`shell ${full ? 'voice' : ''} ${nav ? 'nav-open' : ''}`}>{nav && <div className="navveil" onClick={actions.toggleNav} />}<Rail /><Sidebar srv={srv} />
    <main className="main">{full ? <VoiceRoom /> : !srv ? <Welcome /> : <>{vid && srv.channels.some((c) => c.id === vid) && <><VoiceHead /><VoiceScene /></>}{ch ? <Chat key={ch.id} ch={ch} owner={srv.ownerId === me} /> : <div className="empty">На цьому сервері немає текстових каналів</div>}</>}</main>{!full && srv && <Members srv={srv} />}</div>;
}
