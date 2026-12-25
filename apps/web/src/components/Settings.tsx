import { useEffect, useState, type ReactNode } from 'react';
import { Banner, Icon, Planet, ThemeThumb, type IconName } from '../art';
import type { Look, Me, Message, Server, User } from '../types';
import { actions, currentServer, soon, toast, useApp, type View } from '../store';
import { Avatar, BannerPicker, cssVar, Field, IconButton, ImageInput, MessageRow, ServerIcon, Switch } from './ui';

type Item = [IconName, string, (View | 'delete' | 'invite' | 'logout')?];
const NAV: Record<'user' | 'server', [string, Item[]][]> = {
  user: [['Акаунт', [['user', 'Профіль', 'profile'], ['shield', 'Безпека'], ['bell', 'Сповіщення']]], ['Застосунок', [['brush', 'Вигляд', 'look'], ['mic', 'Голос і відео'], ['forum', 'Чати'], ['keys', 'Гарячі клавіші']]], ['Сеанс', [['out', 'Вийти', 'logout']]]],
  server: [['Сервер', [['compass', 'Огляд', 'server'], ['shield', 'Ролі'], ['smile', 'Емодзі'], ['hash', 'Канали']]], ['Люди', [['users', 'Учасники'], ['addu', 'Запрошення', 'invite'], ['lock', 'Блокування']]], ['Небезпечна зона', [['trash', 'Видалити сервер', 'delete']]]],
};
const COLORS = { '#3fe0c5': 'Бірюзовий', '#45a8ff': 'Блакитний', '#9b7dff': 'Фіолетовий', '#ff6ba8': 'Рожевий', '#ff7a59': 'Кораловий', '#f5b642': 'Жовтий', '#35d07f': 'Зелений' };
const exit = () => actions.view('main');

