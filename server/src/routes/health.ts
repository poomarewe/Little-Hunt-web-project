import { Router } from 'express';
import { apiHealth, databaseHealth } from '../controllers/health.js';
export function healthRoutes(check: () => Promise<void>) {
  const router = Router();
  router.get('/', apiHealth);
  router.get('/db', databaseHealth(check));
  return router;
}
