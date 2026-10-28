import { beforeAll, beforeEach, afterAll, describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import sharp from 'sharp';
import request from 'supertest';
import { createApp } from '../src/create-app.js';
import { migrate } from '../src/db/migrate.js';
import { testDatabase } from './database.js';

const { db, close } = testDatabase();
const secret = 'test-only-secret-never-for-production-0123456789';
const ids = {
  admin: randomUUID(),
  member: randomUUID(),
  other: randomUUID(),
  brand: randomUUID(),
  type: randomUUID(),
  product: randomUUID(),
};
let directory: string, app: ReturnType<typeof createApp>, hash: string;
const credentials = { email: 'member@example.test', password: 'Test-Password123' };
async function cookie(email = credentials.email) {
  const r = await request(app)
    .post('/api/auth/login')
    .send({ ...credentials, email });
  expect(r.status).toBe(200);
  return r.headers['set-cookie'][0].split(';')[0];
}
const adminCookie = () => cookie('admin@example.test');
beforeAll(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), 'little-haunt-test-'));
  await migrate(db);
  await migrate(db);
  hash = await bcrypt.hash(credentials.password, 11);
  app = createApp(
    async () => {
      await db.query('SELECT 1');
    },
    { db, secret, uploadDir: directory, rateLimit: false },
  );
}, 60000);
beforeEach(async () => {
  await db.query(
    'TRUNCATE auth_sessions,cart_items,carts,products,brands,product_types,members CASCADE',
  );
  for (const [id, email, role] of [
    [ids.admin, 'admin@example.test', 'admin'],
    [ids.member, credentials.email, 'member'],
    [ids.other, 'other@example.test', 'member'],
  ])
    await db.query('INSERT INTO members(id,email,name,password_hash,role) VALUES($1,$2,$3,$4,$5)', [
      id,
      email,
      'Test member',
      hash,
      role,
    ]);
  await db.query('INSERT INTO brands(id,name) VALUES($1,$2)', [ids.brand, 'Demo']);
  await db.query('INSERT INTO product_types(id,name) VALUES($1,$2)', [ids.type, 'Test type']);
  await db.query(
    'INSERT INTO products(id,sku,name,price,brand_id,type_id) VALUES($1,$2,$3,$4,$5,$6)',
    [ids.product, 'TEST-001', 'Original product', '19.95', ids.brand, ids.type],
  );
});
afterAll(async () => {
  await close();
  if (directory) await rm(directory, { recursive: true, force: true });
});
describe('shop integration with isolated PostgreSQL', () => {
  it('restricts the dashboard to admins and returns zero-filled empty periods', async () => {
    expect((await request(app).get('/api/admin/dashboard')).status).toBe(401);
    expect(
      (
        await request(app)
          .get('/api/admin/dashboard')
          .set('Cookie', await cookie())
      ).status,
    ).toBe(403);
    const a = await adminCookie();
    const result = await request(app).get('/api/admin/dashboard').set('Cookie', a);
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      days: 30,
      timeZone: 'Asia/Bangkok',
      revenue: '0.00',
      orderCount: 0,
      itemsSold: 0,
      averageOrder: '0.00',
      allTimeRevenue: '0.00',
      productCount: 1,
      memberCount: 2,
      topProducts: [],
      recentOrders: [],
    });
    expect(result.body.daily).toHaveLength(30);
    expect(
      result.body.daily.every(
        (d: { revenue: string; orders: number }) => d.revenue === '0.00' && d.orders === 0,
      ),
    ).toBe(true);
    expect((await request(app).get('/api/admin/dashboard?days=8').set('Cookie', a)).status).toBe(
      400,
    );
    expect(
      (await request(app).get('/api/admin/dashboard?days=invalid').set('Cookie', a)).status,
    ).toBe(400);
  });
  it('calculates dashboard sales from snapshots, excludes drafts, and respects Bangkok calendar periods', async () => {
    async function order(daysAgo: number, quantity: number) {
      const id = randomUUID();
      await db.query('INSERT INTO carts(id,member_id) VALUES($1,$2)', [id, ids.member]);
      await db.query(
        'INSERT INTO cart_items(cart_id,product_id,quantity,unit_price,product_name) VALUES($1,$2,$3,19.95,$4)',
        [id, ids.product, quantity, 'Original product'],
      );
      await db.query(
        "UPDATE carts SET status='confirmed',confirmed_at=((now() AT TIME ZONE 'Asia/Bangkok')::date-$2::int)::timestamp AT TIME ZONE 'Asia/Bangkok' WHERE id=$1",
        [id, daysAgo],
      );
      return id;
    }
    const today = await order(0, 2);
    await order(6, 1);
    await order(7, 4);
    await order(35, 5);
    await db.query("UPDATE products SET price=999,name='Changed name' WHERE id=$1", [ids.product]);
    const c = await cookie();
    await request(app)
      .post('/api/cart/items')
      .set('Cookie', c)
      .send({ productId: ids.product, quantity: 99 });
    const a = await adminCookie();
    const result = await request(app).get('/api/admin/dashboard?days=7').set('Cookie', a);
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      revenue: '59.85',
      orderCount: 2,
      itemsSold: 3,
      averageOrder: '29.93',
      allTimeRevenue: '239.40',
    });
    expect(result.body.daily).toHaveLength(7);
    expect(result.body.daily[0]).toMatchObject({ revenue: '19.95', orders: 1 });
    expect(result.body.daily[6]).toMatchObject({ revenue: '39.90', orders: 1 });
    expect(result.body.recentOrders[0]).toMatchObject({
      id: today,
      total: '39.90',
      memberName: 'Test member',
    });
    expect(result.body.topProducts).toEqual([
      { id: ids.product, name: 'Original product', quantity: 3, revenue: '59.85' },
    ]);
    const month = await request(app).get('/api/admin/dashboard?days=30').set('Cookie', a);
    expect(month.body).toMatchObject({ revenue: '139.65', orderCount: 3, itemsSold: 7 });
    const quarter = await request(app).get('/api/admin/dashboard?days=90').set('Cookie', a);
    expect(quarter.body).toMatchObject({ revenue: '239.40', orderCount: 4, itemsSold: 12 });
  });
  it('keeps session checks and logout outside the credential-attempt rate limit', async () => {
    const limitedApp = createApp(async () => {}, { db, secret, uploadDir: directory });
    for (let attempt = 0; attempt < 45; attempt++) {
      expect((await request(limitedApp).get('/api/auth/me')).status).toBe(401);
    }
    const signIn = await request(limitedApp).post('/api/auth/login').send(credentials);
    expect(signIn.status).toBe(200);
    const sessionCookie = signIn.headers['set-cookie'][0].split(';')[0];
    for (let attempt = 0; attempt < 39; attempt++) {
      expect((await request(limitedApp).post('/api/auth/login').send({})).status).toBe(400);
    }
    const blocked = await request(limitedApp).post('/api/auth/login').send(credentials);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    expect((await request(limitedApp).post('/api/auth/register').send({})).status).toBe(429);
    expect(
      (await request(limitedApp).get('/api/auth/me').set('Cookie', sessionCookie)).status,
    ).toBe(200);
    expect(
      (await request(limitedApp).post('/api/auth/logout').set('Cookie', sessionCookie)).status,
    ).toBe(204);
    expect(
      (await request(limitedApp).get('/api/auth/me').set('Cookie', sessionCookie)).status,
    ).toBe(401);
  });
  it('blocks direct browser-role table reads with RLS and documents every API group', async () => {
    const connection = await db.connect();
    try {
      await connection.query('BEGIN');
      await connection.query('CREATE ROLE browser_probe');
      await connection.query('GRANT USAGE ON SCHEMA public TO browser_probe');
      await connection.query('GRANT SELECT ON members,products,carts TO browser_probe');
      await connection.query('SET LOCAL ROLE browser_probe');
      expect((await connection.query('SELECT id FROM members')).rows).toHaveLength(0);
      expect((await connection.query('SELECT id FROM products')).rows).toHaveLength(0);
    } finally {
      await connection.query('ROLLBACK');
      connection.release();
    }
    const spec = (await request(app).get('/api/openapi.json')).body;
    for (const endpoint of [
      '/api/auth/login',
      '/api/products',
      '/api/cart/confirm',
      '/api/orders/{id}',
      '/api/admin/members/{id}',
    ])
      expect(spec.paths[endpoint]).toBeDefined();
    expect(
      spec.paths['/api/products'].post.requestBody.content['application/json'].example.price,
    ).toBe(199);
    expect(spec.components.securitySchemes.cookieAuth.name).toBe('token');
  });
  it('registers only members, normalizes email, rejects duplicates and invalid input', async () => {
    expect(
      (
        await request(app)
          .post('/api/auth/register')
          .send({ ...credentials, name: 'New', role: 'admin' })
      ).status,
    ).toBe(400);
    const r = await request(app)
      .post('/api/auth/register')
      .send({ email: 'NEW@EXAMPLE.TEST', password: credentials.password, name: 'New' });
    expect(r.status).toBe(201);
    expect(r.body.email).toBe('new@example.test');
    expect(r.body.role).toBe('member');
    expect(r.body).not.toHaveProperty('password_hash');
    expect(
      (
        await request(app)
          .post('/api/auth/register')
          .send({ email: 'new@example.test', password: credentials.password, name: 'New' })
      ).status,
    ).toBe(409);
    expect(
      (
        await request(app)
          .post('/api/auth/register')
          .send({ email: 'bad', password: 'short', name: '' })
      ).status,
    ).toBe(400);
  });
  it('authenticates, returns safe account data, updates profile and revokes logout', async () => {
    const c = await cookie();
    expect((await request(app).get('/api/auth/me').set('Cookie', c)).body.email).toBe(
      credentials.email,
    );
    const changed = await request(app)
      .patch('/api/members/me')
      .set('Cookie', c)
      .send({ name: 'New name' });
    expect(changed.body.name).toBe('New name');
    expect(changed.body).not.toHaveProperty('password_hash');
    expect((await request(app).post('/api/auth/logout').set('Cookie', c)).status).toBe(204);
    expect((await request(app).get('/api/auth/me').set('Cookie', c)).status).toBe(401);
  });
  it('rejects bad credentials, forged, expired, and missing sessions and cross-site writes', async () => {
    expect(
      (
        await request(app)
          .post('/api/auth/login')
          .send({ ...credentials, password: 'wrong' })
      ).status,
    ).toBe(401);
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const expired = jwt.sign({ sid: randomUUID() }, secret, { subject: ids.member, expiresIn: -1 });
    expect((await request(app).get('/api/auth/me').set('Cookie', `token=${expired}`)).status).toBe(
      401,
    );
    expect((await request(app).get('/api/auth/me').set('Cookie', 'token=fake')).status).toBe(401);
    const missing = jwt.sign({ sid: randomUUID() }, secret, { subject: ids.member });
    expect((await request(app).get('/api/auth/me').set('Cookie', `token=${missing}`)).status).toBe(
      401,
    );
    expect(
      (
        await request(app)
          .post('/api/auth/login')
          .set('Origin', 'https://external.invalid')
          .send(credentials)
      ).status,
    ).toBe(403);
  });
  it('enforces admin access, suspension, role changes and last-active-admin protection', async () => {
    const c = await cookie(),
      a = await adminCookie();
    expect((await request(app).get('/api/admin/members').set('Cookie', c)).status).toBe(403);
    expect(
      (
        await request(app)
          .patch(`/api/admin/members/${ids.admin}`)
          .set('Cookie', a)
          .send({ role: 'member', status: 'active' })
      ).status,
    ).toBe(409);
    expect(
      (
        await request(app)
          .patch(`/api/admin/members/${ids.admin}`)
          .set('Cookie', a)
          .send({ role: 'admin', status: 'suspended' })
      ).status,
    ).toBe(409);
    expect(
      (
        await request(app)
          .patch(`/api/admin/members/${ids.member}`)
          .set('Cookie', a)
          .send({ role: 'member', status: 'suspended' })
      ).status,
    ).toBe(200);
    expect((await request(app).get('/api/auth/me').set('Cookie', c)).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send(credentials)).status).toBe(403);
    await request(app)
      .patch(`/api/admin/members/${ids.member}`)
      .set('Cookie', a)
      .send({ role: 'admin', status: 'active' });
    const promoted = await cookie();
    expect((await request(app).get('/api/admin/members').set('Cookie', promoted)).status).toBe(200);
  });
  it('creates admins, prevents two admins from concurrently removing the last active admin', async () => {
    const a = await adminCookie();
    const created = await request(app).post('/api/admin/members').set('Cookie', a).send({
      email: 'admin2@example.test',
      password: credentials.password,
      name: 'Second admin',
      role: 'admin',
    });
    expect(created.status).toBe(201);
    const b = await cookie('admin2@example.test');
    const results = await Promise.all([
      request(app)
        .patch(`/api/admin/members/${ids.admin}`)
        .set('Cookie', a)
        .send({ role: 'member', status: 'active' }),
      request(app)
        .patch(`/api/admin/members/${created.body.id}`)
        .set('Cookie', b)
        .send({ role: 'member', status: 'active' }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(
      (
        await db.query(
          "SELECT count(*)::int AS count FROM members WHERE role='admin' AND status='active'",
        )
      ).rows[0].count,
    ).toBe(1);
  });
  it('browses publicly, searches, filters, validates products, and permits only admin edits', async () => {
    const list = await request(app).get('/api/products?q=Original');
    expect(list.body.total).toBe(1);
    expect((await request(app).get('/api/products?q=no-match')).body.total).toBe(0);
    expect(
      (await request(app).get(`/api/products?brandId=${ids.brand}&typeId=${ids.type}`)).body.total,
    ).toBe(1);
    const body = {
      sku: 'NEW-001',
      name: 'New',
      description: 'Description',
      price: 4.55,
      brandId: ids.brand,
      typeId: ids.type,
    };
    const c = await cookie(),
      a = await adminCookie();
    expect((await request(app).post('/api/products').set('Cookie', c).send(body)).status).toBe(403);
    const p = await request(app).post('/api/products').set('Cookie', a).send(body);
    expect(p.status).toBe(201);
    expect(
      (
        await request(app)
          .put(`/api/products/${p.body.id}`)
          .set('Cookie', a)
          .send({ ...body, price: -1 })
      ).status,
    ).toBe(400);
    const edited = await request(app)
      .put(`/api/products/${p.body.id}`)
      .set('Cookie', a)
      .send({ ...body, name: 'Edited', price: 10 });
    expect(edited.body.name).toBe('Edited');
    expect((await request(app).get('/api/products/not-a-uuid')).status).toBe(400);
  });
  it('keeps seeded product order stable across pages and changes it for another session', async () => {
    for (let index = 0; index < 25; index++)
      await db.query(
        'INSERT INTO products(id,sku,name,description,price,brand_id,type_id) VALUES($1,$2,$3,$4,$5,$6,$7)',
        [
          randomUUID(),
          `RANDOM-${index}`,
          `Random product ${index}`,
          'Description',
          100,
          ids.brand,
          ids.type,
        ],
      );
    const first = await request(app).get('/api/products?seed=session-a&page=1');
    const second = await request(app).get('/api/products?seed=session-a&page=2');
    const again = await request(app).get('/api/products?seed=session-a&page=1');
    const other = await request(app).get('/api/products?seed=session-b&page=1');
    expect(first.status).toBe(200);
    const idsOf = (response: { body: { items: { id: string }[] } }) =>
      response.body.items.map((item) => item.id);
    expect(idsOf(first)).toEqual(idsOf(again));
    expect(new Set([...idsOf(first), ...idsOf(second)]).size).toBe(24);
    expect(idsOf(first)).not.toEqual(idsOf(other));
    expect((await request(app).get('/api/products?seed=invalid%20seed')).status).toBe(400);
  });
  it('validates and normalizes real images, rejects disguised and oversize uploads', async () => {
    const c = await cookie(),
      a = await adminCookie();
    const bytes = await sharp({
      create: { width: 10, height: 10, channels: 3, background: '#aabbcc' },
    })
      .png()
      .toBuffer();
    const photo = await request(app)
      .post('/api/members/me/photo')
      .set('Cookie', c)
      .attach('file', bytes, 'picture.png');
    expect(photo.status).toBe(200);
    expect(photo.body.url).toMatch(/^\/api\/uploads\/[a-f0-9-]+\.webp$/);
    expect(
      (await sharp(await readFile(path.join(directory, path.basename(photo.body.url)))).metadata())
        .format,
    ).toBe('webp');
    expect(
      (
        await request(app)
          .post(`/api/products/${ids.product}/image`)
          .set('Cookie', c)
          .attach('file', bytes, 'picture.png')
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/products/${ids.product}/image`)
          .set('Cookie', a)
          .attach('file', bytes, 'picture.png')
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .post('/api/members/me/photo')
          .set('Cookie', c)
          .attach('file', Buffer.from('not an image'), 'fake.jpg')
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .post('/api/members/me/photo')
          .set('Cookie', c)
          .attach('file', Buffer.alloc(5 * 1024 * 1024 + 1), 'huge.jpg')
      ).status,
    ).toBe(413);
  });
  it('manages quantities and removals, ignores neither forged prices nor customer IDs, and rejects empty checkout', async () => {
    const c = await cookie();
    expect(
      (
        await request(app)
          .post('/api/cart/items')
          .set('Cookie', c)
          .send({ productId: ids.product, quantity: 1, price: 0.01 })
      ).status,
    ).toBe(400);
    let cart = await request(app)
      .post('/api/cart/items')
      .set('Cookie', c)
      .send({ productId: ids.product, quantity: 2 });
    expect(cart.body.total).toBe('39.90');
    expect(
      (
        await request(app)
          .patch(`/api/cart/items/${ids.product}`)
          .set('Cookie', c)
          .send({ quantity: 0 })
      ).status,
    ).toBe(400);
    cart = await request(app)
      .patch(`/api/cart/items/${ids.product}`)
      .set('Cookie', c)
      .send({ quantity: 3 });
    expect(cart.body.quantity).toBe(3);
    cart = await request(app).delete(`/api/cart/items/${ids.product}`).set('Cookie', c);
    expect(cart.body.items).toHaveLength(0);
    expect(
      (await request(app).post('/api/cart/confirm').set('Cookie', c).send({ cartId: cart.body.id }))
        .status,
    ).toBe(409);
    await request(app)
      .post('/api/cart/items')
      .set('Cookie', c)
      .send({ productId: ids.product, quantity: 1 });
    expect((await request(app).delete('/api/cart').set('Cookie', c)).body.quantity).toBe(0);
  });
  it('checks ownership, snapshots prices, serializes checkout, and makes purchases immutable', async () => {
    const c = await cookie(),
      other = await cookie('other@example.test'),
      a = await adminCookie();
    const draft = await request(app)
      .post('/api/cart/items')
      .set('Cookie', c)
      .send({ productId: ids.product, quantity: 2 });
    expect(
      (
        await request(app)
          .post('/api/cart/confirm')
          .set('Cookie', other)
          .send({ cartId: draft.body.id })
      ).status,
    ).toBe(404);
    const confirmed = await Promise.all([
      request(app).post('/api/cart/confirm').set('Cookie', c).send({ cartId: draft.body.id }),
      request(app).post('/api/cart/confirm').set('Cookie', c).send({ cartId: draft.body.id }),
    ]);
    expect(confirmed.map((r) => r.status).sort()).toEqual([201, 409]);
    await db.query('UPDATE products SET price=999,name=$1 WHERE id=$2', [
      'Changed later',
      ids.product,
    ]);
    const order = await request(app).get(`/api/orders/${draft.body.id}`).set('Cookie', c);
    expect(order.body.total).toBe('39.90');
    expect(order.body.items[0].name).toBe('Original product');
    expect(
      (await request(app).get(`/api/orders/${draft.body.id}`).set('Cookie', other)).status,
    ).toBe(404);
    expect((await request(app).get(`/api/orders/${draft.body.id}`).set('Cookie', a)).status).toBe(
      200,
    );
    expect((await request(app).get('/api/orders').set('Cookie', c)).body).toHaveLength(1);
    expect(
      (await request(app).get(`/api/admin/members/${ids.member}/orders`).set('Cookie', a)).body,
    ).toHaveLength(1);
    await expect(
      db.query('DELETE FROM cart_items WHERE cart_id=$1', [draft.body.id]),
    ).rejects.toThrow('immutable');
    await expect(db.query('DELETE FROM carts WHERE id=$1', [draft.body.id])).rejects.toThrow(
      'immutable',
    );
    expect((await request(app).get('/api/cart').set('Cookie', c)).body.items).toHaveLength(0);
  });
  it('preserves simultaneous cart additions without losing quantities', async () => {
    const c = await cookie();
    const results = await Promise.all(
      [1, 2, 3].map(() =>
        request(app)
          .post('/api/cart/items')
          .set('Cookie', c)
          .send({ productId: ids.product, quantity: 1 }),
      ),
    );
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect((await request(app).get('/api/cart').set('Cookie', c)).body.quantity).toBe(3);
  });
});
