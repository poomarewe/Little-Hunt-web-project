import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { transaction, type Database } from './database.js';
export const migrationDirectory = fileURLToPath(new URL('../../migrations/', import.meta.url));
export async function migrate(db: Database) {
  return transaction(db, async (tx) => {
    await tx.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
    );
    await tx.query('ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY');
    await tx.query('LOCK TABLE schema_migrations IN EXCLUSIVE MODE');
    for (const name of (await readdir(migrationDirectory))
      .filter((name) => name.endsWith('.sql'))
      .sort()) {
      const exists = await tx.query('SELECT name FROM schema_migrations WHERE name=$1', [name]);
      if (!exists.rowCount) {
        await tx.query(await readFile(path.join(migrationDirectory, name), 'utf8'));
        await tx.query('INSERT INTO schema_migrations(name) VALUES($1)', [name]);
      }
    }
  });
}
