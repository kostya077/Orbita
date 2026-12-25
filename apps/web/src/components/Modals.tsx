import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import { Banner, Icon, Planet } from '../art';
import type { ChannelType, Invite } from '../types';
import { actions, currentServer, toast, useApp } from '../store';
import { useVoice, voice, type ShareOptions } from '../voice';
import { BannerPicker, Dialog, Field, ImageInput, ServerIcon, Switch } from './ui';

const close = () => actions.modal(null);
const Cancel = () => <button type="button" className="btn ghost" onClick={close}>Скасувати</button>;
const TYPES = { text: ['hash', 'Текстовий', 'Повідомлення, файли, реакції та гілки'], voice: ['volume', 'Голосовий', 'Розмови, відео й показ екрана'], forum: ['forum', 'Форум', 'Теми з окремими обговореннями'] } as const;

function ChannelModal({ initial }: { initial: ChannelType }) {
  const [type, setType] = useState(initial), [name, setName] = useState(''), [locked, setLocked] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => { e.preventDefault(); if (busy) return; if (!name.trim()) return setErr('Введіть назву'); setBusy(true); if (!(await actions.addChannel({ type, name: name.trim(), locked }))) setBusy(false); };
  return <Dialog title="Новий канал" hint="Виберіть тип і налаштуйте канал" onClose={close}><form onSubmit={submit}>
    {(Object.keys(TYPES) as (keyof typeof TYPES)[]).map((k) => <button type="button" key={k} className={`opt ${type === k ? 'on' : ''}`} aria-pressed={type === k} onClick={() => setType(k)}><Icon name={TYPES[k][0]} size={20} /><span className="grow"><b>{TYPES[k][1]}</b><span className="small muted">{TYPES[k][2]}</span></span><span className="radio">{type === k && <Icon name="check" size={13} />}</span></button>)}
    <Field label="Назва каналу" value={name} maxLength={40} autoFocus error={err} onChange={(e) => { setName(e.target.value); setErr(''); }} />
    <div className="tg"><Icon name="lock" /><span className="grow"><b>Приватний канал</b><br /><span className="small muted">Поки що його бачить лише власник сервера</span></span><Switch on={locked} label="Приватний канал" onChange={setLocked} /></div>
    <footer><Cancel /><button className="btn primary" disabled={busy}><Icon name="plus" size={16} />Створити канал</button></footer></form></Dialog>;
}

