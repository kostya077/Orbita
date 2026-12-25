import { useEffect, useRef, useState, type CSSProperties, type InputHTMLAttributes, type ReactNode } from 'react';
import { Banner, Face, Icon, isImage, Planet, type IconName } from '../art';
import type { Message, User } from '../types';
import { actions, currentServer, toast, useApp, useAuthor } from '../store';

export function IconButton({ icon, label, onClick, className = '', id, type = 'button' }: { icon: IconName; label: string; onClick?: () => void; className?: string; id?: string; type?: 'button' | 'submit' }) {
  return <button type={type} id={id} className={`icon ${className}`} aria-label={label} title={label} onClick={onClick}><Icon name={icon} /></button>;
}

/** Я або учасник поточного сервера. */
export const usePerson = (id: string): User | undefined => useApp((s) => (s.me?.id === id ? s.me : currentServer(s)?.members.find((m) => m.id === id)));
const FACES = ['comet', 'luna', 'orion', 'vesper', 'nika', 'alex', 'cyber'];
/** Сталий намальований аватар для тих, хто ще не завантажив фото. */
export const faceOf = (id: string) => FACES[[...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % FACES.length]!;

export function Avatar({ id, src, size, status }: { id: string; src?: string; size: number; status?: 'online' | 'away' }) {
  return <span className="av" style={{ width: size, height: size }}>{src ? <img src={src} alt="" /> : <Face kind={faceOf(id)} />}{status && <i className={status} />}</span>;
}
export const ServerIcon = ({ icon, size }: { icon: string; size: number }) => isImage(icon) ? <img src={icon} width={size} height={size} style={{ borderRadius: '50%', objectFit: 'cover' }} alt="" /> : <Planet kind={icon} size={size} />;

const time = (iso: string) => {
  const d = new Date(iso), t = d.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? t : `${d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' })}, ${t}`;
};
const QUICK = ['👍', '❤️', '😂', '🔥', '🚀', '⭐'];
/** live: повідомлення з каналу з діями; без нього це зразок у налаштуваннях. */
export function MessageRow({ m, live, canDelete }: { m: Message; live?: boolean; canDelete?: boolean }) {
  const fresh = useAuthor(m.author), u = live ? fresh : m.author, me = useApp((s) => s.me?.id), [picking, setPicking] = useState(false), [asking, setAsking] = useState(false);
  return (
    <article className={`msg ${m.state ?? ''}`} onMouseLeave={() => { setPicking(false); setAsking(false); }}><Avatar id={u.id} src={u.avatar} size={38} />
      <div className="grow">
        <span className="nm" style={{ color: `color-mix(in srgb, ${u.color} var(--name-mix, 100%), #000)` }}>{u.name}</span><time dateTime={m.createdAt}>{time(m.createdAt)}</time><p>{m.text}</p>
        {m.state === 'failed' && <div className="msgfail" role="alert">Не надіслано <button onClick={() => actions.retry(m)}>Повторити</button><button onClick={() => actions.discard(m)}>Прибрати</button></div>}
        {m.reacts.length > 0 && <div className="reacts">{m.reacts.map((r) => { const mine = !!me && r.users.includes(me); return <button key={r.emoji} className={`react ${mine ? 'on' : ''}`} aria-pressed={mine} disabled={!live} onClick={() => void actions.react(m, r.emoji)}>{r.emoji} {r.users.length}</button>; })}</div>}
      </div>
      {live && !m.state && <div className="msgacts">{picking ? QUICK.map((e) => <button key={e} className="icon" aria-label={`Реакція ${e}`} onClick={() => { void actions.react(m, e); setPicking(false); }}>{e}</button>) : asking ? <><span className="small">Видалити для всіх?</span><button className="btn ghost" onClick={() => setAsking(false)}>Ні</button><button className="btn ghost red" onClick={() => void actions.remove(m)}>Так</button></> : <><IconButton icon="smile" label="Додати реакцію" onClick={() => setPicking(true)} />{canDelete && <IconButton icon="trash" label="Видалити повідомлення" onClick={() => setAsking(true)} />}</>}</div>}
    </article>
  );
}

export function Field({ label, error, ...input }: { label: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return <label className="field"><span>{label}</span><input autoComplete="off" {...input} />{error && <p className="err" role="alert">{error}</p>}</label>;
}
export const Switch = ({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) => <button type="button" className="switch" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;

export function ImageInput({ onPick }: { onPick: (url: string) => void }) {
  const latest = useRef(onPick); latest.current = onPick; // форма могла змінитися, поки файл вантажився
  return <input className="file" type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return toast('Потрібен файл PNG, JPG або WebP');
    if (f.size > 1048576) return toast('Файл завеликий: максимум 1 МБ');
    const url = await actions.upload(f); if (url) latest.current(url);
  }} />;
}

const BANNERS = { nebula: 'Туманність', mars: 'Марс', aurora: 'Сяйво', orbits: 'Орбіти' };
export function BannerPicker({ value, onPick, upload }: { value: string; onPick: (v: string) => void; upload?: string }) {
  return <div className="banners">{Object.entries(BANNERS).map(([k, t]) => <button type="button" key={k} className={`bn ${value === k ? 'on' : ''}`} aria-label={t} aria-pressed={value === k} onClick={() => onPick(k)}><Banner kind={k} /></button>)}
    {upload && <label className="bn up"><Icon name="up" />{upload}<ImageInput onPick={onPick} /></label>}</div>;
}

/** Модальне вікно на нативному <dialog>: фокус, Escape й тло забезпечує браузер. */
export function Dialog({ title, hint, big, onClose, children }: { title: string; hint: string; big?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  return <dialog ref={ref} className={`modal scroll ${big ? 'big' : ''}`} aria-labelledby="mt" onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => { if (e.target === e.currentTarget) { const b = e.currentTarget.getBoundingClientRect(); if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) onClose(); } }}>
    <header><div><h2 id="mt">{title}</h2><p className="small muted">{hint}</p></div><IconButton icon="x" label="Закрити" onClick={onClose} /></header>{children}</dialog>;
}
export const cssVar = (v: Record<`--${string}`, string>) => v as CSSProperties;
