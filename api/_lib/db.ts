/**
 * Database access.
 * - Production / preview (Vercel): Neon serverless Postgres via DATABASE_URL.
 * - Local development without DATABASE_URL: an in-process Postgres (PGlite) saved to ./.data,
 *   so the API runs with zero setup.
 */
import { SCHEMA_SQL, seedDemoAccount } from './schema.js';

type Row = Record<string, any>;
type QueryFn = (text: string, params?: unknown[]) => Promise<Row[]>;

let queryFn: QueryFn | null = null;
let ready: Promise<void> | null = null;

async function connect(): Promise<QueryFn> {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) {
    const { neon } = await import('@neondatabase/serverless');
    const sql = neon(url);
    return async (text, params = []) => (await sql.query(text, params as any[])) as Row[];
  }
  // Local fallback (module name kept dynamic so serverless bundling never includes it)
  const mod = '@electric-sql/pglite';
  const { PGlite } = await import(/* @vite-ignore */ mod);
  const dir = process.env.PGLITE_DIR || './.data/pglite';
  const { mkdirSync } = await import('node:fs');
  mkdirSync(dir, { recursive: true });
  const pg = new PGlite(dir);
  return async (text, params = []) => (await pg.query(text, params as any[])).rows as Row[];
}

export async function db(): Promise<QueryFn> {
  if (!queryFn) queryFn = await connect();
  if (!ready) {
    const q = queryFn;
    ready = (async () => {
      for (const stmt of SCHEMA_SQL) await q(stmt);
      await seedDemoAccount(q);
    })().catch((e) => { ready = null; queryFn = null; throw e; });
  }
  await ready;
  return queryFn;
}

export async function query<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  const q = await db();
  return (await q(text, params)) as T[];
}

export async function one<T = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}