function Colors({ value, onPick }: { value: string; onPick: (c: string) => void }) {
  const [hex, setHex] = useState(value);
  useEffect(() => setHex(value), [value]);
  return <div className="colors">{Object.entries(COLORS).map(([c, t]) => <button key={c} className={`dot ${value === c ? 'on' : ''}`} style={{ backgroundColor: c }} aria-label={t} aria-pressed={value === c} onClick={() => onPick(c)} />)}<label className="hex"><Icon name="brush" size={15} /><input maxLength={7} aria-label="Колір HEX" value={hex} onBlur={() => setHex(value)} onChange={(e) => { const v = e.target.value; setHex(v); if (/^#[0-9a-f]{6}$/i.test(v)) onPick(v.toLowerCase()); }} /></label></div>;
}
const Photo = ({ view, what, onPick, onClear }: { view: ReactNode; what: string; onPick: (s: string) => void; onClear: () => void }) => <div className="row" style={{ flexWrap: 'wrap' }}>{view}<label className="btn soft" style={{ cursor: 'pointer' }}><Icon name="up" size={16} />Завантажити {what}<ImageInput onPick={onPick} /></label><button className="btn ghost" onClick={onClear}><Icon name="trash" size={16} />Прибрати</button><span className="small muted">PNG, JPG або WebP до 1 МБ</span></div>;

function Layout<T>({ area, page, source, draft, setDraft, save, form, preview }: { area: 'user' | 'server'; page: View; source: T; draft: T; setDraft: (d: T) => void; save: () => void; form: ReactNode; preview: ReactNode }) {
  const srv = useApp(currentServer), dirty = JSON.stringify(source) !== JSON.stringify(draft);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !useApp.getState().modal) exit(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  return <div className="set"><nav className="scroll" aria-label="Налаштування"><div className="brand">{area === 'server' && srv ? <ServerIcon icon={srv.icon} size={32} /> : <Planet kind="saturn" size={34} />}<span className="cut">{area === 'server' ? srv?.name : 'Orbita'}</span></div>
    {NAV[area].map(([t, items]) => <div key={t} className="navgroup"><p className="lab">{t}</p>{items.map(([icon, label, to]) => <button key={label} className={`nav ${to === page ? 'on' : ''}`} onClick={() => (to === 'logout' ? void actions.logout() : to === 'delete' || to === 'invite' ? actions.modal({ kind: to }) : to ? actions.view(to) : soon(label))}><Icon name={icon} />{label}</button>)}</div>)}</nav>
    <main className="form"><IconButton icon="x" className="formclose" label="Закрити налаштування" onClick={exit} /><div className="scroll">{form}</div><div className={`save ${dirty ? '' : 'idle'}`}><span className="grow cut">Є незбережені зміни</span><button className="btn ghost" onClick={() => setDraft(source)}>Скинути</button><button className="btn primary" onClick={save}><Icon name="check" size={16} />Зберегти</button></div></main>
    <aside className="prev scroll"><header><b>Попередній перегляд</b><IconButton icon="x" label="Закрити налаштування" onClick={exit} /></header>{preview}</aside></div>;
}
const sample = (id: string, author: User, text: string, reacts: Message['reacts'] = []): Message => ({ id, nonce: id, channelId: '', text, createdAt: new Date().toISOString(), author, reacts });
const guest = (id: string, name: string, color: string): User => ({ id, username: id, name, color, status: '', bio: '', banner: 'nebula', avatar: '' });
const named = (name: string, save: () => void) => () => (name.trim() ? save() : toast('Назва не може бути порожньою'));

export function ProfileSettings() {
  const source = useApp((s) => s.me)!, [d, setD] = useState<Me>(source), up = (p: Partial<Me>) => setD({ ...d, ...p });
  return <Layout area="user" page="profile" source={source} draft={d} setDraft={setD} save={named(d.name, () => void actions.saveProfile({ ...d, name: d.name.trim() }))}
    form={<><h1>Профіль</h1><p className="muted">@{d.username} · {d.email} (пошту бачиш лише ти)</p><span className="fl">Фото</span><Photo what="фото" view={<Avatar id={d.id} src={d.avatar} size={74} />} onPick={(avatar) => up({ avatar })} onClear={() => up({ avatar: '' })} /><span className="fl">Банер</span><BannerPicker value={d.banner} onPick={(banner) => up({ banner })} upload="Свій банер" /><span className="fl">Колір профілю</span><Colors value={d.color} onPick={(color) => up({ color })} />
      <div className="two"><Field label="Імʼя" value={d.name} maxLength={32} onChange={(e) => up({ name: e.target.value })} /><Field label="Статус" value={d.status} maxLength={60} onChange={(e) => up({ status: e.target.value })} /></div><Field label="Про себе" value={d.bio} maxLength={190} onChange={(e) => up({ bio: e.target.value })} /></>}
    preview={<><div className="pc" style={{ borderColor: d.color + '88' }}><div className="top"><Banner kind={d.banner} /></div><div className="body"><Avatar id={d.id} src={d.avatar} size={92} status="online" /><h2>{d.name || 'Без імені'}</h2><p className="muted">{d.status}</p><hr /><p className="small muted">Про себе</p><p>{d.bio}</p><p className="small muted" style={{ margin: '12px 0' }}>@{d.username}</p><button className="btn soft wide" onClick={() => soon('Особисті повідомлення')}><Icon name="forum" size={16} />Написати</button></div></div><p className="lab">У чаті</p><MessageRow m={sample('p', d, 'Привіт! Як вам новий профіль?')} /></>} />;
}

export function LookSettings() {
  const source = useApp((s) => s.look), me = useApp((s) => s.me)!, [d, setDraft] = useState<Look>(source);
  const setD = (l: Look) => { setDraft(l); actions.previewLook(l); }, up = (p: Partial<Look>) => setD({ ...d, ...p });
  return <Layout area="user" page="look" source={source} draft={d} setDraft={setD} save={() => actions.saveLook(d)}
    form={<><h1>Вигляд</h1><p className="muted">Тема, кольори, фон і розмір тексту</p><span className="fl">Тема</span><div className="themes">{([['cosmos', 'Космос'], ['black', 'Чорна'], ['light', 'Світла']] as const).map(([k, t]) => <button key={k} className={`theme ${d.theme === k ? 'on' : ''}`} aria-pressed={d.theme === k} onClick={() => up({ theme: k })}><ThemeThumb kind={k} />{t}</button>)}</div><span className="fl">Колір акценту</span><Colors value={d.accent} onPick={(accent) => up({ accent })} /><span className="fl">Фон чату</span><BannerPicker value={d.wall} onPick={(w) => up({ wall: d.wall === w ? 'none' : w })} upload="Свій фон" />
      <label className="fl" htmlFor="size">Розмір тексту</label><div className="row"><span className="small muted">А</span><input id="size" type="range" min={12} max={20} value={d.size} onChange={(e) => up({ size: +e.target.value })} /><b>{d.size} px</b></div>
      <div className="tg"><span><b>Компактний режим</b><br /><span className="small muted">Менші відступи між повідомленнями</span></span><Switch on={d.compact} label="Компактний режим" onChange={(compact) => up({ compact })} /></div><div className="tg"><span><b>Анімований космос</b><br /><span className="small muted">Рух супутників у голосовому каналі</span></span><Switch on={d.anim} label="Анімований космос" onChange={(anim) => up({ anim })} /></div></>}
    preview={<div className={`mini ${d.compact ? 'compact' : ''}`}>{d.wall !== 'none' && <Banner kind={d.wall} />}<div><p className="row" style={{ gap: 8, marginBottom: 8 }}><Icon name="hash" size={16} /><b>космос-чат</b></p><MessageRow m={sample('1', guest('luna', 'Luna', '#9b7dff'), 'Як вам нові теми?')} /><MessageRow m={sample('2', me, 'Цей акцент просто топ')} /><MessageRow m={sample('3', guest('nika', 'Nika', '#ff6ba8'), 'А в мене на фоні орбіти, дуже гарно!', [{ emoji: '❤️', users: [me.id, 'a', 'b'] }, { emoji: '👍', users: ['a', 'b'] }])} /><span className="btn primary wide" style={{ marginTop: 12 }}><Icon name="volume" size={16} />Приєднатися</span></div></div>} />;
}

/** Порівнюємо лише те, що редагується: зміни присутності не мають виглядати як незбережені. */
const edits = ({ name, about, icon, banner, roles }: Server) => ({ name, about, icon, banner, roles: roles.map(({ name, color }) => ({ name, color })) });

export function ServerSettings() {
  const source = useApp(currentServer)!, [d, setD] = useState<Server>(source), up = (p: Partial<Server>) => setD({ ...d, ...p });
  return <Layout area="server" page="server" source={edits(source)} draft={edits(d)} setDraft={(x) => setD({ ...d, ...x })} save={named(d.name, () => void actions.saveServer({ ...d, name: d.name.trim() }))}
    form={<><h1>Огляд сервера</h1><p className="muted">Назва, іконка, банер і ролі</p><span className="fl">Іконка</span><Photo what="іконку" view={<ServerIcon icon={d.icon} size={66} />} onPick={(icon) => up({ icon })} onClear={() => up({ icon: 'galaxy' })} /><span className="fl">Банер</span><BannerPicker value={d.banner} onPick={(banner) => up({ banner })} upload="Свій банер" /><div className="two"><Field label="Назва сервера" value={d.name} maxLength={40} onChange={(e) => up({ name: e.target.value })} /><Field label="Опис" value={d.about} maxLength={100} onChange={(e) => up({ about: e.target.value })} /></div>
      <span className="fl">Ролі</span>{d.roles.map((r, i) => <div className="role" key={i}><span className="rd" style={cssVar({ '--c': r.color })} /><input value={r.name} maxLength={30} aria-label="Назва ролі" onChange={(e) => up({ roles: d.roles.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} /><IconButton icon="trash" label="Прибрати роль" onClick={() => up({ roles: d.roles.filter((_, j) => j !== i) })} /></div>)}
      <button className="btn soft" onClick={() => up({ roles: [...d.roles, { name: 'Нова роль', color: Object.keys(COLORS)[d.roles.length % 7]!}] })}><Icon name="plus" size={16} />Додати роль</button></>}
    preview={<><div className="pc"><div className="top"><Banner kind={d.banner} /></div><div className="body"><span className="srvring"><ServerIcon icon={d.icon} size={78} /></span><h2>{d.name || 'Без назви'}</h2><p className="muted">{d.about}</p><p className="small muted row" style={{ gap: 6, margin: '12px 0' }}><span className="rd" style={cssVar({ '--c': 'var(--green)' })} />{d.members.length} учасн.</p><span className="btn primary wide"><Icon name="addu" size={16} />Приєднатися</span></div></div><p className="small muted" style={{ marginTop: 14 }}>Так виглядає запрошення на твій сервер</p></>} />;
}
