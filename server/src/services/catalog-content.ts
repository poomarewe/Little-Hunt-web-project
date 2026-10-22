import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { transaction, type Database } from '../db/database.js';

const detailSchema = z.object({
  name: z.string().min(1).max(150),
  brand: z.string().min(1).max(100),
  category: z.string().min(1).max(100),
  price: z.number().positive().max(1000000),
  description: z.string().min(40),
});
export async function catalogContent() {
  const details = z
    .array(detailSchema)
    .length(50)
    .parse(
      JSON.parse(
        await readFile(new URL('../../seed-assets/product-details.json', import.meta.url), 'utf8'),
      ),
    );
  const photos: { file: string; author: string; source: string }[] = JSON.parse(
    await readFile(new URL('../../seed-assets/catalog.json', import.meta.url), 'utf8'),
  );
  if (photos.length !== details.length) throw new Error('Catalog content and photos must match.');
  return photos.map((photo, index) => ({
    ...details[index],
    file: photo.file,
    description: `${details[index].description}\n\nPhoto by ${photo.author} on Unsplash.\n${photo.source}`,
  }));
}

export async function refreshCatalogContent(
  db: Database,
  options: { apply?: boolean; backup?: (rows: unknown[]) => Promise<void> } = {},
) {
  const content = new Map((await catalogContent()).map((item) => [item.file, item]));
  return transaction(db, async (tx) => {
    const rows = (
      await tx.query<{
        id: string;
        sku: string;
        name: string;
        price: string;
        image_url: string | null;
        description: string;
        brand_id: string;
        type_id: string;
      }>(
        `SELECT id,sku,name,description,price,brand_id,type_id,image_url FROM products ORDER BY sku${options.apply ? ' FOR UPDATE' : ''}`,
      )
    ).rows;
    const plan = rows.flatMap((row) => {
      const item = content.get(row.image_url?.match(/^\/api\/uploads\/([^/]+)$/)?.[1] || '');
      if (!item) return [];
      const custom = !/^(DEMO-|UNSPLASH-)/.test(row.sku);
      return [{ before: row, after: { ...item, preserveBrand: custom } }];
    });
    if (!options.apply) return plan;
    if (!options.backup) throw new Error('A catalog backup is required before applying changes.');
    await options.backup(rows);
    for (const { before, after } of plan) {
      let brandId = before.brand_id;
      if (!after.preserveBrand) {
        brandId = (
          await tx.query<{ id: string }>(
            'INSERT INTO brands(id,name) VALUES($1,$2) ON CONFLICT(name) DO UPDATE SET name=EXCLUDED.name RETURNING id',
            [randomUUID(), after.brand],
          )
        ).rows[0].id;
      }
      const typeId = (
        await tx.query<{ id: string }>(
          'INSERT INTO product_types(id,name) VALUES($1,$2) ON CONFLICT(name) DO UPDATE SET name=EXCLUDED.name RETURNING id',
          [randomUUID(), after.category],
        )
      ).rows[0].id;
      await tx.query(
        'UPDATE products SET name=$1,description=$2,price=$3,brand_id=$4,type_id=$5,updated_at=now() WHERE id=$6',
        [after.name, after.description, after.price, brandId, typeId, before.id],
      );
    }
    return plan;
  });
}
