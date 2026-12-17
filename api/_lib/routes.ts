import bcrypt from 'bcryptjs';
import { db, one, query } from './db.js';
import { DEFAULT_PRICING, DEFAULT_RULES, DEFAULT_WEEK, initUserData } from './schema.js';
import { HttpError, clearSession, readBody, requireUser, send, setSession, type Req, type Res } from './http.js';

/* ---------- validation helpers ---------- */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_RE = /^[a-z0-9._]{3,30}$/;
const RESERVED = ['admin', 'creator', 'creators', 'support', 'help', 'api', 'login', 'signin', 'bookings'];
export const DEMO_OTP = '482916';
const DEMO_EMAIL = 'aanya@example.com';

const str = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const strongPw = (v: string) => v.length >= 8 && v.length <= 128 && /[A-Za-z]/.test(v) && /\d/.test(v) && /[^A-Za-z0-9]/.test(v);
const normEmail = (v: unknown) => str(v, 254).toLowerCase();
const normPhone = (v: unknown) => {
  const d = str(v, 32).replace(/\D/g, '');
  const ten = d.length === 12 && d.startsWith('91') ? d.slice(2) : d;
  return /^\d{10}$/.test(ten) ? ten : '';
};

/* ---------- serializers ---------- */
type UserRow = { id: number; email: string | null; phone: string | null; first_name: string; last_name: string; username: string | null; photo: string | null; site_color: string; site_font: string };

