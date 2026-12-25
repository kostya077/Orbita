import { useState, type FormEvent } from 'react';
import { Planet, Space } from '../art';
import { actions, inviteCode } from '../store';
import { Field } from './ui';

export function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'register'>(inviteCode() ? 'register' : 'login'), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const [f, setF] = useState({ login: '', email: '', username: '', password: '' });
  const on = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); setErr(''); } });
  const reg = mode === 'register';
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (busy) return;
    setBusy(true); setErr('');
    try { await actions.enter(mode, reg ? { email: f.email.trim(), username: f.username, password: f.password } : { login: f.login, password: f.password }); }
    catch (x) { setErr(x instanceof Error ? x.message : 'Щось пішло не так'); setBusy(false); }
  };
  return <main className="auth"><div className="scene anim"><Space /></div>
    <form className="modal" onSubmit={submit} aria-labelledby="at"><div className="brand"><Planet kind="saturn" size={38} />Orbita</div>
      <h1 id="at">{reg ? 'Створити акаунт' : 'З поверненням'}</h1><p className="muted">{inviteCode() ? 'Тебе запросили на сервер. Увійди або створи акаунт, щоб приєднатися.' : reg ? 'Кілька секунд, і ти на орбіті.' : 'Увійди, щоб продовжити спілкування.'}</p>
      {reg ? <><Field key="u" label="Логін" autoComplete="username" autoFocus required minLength={3} maxLength={20} placeholder="латинські літери, цифри, _" {...on('username')} /><Field key="e" label="Пошта" type="email" autoComplete="email" required maxLength={254} {...on('email')} /></> : <Field key="l" label="Логін або пошта" autoComplete="username" autoFocus required {...on('login')} />}
      <Field key={mode} label="Пароль" type="password" autoComplete={reg ? 'new-password' : 'current-password'} required minLength={reg ? 8 : 1} maxLength={128} placeholder={reg ? 'щонайменше 8 символів' : ''} {...on('password')} />
      {err && <p className="autherr" role="alert">{err}</p>}
      <button className="btn primary wide" disabled={busy}>{busy ? 'Зачекай…' : reg ? 'Зареєструватися' : 'Увійти'}</button>
      <p className="swap small muted">{reg ? 'Уже є акаунт?' : 'Ще немає акаунта?'} <button type="button" onClick={() => { setMode(reg ? 'login' : 'register'); setErr(''); }}>{reg ? 'Увійти' : 'Зареєструватися'}</button></p></form></main>;
}
export const Splash = ({ offline }: { offline: boolean }) => <main className="splash"><Planet kind="saturn" size={84} />{offline ? <><b>Немає звʼязку із сервером Orbita</b><button className="btn primary" onClick={() => void actions.start()}>Спробувати ще раз</button></> : <span className="muted" role="status">Виходимо на орбіту…</span>}</main>;
