import { app, pool } from './runtime.js';
import { env } from './config/env.js';

const server = app.listen(env.port, '127.0.0.1', () => {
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
