/* Чисті функції: стан -> HTML. Увесь текст користувача проходить через esc(). */
(() => {
  const { icon, planet, banner, face, scene, shareSample, themeThumb, esc } = Art;
  const BANNERS = { nebula: 'Туманність', mars: 'Марс', aurora: 'Сяйво', orbits: 'Орбіти' };
  const COLORS = { '#3fe0c5': 'Бірюзовий', '#45a8ff': 'Блакитний', '#9b7dff': 'Фіолетовий', '#ff6ba8': 'Рожевий', '#ff7a59': 'Кораловий', '#f5b642': 'Жовтий', '#35d07f': 'Зелений' };
  const num = n => Number(n).toLocaleString('uk-UA');
  const act = (a, id) => `data-act="${a}"${id === undefined ? '' : ` data-id="${esc(id)}"`}`;
  const ib = (a, ic, label, cls = '', id) => `<button class="icon ${cls}" ${act(a, id)} aria-label="${label}" title="${label}">${icon(ic)}</button>`;
  const person = (S, id) => id === 'comet' ? { ...Demo.users.comet, name: S.profile.name, note: S.profile.status, color: S.profile.color, avatar: S.profile.avatar } : Demo.users[id];
  const pic = (id, src) => src ? `<img src="${esc(src)}" alt="">` : face(id);
  const av = (S, id, size, dot, over) => { const u = over || person(S, id); return `<span class="av" style="width:${size}px;height:${size}px">${pic(id, u.avatar)}${dot ? `<i class="${u.status || ''}"></i>` : ''}</span>`; };
  const srvIcon = (s, size) => /^data:image\//.test(s.icon) ? `<img src="${esc(s.icon)}" width="${size}" height="${size}" style="border-radius:50%;object-fit:cover" alt="">` : planet(s.icon, size);
  const chIcon = c => c.locked ? 'lock' : { text: 'hash', news: 'mega', voice: 'volume', forum: 'forum' }[c.type];
  const talks = (S, id) => id === 'comet' ? false : !!Demo.users[id].talk;
  const muted = (S, id) => id === 'comet' && (!S.mic || S.deaf);

  const rail = S => `<nav class="rail" aria-label="Сервери">
    <button class="srv" ${act('home')} aria-label="Orbita: головна" title="Orbita">${planet('saturn', 46)}</button><hr>
    ${S.servers.map(s => `<button class="srv ${s.id === S.server ? 'active' : ''}" ${act('server', s.id)} aria-label="${esc(s.name)}" title="${esc(s.name)}" ${s.id === S.server ? 'aria-current="true"' : ''}>${srvIcon(s, 40)}</button>`).join('')}
    <button class="srv add" ${act('new-server')} aria-label="Створити сервер" title="Створити сервер">${icon('plus')}</button>
    <button class="srv add alt" ${act('soon', 'Огляд спільнот')} aria-label="Огляд спільнот" title="Огляд спільнот">${icon('compass')}</button></nav>`;

  function side(S, srv) {
    const cat = (key, title, list) => `<div class="cat"><button ${act('fold', key)} aria-expanded="${!S.fold[key]}"><span style="transform:rotate(${S.fold[key] ? -90 : 0}deg)">${icon('down', 12)}</span>${title}</button>${ib('new-channel', 'plus', 'Створити канал', '', key)}</div>` +
      (S.fold[key] ? '' : list.map(c => {
        const here = S.voice === c.id;
        const mem = c.type === 'voice' ? [...c.members, ...(here ? ['comet'] : [])] : [];
        return `<button class="chan ${c.id === S.chan || here ? 'active' : ''} ${c.unread ? 'unread' : ''}" ${act('chan', c.id)}>${icon(chIcon(c), 16)}<span class="grow cut">${esc(c.name)}</span>${c.unread ? `<span class="badge">${c.unread}</span>` : ''}</button>` +
          mem.map(m => `<div class="vm ${talks(S, m) ? 'talk' : ''}">${av(S, m, 22)}<span class="grow cut">${esc(person(S, m).name)}</span>${icon(muted(S, m) ? 'micoff' : 'mic', 14)}</div>`).join('');
      }).join(''));
    const vc = S.voice && S.servers.flatMap(s => s.channels).find(c => c.id === S.voice);
    return `<aside class="side"><button class="side-banner" ${act('server-settings')} aria-label="Налаштування сервера ${esc(srv.name)}">${banner(srv.banner)}<span class="grow"><b class="cut">${esc(srv.name)}</b><small>${num(srv.online)} онлайн · ${num(srv.total)} учасн.</small></span><span>${icon('down', 16)}</span></button>
      <div class="invite"><button class="btn soft wide" ${act('invite')}>${icon('addu', 16)}Запросити друзів</button></div>
      <div class="chans scroll" data-keep="chans">${cat('text', 'Текстові канали', srv.channels.filter(c => c.type !== 'voice'))}${cat('voice', 'Голосові канали', srv.channels.filter(c => c.type === 'voice'))}</div>
      <div class="dock">${vc ? `<div class="vstat"><button class="grow" style="text-align:left" ${act('voice-full')}><b>Голос підключено</b><span class="small muted cut" style="display:block">${esc(vc.name)}</span></button>${ib('camera', 'cam', 'Камера')}${ib('share', 'screen', S.share ? 'Зупинити показ екрана' : 'Показати екран', S.share ? 'on' : '')}${ib('leave', 'phone', 'Відключитися', 'danger')}</div>` : ''}
      <div class="me"><button class="who grow" ${act('profile')} aria-label="Профіль">${av(S, 'comet', 36, 1)}<span class="grow"><b class="cut" style="display:block;font-size:13px">${esc(S.profile.name)}</b><span class="small muted">У мережі</span></span></button>${ib('mic', S.mic && !S.deaf ? 'mic' : 'micoff', S.mic ? 'Вимкнути мікрофон' : 'Увімкнути мікрофон', S.mic && !S.deaf ? '' : 'off')}${ib('deaf', S.deaf ? 'headoff' : 'head', S.deaf ? 'Увімкнути звук' : 'Вимкнути звук', S.deaf ? 'off' : '')}${ib('look', 'gear', 'Налаштування')}</div></div></aside>`;
  }

  const SPOTS = [[24.9, 8], [54, 8], [3.5, 40], [75.4, 40], [54, 71], [24.9, 71]];
  const ORDER = ['alex', 'luna', 'orion', 'vesper', 'nika', 'comet'];
  function voiceScene(S, vc) {
    const list = [...vc.members, 'comet'];
    const spots = Object.fromEntries(ORDER.filter(m => list.includes(m)).map(m => [m, SPOTS[ORDER.indexOf(m)]]));
    return `<div class="scene ${S.look.anim ? 'anim' : ''}">${scene(S.look.anim)}${Object.entries(spots).map(([m, p]) => `<div class="pcard ${talks(S, m) ? 'talk' : ''}" style="left:min(${p[0]}%, calc(100% - var(--pc-w, 176px) - 10px));top:${p[1]}%">${av(S, m, 42, 1)}<div class="grow"><b class="cut">${esc(person(S, m).name)}</b><span class="st"><span class="${muted(S, m) ? 'no' : 'ok'}">${icon(muted(S, m) ? 'micoff' : 'mic', 14)}</span>${icon(m === 'comet' && S.deaf ? 'headoff' : 'head', 14)}</span></div></div>`).join('')}</div>`;
  }

  const message = (S, m, live = true, over) => { const u = over || person(S, m.by); return `<article class="msg">${av(S, m.by, 38, 0, over)}<div class="grow"><span class="nm" style="color:color-mix(in srgb, ${esc(u.color)} var(--name-mix, 100%), #000)">${esc(u.name)}</span><time>${esc(m.at)}</time><p>${esc(m.text)}</p>${m.card ? `<div class="link"><span class="thumb">${banner('orbits')}</span><span class="grow"><b class="cut" style="display:block">${esc(m.card.title)}</b><span class="small muted">${esc(m.card.text)}</span></span></div>` : ''}${m.reacts ? `<div class="reacts">${m.reacts.map((r, i) => live ? `<button class="react ${r[2] ? 'on' : ''}" ${act('react', m.id + ':' + i)} aria-pressed="${!!r[2]}">${r[0]} ${r[1]}</button>` : `<span class="react ${r[2] ? 'on' : ''}" style="display:inline-flex;align-items:center">${r[0]} ${r[1]}</span>`).join('')}</div>` : ''}</div></article>`; };

  function chat(S, ch) {
    const list = S.messages[ch.id] || [];
    return `<div class="head line"><button class="icon burger" ${act('nav')} aria-label="Канали">${icon('menu')}</button>${icon(chIcon(ch))}<b class="cut">${esc(ch.name)}</b><span class="grow cut small muted">${esc(ch.topic || '')}</span>${ib('soon', 'bell', 'Сповіщення каналу', '', 'Сповіщення')}${ib('soon', 'pin', 'Закріплені', '', 'Закріплені повідомлення')}${ib('soon', 'search', 'Пошук у каналі', '', 'Пошук повідомлень')}</div>
      <div class="msgs scroll ${S.look.compact ? 'compact' : ''}" data-keep="msgs" style="position:relative">${list.length ? list.map(m => message(S, m)).join('') : `<div class="empty"><b>Тут поки тихо</b><p>Напишіть перше повідомлення в «${esc(ch.name)}».</p></div>`}</div>
      <form class="composer" data-form="send">${ib('soon', 'plus', 'Додати', '', 'Додавання вкладень').replace('<button', '<button type="button"')}<input id="msg" data-bind="text" autocomplete="off" maxlength="2000" aria-label="Повідомлення" placeholder="Написати в «${esc(ch.name)}»" value="${esc(S.text)}">${ib('soon', 'clip', 'Вкласти файл', '', 'Вкладення файлів').replace('<button', '<button type="button"')}${ib('emoji', 'smile', 'Додати емодзі').replace('<button', '<button type="button"')}<button class="icon on" aria-label="Надіслати" title="Надіслати">${icon('send')}</button></form>`;
  }

  function people(S) {
    const q = S.query.trim().toLowerCase();
    const groups = Demo.groups.map(([t, ids]) => [t, ids.filter(i => person(S, i).name.toLowerCase().includes(q))]).filter(g => g[1].length);
    return groups.map(([t, ids]) => `<p class="lab">${t} · ${ids.length}</p>${ids.map(i => { const u = person(S, i); return `<div class="mem">${av(S, i, 36, 1)}<div class="grow"><b class="cut">${esc(u.name)}</b><span class="small muted cut" style="display:block">${esc(u.note)}</span></div></div>`; }).join('')}`).join('') || '<p class="lab">Нікого не знайдено</p>';
  }
  const right = (S, srv) => `<aside class="right scroll" data-keep="right"><label class="search">${icon('search', 16)}<input id="q" data-bind="query" placeholder="Пошук учасників" aria-label="Пошук учасників" value="${esc(S.query)}"></label>
    ${srv.id === 'nebula' ? `<p class="lab">Найближчі події</p>${[['mars', 'Турнір Stellar Drift', 'Сьогодні, 20:30'], ['aurora', 'Спільний перегляд', 'Субота, 21:00']].map(e => `<button class="event" ${act('soon', 'Події')}><span class="thumb">${banner(e[0])}</span><span class="grow"><b class="cut">${e[1]}</b><span class="small muted">${e[2]}</span></span></button>`).join('')}<div id="people">${people(S)}</div>` : `<p class="lab">Учасники · 1</p><div class="mem">${av(S, 'comet', 36, 1)}<div class="grow"><b>${esc(S.profile.name)}</b><span class="small muted">Власник</span></div></div>`}</aside>`;

  const vhead = (S, vc, full) => `<div class="head"><button class="icon burger" ${act('nav')} aria-label="Канали">${icon('menu')}</button>${icon('volume')}<b class="cut">${esc(vc.name)}</b><span class="grow small muted">${vc.members.length + 1} / ${vc.limit || 12}</span><span class="pill">${icon('volume', 14)}Просторовий звук</span>${ib('invite', 'addu', 'Запросити')}${full ? ib('voice-close', 'forum', 'Повернутися до чату') : ib('voice-full', 'full', 'На весь екран')}</div>`;

  function app(S, srv, ch, vc) {
    const inView = vc && srv.channels.includes(vc);
    if (S.view === 'voice' && vc) {
      const list = ORDER.slice().sort((a, b) => ['luna', 'nika', 'vesper', 'orion', 'alex', 'comet'].indexOf(a) - ['luna', 'nika', 'vesper', 'orion', 'alex', 'comet'].indexOf(b)).filter(m => m === 'comet' || vc.members.includes(m));
      const other = vc.members.includes('orion');
      const stage = S.share ? `<video id="share" autoplay muted playsinline></video><span class="by">${av(S, 'comet', 24)}Ви показуєте екран</span>` : other ? `${shareSample()}<span class="by">${av(S, 'orion', 24)}Orion показує екран · зразок</span>` : `<div style="height:100%;display:grid;place-content:center;justify-items:center;gap:14px;color:#b3bacb">${icon('screen', 40)}<span>Ніхто не показує екран</span><button class="btn primary" ${act('share')}>Показати екран</button></div>`;
      return `<div class="shell voice ${S.nav ? 'nav-open' : ''}">${S.nav ? `<div class="navveil" ${act('nav')}></div>` : ''}${rail(S)}${side(S, srv)}<main class="main">${vhead(S, vc, 1)}<div class="stage">${stage}</div>
        <div class="tiles">${list.map(m => `<div class="tile ${talks(S, m) ? 'talk' : ''}" style="background:${Demo.users[m].tile}">${av(S, m, 60)}<span class="nm"><span style="color:${muted(S, m) ? 'var(--red)' : talks(S, m) ? 'var(--accent)' : '#97a0b5'}">${icon(muted(S, m) ? 'micoff' : 'mic', 13)}</span>${esc(person(S, m).name)}</span></div>`).join('')}</div>
        <div class="ctrl">${ib('mic', S.mic && !S.deaf ? 'mic' : 'micoff', S.mic ? 'Вимкнути мікрофон' : 'Увімкнути мікрофон', S.mic && !S.deaf ? '' : 'danger')}${ib('deaf', S.deaf ? 'headoff' : 'head', S.deaf ? 'Увімкнути звук' : 'Вимкнути звук', S.deaf ? 'danger' : '')}${ib('camera', 'cam', 'Камера')}${ib('share', 'screen', S.share ? 'Зупинити показ екрана' : 'Показати екран', S.share ? 'on' : '')}${ib('voice-close', 'forum', 'Чат')}${ib('look', 'gear', 'Налаштування')}<button class="btn leave" ${act('leave')}>${icon('phone', 16)}Вийти</button></div></main></div>`;
    }
    return `<div class="shell ${S.nav ? 'nav-open' : ''}">${S.nav ? `<div class="navveil" ${act('nav')}></div>` : ''}${rail(S)}${side(S, srv)}<main class="main">${inView ? vhead(S, vc) + voiceScene(S, vc) : ''}${ch ? chat(S, ch) : '<div class="empty">На цьому сервері немає текстових каналів</div>'}</main>${right(S, srv)}</div>`;
  }

  /* Модальні вікна */
  const TYPES = { text: ['hash', 'Текстовий', 'Повідомлення, файли, реакції та гілки'], voice: ['volume', 'Голосовий', 'Розмови, відео й показ екрана'], forum: ['forum', 'Форум', 'Теми з окремими обговореннями'] };
  const field = (id, label, value, extra = '') => `<label class="field"><span>${label}</span><input id="${id}" data-bind="${id}" value="${esc(value)}" ${extra}></label>`;
  const sw = (a, on, label) => `<button type="button" class="switch" role="switch" aria-checked="${!!on}" aria-label="${label}" ${act(a)}></button>`;
  const mhead = (t, p) => `<header><div><h2 id="mt">${t}</h2><p class="small muted">${p}</p></div><button type="button" class="icon" ${act('close')} aria-label="Закрити">${icon('x')}</button></header>`;
  const pickBanner = (sel, up, upText = "Свій банер") => `<div class="banners">${Object.entries(BANNERS).map(([k, t]) => `<button type="button" class="bn ${sel === k ? 'on' : ''}" ${act('banner', k)} aria-label="${t}" aria-pressed="${sel === k}">${banner(k)}</button>`).join('')}${up ? `<label class="bn up">${icon("up")}${upText}<input class="file" type="file" accept="image/png,image/jpeg,image/webp" data-file="banner"></label>` : ''}</div>`;

  function modal(S) {
    const m = S.modal;
    if (!m) return '';
    const err = m.err ? `<p class="err" style="color:var(--red);font-size:12px;margin-top:6px" role="alert">${esc(m.err)}</p>` : '';
    let body;
    if (m.kind === 'channel') body = `<form class="modal" role="dialog" aria-modal="true" aria-labelledby="mt" data-form="channel">${mhead('Новий канал', 'Виберіть тип і налаштуйте канал')}
      ${Object.entries(TYPES).map(([k, t]) => `<button type="button" class="opt ${m.type === k ? 'on' : ''}" ${act('type', k)} aria-pressed="${m.type === k}">${icon(t[0], 20)}<span class="grow"><b>${t[1]}</b><span class="small muted">${t[2]}</span></span><span class="radio">${m.type === k ? icon('check', 13) : ''}</span></button>`).join('')}
      ${field('m-name', 'Назва каналу', m.name, 'maxlength="40" autocomplete="off"')}${err}
      ${m.type === 'voice' ? `<div class="two">${field('m-limit', 'Ліміт учасників', m.limit, 'type="number" min="2" max="99"')}<label class="field"><span>Якість звуку</span><select id="m-q" data-bind="m-q">${['Стандартна', 'Висока', 'Студійна'].map(q => `<option ${m.q === q ? 'selected' : ''}>${q}</option>`).join('')}</select></label></div>` : ''}
      <div class="tg">${icon('lock')}<span class="grow"><b>Приватний канал</b><br><span class="small muted">Доступний лише вибраним ролям</span></span>${sw('private', m.locked, 'Приватний канал')}</div>
      <footer><button type="button" class="btn ghost" ${act('close')}>Скасувати</button><button class="btn primary">${icon('plus', 16)}Створити канал</button></footer></form>`;
    else if (m.kind === 'server') body = `<form class="modal big scroll" role="dialog" aria-modal="true" aria-labelledby="mt" data-form="server">${mhead('Новий сервер', 'Додайте назву, іконку й банер. Усе можна змінити пізніше.')}
      <div class="hero">${banner(m.banner)}<label class="btn">${icon('up', 14)}Завантажити<input class="file" type="file" accept="image/png,image/jpeg,image/webp" data-file="banner"></label></div>
      <div class="herorow"><span class="ring">${srvIcon(m, 64)}</span><b class="cut" id="m-title">${esc(m.name || 'Назва сервера')}</b></div>
      <span class="fl">Готові банери</span>${pickBanner(m.banner)}<span class="fl">Іконка</span><div class="icons">${['mars', 'saturn', 'violet', 'galaxy'].map(k => `<button type="button" class="pick ${m.icon === k ? 'on' : ''}" ${act('pick', k)} aria-label="Іконка ${k}" aria-pressed="${m.icon === k}">${planet(k, 42)}</button>`).join('')}</div>
      ${field('m-name', 'Назва сервера', m.name, 'maxlength="40" autocomplete="off"')}${err}
      <footer><button type="button" class="btn ghost" ${act('close')}>Скасувати</button><button class="btn primary">${icon('plus', 16)}Створити сервер</button></footer></form>`;
    else body = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mt">${mhead('Видалити сервер?', `«${esc(m.name)}» зникне разом із каналами та повідомленнями. Скасувати це не можна.`)}<footer><button class="btn ghost" ${act('close')}>Скасувати</button><button class="btn" style="background:var(--red);color:#fff" ${act('delete-yes')}>Видалити</button></footer></div>`;
    return `<div class="veil" data-veil>${body}</div>`;
  }

  /* Налаштування */
  const NAV = {
    user: [['Акаунт', [['user', 'Профіль', 'profile'], ['shield', 'Безпека'], ['bell', 'Сповіщення']]], ['Застосунок', [['brush', 'Вигляд', 'look'], ['mic', 'Голос і відео'], ['forum', 'Чати'], ['keys', 'Гарячі клавіші']]], ['Сеанс', [['out', 'Вийти']]]],
    server: [['Сервер', [['compass', 'Огляд', 'server-settings'], ['shield', 'Ролі'], ['smile', 'Емодзі'], ['hash', 'Канали']]], ['Люди', [['users', 'Учасники'], ['addu', 'Запрошення'], ['lock', 'Блокування']]], ['Небезпечна зона', [['trash', 'Видалити сервер', 'delete']]]]
  };
  const colors = (sel, a) => `<div class="colors">${Object.entries(COLORS).map(([c, t]) => `<button class="dot ${sel === c ? 'on' : ''}" style="background-color:${c}" ${act(a, c)} aria-label="${t}" aria-pressed="${sel === c}"></button>`).join('')}<label class="hex">${icon('brush', 15)}<input id="hex" data-bind="hex" maxlength="7" aria-label="Колір HEX" value="${esc(sel)}"></label></div>`;
  const photo = (view, src, what) => `<div class="row" style="flex-wrap:wrap">${view}<label class="btn soft" style="cursor:pointer">${icon('up', 16)}Завантажити ${what}<input class="file" type="file" accept="image/png,image/jpeg,image/webp" data-file="photo"></label><button class="btn ghost" ${act('photo-clear')}>${icon('trash', 16)}Прибрати</button><span class="small muted">PNG, JPG або WebP до 1 МБ</span></div>`;

  function form(S, D) {
    if (S.view === 'profile') return `<h1>Профіль</h1><p class="muted">Так тебе бачать інші на всіх серверах</p><span class="fl">Фото</span>${photo(av(S, 'comet', 74, 0, D), D.avatar, 'фото')}<span class="fl">Банер</span>${pickBanner(D.banner, 1)}<span class="fl">Колір профілю</span>${colors(D.color, 'color')}<div class="two">${field('d-name', 'Імʼя', D.name, 'maxlength="32"')}${field('d-status', 'Статус', D.status, 'maxlength="60"')}</div>${field('d-bio', 'Про себе', D.bio, 'maxlength="190"')}`;
    if (S.view === 'look') return `<h1>Вигляд</h1><p class="muted">Тема, кольори, фон і розмір тексту</p><span class="fl">Тема</span><div class="themes">${[['cosmos', 'Космос'], ['black', 'Чорна'], ['light', 'Світла']].map(t => `<button class="theme ${D.theme === t[0] ? 'on' : ''}" ${act('theme', t[0])} aria-pressed="${D.theme === t[0]}">${themeThumb(t[0])}${t[1]}</button>`).join('')}</div><span class="fl">Колір акценту</span>${colors(D.accent, 'color')}<span class="fl">Фон чату</span>${pickBanner(D.wall, 1, "Свій фон")}<label class="fl" for="size">Розмір тексту</label><div class="row"><span class="small muted">А</span><input id="size" type="range" min="12" max="20" data-bind="d-size" value="${D.size}"><b id="sizeval">${D.size} px</b></div>
      <div class="tg"><span><b>Компактний режим</b><br><span class="small muted">Менші відступи між повідомленнями</span></span>${sw('compact', D.compact, 'Компактний режим')}</div><div class="tg"><span><b>Анімований космос</b><br><span class="small muted">Рух супутників у голосовому каналі</span></span>${sw('anim', D.anim, 'Анімований космос')}</div>`;
    return `<h1>Огляд сервера</h1><p class="muted">Назва, іконка, банер і ролі</p><span class="fl">Іконка</span>${photo(srvIcon(D, 66), D.icon, 'іконку')}<span class="fl">Банер</span>${pickBanner(D.banner, 1)}<div class="two">${field('d-name', 'Назва сервера', D.name, 'maxlength="40"')}${field('d-about', 'Опис', D.about, 'maxlength="100"')}</div><span class="fl">Ролі</span>${D.roles.map((r, i) => `<div class="role"><span class="rd" style="--c:${esc(r.color)}"></span><input id="role-${i}" data-bind="role-${i}" value="${esc(r.name)}" maxlength="30" aria-label="Назва ролі"><span class="small muted">${r.n} учасн.</span>${ib('role-del', 'trash', 'Прибрати роль', '', i)}</div>`).join('')}<button class="btn soft" ${act('role-add')}>${icon('plus', 16)}Додати роль</button>`;
  }
  function preview(S, D) {
    const head = `<header><b>Попередній перегляд</b>${ib('exit', 'x', 'Закрити налаштування')}</header>`;
    if (S.view === 'profile') return head + `<div class="pc" style="border-color:${esc(D.color)}88"><div class="top">${banner(D.banner)}</div><div class="body">${av(S, 'comet', 92, 1, { ...D, status: 'online' })}<h2>${esc(D.name || 'Без імені')}</h2><p class="muted">${esc(D.status)}</p><hr><p class="small muted">Про себе</p><p>${esc(D.bio)}</p><p class="row" style="gap:8px;margin:12px 0"><span class="tag" style="--c:#3fe0c5">Командир</span><span class="tag" style="--c:#45a8ff">Розробник</span></p><button class="btn soft wide" ${act('soon', 'Особисті повідомлення')}>${icon('forum', 16)}Написати</button></div></div><p class="lab">У чаті</p>${message(S, { by: 'comet', at: '19:42', text: 'Привіт! Як вам новий профіль?' }, false, D)}`;
    if (S.view === 'look') return head + `<div class="mini ${D.compact ? 'compact' : ''}">${D.wall !== 'none' ? banner(D.wall) : ''}<div><p class="row" style="gap:8px;margin-bottom:8px">${icon('hash', 16)}<b>космос-чат</b></p>${[{ by: 'luna', at: '19:45', text: 'Як вам нові теми?' }, { by: 'comet', at: '19:46', text: 'Бірюзовий акцент тут просто топ' }, { by: 'nika', at: '19:48', text: 'А в мене на фоні орбіти, дуже гарно!', reacts: [['❤️', 4, 1], ['👍', 2, 0]] }].map(m => message(S, m, false)).join('')}<span class="btn primary wide" style="margin-top:12px">${icon('volume', 16)}Приєднатися</span></div></div>`;
    return head + `<div class="pc"><div class="top">${banner(D.banner)}</div><div class="body"><span style="display:inline-block;margin-top:-46px;position:relative;border:6px solid var(--raised);border-radius:50%;background:var(--raised)">${srvIcon(D, 78)}</span><h2>${esc(D.name || 'Без назви')}</h2><p class="muted">${esc(D.about)}</p><p class="small muted row" style="gap:6px;margin:12px 0"><span class="rd" style="--c:var(--green)"></span>${num(D.online)} онлайн · ${num(D.total)} учасн.</p><span class="btn primary wide">${icon('addu', 16)}Приєднатися</span></div></div><p class="small muted" style="margin-top:14px">Так виглядає запрошення на твій сервер</p>`;
  }
  const saveBar = dirty => `<span class="grow cut">Є незбережені зміни</span><button class="btn ghost" ${act('reset')}>Скинути</button><button class="btn primary" ${act('save')}>${icon('check', 16)}Зберегти</button>`;
  function settings(S, srv, dirty) {
    const isSrv = S.view === 'server-settings', D = S.draft;
    return `<div class="set"><nav class="scroll" aria-label="Налаштування"><div class="brand">${isSrv ? srvIcon(srv, 32) : planet('saturn', 34)}<span class="cut">${isSrv ? esc(srv.name) : 'Orbita'}</span></div>${NAV[isSrv ? 'server' : 'user'].map(([t, items]) => `<p class="lab">${t}</p>${items.map(i => `<button class="nav ${i[2] === S.view ? 'on' : ''}" ${i[2] ? act(i[2]) : act('soon', i[1])}>${icon(i[0])}${i[1]}</button>`).join('')}`).join('')}</nav>
      <main class="form"><button class="icon formclose" style="display:none" ${act('exit')} aria-label="Закрити налаштування">${icon('x')}</button><div class="scroll" data-keep="form">${form(S, D)}</div><div class="save ${dirty ? '' : 'idle'}" id="save">${saveBar()}</div></main><aside class="prev scroll" id="prev" data-keep="prev">${preview(S, D)}</aside></div>`;
  }
  window.Views = { app, modal, settings, preview, people };
})();
