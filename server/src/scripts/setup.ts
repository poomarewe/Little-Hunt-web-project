import { seedCatalog } from '../services/seed.js';
import { createDatabasePool } from '../db/pool.js';
import { migrate } from '../db/migrate.js';
import { createMember } from '../services/auth.js';
import { registerSchema } from '../services/validation.js';
import { env } from '../config/env.js';
import { adminInput } from './admin-input.js';
const db = createDatabasePool();
if (!db) throw new Error('Set DATABASE_URL in server/.env');
try {
  const command = process.argv[2];
  if (command === 'migrate') {
    await migrate(db);
    console.log('Database migrations applied.');
  } else if (command === 'admin') {
    const input = registerSchema.parse(await adminInput());
    await createMember(db, { ...input, role: 'admin' });
    console.log('Admin account created. No credentials are stored in source code.');
  } else if (command === 'seed') {
    await seedCatalog(db, env.uploadDir);
    console.log('Demo catalog ready. Existing products were preserved.');
  } else throw new Error('Use migrate, seed, or admin');
} catch (error) {
  console.error(
    error && typeof error === 'object' && 'code' in error && error.code === '23505'
      ? 'This account already exists.'
      : 'Setup failed. Check configuration, credentials, and required input. No secrets have been printed.',
  );
  process.exitCode = 1;
} finally {
  await db.end();
}
