import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHash } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';

export type Req = IncomingMessage & { body?: unknown; query?: Record<string, string | string[]> };
export type Res = ServerResponse;

export class HttpError extends Error {
  constructor(public status: number, message: string, public extra: Record<string, unknown> = {}) {
    super(message);
  }
}

export function send(res: Res, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

export async function readBody(req: Req): Promise<Record<string, any>> {
  if (req.body !== undefined && req.body !== null && req.body !== '') {
    return typeof req.body === 'string' ? JSON.parse(req.body) : (req.body as Record<string, any>);
  }
  if (req.method === 'GET' || req.method === 'DELETE') return {};
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > 3_000_000) throw new HttpError(413, 'Request is too large.');
    chunks.push(c as Buffer);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { throw new HttpError(400, 'Invalid JSON body.'); }
}

/* ---------- Session (JWT in an httpOnly cookie) ---------- */
const COOKIE = 'ca_session';
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function secret() {
  const s = process.env.JWT_SECRET
    || createHash('sha256').update('creators-app:' + (process.env.DATABASE_URL || process.env.POSTGRES_URL || 'local-dev')).digest('hex');
  return new TextEncoder().encode(s);
}

export async function setSession(res: Res, userId: number) {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  const secure = process.env.VERCEL ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}${secure}`);
}

export function clearSession(res: Res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

export async function sessionUserId(req: Req): Promise<number | null> {
  const cookie = req.headers.cookie || '';
  const m = cookie.split(/;\s*/).find((c) => c.startsWith(COOKIE + '='));
  if (!m) return null;
  try {
    const { payload } = await jwtVerify(m.slice(COOKIE.length + 1), secret());
    return typeof payload.uid === 'number' ? payload.uid : null;
  } catch {
    return null;
  }
}

export async function requireUser(req: Req): Promise<number> {
  const id = await sessionUserId(req);
  if (!id) throw new HttpError(401, 'Please sign in to continue.');
  return id;
}
