import { useEffect } from 'react';
import { AuthScreen, Splash } from './components/Auth';
import { Modals } from './components/Modals';
import { LookSettings, ProfileSettings, ServerSettings } from './components/Settings';
import { Shell } from './components/Shell';
import { actions, currentServer, inviteCode, useApp } from './store';
import { useVoice, voice } from './voice';

function useTheme() {
  const l = useApp((s) => s.lookDraft ?? s.look);
  useEffect(() => {
    const r = document.documentElement, [R = 0, G = 0, B = 0] = [1, 3, 5].map((i) => parseInt(l.accent.slice(i, i + 2), 16));
    r.dataset.theme = l.theme;
    r.style.setProperty('--accent', l.accent);
    r.style.setProperty('--accent-ink', R * 0.299 + G * 0.587 + B * 0.114 > 135 ? '#06231f' : '#ffffff');
    r.style.setProperty('--chat-size', `${l.size}px`);
    r.style.setProperty('--name-mix', l.theme === 'light' ? '55%' : '100%');
  }, [l]);
}

function Inside() {
  const view = useApp((s) => s.view), srv = useApp(currentServer), me = useApp((s) => s.me?.id), servers = useApp((s) => s.servers), inVoice = useVoice((s) => s.channel?.id);
  useEffect(() => {
    void voice.poll();
    const t = setInterval(() => { if (!document.hidden) void voice.poll(); }, 5000);
    const bye = () => void voice.leave();
    addEventListener('pagehide', bye); document.addEventListener('visibilitychange', actions.seen);
    const code = inviteCode();
    if (code) { history.replaceState(null, '', '/'); actions.modal({ kind: 'join', code }); }
    return () => { clearInterval(t); removeEventListener('pagehide', bye); document.removeEventListener('visibilitychange', actions.seen); };
  }, []);
  // сервер видалили або з нього вийшли: голос теж завершуємо
  useEffect(() => { if (inVoice && !servers.some((s) => s.channels.some((c) => c.id === inVoice))) void voice.leave(); }, [servers, inVoice]);
  return <>{view === 'profile' ? <ProfileSettings /> : view === 'look' ? <LookSettings /> : view === 'server' && srv && srv.ownerId === me ? <ServerSettings key={srv.id} /> : <Shell />}<Modals /></>;
}

export function App() {
  const session = useApp((s) => s.session), toast = useApp((s) => s.toast);
  useTheme();
  useEffect(() => { void actions.start(); }, []);
  return <>{session === 'ready' ? <Inside /> : session === 'guest' ? <AuthScreen /> : <Splash offline={session === 'offline'} />}<div id="toast" role="status" aria-live="polite" className={toast ? 'show' : ''}>{toast}</div></>;
}
