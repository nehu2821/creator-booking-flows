import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api, type Range, type User } from './api';

export type { Range, Week, Override } from './api';

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * App state. The server is the source of truth for the signed-in user;
 * `email` / `phone` only hold what was typed during the sign-in steps.
 */
type State = {
  email: string;
  phone: string;
  user: User | null;
  authChecked: boolean;
};

type Ctx = {
  s: State & {
    firstName: string; lastName: string; username: string; photo: string | null;
    siteColor: string; siteFont: string; bookingsSetUp: boolean;
  };
  set: (p: Partial<State>) => void;
  setUser: (u: User | null) => void;
  patchUser: (p: Partial<User>) => void;
  refresh: () => Promise<User | null>;
  logout: () => Promise<void>;
};

const DRAFT_KEY = 'creators-app-draft';
const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [st, setSt] = useState<State>(() => {
    let draft = { email: '', phone: '' };
    try { draft = { ...draft, ...JSON.parse(sessionStorage.getItem(DRAFT_KEY) || '{}') }; } catch { /* ignore */ }
    return { ...draft, user: null, authChecked: false };
  });

  useEffect(() => {
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ email: st.email, phone: st.phone })); } catch { /* ignore */ }
  }, [st.email, st.phone]);

  const refresh = useCallback(async () => {
    try {
      const { user } = await api.me();
      setSt((p) => ({ ...p, user, authChecked: true }));
      return user;
    } catch {
      setSt((p) => ({ ...p, user: null, authChecked: true }));
      return null;
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const u = st.user;
  const value: Ctx = {
    s: {
      ...st,
      firstName: u?.firstName ?? '',
      lastName: u?.lastName ?? '',
      username: u?.username ?? '',
      photo: u?.photo ?? null,
      siteColor: u?.siteColor ?? 'Purple',
      siteFont: u?.siteFont ?? 'Geist',
      bookingsSetUp: u?.bookingsSetUp ?? false,
    },
    set: (p) => setSt((prev) => ({ ...prev, ...p })),
    setUser: (user) => setSt((prev) => ({ ...prev, user, authChecked: true })),
    patchUser: (p) => setSt((prev) => (prev.user ? { ...prev, user: { ...prev.user, ...p } } : prev)),
    refresh,
    logout: async () => {
      await api.logout().catch(() => undefined);
      setSt((prev) => ({ ...prev, user: null, email: '', phone: '' }));
    },
  };
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('StoreProvider missing');
  return c;
}

/** Where a signed-in user should land next. */
export function nextStepFor(user: User) {
  return user.profileComplete ? '/bookings' : '/profile';
}

/** Gate for pages that need a session. Sends visitors to sign in and back afterwards. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { s } = useStore();
  const loc = useLocation();
  if (!s.authChecked) return <div style={{ minHeight: '100vh' }} aria-busy="true" />;
  if (!s.user) return <Navigate to={`/signin?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return <>{children}</>;
}

export function fmtTime(m: number, withPeriod = true) {
  const h24 = Math.floor(m / 60) % 24;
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
