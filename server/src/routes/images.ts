import { Router } from 'express';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ImageStorage } from '../services/image-storage.js';
import { HttpError } from '../services/validation.js';
const assets = fileURLToPath(new URL('../../seed-assets/', import.meta.url));
// Vercel can relocate compiled modules while includeFiles stays under the service root.
const assetDirectories = [...new Set([
  assets,
  path.resolve('seed-assets'),
  path.resolve('server/seed-assets'),
])];
export function imageRoutes(storage: ImageStorage) {
  const router = Router();
  router.get('/:filename', async (req, res) => {
    const filename = req.params.filename;
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,100}\.(webp|png|jpg|jpeg)$/.test(filename))
      throw new HttpError(404, 'Image not found.');
    const seed = /^unsplash-(0[1-9]|[1-4][0-9]|50)\.webp$/.test(filename)
      ? filename
      : /^demo-[1-7]\.webp$/.test(filename)
        ? `unsplash-${filename.match(/\d+/)![0].padStart(2, '0')}.webp`
        : null;
    let bytes: Buffer | null = null;
    if (seed) {
      for (const directory of assetDirectories) {
        try {
          bytes = await readFile(path.join(directory, seed));
          break;
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        }
      }
    }
    if (!bytes) bytes = await storage.read(filename);
    if (!bytes) throw new HttpError(404, 'Image not found.');
    res.set('Cache-Control', 'public, max-age=86400').type(path.extname(filename)).send(bytes);
  });
  return router;
}
