import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import request from 'supertest';
import sharp from 'sharp';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createApp } from '../src/create-app.js';
import type { Database } from '../src/db/database.js';
import { supabaseImageStorage, unavailableImageStorage } from '../src/services/image-storage.js';
import { saveImage } from '../src/services/uploads.js';
const db = { query: vi.fn() } as unknown as Database;
function app(trustProxy = false) {
  return createApp(async () => {}, {
    db,
    secret: 'test-secret-not-for-production-012345',
    uploadDir: 'unused',
    imageStorage: unavailableImageStorage(),
    trustProxy,
    rateLimit: false,
  });
}
describe('Vercel deployment compatibility', () => {
  it('serves footer information URLs through the client app on direct visits and refreshes', () => {
    const config = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
    for (const source of ['/policy', '/guidelines']) {
      expect(config.services.client.rewrites).toContainEqual({
        source,
        destination: '/index.html',
      });
    }
  });
  it('serves bundled catalog photos and legacy demo URLs without runtime disk writes', async () => {
    const server = app();
    for (const file of ['unsplash-01.webp', 'unsplash-50.webp', 'demo-1.webp']) {
      const res = await request(server).get(`/api/uploads/${file}`);
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('image/webp');
      expect(res.body.length).toBeGreaterThan(0);
    }
    expect((await request(server).get('/api/uploads/..%2Fsecret.webp')).status).toBe(404);
    expect((await request(server).get('/api/uploads/missing.webp')).status).toBe(404);
  });
  it('serves Swagger assets directly and preserves API paths', async () => {
    const server = app();
    expect((await request(server).get('/api/health')).body).toEqual({
      status: 'ok',
      service: 'api',
    });
    expect((await request(server).get('/api/openapi.json')).body.openapi).toBe('3.0.3');
    for (const asset of [
      'swagger-ui.css',
      'swagger-ui-bundle.js',
      'swagger-ui-standalone-preset.js',
      'swagger-ui-init.js',
    ])
      expect((await request(server).get(`/api/docs/${asset}`)).status).toBe(200);
  });
  it('accepts same-origin HTTPS writes behind the configured proxy without allowing foreign origins', async () => {
    const server = app(true);
    const same = await request(server)
      .post('/api/auth/register')
      .set('Host', 'shop.example.test')
      .set('X-Forwarded-Proto', 'https')
      .set('Origin', 'https://shop.example.test')
      .send({});
    expect(same.status).toBe(400);
    const cross = await request(server)
      .post('/api/auth/register')
      .set('Host', 'shop.example.test')
      .set('X-Forwarded-Proto', 'https')
      .set('Origin', 'https://other.example.test')
      .send({});
    expect(cross.status).toBe(403);
  });
  it('uploads normalized photos to a private bucket and keeps existing image URLs', async () => {
    const upload = vi.fn().mockResolvedValue({ error: null });
    const download = vi.fn().mockResolvedValue({ data: new Blob(['photo']), error: null });
    const from = vi.fn().mockReturnValue({ upload, download });
    const storage = supabaseImageStorage('https://example.supabase.co', 'test-key', 'photos', {
      storage: { from },
    } as unknown as SupabaseClient);
    const buffer = await sharp({ create: { width: 5, height: 5, channels: 3, background: '#eee' } })
      .png()
      .toBuffer();
    const url = await saveImage({ buffer } as Express.Multer.File, 'unused', storage);
    expect(url).toMatch(/^\/api\/uploads\/[a-f0-9-]+\.webp$/);
    expect(from).toHaveBeenCalledWith('photos');
    expect(upload.mock.calls[0][2]).toMatchObject({ contentType: 'image/webp', upsert: false });
    expect((await sharp(upload.mock.calls[0][1]).metadata()).format).toBe('webp');
    expect((await storage.read('photo.webp'))?.toString()).toBe('photo');
  });
  it('reports storage failures as unavailable instead of invalid images or local temporary saves', async () => {
    const storage = supabaseImageStorage('https://example.supabase.co', 'test-key', 'photos', {
      storage: {
        from: () => ({
          upload: async () => ({ error: new Error('private storage details') }),
          download: async () => ({ error: { statusCode: 404 } }),
        }),
      },
    } as unknown as SupabaseClient);
    const buffer = await sharp({ create: { width: 5, height: 5, channels: 3, background: '#eee' } })
      .png()
      .toBuffer();
    await expect(
      saveImage({ buffer } as Express.Multer.File, 'unused', storage),
    ).rejects.toMatchObject({
      status: 503,
      message: 'Photo storage is unavailable. Please try again.',
    });
    expect(await storage.read('missing.webp')).toBeNull();
    await expect(
      saveImage({ buffer } as Express.Multer.File, 'unused', unavailableImageStorage()),
    ).rejects.toMatchObject({ status: 503 });
  });
});
