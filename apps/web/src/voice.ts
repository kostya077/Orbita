/* Голос, камера й показ екрана через LiveKit. Компоненти читають лише useVoice і не торкаються Room напряму. */
import { create } from 'zustand';
import { ConnectionQuality, DisconnectReason, Room, RoomEvent, ScreenSharePresets, Track, type Participant, type RemoteTrack, type VideoTrack } from 'livekit-client';
import { api, ApiError } from './api';
import { onSessionEnd, toast } from './store';

export interface Person { id: string; name: string; me: boolean; speaking: boolean; mic: boolean; weak: boolean; camera?: VideoTrack; screen?: VideoTrack }
export interface ShareOptions { height: 720 | 1080; fps: 15 | 30 | 60; audio: boolean }
type Status = 'idle' | 'connecting' | 'connected' | 'reconnecting';

interface VoiceState {
  status: Status; channel: { id: string; name: string } | null; people: Person[]; deaf: boolean;
  configured: boolean | null; occupancy: Record<string, { id: string; name: string }[]>;
}
export const useVoice = create<VoiceState>(() => ({ status: 'idle', channel: null, people: [], deaf: false, configured: null, occupancy: {} }));
const set = useVoice.setState, get = useVoice.getState;

let room: Room | null = null;
let attempt = 0; // відкидає відповідь застарілого підключення, якщо користувач уже вибрав інший канал
let pollFailed = false;
let micBeforeDeaf = false;

function toPerson(p: Participant): Person {
  const video = (s: Track.Source) => { const pub = p.getTrackPublication(s); return pub && !pub.isMuted ? (pub.videoTrack as VideoTrack | undefined) : undefined; };
  return { id: p.identity, name: p.name || 'Гість', me: p.isLocal, speaking: p.isSpeaking, mic: p.isMicrophoneEnabled, weak: p.connectionQuality === ConnectionQuality.Poor || p.connectionQuality === ConnectionQuality.Lost, camera: video(Track.Source.Camera), screen: video(Track.Source.ScreenShare) };
}
const sync = () => { if (room) set({ people: [room.localParticipant, ...room.remoteParticipants.values()].map(toPerson) }); };

function playAudio(track: RemoteTrack) {
  if (track.kind !== Track.Kind.Audio) return;
  const el = track.attach();
  el.muted = get().deaf; el.dataset.voice = '';
  document.body.append(el);
}
const stopAudio = (track: RemoteTrack) => { if (track.kind === Track.Kind.Audio) track.detach().forEach((el) => el.remove()); };

function listen(r: Room) {
  const mine = (f: () => void) => () => { if (room === r) f(); };
  for (const e of [RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected, RoomEvent.ActiveSpeakersChanged, RoomEvent.TrackMuted, RoomEvent.TrackUnmuted, RoomEvent.TrackSubscribed, RoomEvent.TrackUnsubscribed, RoomEvent.LocalTrackPublished, RoomEvent.LocalTrackUnpublished, RoomEvent.ConnectionQualityChanged] as const) r.on(e, mine(sync));
  r.on(RoomEvent.TrackSubscribed, playAudio).on(RoomEvent.TrackUnsubscribed, stopAudio);
  r.on(RoomEvent.Reconnecting, mine(() => set({ status: 'reconnecting' })));
  r.on(RoomEvent.Reconnected, mine(() => { set({ status: 'connected' }); sync(); }));
  r.on(RoomEvent.Disconnected, (reason) => { if (room === r) { reset(); if (reason !== DisconnectReason.CLIENT_INITIATED) toast('Голосове зʼєднання втрачено'); } });
}
function reset() { room = null; document.querySelectorAll('audio[data-voice]').forEach((el) => el.remove()); set({ status: 'idle', channel: null, people: [] }); }

const denied = (e: unknown) => e instanceof DOMException && e.name === 'NotAllowedError';

