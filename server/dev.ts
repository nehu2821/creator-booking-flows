/**
 * Local API server for development. Vite proxies /api → http://localhost:3001.
 * Without DATABASE_URL it uses PGlite (embedded Postgres stored in ./.data).
 *   npm run dev:api
 */
import { createServer } from 'node:http';
import { handle } from '../api/_lib/routes.js';

const port = Number(process.env.API_PORT || 3001);
createServer((req, res) => { handle(req, res); }).listen(port, () => {
  console.log(`API ready on http://localhost:${port}/api (${process.env.DATABASE_URL ? 'Postgres' : 'PGlite local database'})`);
});
