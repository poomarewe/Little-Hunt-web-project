// A repeatable HTTP exercise with a disposable PGlite database. Never imports runtime/env
// configuration and never contacts the user's running server or production database.
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import express from 'express';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { testDatabase } from '../database.js';
import { createApp } from '../../src/create-app.js';
import { migrate } from '../../src/db/migrate.js';
import type { Database, Queryable } from '../../src/db/database.js';

const label = process.argv[2];
if (!/^[a-z-]+$/.test(label || '')) throw new Error('Supply a report label, such as baseline.');
const isolated = testDatabase();
const context = new AsyncLocalStorage<string>();
type Metric = { durations: number[]; sql: number; unexpected: number };
let metrics = new Map<string, Metric>();
function metric(name: string) {
  if (!metrics.has(name)) metrics.set(name, { durations: [], sql: 0, unexpected: 0 });
  return metrics.get(name)!;
}
function counted(source: Queryable): Queryable {
  return {
    async query(sql, values) {
      const name = context.getStore();
      if (name) metric(name).sql++;
      return source.query(sql, values);
    },
  };
}
const db: Database = {
  ...counted(isolated.db),
  async connect() {
    const connection = await isolated.db.connect();
    return { ...counted(connection), release: () => connection.release() };
  },
};
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const percentile = (values: number[], p: number) => {
  const sorted = [...values].sort((a, b) => a - b);
  return Number((sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)] || 0).toFixed(2));
};
const secret = 'performance-test-only-not-a-production-secret-012345';
const password = 'Performance-test-password-123';
const brand = randomUUID(),
  category = randomUUID(),
  product = randomUUID(),
  small = randomUUID();
