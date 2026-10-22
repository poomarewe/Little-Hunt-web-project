import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { HttpError } from './validation.js';
export interface ImageStorage {
  save(filename: string, bytes: Buffer): Promise<void>;
  read(filename: string): Promise<Buffer | null>;
}
export function localImageStorage(directory: string): ImageStorage {
  return {
    async save(filename, bytes) {
      await mkdir(directory, { recursive: true });
      await writeFile(path.join(directory, filename), bytes);
    },
    async read(filename) {
      try {
        return await readFile(path.join(directory, filename));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw error;
      }
    },
  };
}
export function supabaseImageStorage(
  url: string,
  key: string,
  bucket: string,
  client: SupabaseClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }),
): ImageStorage {
  const files = client.storage.from(bucket);
  return {
    async save(filename, bytes) {
      const { error } = await files.upload(filename, bytes, {
        contentType: 'image/webp',
        cacheControl: '86400',
        upsert: false,
      });
      if (error) throw new HttpError(503, 'Photo storage is unavailable. Please try again.');
    },
    async read(filename) {
      const { data, error } = await files.download(filename);
      if (error) {
        if (String(error.statusCode) === '404' || ('code' in error && error.code === 'NoSuchKey'))
          return null;
        throw new HttpError(503, 'Photo storage is unavailable. Please try again.');
      }
      return Buffer.from(await data.arrayBuffer());
    },
  };
}
export function unavailableImageStorage(): ImageStorage {
  return {
    async save() {
      throw new HttpError(503, 'Photo storage is not configured. Contact the store administrator.');
    },
    async read() {
      return null;
    },
  };
}
