import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Injectable, type OnApplicationShutdown, type OnModuleInit } from '@nestjs/common';
import { PGlite } from '@electric-sql/pglite';
import { PrismaPGlite } from 'pglite-prisma-adapter';
import { PrismaClient } from './generated/client.js';

const ROOT = join(import.meta.dirname, '..');
/** Папка з даними; "memory" створює тимчасову базу для тестів. */
export const dataDir = () => process.env.DATA_DIR ?? join(ROOT, '.data');

@Injectable()
export class Db extends PrismaClient implements OnModuleInit, OnApplicationShutdown {
  private readonly pg: PGlite;

  constructor() {
    const dir = dataDir();
    if (dir !== 'memory') mkdirSync(dir, { recursive: true });
    const pg = dir === 'memory' ? new PGlite() : new PGlite(join(dir, 'db'));
    super({ adapter: new PrismaPGlite(pg) });
    this.pg = pg;
  }

  /** Застосовує ті самі файли, що й `prisma migrate deploy`, але до вбудованої бази. */
  async onModuleInit() {
    await this.pg.exec('CREATE TABLE IF NOT EXISTS "_orbita_migrations" (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const done = new Set((await this.pg.query<{ name: string }>('SELECT name FROM "_orbita_migrations"')).rows.map((r) => r.name));
    const dir = join(ROOT, 'prisma', 'migrations');
    for (const name of readdirSync(dir).sort()) {
      const file = join(dir, name, 'migration.sql');
      if (done.has(name) || !existsSync(file)) continue;
      await this.pg.transaction(async (tx) => {
        await tx.exec(readFileSync(file, 'utf8'));
        await tx.query('INSERT INTO "_orbita_migrations" (name) VALUES ($1)', [name]);
      });
    }
  }

  async onApplicationShutdown() { await this.$disconnect(); if (!this.pg.closed) await this.pg.close(); }
}
