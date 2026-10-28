import { randomUUID } from 'node:crypto';
import type { Queryable } from '../db/database.js';
import { HttpError, productSchema } from './validation.js';
import type { z } from 'zod';
export const productFields = `p.id,p.sku,p.name,p.description,p.price,p.brand_id AS "brandId",p.type_id AS "typeId",p.image_url AS "imageUrl",b.name AS "brandName",t.name AS "typeName"`;
const productJoins =
  'FROM products p JOIN brands b ON b.id=p.brand_id JOIN product_types t ON t.id=p.type_id';
export async function products(
  db: Queryable,
  input: {
    q?: string;
    brandId?: string;
    typeId?: string;
    page: number;
    seed?: string;
    sort?: 'featured' | 'newest' | 'price-asc' | 'price-desc' | 'name-asc';
  },
) {
  const values: unknown[] = [];
  const filters: string[] = [];
  if (input.q) {
    values.push(`%${input.q}%`);
    filters.push(
      `(p.name ILIKE $${values.length} OR p.sku ILIKE $${values.length} OR p.description ILIKE $${values.length})`,
    );
  }
  if (input.brandId) {
    values.push(input.brandId);
    filters.push(`p.brand_id=$${values.length}`);
  }
  if (input.typeId) {
    values.push(input.typeId);
    filters.push(`p.type_id=$${values.length}`);
  }
  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const count = await db.query(`SELECT count(*)::int AS total ${productJoins} ${where}`, values);
  let order = 'p.created_at,p.id';
  if (input.sort === 'newest') order = 'p.created_at DESC,p.id';
  else if (input.sort === 'price-asc') order = 'p.price ASC,p.id';
  else if (input.sort === 'price-desc') order = 'p.price DESC,p.id';
  else if (input.sort === 'name-asc') order = 'lower(p.name),p.id';
  else if (input.seed) {
    values.push(input.seed);
    order = `md5(p.id::text || $${values.length}::text),p.id`;
  }
  const result = await db.query(
    `SELECT ${productFields} ${productJoins} ${where} ORDER BY ${order} LIMIT 12 OFFSET $${values.length + 1}`,
    [...values, (input.page - 1) * 12],
  );
  return { items: result.rows, total: count.rows[0].total, page: input.page, pageSize: 12 };
}
export async function product(db: Queryable, id: string) {
  const result = await db.query(`SELECT ${productFields} ${productJoins} WHERE p.id=$1`, [id]);
  if (!result.rows[0]) throw new HttpError(404, 'Product not found.');
  return result.rows[0];
}
export async function saveProduct(
  db: Queryable,
  input: z.infer<typeof productSchema>,
  id?: string,
) {
  const values = [
    input.sku,
    input.name,
    input.description,
    input.price,
    input.brandId,
    input.typeId,
  ];
  if (id) {
    const result = await db.query(
      'UPDATE products SET sku=$1,name=$2,description=$3,price=$4,brand_id=$5,type_id=$6,updated_at=now() WHERE id=$7 RETURNING id',
      [...values, id],
    );
    if (!result.rowCount) throw new HttpError(404, 'Product not found.');
  } else {
    id = randomUUID();
    await db.query(
      'INSERT INTO products(sku,name,description,price,brand_id,type_id,id) VALUES($1,$2,$3,$4,$5,$6,$7)',
      [...values, id],
    );
  }
  return product(db, id);
}
