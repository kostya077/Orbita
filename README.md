# Orbita

Платформа для спілкування: сервери, канали, голос і показ екрана.

**Запуск:** відкрий `start.cmd` або виконай `npm install` і `npm run dev`, потім http://localhost:5173. Потрібен Node.js 24.7 або новіший (сервер використовує вбудований Argon2id).

**Голос:** потрібні ключі LiveKit, див. [docs/VOICE_SETUP.md](docs/VOICE_SETUP.md).

| Команда | Дія |
|---|---|
| `npm run dev` | API (3001) і вебзастосунок (5173) |
| `npm test` | тести |
| `npm run typecheck` | перевірка типів |
| `npm run build` | збірка |

| Папка | Вміст |
|---|---|
| `apps/web` | React, TypeScript, Vite, Zustand, livekit-client |
| `apps/api` | NestJS, Prisma, Socket.IO: акаунти, сервери, запрошення, чат, файли, токени LiveKit |
| `apps/api/prisma` | схема бази та міграції |
| `docs/prototype` | перша статична версія без збірки |

## Дані

У розробці база PostgreSQL працює всередині застосунку (PGlite), її файли лежать у `apps/api/.data`. Там же ключ підпису сеансів. Папка не потрапляє в Git.

- **Резервна копія:** зупини Orbita і скопіюй `apps/api/.data`.
- **Зміна схеми:** онови `schema.prisma`, додай нову папку з `migration.sql` у `prisma/migrations`. Застосовані міграції не редагуй: вони виконуються один раз під час запуску.

## Безпека

- Паролі: Argon2id. Токен доступу живе 15 хвилин у памʼяті сторінки, refresh-токен одноразовий, у httpOnly cookie, у базі лише його хеш.
- Усі маршрути закриті, крім позначених `@Public`. Права перевіряє `Access` у `community.ts`.
- API слухає лише `127.0.0.1`. Для інтернету потрібні HTTPS-проксі, `NODE_ENV=production` і `JWT_SECRET`.
