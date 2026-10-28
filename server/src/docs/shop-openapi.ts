type Schema = Record<string, unknown>;
const string = { type: 'string' },
  uuid = { type: 'string', format: 'uuid' };
const object = (properties: Record<string, Schema>, required = Object.keys(properties)) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
});
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const array = (name: string) => ({ type: 'array', items: ref(name) });
const money = { type: 'string', example: '199.00' };
const quantity = { type: 'integer', minimum: 1, maximum: 999 };
export const shopSchemas = {
  Dashboard: object({
    days: { type: 'integer', enum: [7, 30, 90] },
    timeZone: { ...string, example: 'Asia/Bangkok' },
    revenue: money,
    orderCount: { type: 'integer' },
    itemsSold: { type: 'integer' },
    averageOrder: money,
    allTimeRevenue: money,
    productCount: { type: 'integer' },
    memberCount: { type: 'integer' },
    daily: {
      type: 'array',
      items: object({
        date: { ...string, format: 'date' },
        revenue: money,
        orders: { type: 'integer' },
      }),
    },
    recentOrders: {
      type: 'array',
      items: object({
        id: uuid,
        confirmedAt: { ...string, format: 'date-time' },
        quantity: { type: 'integer' },
        total: money,
        memberName: string,
      }),
    },
    topProducts: {
      type: 'array',
      items: object({ id: uuid, name: string, quantity: { type: 'integer' }, revenue: money }),
    },
  }),
  Member: object({
    id: uuid,
    email: { ...string, format: 'email' },
    name: string,
    role: { ...string, enum: ['member', 'admin'] },
    status: { ...string, enum: ['active', 'suspended'] },
    photoUrl: { ...string, nullable: true },
  }),
  Product: object({
    id: uuid,
    sku: string,
    name: string,
    description: string,
    price: money,
    brandId: uuid,
    typeId: uuid,
    brandName: string,
    typeName: string,
    imageUrl: { ...string, nullable: true },
  }),
  ProductInput: object(
    {
      sku: { ...string, maxLength: 40 },
      name: { ...string, maxLength: 150 },
      description: { ...string, maxLength: 3000 },
      price: { type: 'number', minimum: 0, maximum: 9999999999.99, multipleOf: 0.01 },
      brandId: uuid,
      typeId: uuid,
    },
    ['sku', 'name', 'price', 'brandId', 'typeId'],
  ),
  Registration: object({
    email: { ...string, format: 'email', example: 'you@example.com' },
    name: { ...string, maxLength: 100, example: 'Sample member' },
    password: {
      ...string,
      minLength: 8,
      description: 'Maximum 72 UTF-8 bytes',
      example: 'ChooseYourOwnPassword123',
    },
  }),
  Login: object({
    email: { ...string, format: 'email', example: 'you@example.com' },
    password: { ...string, example: 'ChooseYourOwnPassword123' },
  }),
  Cart: object(
    {
      id: { ...uuid, nullable: true },
      status: { ...string, enum: ['draft', 'confirmed'] },
      items: {
        type: 'array',
        items: object({
          productId: uuid,
          name: string,
          price: money,
          quantity,
          subtotal: money,
          imageUrl: { ...string, nullable: true },
        }),
      },
      quantity: { type: 'integer', minimum: 0 },
      total: money,
      confirmedAt: { ...string, format: 'date-time', nullable: true },
    },
    ['id', 'status', 'items', 'quantity', 'total'],
  ),
  Order: object({
    id: uuid,
    confirmedAt: { ...string, format: 'date-time' },
    quantity,
    total: money,
  }),
  Lookup: object({ id: uuid, name: string }),
  Image: object({
    file: {
      type: 'string',
      format: 'binary',
      description:
        'JPEG / PNG / WebP. Maximum 5 MB. File contents are decoded and converted to WebP.',
    },
  }),
  ImageResult: object({ url: { ...string, example: '/api/uploads/generated-id.webp' } }),
  Access: object({
    role: { ...string, enum: ['member', 'admin'] },
    status: { ...string, enum: ['active', 'suspended'] },
  }),
  Error: {
    type: 'object',
    properties: {
      message: { ...string, example: 'Invalid input.' },
      details: { type: 'array', items: object({ field: string, message: string }) },
    },
    required: ['message'],
  },
};
const productExample = {
  id: '10000000-0000-4000-8000-000000000003',
  sku: 'DEMO-001',
  name: 'Demo product 01',
  description: 'Demo content',
  price: '100.00',
  brandId: '10000000-0000-4000-8000-000000000001',
  typeId: '10000000-0000-4000-8000-000000000002',
  brandName: 'Inclass Demo',
  typeName: 'Sample products',
  imageUrl: '/api/uploads/demo-1.webp',
};
const memberExample = {
  id: '10000000-0000-4000-8000-000000000004',
  email: 'you@example.com',
  name: 'Sample member',
  role: 'member',
  status: 'active',
  photoUrl: null,
};
const cartExample = { id: null, status: 'draft', items: [], quantity: 0, total: '0.00' };
interface Endpoint {
  method: string;
  path: string;
  summary: string;
  access: string;
  input?: Schema;
  output?: Schema;
  example?: unknown;
  status?: number;
  description?: string;
  query?: string[];
  image?: boolean;
}
const endpoints: Endpoint[] = [
  {
    method: 'get',
    path: '/admin/dashboard',
    summary: 'View store sales and activity',
    access: 'admin',
    output: ref('Dashboard'),
    query: ['days'],
    description:
      'Confirmed order snapshots only; excludes drafts and future orders. Periods include today in Asia/Bangkok. Sales values do not represent collected payments. Product and member counts and all-time revenue are independent of the selected period.',
  },
  {
    method: 'post',
    path: '/auth/register',
    summary: 'Register an active member',
    access: 'public',
    input: ref('Registration'),
    output: ref('Member'),
    example: memberExample,
    status: 201,
    description: 'Public registration cannot select role or status.',
  },
  {
    method: 'post',
    path: '/auth/login',
    summary: 'Log in with email and password',
    access: 'public',
    input: ref('Login'),
    output: ref('Member'),
    example: memberExample,
    description:
      'Sets a one-hour HttpOnly, SameSite=Strict cookie scoped to /api, Secure in production. Suspended accounts are rejected. Auth routes are limited to 40 requests per 15 minutes per IP.',
  },
  {
    method: 'post',
    path: '/auth/logout',
    summary: 'Revoke the session and clear cookie',
    access: 'account',
    status: 204,
  },
  {
    method: 'get',
    path: '/auth/me',
    summary: 'Read the current account',
    access: 'account',
    output: ref('Member'),
    example: memberExample,
  },
  {
    method: 'patch',
    path: '/members/me',
    summary: 'Edit your own name',
    access: 'account',
    input: object({ name: { ...string, maxLength: 100 } }),
    output: ref('Member'),
    example: memberExample,
  },
  {
    method: 'post',
    path: '/members/me/photo',
    summary: 'Replace your profile photo',
    access: 'account',
    input: ref('Image'),
    output: ref('ImageResult'),
    image: true,
  },
  {
    method: 'get',
    path: '/products',
    summary: 'Browse, search and filter the catalog',
    access: 'public',
    query: ['q', 'brandId', 'typeId', 'sort', 'page', 'seed'],
    output: object({
      items: array('Product'),
      total: { type: 'integer' },
      page: { type: 'integer' },
      pageSize: { type: 'integer' },
    }),
    example: { items: [productExample], total: 1, page: 1, pageSize: 12 },
  },
  {
    method: 'get',
    path: '/products/{id}',
    summary: 'Read a product',
    access: 'public',
    output: ref('Product'),
    example: productExample,
  },
  {
    method: 'post',
    path: '/products',
    summary: 'Add a product',
    access: 'admin',
    input: ref('ProductInput'),
    output: ref('Product'),
    example: productExample,
    status: 201,
  },
  {
    method: 'put',
    path: '/products/{id}',
    summary: 'Edit a product',
    access: 'admin',
    input: ref('ProductInput'),
    output: ref('Product'),
    example: productExample,
  },
  {
    method: 'post',
    path: '/products/{id}/image',
    summary: 'Replace a product image',
    access: 'admin',
    input: ref('Image'),
    output: ref('ImageResult'),
    image: true,
  },
  {
    method: 'get',
    path: '/cart',
    summary: 'Read your current draft',
    access: 'member',
    output: ref('Cart'),
    example: cartExample,
  },
  {
    method: 'post',
    path: '/cart/items',
    summary: 'Add a product quantity to your draft',
    access: 'member',
    input: object({ productId: uuid, quantity }),
    output: ref('Cart'),
    example: cartExample,
    description:
      'No client price or member ID is accepted. The server reads product prices and derives ownership from the session.',
  },
  {
    method: 'patch',
    path: '/cart/items/{id}',
    summary: 'Set a draft product quantity',
    access: 'member',
    input: object({ quantity }),
    output: ref('Cart'),
    example: cartExample,
    description: 'Path id is a product UUID.',
  },
  {
    method: 'delete',
    path: '/cart/items/{id}',
    summary: 'Remove a product from your draft',
    access: 'member',
    output: ref('Cart'),
    example: cartExample,
  },
  {
    method: 'delete',
    path: '/cart',
    summary: 'Clear all items from your draft',
    access: 'member',
    output: ref('Cart'),
    example: cartExample,
  },
  {
    method: 'post',
    path: '/cart/confirm',
    summary: 'Confirm an immutable purchase',
    access: 'member',
    input: object({ cartId: uuid }),
    output: ref('Cart'),
    status: 201,
    description:
      'Transactionally snapshots current product names and prices. Rejects empty, foreign and already-confirmed carts. Concurrent duplicate confirmations result in one 201 and one 409. No payment is taken.',
  },
  {
    method: 'get',
    path: '/orders',
    summary: 'List your confirmed purchases',
    access: 'account',
    output: array('Order'),
    example: [],
  },
  {
    method: 'get',
    path: '/orders/{id}',
    summary: 'Read purchase details',
    access: 'owner or admin',
    output: ref('Cart'),
    description: 'Uses historical price/name snapshots. Another member receives 404.',
  },
  {
    method: 'get',
    path: '/admin/members',
    summary: 'List all member accounts',
    access: 'admin',
    output: array('Member'),
    example: [memberExample],
  },
  {
    method: 'post',
    path: '/admin/members',
    summary: 'Create a member or admin',
    access: 'admin',
    input: {
      allOf: [
        {
          type: 'object',
          properties: {
            email: { ...string, format: 'email' },
            name: string,
            password: { ...string, minLength: 8 },
            role: { ...string, enum: ['member', 'admin'], default: 'admin' },
          },
          required: ['email', 'name', 'password'],
          additionalProperties: false,
        },
      ],
    },
    output: ref('Member'),
    example: memberExample,
    status: 201,
  },
  {
    method: 'patch',
    path: '/admin/members/{id}',
    summary: 'Change role and suspension status',
    access: 'admin',
    input: ref('Access'),
    output: ref('Member'),
    example: memberExample,
    description:
      'Suspension or a role change revokes existing sessions. The last active admin cannot be demoted or suspended, including concurrent requests.',
  },
  {
    method: 'get',
    path: '/admin/members/{id}/orders',
    summary: 'View a member’s purchase history',
    access: 'admin',
    output: array('Order'),
    example: [],
  },
];
for (const name of ['brands', 'product-types'])
  endpoints.push(
    {
      method: 'get',
      path: `/${name}`,
      summary: `List ${name}`,
      access: 'public',
      output: array('Lookup'),
      example: [],
    },
    {
      method: 'post',
      path: `/${name}`,
      summary: `Create a ${name} lookup`,
      access: 'admin',
      input: object({ name: { ...string, maxLength: 100 } }),
      output: ref('Lookup'),
      status: 201,
    },
  );