function ServerModal() {
  const [s, setS] = useState({ name: '', icon: 'mars', banner: 'mars' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => { e.preventDefault(); if (busy) return; if (!s.name.trim()) return setErr('Введіть назву'); setBusy(true); if (!(await actions.addServer({ ...s, name: s.name.trim() }))) setBusy(false); };
  return <Dialog big title="Новий сервер" hint="Додайте назву, іконку й банер. Усе можна змінити пізніше." onClose={close}><form onSubmit={submit}>
    <div className="hero"><Banner kind={s.banner} /><label className="btn"><Icon name="up" size={14} />Завантажити<ImageInput onPick={(banner) => setS({ ...s, banner })} /></label></div>
    <div className="herorow"><span className="ring"><ServerIcon icon={s.icon} size={64} /></span><b className="cut">{s.name || 'Назва сервера'}</b></div>
    <span className="fl">Готові банери</span><BannerPicker value={s.banner} onPick={(banner) => setS({ ...s, banner })} />
    <span className="fl">Іконка</span><div className="icons">{['mars', 'saturn', 'violet', 'galaxy'].map((k) => <button type="button" key={k} className={`pick ${s.icon === k ? 'on' : ''}`} aria-label={`Іконка ${k}`} aria-pressed={s.icon === k} onClick={() => setS({ ...s, icon: k })}><Planet kind={k} size={42} /></button>)}</div>
    <Field label="Назва сервера" value={s.name} maxLength={40} autoFocus error={err} onChange={(e) => { setS({ ...s, name: e.target.value }); setErr(''); }} />
    <footer><Cancel /><button className="btn primary" disabled={busy}><Icon name="plus" size={16} />Створити сервер</button></footer></form></Dialog>;
}

function ConfirmModal({ kind }: { kind: 'delete' | 'leave' }) {
  const srv = useApp(currentServer);
  if (!srv) return null;
  const del = kind === 'delete';
  return <Dialog title={del ? 'Видалити сервер?' : 'Вийти із сервера?'} hint={del ? `«${srv.name}» зникне для всіх разом із каналами та повідомленнями. Скасувати це не можна.` : `Щоб повернутися в «${srv.name}», знадобиться нове запрошення.`} onClose={close}><footer><Cancel /><button className="btn" style={{ background: 'var(--red)', color: '#fff' }} onClick={() => void (del ? actions.deleteServer() : actions.leaveServer())}>{del ? 'Видалити' : 'Вийти'}</button></footer></Dialog>;
}

function InviteModal() {
  const srv = useApp(currentServer), [link, setLink] = useState(''), [err, setErr] = useState('');
  useEffect(() => { let on = true; api<{ code: string }>('POST', `/servers/${srv?.id}/invites`).then((r) => on && setLink(`${location.origin}/invite/${r.code}`), (e: Error) => on && setErr(e.message)); return () => { on = false; }; }, [srv?.id]);
  const copy = () => navigator.clipboard.writeText(link).then(() => toast('Посилання скопійовано'), () => toast('Не вдалося скопіювати: виділи посилання вручну'));
  return <Dialog title="Запросити друзів" hint={`Посилання на «${srv?.name}» діє 7 днів`} onClose={close}><Field label="Посилання" value={link || (err ? '' : 'Створюю…')} readOnly error={err} onFocus={(e) => e.target.select()} />
    {/^(localhost|127\.)/.test(location.hostname) && <p className="small muted" style={{ marginTop: 10 }}>Поки Orbita працює лише на цьому компʼютері, посилання відкриється тільки тут.</p>}
    <footer><button className="btn ghost" onClick={close}>Закрити</button><button className="btn primary" disabled={!link} onClick={() => void copy()}>Скопіювати</button></footer></Dialog>;
}

function JoinModal({ initial }: { initial?: string }) {
  const [text, setText] = useState(initial ?? ''), [inv, setInv] = useState<Invite | null>(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const code = text.trim().split('/').pop() ?? '';
  const look = async () => { if (!code) return setErr('Встав посилання або код'); setBusy(true); try { setInv(await api<Invite>('GET', `/invites/${encodeURIComponent(code)}`)); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  useEffect(() => { if (initial) void look(); }, []);
  const submit = async (e: FormEvent) => { e.preventDefault(); if (busy) return; if (!inv) return look(); setBusy(true); if (!(await actions.join(code))) setBusy(false); };
  return <Dialog title="Приєднатися до сервера" hint="Встав посилання-запрошення від друга" onClose={close}><form onSubmit={submit}>
    {inv ? <><div className="hero"><Banner kind={inv.banner} /></div><div className="herorow"><span className="ring"><ServerIcon icon={inv.icon} size={64} /></span><b className="cut">{inv.name}</b></div><p>{inv.about}</p><p className="small muted">{inv.total} учасн.</p></> : <Field label="Посилання або код" value={text} autoFocus error={err} onChange={(e) => { setText(e.target.value); setErr(''); }} />}
    <footer><Cancel /><button className="btn primary" disabled={busy}>{inv ? 'Приєднатися' : 'Далі'}</button></footer></form></Dialog>;
}

function ShareModal() {
  const [o, setO] = useState<ShareOptions>({ height: 1080, fps: 30, audio: true });
  const start = async () => { if (await voice.startShare(o)) { actions.modal(null); actions.view('voice'); } };
  const Pick = <T extends number>({ values, value, unit, on }: { values: readonly T[]; value: T; unit: string; on: (v: T) => void }) => <div className="seg">{values.map((v) => <button type="button" key={v} className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => on(v)}>{v}{unit}</button>)}</div>;
  return <Dialog title="Показ екрана" hint="Далі браузер запитає, що показати: весь екран, вікно чи вкладку" onClose={close}>
    <span className="fl">Якість</span>{Pick({ values: [720, 1080] as const, value: o.height, unit: 'p', on: (height) => setO({ ...o, height }) })}
    <span className="fl">Плавність</span>{Pick({ values: [15, 30, 60] as const, value: o.fps, unit: ' FPS', on: (fps) => setO({ ...o, fps }) })}
    <p className="small muted" style={{ marginTop: 8 }}>{o.fps === 60 ? 'Для ігор і відео. Потребує швидкого інтернету.' : o.fps === 15 ? 'Для тексту й презентацій. Найменше навантаження.' : 'Підходить для більшості випадків.'} При слабкому звʼязку якість знизиться автоматично.</p>
    <div className="tg"><Icon name="volume" /><span className="grow"><b>Передавати звук</b><br /><span className="small muted">Звук вкладки або системи, якщо браузер це дозволяє</span></span><Switch on={o.audio} label="Передавати звук" onChange={(audio) => setO({ ...o, audio })} /></div>
    <footer><Cancel /><button className="btn primary" onClick={() => void start()}><Icon name="screen" size={16} />Вибрати екран</button></footer></Dialog>;
}

export function Modals() {
  const m = useApp((s) => s.modal), inVoice = useVoice((s) => s.status !== 'idle');
  if (m?.kind === 'channel') return <ChannelModal initial={m.type} />;
  if (m?.kind === 'server') return <ServerModal />;
  if (m?.kind === 'delete' || m?.kind === 'leave') return <ConfirmModal kind={m.kind} />;
  if (m?.kind === 'invite') return <InviteModal />;
  if (m?.kind === 'join') return <JoinModal initial={m.code} />;
  if (m?.kind === 'share' && inVoice) return <ShareModal />;
  return null;
}
