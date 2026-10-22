import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Database, Queryable } from '../db/database.js';
import { HttpError } from './validation.js';

export interface Member {
  id: string;
  email: string;
  name: string;
  role: 'member' | 'admin';
  status: 'active' | 'suspended';
  photoUrl: string | null;
}
export const memberFields = 'id,email,name,role,status,photo_url AS "photoUrl"';
export async function createMember(
  db: Queryable,
  input: { email: string; name: string; password: string; role?: string },
) {
  const hash = await bcrypt.hash(input.password, 11);
  const result = await db.query<Member>(
    `INSERT INTO members(id,email,name,password_hash,role) VALUES($1,$2,$3,$4,$5) RETURNING ${memberFields}`,
    [randomUUID(), input.email, input.name, hash, input.role ?? 'member'],
  );
  return result.rows[0];
}
export async function login(
  db: Database,
  input: { email: string; password: string },
  secret: string,
) {
  const result = await db.query<Member & { password_hash: string }>(
    `SELECT ${memberFields},password_hash FROM members WHERE email=$1`,
    [input.email],
  );
  const member = result.rows[0];
  // Always perform bcrypt comparison to reduce account enumeration through timing.
  const valid = await bcrypt.compare(
    input.password,
    member?.password_hash ?? '$2b$11$k3iuJwTTuOFHmfzyNBkvYe1gV0pl2kpFZK0Gkw1d3T08tWz7Adpqm',
  );
  if (!member || !valid) throw new HttpError(401, 'Incorrect email or password.');
  if (member.status !== 'active') throw new HttpError(403, 'This account is suspended.');
  const sessionId = randomUUID();
  await db.query(
    "INSERT INTO auth_sessions(id,member_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",
    [sessionId, member.id],
  );
  const token = jwt.sign({ sid: sessionId }, secret, {
    subject: member.id,
    expiresIn: '1h',
    algorithm: 'HS256',
  });
  const { password_hash: _hash, ...safeMember } = member;
  return { token, member: safeMember };
}
export async function authenticate(db: Database, token: string | undefined, secret: string) {
  if (!token) throw new HttpError(401, 'Please sign in.');
  let claims;
  try {
    claims = jwt.verify(token, secret, { algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, 'Your session has expired. Please sign in again.');
  }
  if (
    typeof claims === 'string' ||
    typeof claims.sub !== 'string' ||
    typeof claims.sid !== 'string'
  )
    throw new HttpError(401, 'Invalid session. Please sign in again.');
  const result = await db.query<Member>(
    `SELECT ${memberFields
      .split(',')
      .map((field) =>
        field === 'photo_url AS "photoUrl"' ? 'm.photo_url AS "photoUrl"' : `m.${field}`,
      )
      .join(',')}
    FROM members m JOIN auth_sessions s ON s.member_id=m.id WHERE s.id=$1 AND m.id=$2 AND s.revoked_at IS NULL AND s.expires_at>now()`,
    [claims.sid, claims.sub],
  );
  const member = result.rows[0];
  if (!member) throw new HttpError(401, 'Please sign in again.');
  if (member.status !== 'active') throw new HttpError(403, 'This account is suspended.');
  return { member, sessionId: claims.sid };
}
