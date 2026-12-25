import { useEffect, useRef, useState } from 'react';
import type { VideoTrack } from 'livekit-client';
import { Icon, Space } from '../art';
import { actions, useApp } from '../store';
import { useVoice, voice, type Person } from '../voice';
import { Avatar, IconButton, usePerson } from './ui';

const TILES = ['#2b1b52', '#3d1a2c', '#33203a', '#10263d', '#1b2f47', '#14333a'];
const SPOTS = [[24.9, 71], [54, 8], [54, 71], [75.4, 40], [3.5, 40], [24.9, 8]] as const;

function Video({ track, className }: { track: VideoTrack; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { const el = ref.current; if (!el) return; track.attach(el); return () => { track.detach(el); }; }, [track]);
  return <video ref={ref} className={className} autoPlay muted playsInline />;
}
export function PersonAvatar({ p, size, dot }: { p: Pick<Person, 'id'>; size: number; dot?: boolean }) {
  return <Avatar id={p.id} src={usePerson(p.id)?.avatar} size={size} status={dot ? 'online' : undefined} />;
}
const STATUS = { idle: '', connecting: 'Підключення…', connected: '', reconnecting: 'Відновлення звʼязку…' };

export function ShareButton() {
  const sharing = useVoice((s) => s.people.some((p) => p.me && p.screen)), ready = useVoice((s) => s.status === 'connected');
  if (!ready) return null;
  return <IconButton icon="screen" className={sharing ? 'on' : ''} label={sharing ? 'Зупинити показ екрана' : 'Показати екран'} onClick={() => (sharing ? void voice.stopShare() : actions.modal({ kind: 'share' }))} />;
}

export function VoiceHead({ full }: { full?: boolean }) {
  const { channel, people, status } = useVoice();
  return <div className="head"><IconButton icon="menu" className="burger" label="Канали" onClick={actions.toggleNav} /><Icon name="volume" /><b className="cut">{channel?.name}</b><span className="grow small muted">{STATUS[status] || `${people.length} у каналі`}</span>
    {people.some((p) => p.screen) && <span className="pill"><Icon name="screen" size={14} />Показ екрана</span>}
    <IconButton icon="addu" label="Запросити" onClick={() => actions.modal({ kind: 'invite' })} />
    {full ? <IconButton icon="forum" label="Повернутися до чату" onClick={() => actions.view('main')} /> : <IconButton icon="full" label="На весь екран" onClick={() => actions.view('voice')} />}</div>;
}

export function VoiceScene() {
  const people = useVoice((s) => s.people), deaf = useVoice((s) => s.deaf), anim = useApp((s) => (s.lookDraft ?? s.look).anim);
  return <div className={`scene ${anim ? 'anim' : ''}`}><Space />{people.slice(0, 6).map((p, i) => (
    <div key={p.id} className={`pcard ${p.speaking ? 'talk' : ''}`} style={{ left: `min(${SPOTS[i]![0]}%, calc(100% - var(--pc-w, 176px) - 10px))`, top: `${SPOTS[i]![1]}%` }}>
      <PersonAvatar p={p} size={42} dot /><div className="grow"><b className="cut">{p.name}</b><span className="st"><span className={p.mic ? 'ok' : 'no'}><Icon name={p.mic ? 'mic' : 'micoff'} size={14} /></span>{p.me && <Icon name={deaf ? 'headoff' : 'head'} size={14} />}{p.screen && <span className="ok"><Icon name="screen" size={14} /></span>}{p.weak && <span className="no small">слабкий звʼязок</span>}</span></div></div>
  ))}{people.length > 6 && <span className="pill more">+{people.length - 6}</span>}</div>;
}

function Stage() {
  const people = useVoice((s) => s.people), status = useVoice((s) => s.status);
  const sharers = people.filter((p) => p.screen);
  const [chosen, setChosen] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const p = sharers.find((x) => x.id === chosen) ?? sharers.find((x) => !x.me) ?? sharers[0];
  if (!p?.screen) return <div className="stage none"><Icon name="screen" size={40} /><span>{STATUS[status] || 'Ніхто не показує екран'}</span>{status === 'connected' && <button className="btn primary" onClick={() => actions.modal({ kind: 'share' })}>Показати екран</button>}</div>;
  return <div className="stage" ref={box}><Video track={p.screen} />
    <span className="by"><PersonAvatar p={p} size={24} />{p.me ? 'Ти показуєш екран' : `${p.name} показує екран`}</span>
    <div className="stagebar">{sharers.length > 1 && sharers.map((x) => <button key={x.id} className={`react ${x.id === p.id ? 'on' : ''}`} onClick={() => setChosen(x.id)}>{x.me ? 'Мій екран' : x.name}</button>)}
      <IconButton icon="full" label="Розгорнути на весь монітор" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void box.current?.requestFullscreen(); }} /></div></div>;
}

export function VoiceRoom() {
  const { people, deaf } = useVoice();
  const me = people.find((p) => p.me);
  return <><VoiceHead full /><Stage />
    <div className="tiles">{people.map((p, i) => <div key={p.id} className={`tile ${p.speaking ? 'talk' : ''}`} style={{ background: TILES[i % 6] }}>{p.camera ? <Video track={p.camera} className={`cam ${p.me ? 'mirror' : ''}`} /> : <PersonAvatar p={p} size={60} />}<span className="nm"><span style={{ color: p.mic ? (p.speaking ? 'var(--accent)' : '#97a0b5') : 'var(--red)' }}><Icon name={p.mic ? 'mic' : 'micoff'} size={13} /></span><span className="cut">{p.name}</span></span></div>)}</div>
    <div className="ctrl"><IconButton icon={me?.mic ? 'mic' : 'micoff'} className={me?.mic ? '' : 'danger'} label={me?.mic ? 'Вимкнути мікрофон' : 'Увімкнути мікрофон'} onClick={() => void voice.toggleMic()} />
      <IconButton icon={deaf ? 'headoff' : 'head'} className={deaf ? 'danger' : ''} label={deaf ? 'Увімкнути звук' : 'Вимкнути звук'} onClick={voice.toggleDeaf} />
      <IconButton icon="cam" className={me?.camera ? 'on' : ''} label={me?.camera ? 'Вимкнути камеру' : 'Увімкнути камеру'} onClick={() => void voice.toggleCamera()} />
      <ShareButton /><IconButton icon="forum" label="Чат" onClick={() => actions.view('main')} />
      <button className="btn leave" onClick={() => void voice.leave()}><Icon name="phone" size={16} />Вийти</button></div></>;
}
