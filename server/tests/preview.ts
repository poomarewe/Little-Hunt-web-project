// Disposable browser-test environment. Never connects to DATABASE_URL.
import { randomUUID } from 'node:crypto';
import { mkdtemp, copyFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/create-app.js';
import { migrate } from '../src/db/migrate.js';
import { createMember } from '../src/services/auth.js';
import { testDatabase } from './database.js';
const { db, close } = testDatabase();
await migrate(db);
const directory = await mkdtemp(path.join(os.tmpdir(), 'haunt-browser-'));
const password = 'Preview-Only-Password123';
await createMember(db, { email: 'member@example.test', password, name: 'Sample member' });
await createMember(db, {
  email: 'admin@example.test',
  password,
  name: 'ผู้ดูแลSample',
  role: 'admin',
});
const brand = randomUUID(),
  type = randomUUID();
await db.query('INSERT INTO brands(id,name) VALUES($1,$2)', [brand, 'Inclass Demo']);
await db.query('INSERT INTO product_types(id,name) VALUES($1,$2)', [type, 'Sample products']);
for (let n = 1; n <= 7; n++) {
  await copyFile(
    path.resolve('seed-assets', `unsplash-${String(n).padStart(2, '0')}.webp`),
    path.join(directory, `demo-${n}.webp`),
  );
  await db.query(
    'INSERT INTO products(id,sku,name,description,price,brand_id,type_id,image_url) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
    [
      randomUUID(),
      `DEMO-${String(n).padStart(3, '0')}`,
      `Demo product ${String(n).padStart(2, '0')}`,
      'Demo product photography. Names and prices are examples and can be edited.',
      n * 100,
      brand,
      type,
      `/api/uploads/demo-${n}.webp`,
    ],
  );
}
const server = createApp(
  async () => {
    await db.query('SELECT 1');
  },
  {
    db,
    secret: 'preview-only-local-secret-0123456789',
    uploadDir: directory,
    allowedOrigins: ['http://localhost:5174', 'http://127.0.0.1:5174'],
    rateLimit: false,
  },
).listen(3100, '127.0.0.1', () => console.log('Isolated browser-test API ready on 3100.'));
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => {
    server.close(() => {
      void close()
        .then(() => rm(directory, { recursive: true, force: true }))
        .then(() => process.exit());
    });
  });
