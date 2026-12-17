/** Thin client for the /api backend. Cookies carry the session, so every call sends credentials. */

export class ApiError extends Error {
  constructor(public status: number, message: string, public data: Record<string, any> = {}) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method,
      credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Can’t reach the server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || 'Something went wrong. Please try again.', data);
  return data as T;
}

export type User = {
  id: number;
  email: string | null;
  phone: string | null;
  firstName: string;
  lastName: string;
  username: string | null;
  photo: string | null;
  siteColor: string;
  siteFont: string;
  profileComplete: boolean;
  bookingsSetUp: boolean;
};

export type Range = { start: number; end: number };
export type Week = { on: boolean; ranges: Range[] }[];
export type Rules = { breakBetween: string; notice: string; ahead: string };
export type Pricing = { videoOn: boolean; video: number; voiceOn: boolean; voice: number };
export type Override = { id: string; month: string; label: string; title: string; detail: string; start: string; end: string };
export type AvailabilityData = { week: Week; rules: Rules; pricing: Pricing; timezone: string; isSetUp: boolean; overrides: Override[] };

export type Booking = {
  id: string; aud: 'fans' | 'brands'; status: string; who: string; name: string; handle: string; history: string;
  kind: 'Video' | 'Voice'; mins: number; price: number; priceLabel?: string;
  when: string; whenShort: string; day: string; date: number; today: boolean; time: string;
  respond: string; conflict: boolean; message: string; short: string; since: string;
};

export const api = {
  me: () => request<{ user: User }>('GET', 'me'),
  checkEmail: (email: string) => request<{ exists: boolean }>('POST', 'auth/check-email', { email }),
  login: (email: string, password: string) => request<{ user: User }>('POST', 'auth/login', { email, password }),
  signup: (email: string, password: string) => request<{ user: User }>('POST', 'auth/signup', { email, password }),
  sendOtp: (phone: string) => request<{ sent: boolean; phone: string }>('POST', 'auth/otp/send', { phone }),
  verifyOtp: (phone: string, code: string) => request<{ user: User }>('POST', 'auth/otp/verify', { phone, code }),
  social: (provider: 'google' | 'apple') => request<{ user: User }>('POST', 'auth/social', { provider }),
  resetPassword: (email: string) => request<{ sent: boolean }>('POST', 'auth/reset', { email }),
  logout: () => request<{ ok: boolean }>('POST', 'auth/logout'),

  saveProfile: (p: { firstName: string; lastName: string; username: string; photo: string }) => request<{ user: User }>('PUT', 'profile', p),
  saveSite: (color: string, font: string) => request<{ user: User }>('PUT', 'site', { color, font }),

  availability: () => request<AvailabilityData>('GET', 'availability'),
  saveAvailability: (p: Partial<{ week: Week; rules: Rules; pricing: Pricing; timezone: string; markSetUp: boolean }>) => request<{ ok: boolean }>('PUT', 'availability', p),
  addUnavailable: (start: string, end: string, title: string) => request<{ override: Override }>('POST', 'unavailable-days', { start, end, title }),
  removeUnavailable: (id: string) => request<{ ok: boolean }>('DELETE', `unavailable-days/${id}`),

  bookings: () => request<{ requests: Booking[]; upcoming: Booking[] }>('GET', 'bookings'),
  accept: (id: string) => request<{ booking: Booking }>('POST', `bookings/${id}/accept`),
  decline: (id: string, reason: string, message: string) => request<{ booking: Booking }>('POST', `bookings/${id}/decline`, { reason, message }),
  cancel: (id: string) => request<{ booking: Booking }>('POST', `bookings/${id}/cancel`),
  cancelAll: (audience: 'fans' | 'brands') => request<{ ids: string[] }>('POST', 'bookings/cancel-all', { audience }),
  undo: (ids: string[]) => request<{ ok: boolean }>('POST', 'bookings/undo', { ids }),
};
