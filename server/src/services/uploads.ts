import { localImageStorage, type ImageStorage } from './image-storage.js';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import sharp from 'sharp';
import { HttpError } from './validation.js';
export const receiveImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
}).single('file');
export async function saveImage(
  file: Express.Multer.File | undefined,
  directory: string,
  storage: ImageStorage = localImageStorage(directory),
) {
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
    const filename = `${randomUUID()}.webp`;
    await storage.save(filename, bytes);
    return `/api/uploads/${filename}`;
  } catch (error) {
    if (error instanceof HttpError || (error instanceof Error && 'code' in error)) throw error;
    throw new HttpError(400, 'Please choose a valid JPEG, PNG, or WebP image.');
  }
}
