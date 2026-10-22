import { z } from 'zod';
export const uuid = z.string().uuid();
export const email = z.string().trim().toLowerCase().email().max(254);
export const password = z
  .string()
  .min(8)
  .refine(
    (value) => Buffer.byteLength(value, 'utf8') <= 72,
    'Password must be at most 72 UTF-8 bytes',
  );
export const name = z.string().trim().min(1).max(100);
export const registerSchema = z.object({ email, password, name }).strict();
export const loginSchema = z.object({ email, password: z.string().min(1).max(200) }).strict();
export const memberSchema = z.object({ name }).strict();
export const accessSchema = z
  .object({ role: z.enum(['member', 'admin']), status: z.enum(['active', 'suspended']) })
  .strict();
export const adminCreateSchema = registerSchema.extend({
  role: z.enum(['member', 'admin']).default('admin'),
});
export const productSchema = z
  .object({
    sku: z.string().trim().min(1).max(40),
    name: z.string().trim().min(1).max(150),
    description: z.string().trim().max(3000).default(''),
    price: z
      .number()
      .finite()
      .min(0)
      .max(9999999999.99)
      .refine(
        (v) => Math.abs(v * 100 - Math.round(v * 100)) < 0.001,
        'Use at most two decimal places',
      ),
    brandId: uuid,
    typeId: uuid,
  })
  .strict();
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
