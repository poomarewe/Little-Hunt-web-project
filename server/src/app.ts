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
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));
  if (shop) {
    app.use(
      '/api/uploads',
      express.static(shop.uploadDir, { dotfiles: 'deny', fallthrough: false, maxAge: '1d' }),
    );
    app.use('/api', shopRoutes(shop));
  }
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
