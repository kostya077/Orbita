import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ rooms: [] as any[], connect: async () => {} }));
vi.mock('livekit-client', async (orig) => {
  const real = await orig<typeof import('livekit-client')>();
  class Room {
    handlers = new Map<string, ((...a: any[]) => void)[]>(); remoteParticipants = new Map(); disconnected = false;
    localParticipant = {
      identity: 'me', name: 'Comet', isLocal: true, isSpeaking: false, isMicrophoneEnabled: false, connectionQuality: 'good',
      getTrackPublication: () => undefined,
      setMicrophoneEnabled: vi.fn(async (v: boolean) => { this.localParticipant.isMicrophoneEnabled = v; }),
      setScreenShareEnabled: vi.fn(async () => {}),
    };
    constructor() { h.rooms.push(this); }
    on(e: string, f: any) { this.handlers.set(e, [...(this.handlers.get(e) ?? []), f]); return this; }
    emit(e: string, ...a: any[]) { this.handlers.get(e)?.forEach((f) => f(...a)); }
    connect = vi.fn(() => h.connect()); startAudio = async () => {};
    disconnect = async () => { this.disconnected = true; };
  }
  return { ...real, Room };
});
vi.stubGlobal('localStorage', { getItem: () => null, setItem() {}, removeItem() {} });
vi.stubGlobal('document', { querySelectorAll: () => [], body: { append() {} } });
const { useVoice, voice } = await import('./voice');
const { useApp } = await import('./store');
const reply = (body: object, ok = true) => vi.stubGlobal('fetch', vi.fn(async () => ({ ok, status: ok ? 200 : 503, json: async () => body })));
const A = { id: 'v1', name: 'A' }, B = { id: 'v2', name: 'B' };

beforeEach(async () => { await voice.leave(); h.rooms.length = 0; h.connect = async () => {}; useVoice.setState({ deaf: false, configured: null }); useApp.setState({ toast: '' }); reply({ url: 'wss://x', token: 't' }); });

describe('voice', () => {
  it('підключається і вмикає мікрофон', async () => {
    await voice.join(A);
    expect(useVoice.getState()).toMatchObject({ status: 'connected', channel: A });
    expect(h.rooms[0].localParticipant.setMicrophoneEnabled).toHaveBeenCalledWith(true);
  });
  it('без ключів пояснює причину і не лишається «підключеним»', async () => {
    reply({ code: 'livekit_not_configured' }, false);
    await voice.join(A);
    expect(useVoice.getState()).toMatchObject({ status: 'idle', channel: null, configured: false });
    expect(useApp.getState().toast).toContain('ключі LiveKit');
  });
  it('швидка зміна каналу лишає тільки останній', async () => {
    let release = () => {}; h.connect = () => new Promise<void>((r) => { release = r; });
    const first = voice.join(A); await vi.waitFor(() => expect(h.rooms[0]?.connect).toHaveBeenCalled());
    h.connect = async () => {};
    await voice.join(B); release(); await first;
    expect(useVoice.getState()).toMatchObject({ status: 'connected', channel: B });
    expect(h.rooms[0].disconnected).toBe(true); expect(h.rooms[1].disconnected).toBe(false);
  });
  it('передає вибрану якість екрана', async () => {
    await voice.join(A);
    expect(await voice.startShare({ height: 720, fps: 60, audio: false })).toBe(true);
    const [on, capture, publish] = h.rooms[0].localParticipant.setScreenShareEnabled.mock.calls[0];
    expect(on).toBe(true); expect(capture).toMatchObject({ audio: false, resolution: { height: 720, frameRate: 60 } }); expect(publish.screenShareEncoding.maxFramerate).toBe(60);
  });
  it('скасований вибір екрана не є помилкою зʼєднання', async () => {
    await voice.join(A);
    h.rooms[0].localParticipant.setScreenShareEnabled.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'));
    expect(await voice.startShare({ height: 1080, fps: 30, audio: true })).toBe(false);
    expect(useVoice.getState().status).toBe('connected');
  });
  it('вимкнений звук вимикає й мікрофон, а потім повертає його', async () => {
    await voice.join(A); const p = h.rooms[0].localParticipant;
    voice.toggleDeaf(); expect(p.isMicrophoneEnabled).toBe(false);
    voice.toggleDeaf(); expect(p.isMicrophoneEnabled).toBe(true);
  });
  it('обрив звʼязку повертає в початковий стан', async () => {
    await voice.join(A); h.rooms[0].emit('disconnected');
    expect(useVoice.getState()).toMatchObject({ status: 'idle', channel: null, people: [] });
  });
});
