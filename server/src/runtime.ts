import { createApp } from './create-app.js';
import { env } from './config/env.js';
import { createDatabasePool } from './db/pool.js';
import { createDatabaseCheck } from './services/health.js';
import {
  localImageStorage,
  supabaseImageStorage,
  unavailableImageStorage,
} from './services/image-storage.js';
export const pool = createDatabasePool();
if (pool && (!env.jwtSecret || env.jwtSecret.length < 32))
  throw new Error('Set JWT_SECRET to at least 32 characters.');
const cloudValues = [env.supabaseUrl, env.supabaseKey, env.supabaseBucket];
if (cloudValues.some(Boolean) && !cloudValues.every(Boolean))
  throw new Error(
    'Configure SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_STORAGE_BUCKET together.',
  );
const storage = cloudValues.every(Boolean)
  ? supabaseImageStorage(env.supabaseUrl!, env.supabaseKey!, env.supabaseBucket!)
  : env.serverless
    ? unavailableImageStorage()
    : localImageStorage(env.uploadDir);
export const app = createApp(
  createDatabaseCheck(pool),
  pool
    ? {
        db: pool,
        secret: env.jwtSecret!,
        uploadDir: env.uploadDir,
        imageStorage: storage,
        production: env.production,
        allowedOrigins: env.allowedOrigins,
        trustProxy: env.serverless,
      }
    : undefined,
);
