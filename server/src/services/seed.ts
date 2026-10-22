import { randomUUID } from 'node:crypto';
import { mkdir, copyFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transaction, type Database } from '../db/database.js';
import { catalogContent } from './catalog-content.js';

export async function seedCatalog(db: Database, uploadDir: string) {
  const brandId = '10000000-0000-4000-8000-000000000001',
    typeId = '10000000-0000-4000-8000-000000000002';
  const imageDirectory = fileURLToPath(new URL('../../seed-assets/', import.meta.url));
  const photos: { file: string; description: string; author: string; source: string }[] =
    JSON.parse(await readFile(path.join(imageDirectory, 'catalog.json'), 'utf8'));
  const content = new Map((await catalogContent()).map((item) => [item.file, item]));
  await mkdir(uploadDir, { recursive: true });
  await transaction(db, async (tx) => {
    await tx.query('INSERT INTO brands(id,name) VALUES($1,$2) ON CONFLICT DO NOTHING', [
      brandId,
      'Inclass Demo',
    ]);
    await tx.query('INSERT INTO product_types(id,name) VALUES($1,$2) ON CONFLICT DO NOTHING', [
      typeId,
      'Sample products',
    ]);
    for (const [index, photo] of photos.entries()) {
      const n = index + 1;
      const sku = `DEMO-${String(n).padStart(3, '0')}`;
      if ((await tx.query('SELECT id FROM products WHERE sku=$1', [sku])).rowCount) continue;
      const filename = photo.file;
      const detail = content.get(filename)!;
      const contentBrand = (
        await tx.query<{ id: string }>(
          'INSERT INTO brands(id,name) VALUES($1,$2) ON CONFLICT(name) DO UPDATE SET name=EXCLUDED.name RETURNING id',
          [randomUUID(), detail.brand],
        )
      ).rows[0].id;
      const contentType = (
        await tx.query<{ id: string }>(
          'INSERT INTO product_types(id,name) VALUES($1,$2) ON CONFLICT(name) DO UPDATE SET name=EXCLUDED.name RETURNING id',
          [randomUUID(), detail.category],
        )
      ).rows[0].id;
      await copyFile(path.join(imageDirectory, filename), path.join(uploadDir, filename));
      await tx.query(
        'INSERT INTO products(id,sku,name,description,price,brand_id,type_id,image_url) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
        [
          randomUUID(),
          sku,
          detail.name,
          detail.description,
          detail.price,
          contentBrand,
          contentType,
          `/api/uploads/${filename}`,
        ],
      );
    }
  });
}
