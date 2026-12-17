/**
 * Single Vercel Serverless Function that serves every /api/* route.
 * vercel.json rewrites /api/:path* → /api/handler?__p=:path*
 */
import { handle } from './_lib/routes.js';
import type { Req, Res } from './_lib/http.js';

export default async function handler(req: Req, res: Res) {
  await handle(req, res);
}
