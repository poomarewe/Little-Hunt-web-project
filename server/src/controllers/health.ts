import type { RequestHandler } from 'express';

export const apiHealth: RequestHandler = (_request, response) => {
  response.json({ status: 'ok', service: 'api' });
};
export function databaseHealth(check: () => Promise<void>): RequestHandler {
  return async (_request, response) => {
    try {
      await check();
      response.json({ status: 'ok', service: 'database' });
    } catch {
      response.status(503).json({
        status: 'unavailable',
        service: 'database',
        message: 'Database connection is unavailable.',
      });
    }
  };
}
