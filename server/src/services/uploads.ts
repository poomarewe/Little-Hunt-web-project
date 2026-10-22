import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import sharp from 'sharp';
import { HttpError } from './validation.js';
export const receiveImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
}).single('file');
export async function saveImage(file: Express.Multer.File | undefined, directory: string) {
  if (!file) throw new HttpError(400, 'Please choose an image.');
  const image = sharp(file.buffer, { limitInputPixels: 25000000, failOn: 'warning' });
  try {
    const metadata = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(metadata.format ?? '') || (metadata.pages ?? 1) > 1)
      throw new Error('format');
    const bytes = await image
      .rotate()
      .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
    await mkdir(directory, { recursive: true });
    const filename = `${randomUUID()}.webp`;
    await writeFile(path.join(directory, filename), bytes);
    return `/api/uploads/${filename}`;
  } catch (error) {
    if (error instanceof Error && 'code' in error) throw error;
    throw new HttpError(400, 'Please choose a valid JPEG, PNG, or WebP image.');
  }
}
