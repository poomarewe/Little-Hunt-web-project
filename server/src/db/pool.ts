import { readFileSync } from 'node:fs';
import pg from 'pg';
import { env } from '../config/env.js';

export function createDatabasePool(connectionString = env.databaseUrl) {
  if (!connectionString) return undefined;
  // pg's URI SSL options override the ssl object, so remove them when using a custom CA.
  const url = new URL(connectionString);
  if (env.databaseCaPath)
    for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert']) url.searchParams.delete(key);
  const pool = new pg.Pool({
    connectionString: url.toString(),
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    query_timeout: 5000,
    statement_timeout: 5000,
    ...(env.databaseCaPath
      ? { ssl: { ca: readFileSync(env.databaseCaPath, 'utf8'), rejectUnauthorized: true } }
      : {}),
  });
  pool.on('error', () => console.error('An idle database connection failed.'));
  return pool;
}
