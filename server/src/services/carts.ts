import { randomUUID } from 'node:crypto';
import { transaction, type Database, type Queryable } from '../db/database.js';
import { HttpError } from './validation.js';

async function lockDraft(db: Queryable, memberId: string, cartId?: string) {
  // Serialize creation and all mutations of a member's draft, including first-item races.
  await db.query('SELECT id FROM members WHERE id=$1 FOR UPDATE', [memberId]);
  const result = await db.query(
    'SELECT * FROM carts WHERE member_id=$1 AND ' +
      (cartId ? 'id=$2' : "status='draft'") +
      ' FOR UPDATE',
    cartId ? [memberId, cartId] : [memberId],
  );
  if (cartId && !result.rows[0]) throw new HttpError(404, 'Cart not found.');
  if (result.rows[0]?.status === 'confirmed')
    throw new HttpError(409, 'This order is already confirmed and cannot be changed.');
  if (result.rows[0]) return result.rows[0].id as string;
  const id = randomUUID();
  await db.query('INSERT INTO carts(id,member_id) VALUES($1,$2)', [id, memberId]);
  return id;
}
export async function cartDetail(db: Queryable, id: string) {
  const header = await db.query<{
    id: string;
    memberId: string;
    status: string;
    createdAt: Date;
    confirmedAt: Date | null;
  }>(
    'SELECT id,member_id AS "memberId",status,created_at AS "createdAt",confirmed_at AS "confirmedAt" FROM carts WHERE id=$1',
    [id],
  );
  if (!header.rows[0]) throw new HttpError(404, 'Item not found.');
  const items = await db.query(
    `SELECT i.product_id AS "productId",i.quantity,COALESCE(i.product_name,p.name) AS name,
    COALESCE(i.unit_price,p.price) AS price,p.image_url AS "imageUrl",(i.quantity*COALESCE(i.unit_price,p.price))::numeric(14,2) AS subtotal
    FROM cart_items i JOIN products p ON p.id=i.product_id WHERE i.cart_id=$1 ORDER BY p.id`,
    [id],
  );
  const sum = await db.query<{ quantity: number; total: string }>(
    'SELECT COALESCE(sum(i.quantity),0)::int AS quantity,COALESCE(sum(i.quantity*COALESCE(i.unit_price,p.price)),0)::numeric(14,2) AS total FROM cart_items i JOIN products p ON p.id=i.product_id WHERE i.cart_id=$1',
    [id],
  );
  return { ...header.rows[0], items: items.rows, ...sum.rows[0] };
}
export async function getCart(db: Database, memberId: string) {
  const result = await db.query("SELECT id FROM carts WHERE member_id=$1 AND status='draft'", [
    memberId,
  ]);
  return result.rows[0]
    ? cartDetail(db, result.rows[0].id)
    : { id: null, status: 'draft', items: [], quantity: 0, total: '0.00' };
}
export async function setCartItem(
  db: Database,
  memberId: string,
  productId: string,
  quantity: number,
  mode: 'add' | 'set' | 'delete',
) {
  return transaction(db, async (tx) => {
    const id = await lockDraft(tx, memberId);
    if (mode === 'delete')
      await tx.query('DELETE FROM cart_items WHERE cart_id=$1 AND product_id=$2', [id, productId]);
    else {
      const p = await tx.query('SELECT id FROM products WHERE id=$1', [productId]);
      if (!p.rowCount) throw new HttpError(404, 'Product not found.');
      await tx.query(
        `INSERT INTO cart_items(cart_id,product_id,quantity) VALUES($1,$2,$3) ON CONFLICT(cart_id,product_id) DO UPDATE SET quantity=${mode === 'add' ? 'cart_items.quantity+EXCLUDED.quantity' : 'EXCLUDED.quantity'}`,
        [id, productId, quantity],
      );
    }
    return cartDetail(tx, id);
  });
}
export async function clearCart(db: Database, memberId: string) {
  return transaction(db, async (tx) => {
    const id = await lockDraft(tx, memberId);
    await tx.query('DELETE FROM cart_items WHERE cart_id=$1', [id]);
    return cartDetail(tx, id);
  });
}
export async function checkout(db: Database, memberId: string, cartId: string) {
  return transaction(db, async (tx) => {
    const id = await lockDraft(tx, memberId, cartId);
    const items = await tx.query('SELECT product_id FROM cart_items WHERE cart_id=$1', [id]);
    if (!items.rowCount) throw new HttpError(409, 'Your cart is empty.');
    // Lock prices until the purchase snapshot has been committed.
    await tx.query(
      'SELECT p.id FROM products p JOIN cart_items i ON i.product_id=p.id WHERE i.cart_id=$1 ORDER BY p.id FOR SHARE OF p',
      [id],
    );
    await tx.query(
      'UPDATE cart_items i SET unit_price=p.price,product_name=p.name FROM products p WHERE p.id=i.product_id AND i.cart_id=$1',
      [id],
    );
    await tx.query("UPDATE carts SET status='confirmed',confirmed_at=now() WHERE id=$1", [id]);
    return cartDetail(tx, id);
  });
}
export async function orderList(db: Queryable, memberId: string) {
  const r = await db.query(
    `SELECT c.id,c.confirmed_at AS "confirmedAt",sum(i.quantity)::int AS quantity,sum(i.quantity*i.unit_price)::numeric(14,2) AS total FROM carts c JOIN cart_items i ON i.cart_id=c.id WHERE c.member_id=$1 AND c.status='confirmed' GROUP BY c.id ORDER BY c.confirmed_at DESC`,
    [memberId],
  );
  return r.rows;
}