const stages = [];
try {
  await migrate(db);
  const hash = await bcrypt.hash(password, 11);
  await db.query('INSERT INTO brands(id,name) VALUES($1,$2)', [brand, 'Benchmark studio']);
  await db.query('INSERT INTO product_types(id,name) VALUES($1,$2)', [category, 'Test goods']);
  for (let i = 0; i < 50; i++) {
    await db.query(
      'INSERT INTO products(id,sku,name,price,brand_id,type_id) VALUES($1,$2,$3,$4,$5,$6)',
      [
        i === 0 ? product : i === 1 ? small : randomUUID(),
        `BENCH-${i}`,
        `Benchmark product ${i}`,
        i === 1 ? '0.10' : '19.95',
        brand,
        category,
      ],
    );
    await db.query('INSERT INTO members(id,email,name,password_hash) VALUES($1,$2,$3,$4)', [
      randomUUID(),
      `shopper${i}@example.test`,
      `Test shopper ${i}`,
      hash,
    ]);
  }
  const inner = createApp(
    async () => {
      await db.query('SELECT 1');
    },
    { db, secret, uploadDir: 'unused', rateLimit: false },
  );
  const app = express();
  app.use((req, _res, next) => context.run(req.header('x-benchmark-step') || 'other', next));
  app.use(inner);
  // Warm the engine/HTTP stack before measuring.
  await request(app).get('/api/products');
  for (const users of [10, 25, 50]) {
    await db.query('TRUNCATE cart_items,carts,auth_sessions CASCADE');
    metrics = new Map();
    const failures: string[] = [];
    async function call(
      step: string,
      method: 'get' | 'post' | 'patch',
      url: string,
      cookie?: string,
      body?: object,
      expected = 200,
    ) {
      const start = performance.now();
      let req = request(app)
        [method](url)
        .set('x-benchmark-step', step)
        .timeout({ response: 30000, deadline: 45000 });
      if (cookie) req = req.set('Cookie', cookie);
      if (body) req = req.send(body);
      const result = await req;
      metric(step).durations.push(performance.now() - start);
      if (result.status !== expected) {
        metric(step).unexpected++;
        throw new Error(`${step}: expected ${expected}, received ${result.status}`);
      }
      return result;
    }
    const start = performance.now();
    await Promise.all(
      Array.from({ length: users }, async (_, index) => {
        try {
          await pause(index * 10);
          await call('browse', 'get', '/api/products?seed=benchmark');
          await pause(300);
          await call('search', 'get', '/api/products?q=Benchmark');
          await pause(300);
          await call('product', 'get', `/api/products/${product}`);
          await pause(500);
          const login = await call('login', 'post', '/api/auth/login', undefined, {
            email: `shopper${index}@example.test`,
            password,
          });
          const cookie = (login.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
          const added = await call('add', 'post', '/api/cart/items', cookie, {
            productId: product,
            quantity: 1,
          });
          assert.equal(added.body.total, '19.95');
          await pause(350);
          const cart = await call('cart', 'get', '/api/cart', cookie);
          assert.equal(cart.body.quantity, 1);
          await call('quantity', 'patch', `/api/cart/items/${product}`, cookie, { quantity: 2 });
          const twoItems = await call('add', 'post', '/api/cart/items', cookie, {
            productId: small,
            quantity: 3,
          });
          assert.equal(twoItems.body.total, '40.20');
          await pause(500);
          const order = await call(
            'checkout',
            'post',
            '/api/cart/confirm',
            cookie,
            { cartId: cart.body.id },
            201,
          );
          assert.equal(order.body.quantity, 5);
          assert.equal(order.body.total, '40.20');
          const saved = await call('order', 'get', `/api/orders/${cart.body.id}`, cookie);
          assert.equal(saved.body.total, '40.20');
          await call(
            'repeat-checkout',
            'post',
            '/api/cart/confirm',
            cookie,
            { cartId: cart.body.id },
            409,
          );
          const empty = await call('empty-cart', 'get', '/api/cart', cookie);
          assert.equal(empty.body.quantity, 0);
        } catch (error) {
          failures.push(error instanceof Error ? error.message : String(error));
        }
      }),
    );
    const elapsed = performance.now() - start;
    const confirmed = await db.query(
      "SELECT count(*)::int AS count FROM carts WHERE status='confirmed'",
    );
    assert.equal(confirmed.rows[0].count, users, 'Exactly one confirmed order per shopper');
    const endpoints = Object.fromEntries(
      [...metrics].map(([name, value]) => [
        name,
        {
          requests: value.durations.length,
          sql: value.sql,
          sqlPerRequest: value.sql / value.durations.length,
          p50Ms: percentile(value.durations, 0.5),
          p95Ms: percentile(value.durations, 0.95),
          unexpectedStatuses: value.unexpected,
        },
      ]),
    );
    const durations = [...metrics.values()].flatMap((value) => value.durations);
    const stage = {
      users,
      requests: durations.length,
      elapsedMs: Math.round(elapsed),
      requestsPerSecond: Number((durations.length / (elapsed / 1000)).toFixed(2)),
      p95Ms: percentile(durations, 0.95),
      sql: [...metrics.values()].reduce((sum, value) => sum + value.sql, 0),
      failures,
      confirmedOrders: confirmed.rows[0].count,
      endpoints,
    };
    stages.push(stage);
    console.log(JSON.stringify(stage));
    assert.equal(failures.length, 0, 'All shopping journeys must succeed');
  }
  const output = new URL('../../../docs/performance/', import.meta.url);
  await mkdir(output, { recursive: true });
  await writeFile(
    new URL(`${label}-load.json`, output),
    JSON.stringify(
      {
        environment: {
          engine: 'Disposable PGlite, serialized single connection',
          transport: 'Loopback HTTP through Supertest',
          fixture: '50 products; separate shopper accounts; bcrypt cost 11',
          pausesMs: [300, 300, 500, 350, 500],
          note: 'Accelerated shopping simulation, not a production capacity estimate. No production data or external services are used.',
        },
        stages,
      },
      null,
      2,
    ) + '\n',
  );
} finally {
  await isolated.close();
}
