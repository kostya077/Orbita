import { defineConfig } from 'prisma/config';
// Адреса потрібна лише інструментам Prisma. Застосунок у розробці працює з вбудованим PGlite (src/db.ts).
export default defineConfig({ schema: 'prisma/schema.prisma', migrations: { path: 'prisma/migrations' }, datasource: { url: process.env.DATABASE_URL ?? 'postgresql://unused:unused@localhost:5432/unused' } });
