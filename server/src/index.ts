import { createApp } from './app.js';
import { env } from './config/env.js';
import { createDatabasePool } from './db/pool.js';
import { createDatabaseCheck } from './services/health.js';

const pool = createDatabasePool();
if (pool && (!env.jwtSecret || env.jwtSecret.length < 32))
  throw new Error('Set JWT_SECRET to at least 32 characters in server/.env');
const server = createApp(
  createDatabaseCheck(pool),
  pool
    ? {
        db: pool,
        secret: env.jwtSecret!,
        uploadDir: env.uploadDir,
        production: env.production,
        allowedOrigins: env.allowedOrigins,
      }
    : undefined,
).listen(env.port, '127.0.0.1', () => {
  console.log(`API: http://localhost:${env.port} | Docs: http://localhost:${env.port}/api/docs`);
  if (!pool) console.log('Database is not configured. Set DATABASE_URL in server/.env.');
});
server.on('error', () => {
  console.error('API failed to start. Check the port configuration.');
  process.exit(1);
});
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => {
    const timeout = setTimeout(() => process.exit(1), 10000);
    timeout.unref();
    server.close(() => {
      void (async () => {
        await pool?.end();
        clearTimeout(timeout);
        process.exit(0);
      })();
    });
  });
