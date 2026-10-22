import 'dotenv/config';
import path from 'node:path';

const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error('PORT must be an integer between 1 and 65535');
export const env = {
  port,
  databaseUrl: process.env.DATABASE_URL,
  databaseCaPath: process.env.DATABASE_CA_PATH,
  jwtSecret: process.env.JWT_SECRET,
  production: process.env.NODE_ENV === 'production',
  uploadDir: path.resolve(process.env.UPLOAD_DIR || 'uploads'),
  allowedOrigins: (process.env.FRONTEND_ORIGINS || 'http://127.0.0.1:5173,http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
};
