import { expect, it } from 'vitest';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { testDatabase } from './database.js';
import { migrate } from '../src/db/migrate.js';
import { seedCatalog } from '../src/services/seed.js';
it('seeds 50 bundled photos on a fresh database and preserves existing product edits', async () => {
  const { db, close } = testDatabase();
  const uploads = await mkdtemp(path.join(os.tmpdir(), 'haunt-seed-'));
  try {
    await migrate(db);
    await seedCatalog(db, uploads);
    expect((await db.query('SELECT count(*)::int AS count FROM products')).rows[0].count).toBe(50);
    expect((await stat(path.join(uploads, 'unsplash-50.webp'))).size).toBeGreaterThan(0);
    await db.query("UPDATE products SET name='Preserved edit' WHERE sku='DEMO-001'");
    await seedCatalog(db, uploads);
    expect((await db.query("SELECT name FROM products WHERE sku='DEMO-001'")).rows[0].name).toBe(
      'Preserved edit',
    );
    expect((await db.query('SELECT count(*)::int AS count FROM products')).rows[0].count).toBe(50);
  } finally {
    await close();
    await rm(uploads, { recursive: true, force: true });
  }
}, 20000);