export const shopPaths: Record<string, Record<string, unknown>> = {};
// Concrete request/response examples are generated from the same schemas Swagger displays.
function sample(schema: Schema): unknown {
  if (schema.$ref) {
    const name = String(schema.$ref).split('/').at(-1)!;
    return sample((shopSchemas as Record<string, Schema>)[name]);
  }
  if (schema.example !== undefined) return schema.example;
  if (schema.allOf) return Object.assign({}, ...(schema.allOf as Schema[]).map(sample));
  if (schema.type === 'object')
    return Object.fromEntries(
      Object.entries((schema.properties || {}) as Record<string, Schema>).map(([key, value]) => [
        key,
        sample(value),
      ]),
    );
  if (schema.type === 'array') return [];
  if (schema.default !== undefined) return schema.default;
  if (schema.enum) return (schema.enum as unknown[])[0];
  if (schema.type === 'number') return 199;
  if (schema.type === 'integer') return 1;
  if (schema.format === 'uuid') return '10000000-0000-4000-8000-000000000001';
  if (schema.format === 'email') return 'you@example.com';
  if (schema.format === 'date-time') return '2026-10-16T03:00:00Z';
  if (schema.nullable) return null;
  return 'Sample';
}
for (const e of endpoints) {
  const path = `/api${e.path}`,
    parameters: unknown[] = [];
  if (e.path.includes('{id}'))
    parameters.push({
      name: 'id',
      in: 'path',
      required: true,
      schema: uuid,
      description: 'Resource UUID',
    });
  for (const q of e.query ?? [])
    parameters.push({
      name: q,
      in: 'query',
      schema:
        q === 'sort'
          ? {
              type: 'string',
              enum: ['featured', 'newest', 'price-asc', 'price-desc', 'name-asc'],
              default: 'featured',
            }
          : q === 'days'
            ? { type: 'integer', enum: [7, 30, 90], default: 30 }
            : q === 'page'
              ? { type: 'integer', minimum: 1, default: 1 }
              : q === 'seed'
                ? { type: 'string', maxLength: 64, pattern: '^[a-zA-Z0-9_-]{1,64}$' }
                : q.endsWith('Id')
                  ? uuid
                  : { ...string, maxLength: 150 },
      description:
        q === 'page'
          ? '12 products per page'
          : q === 'seed'
            ? 'Stable shuffle seed for a browsing session; omit for creation order'
            : q === 'q'
              ? 'Search name, SKU and description'
              : `Filter ${q}`,
    });
  const status = String(e.status ?? 200),
    responses: Record<string, unknown> = {
      [status]: {
        description: status === '201' ? 'Created' : status === '204' ? 'Logged out' : 'Success',
        ...(e.output
          ? {
              content: {
                'application/json': {
                  schema: e.output,
                  example: e.example ?? sample(e.output),
                },
              },
            }
          : {}),
      },
    };
  for (const [code, description] of Object.entries({
    400: 'Invalid request',
    401: 'Missing, expired or revoked session',
    403: 'Insufficient role, suspended account, or cross-site write',
    404: 'Not found',
    409: 'Duplicate record, invalid cart state, last-admin protection',
    413: 'File exceeds 5 MB',
    429: 'Authentication rate limit',
    500: 'Unexpected error',
  }))
    responses[code] = { description, content: { 'application/json': { schema: ref('Error') } } };
  shopPaths[path] ??= {};
  shopPaths[path][e.method] = {
    tags: [e.path.split('/')[1]],
    summary: e.summary,
    description: `Access: ${e.access}. ${e.description ?? ''}\n\nExample: curl ${e.access === 'public' ? '' : '-b cookies.txt '}${e.path === '/auth/login' ? '-c cookies.txt ' : ''}-X ${e.method.toUpperCase()} ${e.image ? '-F "file=@image.png" ' : e.input ? `-H "Content-Type: application/json" -d '${JSON.stringify(sample(e.input))}' ` : ''}http://localhost:3000${path.replace('{id}', '10000000-0000-4000-8000-000000000001')}`,
    security: e.access === 'public' ? [] : [{ cookieAuth: [] }],
    parameters,
    responses,
    ...(e.input
      ? {
          requestBody: {
            required: true,
            content: {
              [e.image ? 'multipart/form-data' : 'application/json']: {
                schema: e.input,
                ...(!e.image ? { example: sample(e.input) } : {}),
              },
            },
          },
        }
      : {}),
  };
}