async function userPayload(id: number) {
  const u = await one<UserRow & { is_set_up: boolean }>(
    `SELECT u.*, COALESCE(a.is_set_up, false) AS is_set_up FROM users u LEFT JOIN availability a ON a.user_id = u.id WHERE u.id = $1`,
    [id],
  );
  if (!u) return null;
  return {
    id: u.id,
    email: u.email,
    phone: u.phone ? `+91 ${u.phone.slice(0, 5)} ${u.phone.slice(5)}` : null,
    firstName: u.first_name,
    lastName: u.last_name,
    username: u.username,
    photo: u.photo,
    siteColor: u.site_color,
    siteFont: u.site_font,
    profileComplete: Boolean(u.first_name && u.last_name && u.username && u.photo),
    bookingsSetUp: u.is_set_up,
  };
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
function overridePayload(r: { id: number; start_date: string | Date; end_date: string | Date; title: string }) {
  const s = new Date(r.start_date), e = new Date(r.end_date);
  const sd = s.getUTCDate(), ed = e.getUTCDate();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return {
    id: String(r.id),
    month: MONTHS[s.getUTCMonth()],
    label: iso(s) === iso(e) ? `${sd}` : s.getUTCMonth() === e.getUTCMonth() ? `${sd}–${ed}` : `${sd} – ${MONTHS[e.getUTCMonth()]} ${ed}`,
    title: r.title,
    detail: 'Unavailable all day',
    start: iso(s),
    end: iso(e),
  };
}

function bookingPayload(b: Record<string, any>) {
  return {
    id: String(b.id), aud: b.audience, status: b.status, who: b.who, name: b.name, handle: b.handle, history: b.history,
    kind: b.kind, mins: b.mins, price: b.price, priceLabel: b.price_label ?? undefined,
    when: b.when_label, whenShort: b.when_short, day: b.day_label, date: b.date_num, today: b.is_today, time: b.time_label,
    respond: b.respond_label, conflict: b.has_conflict, message: b.message, short: b.short_message, since: b.member_since,
  };
}

async function resetUserData(userId: number) {
  await query(`DELETE FROM bookings WHERE user_id = $1`, [userId]);
  await query(`DELETE FROM unavailable_days WHERE user_id = $1`, [userId]);
  await query(`DELETE FROM availability WHERE user_id = $1`, [userId]);
  const q = await db();
  await initUserData(q, userId);
}

async function createUser(fields: { email?: string; phone?: string; passwordHash?: string; firstName?: string; lastName?: string }) {
  const row = await one<{ id: number }>(
    `INSERT INTO users (email, phone, password_hash, first_name, last_name) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [fields.email ?? null, fields.phone ?? null, fields.passwordHash ?? null, fields.firstName ?? '', fields.lastName ?? ''],
  );
  const q = await db();
  await initUserData(q, row!.id);
  return row!.id;
}

/* ---------- route table ---------- */
type Handler = (req: Req, res: Res, params: string[]) => Promise<void>;
const routes: [string, RegExp, Handler][] = [];
const on = (method: string, path: RegExp, h: Handler) => routes.push([method, path, h]);

on('GET', /^health$/, async (_req, res) => {
  await one('SELECT 1 AS ok');
  send(res, 200, { ok: true, database: process.env.DATABASE_URL || process.env.POSTGRES_URL ? 'postgres' : 'pglite (local)' });
});

/* Auth */
on('POST', /^auth\/check-email$/, async (req, res) => {
  const email = normEmail((await readBody(req)).email);
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  const u = await one<{ password_hash: string | null }>(`SELECT password_hash FROM users WHERE email = $1`, [email]);
  send(res, 200, { exists: Boolean(u?.password_hash) });
});

on('POST', /^auth\/signup$/, async (req, res) => {
  const body = await readBody(req);
  const email = normEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  if (!strongPw(password)) throw new HttpError(400, 'Password must be 8+ characters and include a letter, a number, and a symbol.', { field: 'password' });
  if (await one(`SELECT id FROM users WHERE email = $1`, [email])) throw new HttpError(409, 'An account with this email already exists. Log in instead.');
  const id = await createUser({ email, passwordHash: await bcrypt.hash(password, 10) });
  await setSession(res, id);
  send(res, 201, { user: await userPayload(id) });
});

on('POST', /^auth\/login$/, async (req, res) => {
  const body = await readBody(req);
  const email = normEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  const u = await one<{ id: number; password_hash: string | null }>(`SELECT id, password_hash FROM users WHERE email = $1`, [email]);
  if (!u?.password_hash || !(await bcrypt.compare(password, u.password_hash))) {
    throw new HttpError(401, 'Incorrect password. Try again or reset it.', { field: 'password' });
  }
  // The shared demo account starts fresh on every login, so each reviewer sees the designed state.
  if (email === DEMO_EMAIL) await resetUserData(u.id);
  await setSession(res, u.id);
  send(res, 200, { user: await userPayload(u.id) });
});

on('POST', /^auth\/otp\/send$/, async (req, res) => {
  const phone = normPhone((await readBody(req)).phone);
  if (!phone) throw new HttpError(400, 'Please enter a valid 10-digit mobile number.');
  // Demo mode: no SMS provider is connected; the code is always 482916 (see README).
  send(res, 200, { sent: true, phone: `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`, demo: true });
});

on('POST', /^auth\/otp\/verify$/, async (req, res) => {
  const body = await readBody(req);
  const phone = normPhone(body.phone);
  if (!phone) throw new HttpError(400, 'Please enter a valid 10-digit mobile number.');
  if (str(body.code, 10) !== DEMO_OTP) throw new HttpError(401, "That code didn't match. Try again.", { field: 'code' });
  const existing = await one<{ id: number }>(`SELECT id FROM users WHERE phone = $1`, [phone]);
  const id = existing?.id ?? (await createUser({ phone }));
  await setSession(res, id);
  send(res, 200, { user: await userPayload(id) });
});

on('POST', /^auth\/social$/, async (req, res) => {
  const provider = str((await readBody(req)).provider, 20).toLowerCase();
  if (!['google', 'apple'].includes(provider)) throw new HttpError(400, 'Unknown provider.');
  // Demo mode: OAuth is simulated with a fresh account per click.
  const email = `${provider}.user.${Date.now().toString(36)}@example.com`;
  const id = await createUser({ email });
  await setSession(res, id);
  send(res, 200, { user: await userPayload(id) });
});

on('POST', /^auth\/reset$/, async (req, res) => {
  const email = normEmail((await readBody(req)).email);
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  // Demo mode: no email provider is connected. Always answer the same way so emails can't be enumerated.
  send(res, 200, { sent: true });
});

on('POST', /^auth\/logout$/, async (_req, res) => {
  clearSession(res);
  send(res, 200, { ok: true });
});

on('GET', /^me$/, async (req, res) => {
  const id = await requireUser(req);
  const user = await userPayload(id);
  if (!user) { clearSession(res); throw new HttpError(401, 'Please sign in to continue.'); }
  send(res, 200, { user });
});

/* Profile & website */
function suggestionsFor(base: string, last: string) {
  const l = last.toLowerCase().replace(/[^a-z]/g, '');
  return [l ? `${base}.${l}` : `${base}.official`, l ? `${base}_${l[0]}` : `${base}_1`, `its${base}`];
}

on('GET', /^username\/check$/, async (req, res) => {
  const id = await requireUser(req);
  const u = str(new URL(req.url || '', 'http://x').searchParams.get('u'), 30).toLowerCase();
  const taken = RESERVED.includes(u) || Boolean(await one(`SELECT id FROM users WHERE username = $1 AND id <> $2`, [u, id]));
  send(res, 200, { available: USERNAME_RE.test(u) && !taken });
});

on('PUT', /^profile$/, async (req, res) => {
  const id = await requireUser(req);
  const body = await readBody(req);
  const firstName = str(body.firstName, 60), lastName = str(body.lastName, 60);
  const username = str(body.username, 30).toLowerCase();
  const photo = typeof body.photo === 'string' ? body.photo : '';
  if (!firstName || !lastName) throw new HttpError(400, 'Please enter your first and last name.');
  if (!USERNAME_RE.test(username)) throw new HttpError(400, 'Usernames are 3–30 characters: letters, numbers, dots and underscores.', { field: 'username' });
  if (!/^data:image\/(png|jpeg);base64,/.test(photo) || photo.length > 1_500_000) throw new HttpError(400, 'A profile photo is required', { field: 'photo' });
  const clash = RESERVED.includes(username) || (await one(`SELECT id FROM users WHERE username = $1 AND id <> $2`, [username, id]));
  if (clash) {
    const candidates = suggestionsFor(username, lastName);
    const free: string[] = [];
    for (const c of candidates) if (!(await one(`SELECT id FROM users WHERE username = $1`, [c]))) free.push(c);
    throw new HttpError(409, 'This username is already taken.', { field: 'username', suggestions: free });
  }
  await query(`UPDATE users SET first_name = $2, last_name = $3, username = $4, photo = $5 WHERE id = $1`, [id, firstName, lastName, username, photo]);
  send(res, 200, { user: await userPayload(id) });
});

on('PUT', /^site$/, async (req, res) => {
  const id = await requireUser(req);
  const body = await readBody(req);
  const color = ['Purple', 'Charcoal', 'Orange', 'Red'].includes(body.color) ? body.color : 'Purple';
  const font = ['Geist', 'Figtree', 'DM Sans', 'Urbanist'].includes(body.font) ? body.font : 'Geist';
  await query(`UPDATE users SET site_color = $2, site_font = $3 WHERE id = $1`, [id, color, font]);
  send(res, 200, { user: await userPayload(id) });
});

/* Availability */
function validWeek(week: unknown) {
  if (!Array.isArray(week) || week.length !== 7) return false;
  return week.every((d: any) => typeof d?.on === 'boolean' && Array.isArray(d.ranges) && d.ranges.length <= 12 &&
    d.ranges.every((r: any, i: number, a: any[]) => Number.isInteger(r?.start) && Number.isInteger(r?.end) && r.start >= 0 && r.end <= 1440 && r.end > r.start && (i === 0 || r.start >= a[i - 1].end)));
}

on('GET', /^availability$/, async (req, res) => {
  const id = await requireUser(req);
  let a = await one(`SELECT * FROM availability WHERE user_id = $1`, [id]);
  if (!a) {
    await query(`INSERT INTO availability (user_id, week, rules, pricing) VALUES ($1, $2, $3, $4)`, [id, JSON.stringify(DEFAULT_WEEK), JSON.stringify(DEFAULT_RULES), JSON.stringify(DEFAULT_PRICING)]);
    a = await one(`SELECT * FROM availability WHERE user_id = $1`, [id]);
  }
  const days = await query(`SELECT * FROM unavailable_days WHERE user_id = $1 ORDER BY start_date`, [id]);
  send(res, 200, {
    week: a!.week, rules: a!.rules, pricing: a!.pricing, timezone: a!.timezone, isSetUp: a!.is_set_up,
    overrides: days.map((d) => overridePayload(d as any)),
  });
});

on('PUT', /^availability$/, async (req, res) => {
  const id = await requireUser(req);
  const body = await readBody(req);
  const sets: string[] = [];
  const vals: unknown[] = [id];
  if (body.week !== undefined) {
    if (!validWeek(body.week)) throw new HttpError(400, 'Some of your hours overlap or are invalid.');
    vals.push(JSON.stringify(body.week)); sets.push(`week = $${vals.length}`);
  }
  if (body.rules !== undefined) { vals.push(JSON.stringify({ ...DEFAULT_RULES, ...body.rules })); sets.push(`rules = $${vals.length}`); }
  if (body.pricing !== undefined) {
    const p = body.pricing;
    const ok = ['video', 'voice'].every((k) => Number.isInteger(p?.[k]) && p[k] >= 0 && p[k] <= 1_000_000) && typeof p.videoOn === 'boolean' && typeof p.voiceOn === 'boolean';
    if (!ok) throw new HttpError(400, 'Please enter valid prices.');
    vals.push(JSON.stringify(p)); sets.push(`pricing = $${vals.length}`);
  }
  if (typeof body.timezone === 'string') { vals.push(str(body.timezone, 60)); sets.push(`timezone = $${vals.length}`); }
  if (body.markSetUp) sets.push(`is_set_up = true`);
  if (sets.length) await query(`UPDATE availability SET ${sets.join(', ')}, updated_at = now() WHERE user_id = $1`, vals);
  send(res, 200, { ok: true });
});

on('POST', /^unavailable-days$/, async (req, res) => {
  const id = await requireUser(req);
  const body = await readBody(req);
  const start = str(body.start, 10), end = str(body.end, 10) || start;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || end < start) throw new HttpError(400, 'Please pick valid dates.');
  const overlap = await one(`SELECT id FROM unavailable_days WHERE user_id = $1 AND start_date <= $3 AND end_date >= $2`, [id, start, end]);
  if (overlap) throw new HttpError(409, 'Some of these days are already unavailable.');
  const row = await one(`INSERT INTO unavailable_days (user_id, start_date, end_date, title) VALUES ($1, $2, $3, $4) RETURNING *`, [id, start, end, str(body.title, 80) || 'Unavailable']);
  send(res, 201, { override: overridePayload(row as any) });
});

on('DELETE', /^unavailable-days\/(\d+)$/, async (req, res, [dayId]) => {
  const id = await requireUser(req);
  await query(`DELETE FROM unavailable_days WHERE id = $1 AND user_id = $2`, [Number(dayId), id]);
  send(res, 200, { ok: true });
});

/* Bookings */
on('GET', /^bookings$/, async (req, res) => {
  const id = await requireUser(req);
  const rows = await query(`SELECT * FROM bookings WHERE user_id = $1 AND status IN ('pending', 'accepted') ORDER BY is_today DESC, date_num, id`, [id]);
  send(res, 200, {
    requests: rows.filter((r) => r.status === 'pending').map(bookingPayload),
    upcoming: rows.filter((r) => r.status === 'accepted').map(bookingPayload),
  });
});

async function transition(userId: number, bookingId: number, from: string[], to: string, extra: Record<string, unknown> = {}) {
  const cols = Object.keys(extra);
  const sets = cols.map((c, i) => `${c} = $${i + 5}`).join(', ');
  const row = await one(
    `UPDATE bookings SET prev_status = status, status = $3, updated_at = now()${sets ? ', ' + sets : ''}
     WHERE id = $1 AND user_id = $2 AND status = ANY($4) RETURNING *`,
    [bookingId, userId, to, from, ...cols.map((c) => extra[c])],
  );
  if (!row) throw new HttpError(409, 'This booking has already changed. Refresh to see the latest.');
  return row;
}

on('POST', /^bookings\/(\d+)\/accept$/, async (req, res, [bid]) => {
  const id = await requireUser(req);
  send(res, 200, { booking: bookingPayload(await transition(id, Number(bid), ['pending'], 'accepted')) });
});

on('POST', /^bookings\/(\d+)\/decline$/, async (req, res, [bid]) => {
  const id = await requireUser(req);
  const body = await readBody(req);
  send(res, 200, { booking: bookingPayload(await transition(id, Number(bid), ['pending'], 'declined', { decline_reason: str(body.reason, 80) || null, decline_message: str(body.message, 300) || null })) });
});

on('POST', /^bookings\/(\d+)\/cancel$/, async (req, res, [bid]) => {
  const id = await requireUser(req);
  send(res, 200, { booking: bookingPayload(await transition(id, Number(bid), ['accepted'], 'cancelled')) });
});

on('POST', /^bookings\/cancel-all$/, async (req, res) => {
  const id = await requireUser(req);
  const aud = str((await readBody(req)).audience, 10) === 'brands' ? 'brands' : 'fans';
  const rows = await query(`UPDATE bookings SET prev_status = status, status = 'cancelled', updated_at = now() WHERE user_id = $1 AND audience = $2 AND status = 'accepted' RETURNING id`, [id, aud]);
  send(res, 200, { ids: rows.map((r) => String(r.id)) });
});

on('POST', /^bookings\/undo$/, async (req, res) => {
  const id = await requireUser(req);
  const ids = ((await readBody(req)).ids as unknown[] | undefined)?.map(Number).filter(Number.isInteger) ?? [];
  if (!ids.length) throw new HttpError(400, 'Nothing to undo.');
  await query(`UPDATE bookings SET status = prev_status, prev_status = NULL, decline_reason = NULL, decline_message = NULL, updated_at = now()
               WHERE user_id = $1 AND id = ANY($2) AND prev_status IS NOT NULL`, [id, ids]);
  send(res, 200, { ok: true });
});

/* ---------- dispatcher ---------- */
export async function handle(req: Req, res: Res) {
  const url = new URL(req.url || '/', 'http://localhost');
  const forced = url.searchParams.get('__p');
  const path = (forced ?? url.pathname.replace(/^\/api\/?/, '')).replace(/^\/+|\/+$/g, '');
  const method = (req.method || 'GET').toUpperCase();
  try {
    let pathMatched = false;
    for (const [m, re, h] of routes) {
      const match = path.match(re);
      if (!match) continue;
      pathMatched = true;
      if (m !== method) continue;
      await h(req, res, match.slice(1));
      return;
    }
    throw new HttpError(pathMatched ? 405 : 404, pathMatched ? 'Method not allowed.' : 'Not found.');
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.status, { error: e.message, ...e.extra });
    console.error('[api]', method, path, e);
    send(res, 500, { error: 'Something went wrong on our side. Please try again.' });
  }
}
