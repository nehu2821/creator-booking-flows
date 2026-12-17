import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type Range = { start: number; end: number }; // minutes from midnight
export type Week = { on: boolean; ranges: Range[] }[]; // Monday..Sunday

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const DEFAULT_WEEK: Week = [
  { on: true, ranges: [{ start: 600, end: 780 }, { start: 900, end: 1080 }] },
  { on: true, ranges: [{ start: 600, end: 780 }, { start: 840, end: 1080 }] },
  { on: true, ranges: [{ start: 600, end: 1080 }] },
  { on: true, ranges: [{ start: 660, end: 780 }, { start: 840, end: 1080 }] },
  { on: true, ranges: [{ start: 600, end: 960 }] },
  { on: true, ranges: [{ start: 660, end: 840 }] },
  { on: false, ranges: [] },
];

export type Override = { id: string; month: string; label: string; title: string; detail: string };

type State = {
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
  username: string;
  photo: string | null;
  bookingsSetUp: boolean;
  week: Week;
  overrides: Override[];
  rules: { breakBetween: string; notice: string; ahead: string };
  pricing: { videoOn: boolean; video: number; voiceOn: boolean; voice: number };
  siteColor: string;
  siteFont: string;
};

const initial: State = {
  email: '',
  phone: '',
  firstName: '',
  lastName: '',
  username: '',
  photo: null,
  bookingsSetUp: false,
  week: DEFAULT_WEEK,
  overrides: [{ id: 'o1', month: 'OCT', label: '15–18', title: 'Travelling', detail: 'Unavailable all day' }],
  rules: { breakBetween: '15 min', notice: '24 hours', ahead: '30 days ahead' },
  pricing: { videoOn: true, video: 1500, voiceOn: true, voice: 800 },
  siteColor: 'Purple',
  siteFont: 'Geist',
};

const KEY = 'creators-app-state-v1';

const Ctx = createContext<{ s: State; set: (p: Partial<State>) => void; reset: () => void } | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(() => {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? { ...initial, ...JSON.parse(raw) } : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      // photos can be large data URLs; skip persisting them if storage is full
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      try { localStorage.setItem(KEY, JSON.stringify({ ...s, photo: null })); } catch { /* ignore */ }
    }
  }, [s]);
  return (
    <Ctx.Provider value={{ s, set: (p) => setS((prev) => ({ ...prev, ...p })), reset: () => setS(initial) }}>
      {children}
    </Ctx.Provider>
  );
}

export function useStore() {
  const c = useContext(Ctx);
  if (!c) throw new Error('StoreProvider missing');
  return c;
}

export function fmtTime(m: number, withPeriod = true) {
  const h24 = Math.floor(m / 60);
  const mm = m % 60;
  const p = h24 >= 12 ? 'PM' : 'AM';
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${mm.toString().padStart(2, '0')}${withPeriod ? ' ' + p : ''}`;
}

/** "10:00 AM – 1:00 PM" or "3:00 – 6:00 PM" when both share the period (matches the design) */
export function fmtRange(r: Range) {
  const same = (r.start >= 720) === (r.end >= 720);
  return same ? `${fmtTime(r.start, false)} – ${fmtTime(r.end)}` : `${fmtTime(r.start)} – ${fmtTime(r.end)}`;
}
