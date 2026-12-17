import bcrypt from 'bcryptjs';

type Q = (text: string, params?: unknown[]) => Promise<Record<string, any>[]>;

/** Idempotent schema: safe to run on every cold start. */
export const SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS users (
    id            SERIAL PRIMARY KEY,
    email         TEXT UNIQUE,
    phone         TEXT UNIQUE,
    password_hash TEXT,
    first_name    TEXT NOT NULL DEFAULT '',
    last_name     TEXT NOT NULL DEFAULT '',
    username      TEXT UNIQUE,
    photo         TEXT,
    site_color    TEXT NOT NULL DEFAULT 'Purple',
    site_font     TEXT NOT NULL DEFAULT 'Geist',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS availability (
    user_id     INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    week        JSONB NOT NULL,
    rules       JSONB NOT NULL,
    pricing     JSONB NOT NULL,
    timezone    TEXT NOT NULL DEFAULT 'Asia/Kolkata (IST)',
    is_set_up   BOOLEAN NOT NULL DEFAULT false,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS unavailable_days (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    start_date  DATE NOT NULL,
    end_date    DATE NOT NULL,
    title       TEXT NOT NULL DEFAULT 'Unavailable',
    CHECK (end_date >= start_date)
  )`,
  `CREATE TABLE IF NOT EXISTS bookings (
    id            SERIAL PRIMARY KEY,
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    audience      TEXT NOT NULL DEFAULT 'fans',
    status        TEXT NOT NULL DEFAULT 'pending',
    prev_status   TEXT,
    who           TEXT NOT NULL,
    name          TEXT NOT NULL,
    handle        TEXT NOT NULL DEFAULT '',
    history       TEXT NOT NULL DEFAULT '',
    kind          TEXT NOT NULL,
    mins          INTEGER NOT NULL,
    price         INTEGER NOT NULL DEFAULT 0,
    price_label   TEXT,
    when_label    TEXT NOT NULL,
    when_short    TEXT NOT NULL DEFAULT '',
    day_label     TEXT NOT NULL,
    date_num      INTEGER NOT NULL,
    is_today      BOOLEAN NOT NULL DEFAULT false,
    time_label    TEXT NOT NULL,
    respond_label TEXT NOT NULL DEFAULT '',
    has_conflict  BOOLEAN NOT NULL DEFAULT false,
    message       TEXT NOT NULL DEFAULT '',
    short_message TEXT NOT NULL DEFAULT '',
    member_since  TEXT NOT NULL DEFAULT '',
    decline_reason  TEXT,
    decline_message TEXT,
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled'))
  )`,
  `CREATE INDEX IF NOT EXISTS bookings_user_idx ON bookings(user_id, status)`,
];

export const DEFAULT_WEEK = [
  { on: true, ranges: [{ start: 600, end: 780 }, { start: 900, end: 1080 }] },
  { on: true, ranges: [{ start: 600, end: 780 }, { start: 840, end: 1080 }] },
  { on: true, ranges: [{ start: 600, end: 1080 }] },
  { on: true, ranges: [{ start: 660, end: 780 }, { start: 840, end: 1080 }] },
  { on: true, ranges: [{ start: 600, end: 960 }] },
  { on: true, ranges: [{ start: 660, end: 840 }] },
  { on: false, ranges: [] },
];
export const DEFAULT_RULES = { breakBetween: '15 min', notice: '24 hours', ahead: '30 days ahead' };
export const DEFAULT_PRICING = { videoOn: true, video: 1500, voiceOn: true, voice: 800 };

/** Every new creator gets the same sample requests and calls shown in the Figma file. */
const SAMPLE_BOOKINGS = [
  { audience: 'fans', status: 'pending', who: 'priya', name: 'Priya Sharma', handle: '@priya.wellness', history: 'First-time booking', kind: 'Video', mins: 30, price: 1500,
    when_label: 'Thu, Oct 8 · 4:00 – 4:30 PM', when_short: 'Thu, Oct 8 · 4:00 PM', day_label: 'THU', date_num: 8, time_label: '4:00 – 4:30 PM', respond_label: 'Respond in 22h', has_conflict: true,
    message: 'Excited to chat about my wellness routine — first time booking! I’d love tips on building a morning habit.', short_message: 'Excited to chat about my wellness routine — first time booking!', member_since: 'Aug 2026' },
  { audience: 'fans', status: 'pending', who: 'rohan', name: 'Rohan Mehta', handle: '@rohan.lifts', history: 'Booked 2 calls before', kind: 'Voice', mins: 15, price: 800,
    when_label: 'Fri, Oct 9 · 11:00 – 11:15 AM', when_short: 'Fri, Oct 9 · 11:00 AM', day_label: 'FRI', date_num: 9, time_label: '11:00 – 11:15 AM', respond_label: 'Respond in 40h',
    message: 'Quick fitness Q&A, following up on your last reel.', short_message: 'Quick fitness Q&A, following up on your last reel.', member_since: 'Mar 2026' },
  { audience: 'brands', status: 'pending', who: 'mamaearth', name: 'Mamaearth', handle: '@mamaearth.in', history: 'Brand · Skincare', kind: 'Video', mins: 30, price: 0, price_label: '₹25k–40k budget',
    when_label: 'Mon, Oct 12 · 3:00 – 3:30 PM', when_short: 'Mon, Oct 12 · 3:00 PM', day_label: 'MON', date_num: 12, time_label: '3:00 – 3:30 PM', respond_label: 'Respond in 30h',
    message: 'We’re planning a winter skincare campaign and would love to discuss a 3-reel collaboration with you.', short_message: 'Winter skincare campaign — would love to discuss a 3-reel collab.', member_since: 'Oct 2026' },
  { audience: 'fans', status: 'accepted', who: 'kabir', name: 'Kabir Singh', kind: 'Video', mins: 30, price: 1500, when_label: 'Today · 4:00 – 4:30 PM', day_label: 'TODAY', date_num: 5, is_today: true, time_label: '4:00 – 4:30 PM' },
  { audience: 'fans', status: 'accepted', who: 'ananya', name: 'Ananya Rao', kind: 'Voice', mins: 15, price: 800, when_label: 'Wed, Oct 7 · 6:00 – 6:15 PM', day_label: 'WED', date_num: 7, time_label: '6:00 – 6:15 PM' },
  { audience: 'fans', status: 'accepted', who: 'meera', name: 'Meera Iyer', kind: 'Video', mins: 30, price: 1500, when_label: 'Sat, Oct 10 · 12:00 – 12:30 PM', day_label: 'SAT', date_num: 10, time_label: '12:00 – 12:30 PM' },
  { audience: 'brands', status: 'accepted', who: 'zomato', name: 'Zomato', kind: 'Video', mins: 30, price: 0, when_label: 'Thu, Oct 22 · 2:00 – 2:30 PM', day_label: 'THU', date_num: 22, time_label: '2:00 – 2:30 PM' },
];

const BOOKING_COLS = ['audience', 'status', 'who', 'name', 'handle', 'history', 'kind', 'mins', 'price', 'price_label', 'when_label', 'when_short', 'day_label', 'date_num', 'is_today', 'time_label', 'respond_label', 'has_conflict', 'message', 'short_message', 'member_since'] as const;

/** Create availability defaults + sample bookings for a brand-new user. */
export async function initUserData(q: Q, userId: number) {
  await q(
    `INSERT INTO availability (user_id, week, rules, pricing) VALUES ($1, $2, $3, $4) ON CONFLICT (user_id) DO NOTHING`,
    [userId, JSON.stringify(DEFAULT_WEEK), JSON.stringify(DEFAULT_RULES), JSON.stringify(DEFAULT_PRICING)],
  );
  await q(`INSERT INTO unavailable_days (user_id, start_date, end_date, title) VALUES ($1, '2026-10-15', '2026-10-18', 'Travelling')`, [userId]);
  for (const b of SAMPLE_BOOKINGS as Record<string, unknown>[]) {
    const vals = BOOKING_COLS.map((c) => b[c] ?? (c === 'is_today' || c === 'has_conflict' ? false : c === 'price_label' ? null : ''));
    const ph = BOOKING_COLS.map((_, i) => `$${i + 2}`).join(', ');
    await q(`INSERT INTO bookings (user_id, ${BOOKING_COLS.join(', ')}) VALUES ($1, ${ph})`, [userId, ...vals]);
  }
}

/** The documented demo account (aanya@example.com / Creator@123), created once. */
export async function seedDemoAccount(q: Q) {
  const existing = await q(`SELECT id FROM users WHERE email = $1`, ['aanya@example.com']);
  if (existing.length) return;
  const hash = await bcrypt.hash('Creator@123', 10);
  const rows = await q(
    `INSERT INTO users (email, password_hash, first_name, last_name, username, photo) VALUES ($1, $2, 'Aanya', 'Kapoor', 'aanya', '/assets/sample-photo.png')
     ON CONFLICT (email) DO NOTHING RETURNING id`,
    ['aanya@example.com', hash],
  );
  if (rows[0]) await initUserData(q, rows[0].id);
}
