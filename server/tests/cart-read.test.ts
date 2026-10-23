import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { testDatabase } from './database.js';
import { migrate } from '../src/db/migrate.js';
import { cartDetail, checkout, getCart, setCartItem } from '../src/services/carts.js';

const { db, close } = testDatabase();
const member = randomUUID(),
  other = randomUUID(),
  brand = randomUUID(),
  type = randomUUID();
const product = randomUUID(),
  small = randomUUID();
beforeAll(async () => {
  await migrate(db);
});
beforeEach(async () => {
  await db.query(
    'TRUNCATE auth_sessions,cart_items,carts,products,brands,product_types,members CASCADE',
  );
  for (const id of [member, other]) {
    await db.query('INSERT INTO members(id,email,name,password_hash) VALUES($1,$2,$3,$4)', [
      id,
      `${id}@example.test`,
      'Test',
      'unused',
    ]);
  }
  await db.query('INSERT INTO brands(id,name) VALUES($1,$2)', [brand, 'Test']);
  await db.query('INSERT INTO product_types(id,name) VALUES($1,$2)', [type, 'Test']);
  for (const [id, price] of [
    [product, '19.95'],
    [small, '0.10'],
  ]) {
    await db.query(
      'INSERT INTO products(id,sku,name,price,brand_id,type_id) VALUES($1,$2,$3,$4,$5,$6)',
      [id, id, 'Original', price, brand, type],
    );
  }
});
afterAll(close);

describe('single-statement cart reads', () => {
  it('reads ordered items and exact money strings in one query, including the member lookup', async () => {
    await setCartItem(db, member, product, 2, 'add');
    await setCartItem(db, member, small, 3, 'add');
    const spy = vi.spyOn(db, 'query');
    try {
      const cart = await getCart(db, member);
      expect(spy).toHaveBeenCalledTimes(1);
      expect(cart.total).toBe('40.20');
      expect(cart.quantity).toBe(5);
      expect(cart.items.map((item) => item.productId)).toEqual([product, small].sort());
      expect(cart.items.find((item) => item.productId === small)).toMatchObject({
        price: '0.10',
        subtotal: '0.30',
        imageUrl: null,
      });
      spy.mockClear();
      expect(await cartDetail(db, cart.id!)).toEqual(cart);
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });
  it('distinguishes an absent cart, an empty draft and a missing order', async () => {
    expect(await getCart(db, other)).toEqual({
      id: null,
      status: 'draft',
      items: [],
      quantity: 0,
      total: '0.00',
    });
    const id = randomUUID();
    await db.query('INSERT INTO carts(id,member_id) VALUES($1,$2)', [id, member]);
    expect(await getCart(db, member)).toMatchObject({
      id,
      status: 'draft',
      items: [],
      quantity: 0,
      total: '0.00',
    });
    await expect(cartDetail(db, randomUUID())).rejects.toMatchObject({ status: 404 });
  });
  it('uses live draft prices and immutable purchase snapshots after confirmation', async () => {
    const cart = await setCartItem(db, member, product, 2, 'add');
    await db.query('UPDATE products SET price=20.10,name=$1 WHERE id=$2', [
      'Before purchase',
      product,
    ]);
    expect(await getCart(db, member)).toMatchObject({ total: '40.20' });
    await checkout(db, member, cart.id);
    await db.query('UPDATE products SET price=999.99,name=$1 WHERE id=$2', [
      'After purchase',
      product,
    ]);
    expect(await cartDetail(db, cart.id)).toMatchObject({
      status: 'confirmed',
      total: '40.20',
      items: [{ name: 'Before purchase', price: '20.10', subtotal: '40.20' }],
    });
    expect(await getCart(db, member)).toMatchObject({ id: null, total: '0.00' });
  });
});