export const voice = {
  async join(channel: { id: string; name: string }) {
    if (get().channel?.id === channel.id) return;
    const turn = ++attempt;
    const old = room; reset(); await old?.disconnect();
    if (turn !== attempt) return;
    set({ status: 'connecting', channel });
    const r = new Room({ adaptiveStream: true, dynacast: true });
    try {
      const ticket = await api<{ url: string; token: string }>('POST', `/voice/${channel.id}/token`);
      if (turn !== attempt) return;
      room = r; listen(r);
      await r.connect(ticket.url, ticket.token);
      if (turn !== attempt) { await r.disconnect(); return; }
      set({ status: 'connected' }); sync();
      void r.startAudio().catch(() => toast('Браузер заблокував звук: натисни будь-де на сторінці'));
    } catch (e) {
      void r.disconnect();
      if (turn !== attempt) return;
      reset();
      if (e instanceof ApiError && e.code === 'livekit_not_configured') { set({ configured: false }); toast('Голос ще не налаштовано: потрібні ключі LiveKit'); }
      else toast(e instanceof ApiError ? e.message : 'Не вдалося підключитися до голосового сервера');
      return;
    }
    try { await r.localParticipant.setMicrophoneEnabled(true); }
    catch (e) { toast(denied(e) ? 'Мікрофон заборонено в браузері. Ти чуєш інших, але вони тебе ні' : 'Мікрофон не знайдено. Ти чуєш інших, але вони тебе ні'); }
  },
  async leave() { attempt++; const r = room; reset(); await r?.disconnect(); },
  async toggleMic() {
    if (!room) return toast('Спершу зайди в голосовий канал');
    if (get().deaf) { micBeforeDeaf = false; voice.toggleDeaf(); }
    try { await room.localParticipant.setMicrophoneEnabled(!room.localParticipant.isMicrophoneEnabled); sync(); }
    catch { toast('Немає доступу до мікрофона'); }
  },
  toggleDeaf() {
    if (!room) return toast('Спершу зайди в голосовий канал');
    const deaf = !get().deaf;
    set({ deaf });
    // хто не чує інших, того теж не чути; після повернення звуку мікрофон стає таким, як був
    if (deaf) micBeforeDeaf = room.localParticipant.isMicrophoneEnabled;
    if (micBeforeDeaf) void room.localParticipant.setMicrophoneEnabled(!deaf).then(sync, () => toast('Немає доступу до мікрофона'));
    document.querySelectorAll<HTMLAudioElement>('audio[data-voice]').forEach((el) => { el.muted = deaf; });
  },
  async toggleCamera() {
    if (!room) return;
    try { await room.localParticipant.setCameraEnabled(!room.localParticipant.isCameraEnabled); sync(); }
    catch { toast('Немає доступу до камери'); }
  },
  /** Викликати прямо з кліку: браузер показує вибір екрана лише після дії користувача. */
  async startShare({ height, fps, audio }: ShareOptions): Promise<boolean> {
    if (!room) return false;
    const base = height === 1080 ? ScreenSharePresets.h1080fps30 : ScreenSharePresets.h720fps30;
    try {
      await room.localParticipant.setScreenShareEnabled(true,
        { audio, resolution: { width: base.width, height: base.height, frameRate: fps }, contentHint: fps === 60 ? 'motion' : 'detail' },
        { screenShareEncoding: { maxFramerate: fps, maxBitrate: (height === 1080 ? 5_000_000 : 2_500_000) * (fps === 60 ? 1.6 : 1) } });
      sync(); return true;
    } catch (e) { toast(denied(e) ? 'Показ екрана скасовано' : 'Не вдалося почати показ екрана'); return false; }
  },
  async stopShare() { await room?.localParticipant.setScreenShareEnabled(false); sync(); },
  /** Хто зараз у каналах, до яких ми не підключені. */
  async poll() {
    try {
      const { configured, rooms } = await api<{ configured: boolean; rooms: VoiceState['occupancy'] }>('GET', '/voice/rooms');
      set({ configured, occupancy: rooms }); pollFailed = false;
    } catch { set({ occupancy: {} }); if (!pollFailed) { pollFailed = true; toast('Немає звʼязку з голосовим сервісом'); } }
  },
};
onSessionEnd(() => void voice.leave());
