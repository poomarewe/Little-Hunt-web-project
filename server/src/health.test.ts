import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from './create-app.js';
import { createDatabaseCheck } from './services/health.js';
import { createDatabasePool } from './db/pool.js';

describe('foundation API', () => {
  it('keeps API availability independent from the database', async () => {
    const response = await request(createApp(createDatabaseCheck())).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', service: 'api' });
  });
  it('checks connectivity with a read-only query', async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] });
    const response = await request(createApp(createDatabaseCheck({ query }))).get('/api/health/db');
    expect(query).toHaveBeenCalledWith('SELECT 1');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', service: 'database' });
  });
  it.each([undefined, { query: vi.fn().mockRejectedValue(new Error('secret connection string')) }])(
    'safely handles missing or failed database connections',
    async (database) => {
      const response = await request(createApp(createDatabaseCheck(database))).get(
        '/api/health/db',
      );
      expect(response.status).toBe(503);
      expect(response.body).toEqual({
        status: 'unavailable',
        service: 'database',
        message: 'Database connection is unavailable.',
      });
    },
  );
  it('handles a real refused PostgreSQL connection safely', async () => {
    const pool = createDatabasePool('postgresql://test:test@127.0.0.1:1/test');
    try {
      const response = await request(createApp(createDatabaseCheck(pool))).get('/api/health/db');
      expect(response.status).toBe(503);
      expect(response.text).not.toContain('postgresql');
    } finally {
      await pool?.end();
    }
  });
  it('serves API documentation and handles unknown routes and malformed JSON', async () => {
    const app = createApp(createDatabaseCheck());
    expect((await request(app).get('/api/docs/')).status).toBe(200);
    const spec = await request(app).get('/api/openapi.json');
    expect(spec.body.paths['/api/health/db'].get.responses['503']).toBeDefined();
    expect((await request(app).get('/api/missing')).status).toBe(404);
    expect(
      (await request(app).post('/api/missing').set('Content-Type', 'application/json').send('{'))
        .status,
    ).toBe(400);
  });
});
