import type { RequestHandler } from 'express';
import type { Database } from '../db/database.js';
import { authenticate, type Member } from '../services/auth.js';
import { HttpError } from '../services/validation.js';
declare global {
  namespace Express {
    interface Request {
      member?: Member;
      sessionId?: string;
    }
  }
}
export function requireAuth(db: Database, secret: string): RequestHandler {
  return async (request, _response, next) => {
    try {
      const auth = await authenticate(db, request.cookies?.token, secret);
      request.member = auth.member;
      request.sessionId = auth.sessionId;
      next();
    } catch (error) {
      next(error);
    }
  };
}
export const adminOnly: RequestHandler = (req, _res, next) =>
  next(
    req.member?.role === 'admin'
      ? undefined
      : new HttpError(403, 'Administrator access is required.'),
  );
export const memberOnly: RequestHandler = (req, _res, next) =>
  next(
    req.member?.role === 'member' ? undefined : new HttpError(403, 'Member access is required.'),
  );
