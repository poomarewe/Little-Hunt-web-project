import { shopPaths, shopSchemas } from './shop-openapi.js';
const healthSchema = {
  type: 'object',
  required: ['status', 'service'],
  properties: {
    status: { type: 'string', enum: ['ok', 'unavailable'] },
    service: { type: 'string', enum: ['api', 'database'] },
    message: { type: 'string' },
  },
};
const content = (example: object) => ({ 'application/json': { schema: healthSchema, example } });
export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'Little Haunt REST API',
    version: '1.0.0',
    description:
      'React + Express + Supabase shop. Log in through /api/auth/login before using protected endpoints in this browser. All mutations require the same origin. Values are in THB.',
  },
  servers: [{ url: '/' }],
  components: {
    schemas: shopSchemas,
    securitySchemes: { cookieAuth: { type: 'apiKey', in: 'cookie', name: 'token' } },
  },
  paths: {
    ...shopPaths,
    '/api/health': {
      get: {
        summary: 'Check API availability',
        description: 'Example: curl http://localhost:3000/api/health',
        responses: {
          '200': {
            description: 'API is available',
            content: content({ status: 'ok', service: 'api' }),
          },
        },
      },
    },
    '/api/health/db': {
      get: {
        summary: 'Check PostgreSQL connectivity',
        description:
          'Executes SELECT 1 without changing data. Example: curl http://localhost:3000/api/health/db',
        responses: {
          '200': {
            description: 'Database is connected',
            content: content({ status: 'ok', service: 'database' }),
          },
          '503': {
            description: 'Database is unconfigured or unavailable',
            content: content({
              status: 'unavailable',
              service: 'database',
              message: 'Database connection is unavailable.',
            }),
          },
        },
      },
    },
  },
};
