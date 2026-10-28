import type { ImageStorage } from '../services/image-storage.js';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { Database } from '../db/database.js';
import { transaction } from '../db/database.js';
import { requireAuth, adminOnly, memberOnly } from '../middleware/auth.js';
import { createMember, login, memberFields } from '../services/auth.js';
import {
  uuid,
  registerSchema,
  loginSchema,
  memberSchema,
  adminCreateSchema,
  accessSchema,
  productSchema,
  HttpError,
} from '../services/validation.js';
import { product, products, saveProduct } from '../services/products.js';
import {
  getCart,
  setCartItem,
  clearCart,
  checkout,
  orderList,
  cartDetail,
} from '../services/carts.js';
import { receiveImage, saveImage } from '../services/uploads.js';
import { dashboard } from '../services/dashboard.js';

export interface ShopOptions {
  db: Database;
  secret: string;
  uploadDir: string;
  imageStorage?: ImageStorage;
  trustProxy?: boolean;
  production?: boolean;
  allowedOrigins?: string[];
  rateLimit?: boolean;
}
export function shopRoutes(options: ShopOptions) {
  const { db, secret } = options;
  const router = Router();
  const auth = requireAuth(db, secret);
  const cookie = {
    httpOnly: true,
    secure: !!options.production,
    sameSite: 'strict' as const,
    path: '/api',
    maxAge: 3600000,
  };
  // Same-origin cookie API: cross-site writes are rejected, including login CSRF.
  router.use((req, _res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const origin = req.get('origin');
      const ownOrigin = `${req.protocol}://${req.get('host')}`;
      if (
        req.get('sec-fetch-site') === 'cross-site' ||
        (origin && origin !== ownOrigin && !options.allowedOrigins?.includes(origin))
      )
        return next(new HttpError(403, 'Requests from this website are not allowed.'));
    }
    next();
  });
  if (options.rateLimit !== false)
    // Routine session checks and logout must not consume credential-attempt limits.
    router.post(
      ['/auth/login', '/auth/register'],
      rateLimit({
        windowMs: 15 * 60000,
        limit: 40,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: {
          message:
            'Too many sign-in or registration attempts. Please wait 15 minutes and try again.',
        },
      }),
    );
  router.post('/auth/register', async (req, res) => {
    const member = await createMember(db, registerSchema.parse(req.body));
    res.status(201).json(member);
  });
  router.post('/auth/login', async (req, res) => {
    const result = await login(db, loginSchema.parse(req.body), secret);
    res.cookie('token', result.token, cookie).json(result.member);
  });
  router.post('/auth/logout', auth, async (req, res) => {
    await db.query('UPDATE auth_sessions SET revoked_at=now() WHERE id=$1', [req.sessionId]);
    res.clearCookie('token', cookie).status(204).end();
  });
  router.get('/auth/me', auth, (req, res) => {
    res.json(req.member);
  });
  router.patch('/members/me', auth, async (req, res) => {
    const { name } = memberSchema.parse(req.body);
    const result = await db.query(
      `UPDATE members SET name=$1 WHERE id=$2 RETURNING ${memberFields}`,
      [name, req.member!.id],
    );
    res.json(result.rows[0]);
  });
  router.post('/members/me/photo', auth, receiveImage, async (req, res) => {
    const url = await saveImage(req.file, options.uploadDir, options.imageStorage);
    await db.query('UPDATE members SET photo_url=$1 WHERE id=$2', [url, req.member!.id]);
    res.json({ url });
  });

  router.get('/products', async (req, res) => {
    const input = z
      .object({
        q: z.string().max(150).optional(),
        brandId: uuid.optional(),
        typeId: uuid.optional(),
        sort: z
          .enum(['featured', 'newest', 'price-asc', 'price-desc', 'name-asc'])
          .default('featured'),
        page: z.coerce.number().int().min(1).max(100000).default(1),
        seed: z
          .string()
          .regex(/^[a-zA-Z0-9_-]{1,64}$/)
          .optional(),
      })
      .parse(req.query);
    res.json(await products(db, input));
  });
  router.get('/products/:id', async (req, res) => {
    res.json(await product(db, uuid.parse(req.params.id)));
  });
  router.post('/products', auth, adminOnly, async (req, res) => {
    res.status(201).json(await saveProduct(db, productSchema.parse(req.body)));
  });
  router.put('/products/:id', auth, adminOnly, async (req, res) => {
    res.json(await saveProduct(db, productSchema.parse(req.body), uuid.parse(req.params.id)));
  });
  router.post('/products/:id/image', auth, adminOnly, receiveImage, async (req, res) => {
    const id = uuid.parse(req.params.id);
    await product(db, id);
    const url = await saveImage(req.file, options.uploadDir, options.imageStorage);
    await db.query('UPDATE products SET image_url=$1,updated_at=now() WHERE id=$2', [url, id]);
    res.json({ url });
  });
  for (const [endpoint, table] of [
    ['brands', 'brands'],
    ['product-types', 'product_types'],
  ]) {
    router.get(`/${endpoint}`, async (_req, res) => {
      res.json((await db.query(`SELECT id,name FROM ${table} ORDER BY name`)).rows);
    });
    router.post(`/${endpoint}`, auth, adminOnly, async (req, res) => {
      const { name } = memberSchema.parse(req.body);
      res
        .status(201)
        .json(
          (
            await db.query(
              `INSERT INTO ${table}(id,name) VALUES(gen_random_uuid(),$1) RETURNING id,name`,
              [name],
            )
          ).rows[0],
        );
    });
  }

  router.get('/cart', auth, memberOnly, async (req, res) => {
    res.json(await getCart(db, req.member!.id));
  });
  router.post('/cart/items', auth, memberOnly, async (req, res) => {
    const input = z
      .object({ productId: uuid, quantity: z.number().int().min(1).max(999) })
      .strict()
      .parse(req.body);
    res.json(await setCartItem(db, req.member!.id, input.productId, input.quantity, 'add'));
  });
  router.patch('/cart/items/:id', auth, memberOnly, async (req, res) => {
    const { quantity } = z
      .object({ quantity: z.number().int().min(1).max(999) })
      .strict()
      .parse(req.body);
    res.json(await setCartItem(db, req.member!.id, uuid.parse(req.params.id), quantity, 'set'));
  });
  router.delete('/cart/items/:id', auth, memberOnly, async (req, res) => {
    res.json(await setCartItem(db, req.member!.id, uuid.parse(req.params.id), 0, 'delete'));
  });
  router.delete('/cart', auth, memberOnly, async (req, res) => {
    res.json(await clearCart(db, req.member!.id));
  });
  router.post('/cart/confirm', auth, memberOnly, async (req, res) => {
    const { cartId } = z.object({ cartId: uuid }).strict().parse(req.body);
    res.status(201).json(await checkout(db, req.member!.id, cartId));
  });
  router.get('/orders', auth, async (req, res) => {
    res.json(await orderList(db, req.member!.id));
  });
  router.get('/orders/:id', auth, async (req, res) => {
    const result = await cartDetail(db, uuid.parse(req.params.id));
    if (
      result.status !== 'confirmed' ||
      (req.member!.role !== 'admin' && result.memberId !== req.member!.id)
    )
      throw new HttpError(404, 'Order not found.');
    res.json(result);
  });

  router.get('/admin/dashboard', auth, adminOnly, async (req, res) => {
    const { days } = z
      .object({
        days: z.coerce
          .number()
          .pipe(z.union([z.literal(7), z.literal(30), z.literal(90)]))
          .default(30),
      })
      .parse(req.query);
    res.json(await dashboard(db, days));
  });
  router.get('/admin/members', auth, adminOnly, async (req, res) => {
    res.json(
      (
        await db.query(
          `SELECT ${memberFields},created_at AS "createdAt" FROM members ORDER BY created_at DESC`,
        )
      ).rows,
    );
  });
  router.post('/admin/members', auth, adminOnly, async (req, res) => {
    res.status(201).json(await createMember(db, adminCreateSchema.parse(req.body)));
  });
  router.get('/admin/members/:id/orders', auth, adminOnly, async (req, res) => {
    res.json(await orderList(db, uuid.parse(req.params.id)));
  });
  router.patch('/admin/members/:id', auth, adminOnly, async (req, res) => {
    const id = uuid.parse(req.params.id),
      input = accessSchema.parse(req.body);
    const result = await transaction(db, async (tx) => {
      // Serializes promotions/demotions so concurrent requests cannot remove the last active admin.
      await tx.query('LOCK TABLE members IN SHARE ROW EXCLUSIVE MODE');
      const actor = await tx.query(
        "SELECT id FROM members WHERE id=$1 AND role='admin' AND status='active'",
        [req.member!.id],
      );
      if (!actor.rowCount) throw new HttpError(403, 'Your administrator permissions have changed.');
      const target = await tx.query('SELECT role,status FROM members WHERE id=$1', [id]);
      if (!target.rowCount) throw new HttpError(404, 'Member not found.');
      if (
        target.rows[0].role === 'admin' &&
        target.rows[0].status === 'active' &&
        (input.role !== 'admin' || input.status !== 'active')
      ) {
        const count = await tx.query(
          "SELECT count(*)::int AS count FROM members WHERE role='admin' AND status='active'",
        );
        if (count.rows[0].count <= 1)
          throw new HttpError(409, 'At least one active administrator is required.');
      }
      const updated = await tx.query(
        `UPDATE members SET role=$1,status=$2 WHERE id=$3 RETURNING ${memberFields}`,
        [input.role, input.status, id],
      );
      if (input.status === 'suspended' || target.rows[0].role !== input.role)
        await tx.query('UPDATE auth_sessions SET revoked_at=now() WHERE member_id=$1', [id]);
      return updated.rows[0];
    });
    res.json(result);
  });
  return router;
}
