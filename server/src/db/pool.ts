import { readFileSync } from 'node:fs';
import pg from 'pg';
import { attachDatabasePool } from '@vercel/functions';
import { env } from '../config/env.js';

export function createDatabasePool(connectionString = env.databaseUrl) {
  if (!connectionString) return undefined;
  // pg's URI SSL options override the ssl object, so remove them when using a custom CA.
  const url = new URL(connectionString);
  if (env.databaseCaPath)
    for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert']) url.searchParams.delete(key);
  const pool = new pg.Pool({
    connectionString: url.toString(),
    max: env.serverless ? 3 : 5,
    connectionTimeoutMillis: env.serverless ? 10000 : 5000,
    idleTimeoutMillis: env.serverless ? 5000 : 30000,
    ...(env.serverless ? { maxLifetimeSeconds: 60 } : {}),
    query_timeout: 5000,
    statement_timeout: 5000,
    ...(env.databaseCaPath
      ? { ssl: { ca: readFileSync(env.databaseCaPath, 'utf8'), rejectUnauthorized: true } }
      : {}),
  });
  pool.on('error', () => console.error('An idle database connection failed.'));
  if (env.serverless) attachDatabasePool(pool);
  return pool;
}
