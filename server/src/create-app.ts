import { createRequire } from 'node:module';
import path from 'node:path';
import { imageRoutes } from './routes/images.js';
import { localImageStorage } from './services/image-storage.js';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { healthRoutes } from './routes/health.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { openapi } from './docs/openapi.js';
import cookieParser from 'cookie-parser';
import { shopRoutes, type ShopOptions } from './routes/shop.js';

export function createApp(checkDatabase: () => Promise<void>, shop?: ShopOptions) {
  const app = express();
  app.disable('x-powered-by');
  if (shop?.trustProxy) app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });
  app.use('/api/health', healthRoutes(checkDatabase));
  app.get('/api/openapi.json', (_request, response) => {
    response.json(openapi);
  });
  app.get('/api/docs/:asset', (req, res, next) => {
    if (
      ![
        'swagger-ui.css',
        'swagger-ui-bundle.js',
        'swagger-ui-standalone-preset.js',
        'favicon-16x16.png',
        'favicon-32x32.png',
      ].includes(req.params.asset)
    )
      return next();
    res.sendFile(req.params.asset, {
      root: path.dirname(createRequire(import.meta.url).resolve('swagger-ui-dist/package.json')),
    });
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));
  if (shop) {
    app.use('/api/uploads', imageRoutes(shop.imageStorage || localImageStorage(shop.uploadDir)));
    app.use('/api', shopRoutes(shop));
  }
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
