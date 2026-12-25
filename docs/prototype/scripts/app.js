/* Стан, дії та рендер. */
(() => {
  const KEY = 'orbita-demo-v1';
  const $ = s => document.querySelector(s);
  const clone = v => JSON.parse(JSON.stringify(v));
  const SETTINGS = ['profile', 'look', 'server-settings'];
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* пошкоджені або недоступні дані: беремо демо */ }
  const S = {
    servers: saved.servers || clone(Demo.servers), messages: saved.messages || clone(Demo.messages),
    profile: saved.profile || clone(Demo.profile), look: saved.look || clone(Demo.look),
    view: 'main', server: 'nebula', chan: 'c3', voice: 'v2', mic: false, deaf: false, share: null,
    fold: {}, modal: null, draft: null, query: '', text: '', nav: false
  };
  if (!S.servers.some(s => s.id === S.server)) { S.server = S.servers[0].id; S.voice = null; }

  const server = () => S.servers.find(s => s.id === S.server);
  const voiceChan = () => S.servers.flatMap(s => s.channels).find(c => c.id === S.voice);
  const firstText = s => (s.channels.find(c => c.type !== 'voice') || {}).id;
  if (!server().channels.some(c => c.id === S.chan)) S.chan = firstText(server());
  const source = () => S.view === 'profile' ? S.profile : S.view === 'look' ? S.look : server();
  const dirty = () => !!S.draft && JSON.stringify(S.draft) !== JSON.stringify(source());

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify({ servers: S.servers, messages: S.messages, profile: S.profile, look: S.look })); }
    catch { toast('Не вдалося зберегти в браузері: замало місця'); }
  }
  let timer;
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => el.classList.remove('show'), 2800); }

  function applyLook() {
    const l = S.view === 'look' ? S.draft : S.look, r = document.documentElement;
    r.dataset.theme = l.theme;
    r.style.setProperty('--accent', l.accent);
    const [R, G, B] = [1, 3, 5].map(i => parseInt(l.accent.slice(i, i + 2), 16));
    r.style.setProperty('--accent-ink', R * .299 + G * .587 + B * .114 > 135 ? '#06231f' : '#ffffff');
    r.style.setProperty('--chat-size', l.size + 'px');
    r.style.setProperty('--name-mix', l.theme === 'light' ? '55%' : '100%');
  }

  const focusKey = el => !el || el === document.body ? null : el.id ? '#' + CSS.escape(el.id) : el.dataset.act ? `[data-act="${el.dataset.act}"]` + (el.dataset.id !== undefined ? `[data-id="${CSS.escape(el.dataset.id)}"]` : '') : null;
  let lastChat = '', lastView = '';
  function render() {
    applyLook();
    const active = document.activeElement, key = focusKey(active);
    let sel = null; try { sel = active.selectionStart; } catch { /* не текстове поле */ }
    const keep = {}; document.querySelectorAll('[data-keep]').forEach(e => { keep[e.dataset.keep] = e.scrollTop; });
    const old = $('.msgs'), stick = old && old.scrollHeight - old.scrollTop - old.clientHeight < 40;
    const srv = server(), ch = srv.channels.find(c => c.id === S.chan);
    $('#app').innerHTML = (SETTINGS.includes(S.view) ? Views.settings(S, srv, dirty()) : Views.app(S, srv, ch, voiceChan())) + Views.modal(S);
    if (lastView === S.view) document.querySelectorAll('[data-keep]').forEach(e => { e.scrollTop = keep[e.dataset.keep] || 0; });
    const msgs = $('.msgs'), chatKey = S.view + S.chan + (S.messages[S.chan] || []).length;
    if (msgs && (stick || chatKey !== lastChat)) msgs.scrollTop = msgs.scrollHeight;
    if (msgs && S.look.wall !== 'none') wallpaper(msgs);
    lastChat = chatKey; lastView = S.view;
    const video = $('#share'); if (video) video.srcObject = S.share;
    const scope = S.modal ? $('.veil') : document;
    const target = key && scope.querySelector(key);
    if (target) { target.focus({ preventScroll: true }); if (sel !== null) try { target.setSelectionRange(sel, sel); } catch { /* number/range */ } }
    else if (S.modal) (scope.querySelector('#m-name') || scope.querySelector('button')).focus();
  }
  function wallpaper(el) {
    const w = S.look.wall, veil = 'linear-gradient(color-mix(in srgb, var(--main) 78%, transparent), color-mix(in srgb, var(--main) 78%, transparent))';
    let url = w;
    if (!w.startsWith('data:')) {
      const box = document.createElement('div'); box.innerHTML = Art.banner(w);
      const svg = box.firstChild; svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', 1280); svg.setAttribute('height', 496);
      url = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    }
    el.style.background = `${veil}, url("${url}") center / cover`;
  }
  function soft() { // оновлення під час набору тексту, без перемальовування полів
    applyLook();
    $('#prev').innerHTML = Views.preview(S, S.draft);
    $('#save').classList.toggle('idle', !dirty());
  }

  function open(view) { S.view = view; S.draft = clone(source()); S.nav = false; }
  function stopShare() { if (S.share) S.share.getTracks().forEach(t => t.stop()); S.share = null; }
  const box = () => S.modal || S.draft;

  const A = {
    home() { S.view = 'main'; S.nav = false; },
    nav() { S.nav = !S.nav; },
    server(id) { S.server = id; S.chan = firstText(server()); S.view = 'main'; S.text = ''; S.query = ''; },
    chan(id) {
      const c = server().channels.find(x => x.id === id);
      if (c.type === 'voice') { if (S.voice === id) S.view = 'voice'; else { stopShare(); S.voice = id; S.view = 'main'; } }
      else { S.chan = id; S.view = 'main'; S.text = ''; delete c.unread; persist(); }
      S.nav = false;
    },
    fold(k) { S.fold[k] = !S.fold[k]; },
    mic() { if (S.deaf) { S.deaf = false; S.mic = true; } else S.mic = !S.mic; },
    deaf() { S.deaf = !S.deaf; },
    camera() { toast('Камера запрацює після підключення LiveKit'); return false; },
    share() {
      if (S.share) { stopShare(); return; }
      if (!navigator.mediaDevices?.getDisplayMedia) { toast('Цей браузер не підтримує показ екрана'); return false; }
      navigator.mediaDevices.getDisplayMedia({ video: true }).then(st => {
        if (!S.voice) { st.getTracks().forEach(t => t.stop()); return; }
        S.share = st; S.view = 'voice'; S.draft = null; st.getVideoTracks()[0].onended = () => { S.share = null; render(); }; render();
      }).catch(() => toast('Показ екрана скасовано'));
      return false;
    },
    leave() { stopShare(); S.voice = null; S.view = 'main'; },
    'voice-full'() { S.view = 'voice'; S.nav = false; },
    'voice-close'() { S.view = 'main'; },
    invite() { toast('Запрошення запрацюють після підключення сервера'); return false; },
    soon(t) { toast(t + ': ще не реалізовано'); return false; },
    emoji() { S.text += '🚀'; },
    react(id) {
      const [mid, i] = id.split(':'), r = S.messages[S.chan].find(m => m.id === mid).reacts[i];
      r[2] = r[2] ? 0 : 1; r[1] += r[2] ? 1 : -1; persist();
    },
    'new-channel'(k) { S.modal = { kind: 'channel', type: k === 'voice' ? 'voice' : 'text', name: '', limit: 12, q: 'Висока', locked: false }; },
    'new-server'() { S.modal = { kind: 'server', name: '', about: '', icon: 'mars', banner: 'mars' }; },
    type(k) { S.modal.type = k; }, private() { S.modal.locked = !S.modal.locked; }, pick(k) { S.modal.icon = k; },
    close() { S.modal = null; },
    profile() { open('profile'); }, look() { open('look'); }, 'server-settings'() { open('server-settings'); },
    exit() { S.view = 'main'; S.draft = null; },
    banner(k) { if (S.view === 'look' && !S.modal) S.draft.wall = S.draft.wall === k ? 'none' : k; else box().banner = k; },
    color(c) { S.draft[S.view === 'look' ? 'accent' : 'color'] = c; },
    theme(t) { S.draft.theme = t; }, compact() { S.draft.compact = !S.draft.compact; }, anim() { S.draft.anim = !S.draft.anim; },
    'photo-clear'() { if (S.view === 'profile') S.draft.avatar = ''; else S.draft.icon = 'galaxy'; },
    'role-add'() { S.draft.roles.push({ name: 'Нова роль', color: ['#45a8ff', '#ff6ba8', '#ff7a59', '#35d07f'][S.draft.roles.length % 4], n: 0 }); },
    'role-del'(i) { S.draft.roles.splice(i, 1); },
    reset() { S.draft = clone(source()); },
    save() {
      if (S.view !== 'look' && !S.draft.name.trim()) { toast('Назва не може бути порожньою'); return false; }
      Object.assign(source(), clone(S.draft)); persist(); toast('Зміни збережено');
    },
    delete() { if (S.servers.length < 2) { toast('Не можна видалити останній сервер'); return false; } S.modal = { kind: 'delete', name: server().name }; },
    'delete-yes'() {
      const s = server();
      if (s.channels.some(c => c.id === S.voice)) { stopShare(); S.voice = null; }
      s.channels.forEach(c => delete S.messages[c.id]);
      S.servers = S.servers.filter(x => x !== s); S.modal = null; S.draft = null; A.server(S.servers[0].id); persist();
    }
  };

  document.addEventListener('click', e => {
    if (e.target.matches('[data-veil]')) { S.modal = null; return render(); }
    const b = e.target.closest('[data-act]');
    if (b && A[b.dataset.act](b.dataset.id) !== false) render();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (S.modal) S.modal = null; else if (S.nav) S.nav = false; else if (S.view !== 'main') A.exit(); else return;
      render();
    } else if (e.key === 'Tab' && S.modal) {
      const f = [...document.querySelectorAll('.veil button, .veil input, .veil select')], a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });
  document.addEventListener('input', e => {
    const k = e.target.dataset.bind, v = e.target.value;
    if (!k) return;
    if (k === 'text') S.text = v;
    else if (k === 'query') { S.query = v; const p = $('#people'); if (p) p.innerHTML = Views.people(S); }
    else if (k.startsWith('m-')) { S.modal[k.slice(2)] = v; if (k === 'm-name' && $('#m-title')) $('#m-title').textContent = v || 'Назва сервера'; }
    else if (k === 'hex') { if (/^#[0-9a-f]{6}$/i.test(v)) { A.color(v.toLowerCase()); render(); } }
    else if (k.startsWith('role-')) { S.draft.roles[k.slice(5)].name = v; soft(); }
    else if (k === 'd-size') { S.draft.size = +v; $('#sizeval').textContent = v + ' px'; soft(); }
    else { S.draft[k.slice(2)] = v; soft(); }
  });
  document.addEventListener('change', e => {
    const kind = e.target.dataset.file, f = e.target.files && e.target.files[0];
    if (!kind || !f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return toast('Потрібен файл PNG, JPG або WebP');
    if (f.size > 1048576) return toast('Файл завеликий: максимум 1 МБ');
    const target = box(), view = S.view, inModal = !!S.modal, r = new FileReader();
    r.onload = () => {
      if (target !== box()) return;
      if (kind === 'photo') target[view === 'profile' ? 'avatar' : 'icon'] = r.result;
      else target[view === 'look' && !inModal ? 'wall' : 'banner'] = r.result;
      render();
    };
    r.onerror = () => toast('Не вдалося прочитати файл');
    r.readAsDataURL(f);
  });
  document.addEventListener('submit', e => {
    e.preventDefault();
    const id = Date.now().toString(36), m = S.modal;
    if (e.target.dataset.form === 'send') {
      const text = S.text.trim(); if (!text) return;
      (S.messages[S.chan] ||= []).push({ id, by: 'comet', at: new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }), text });
      S.text = '';
    } else {
      const name = m.name.trim();
      if (!name) { m.err = 'Введіть назву'; return render(); }
      if (m.kind === 'channel') {
        const c = { id: 'c' + id, type: m.type, name: m.type === 'voice' ? name : name.toLowerCase().replace(/\s+/g, '-'), locked: m.locked };
        if (m.type === 'voice') Object.assign(c, { members: [], limit: Math.min(99, Math.max(2, +m.limit || 12)), quality: m.q });
        server().channels.push(c); if (m.type !== 'voice') { S.chan = c.id; S.view = 'main'; }
      } else {
        S.servers.push({ id: 's' + id, name, about: '', icon: m.icon, banner: m.banner, online: 1, total: 1, roles: [], channels: [{ id: 't' + id, type: 'text', name: 'загальний' }, { id: 'v' + id, type: 'voice', name: 'Голосовий', members: [] }] });
        A.server('s' + id);
      }
      S.modal = null;
    }
    persist(); render();
  });

  const start = { profile: A.profile, look: A.look, server: A['server-settings'], voice: A['voice-full'], channel: () => A['new-channel']('voice'), newserver: A['new-server'] }[location.hash.slice(1)];
  if (start) start();
  render();
})();
