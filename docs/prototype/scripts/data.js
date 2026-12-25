/* ДЕМОДАНІ. Під час підключення backend цей файл замінюють відповіді API. */
window.Demo = {
  users: {
    comet: { name: 'Comet', color: '#3fe0c5', status: 'online', note: 'Лечу крізь зорі', tile: '#14333a' },
    luna: { name: 'Luna_Nova', color: '#9b7dff', status: 'online', note: 'У голосовому каналі', tile: '#2b1b52', talk: true },
    orion: { name: 'Orion', color: '#3fe0c5', status: 'online', note: 'Пише код', tile: '#10263d' },
    vesper: { name: 'Vesper', color: '#f5b642', status: 'online', note: 'Малює планети', tile: '#33203a' },
    cyber: { name: 'Cyber_Vibe', color: '#9b7dff', status: 'dnd', note: 'Не турбувати', tile: '#251748' },
    nika: { name: 'Nika_S', color: '#ff6ba8', status: 'online', note: 'Слухає музику', tile: '#3d1a2c', talk: true },
    alex: { name: 'Alex_K', color: '#45a8ff', status: 'online', note: 'Грає у Stellar Drift', tile: '#1b2f47' }
  },
  groups: [['Командири', ['comet', 'luna', 'orion']], ['Навігатори', ['vesper', 'cyber', 'nika', 'alex']]],
  profile: { name: 'Comet', status: 'Лечу крізь зорі', bio: 'Роблю Orbita. Люблю космос, інді-ігри й нічні розмови.', banner: 'nebula', color: '#9b7dff', avatar: '' },
  look: { theme: 'cosmos', accent: '#3fe0c5', wall: 'none', size: 14, compact: false, anim: true },
  servers: [
    { id: 'mars', name: 'Марсіани', about: 'Колонія дослідників', icon: 'mars', banner: 'mars', online: 1, total: 1, roles: [], channels: [{ id: 'm1', type: 'text', name: 'загальний' }, { id: 'm2', type: 'voice', name: 'Купол', members: [] }] },
    {
      id: 'nebula', name: 'Туманність', about: 'Ігри, музика й розробка', icon: 'galaxy', banner: 'nebula', online: 1428, total: 8312,
      roles: [{ name: 'Командири', color: '#3fe0c5', n: 3 }, { name: 'Навігатори', color: '#9b7dff', n: 8 }, { name: 'Дослідники', color: '#f5b642', n: 42 }],
      channels: [
        { id: 'c1', type: 'text', name: 'ласкаво-просимо' },
        { id: 'c2', type: 'news', name: 'оголошення', unread: 3 },
        { id: 'c3', type: 'text', name: 'космос-чат', topic: 'Розмови про все на світі' },
        { id: 'c4', type: 'text', name: 'ігрові-новини' },
        { id: 'c5', type: 'text', name: 'розробка' },
        { id: 'c6', type: 'text', name: 'приватний', locked: true },
        { id: 'v1', type: 'voice', name: 'Стартовий майданчик', members: [] },
        { id: 'v2', type: 'voice', name: 'Горизонт подій', members: ['luna', 'nika', 'vesper', 'orion', 'alex'] },
        { id: 'v3', type: 'voice', name: 'Глибокий космос', members: [] }
      ]
    },
    { id: 'violet', name: 'Фіолетова', about: 'Музична спільнота', icon: 'violet', banner: 'aurora', online: 1, total: 1, roles: [], channels: [{ id: 'f1', type: 'text', name: 'загальний' }, { id: 'f2', type: 'voice', name: 'Студія', members: [] }] }
  ],
  messages: {
    c3: [
      { id: 'a', by: 'comet', at: '19:42', text: 'Нова збірка вже готова! Дивіться, що змінилося, і пишіть враження.', card: { title: 'Orbita 1.0: що нового', text: 'Голосові орбіти, теми й банери' }, reacts: [['🔥', 12, 1], ['❤️', 5, 0], ['⭐', 3, 0]] },
      { id: 'b', by: 'luna', at: '19:45', text: 'Голосовий канал тепер як справжня орбіта, дуже круто.' },
      { id: 'c', by: 'vesper', at: '19:47', text: 'Додала нові банери для профілю, спробуйте сяйво.' },
      { id: 'd', by: 'orion', at: '19:51', text: 'Хто сьогодні на турнір? Збираємось у «Горизонт подій» о 20:30.' }
    ],
    c2: [{ id: 'e', by: 'luna', at: '18:00', text: 'Турнір Stellar Drift стартує сьогодні о 20:30.' }]
  }
};
