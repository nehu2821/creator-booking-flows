import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, DeviceMobile, EnvelopeSimple, Eye, EyeSlash, WarningCircle } from '@phosphor-icons/react';
import { LandingContent } from './Landing';
import { nextStepFor, useStore } from '../store';
import { api, type User } from '../api';

const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
const strongPw = (v: string) => v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v) && /[^A-Za-z0-9]/.test(v);

/* After a successful sign-in: go back to the page that asked for it, or to the next onboarding step. */
const NEXT_KEY = 'creators-app-next';
function useFinishAuth() {
  const nav = useNavigate();
  const { setUser } = useStore();
  return (user: User) => {
    setUser(user);
    let next = '';
    try { next = sessionStorage.getItem(NEXT_KEY) || ''; sessionStorage.removeItem(NEXT_KEY); } catch { /* ignore */ }
    nav(user.profileComplete && next.startsWith('/') ? next : nextStepFor(user), { replace: true });
  };
}
const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please try again.');

export function AuthLayout({ children, heavy }: { children: ReactNode; heavy?: boolean }) {
  return (
    <div className="auth-screen">
      <div className="auth-bg"><LandingContent interactive={false} /></div>
      <div className={'auth-overlay' + (heavy ? ' heavy' : '')} />
      <div className="auth-center">{children}</div>
    </div>
  );
}

export function FieldError({ children }: { children: ReactNode }) {
  return (
    <div className="field-error" role="alert">
      <WarningCircle size={14} weight="regular" />
      <span>{children}</span>
    </div>
  );
}

function Welcome() {
  return (
    <>
      <img className="brand-mark" src="/assets/brand-mark.png" alt="" />
      <div className="heading-group">
        <h1>Welcome to Creators.app</h1>
        <p>Please sign in or sign up below.</p>
      </div>
    </>
  );
}

/* 3a — Sign in or sign up (email) */
export function SignInEmail() {
  const nav = useNavigate();
  const { s, set } = useStore();
  const [params] = useSearchParams();
  const finish = useFinishAuth();
  const [email, setEmail] = useState(s.email);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const next = params.get('next');
    if (next) try { sessionStorage.setItem(NEXT_KEY, next); } catch { /* ignore */ }
  }, [params]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailOk(email)) return setError('Please enter a valid email address.');
    const v = email.trim().toLowerCase();
    setBusy(true);
    try {
      const { exists } = await api.checkEmail(v);
      set({ email: v });
      nav(exists ? '/signin/password' : '/signin/create-password');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  const social = async (provider: 'google' | 'apple') => {
    setBusy(true);
    try { finish((await api.social(provider)).user); } catch (err) { setError(errMsg(err)); setBusy(false); }
  };

  return (
    <AuthLayout>
      <form className="auth-card" onSubmit={submit} noValidate>
        <div className="auth-section-a">
          <Welcome />
          <div className="label-row">
            <label className="label" htmlFor="email">Email</label>
            <button type="button" className="toggle-link" onClick={() => nav('/signin/phone')}>
              <DeviceMobile size={16} /> Use Mobile Number
            </button>
          </div>
          <div className="field" style={{ marginTop: error ? 0 : 0 }}>
            <div className={'textfield' + (error ? ' error' : '')}>
              <input
                id="email" type="email" autoComplete="email" placeholder="you@email.com" value={email}
                onChange={(e) => { setEmail(e.target.value); setError(''); }}
              />
            </div>
            {error && <FieldError>{error}</FieldError>}
          </div>
          <button className="btn-primary" type="submit" disabled={!email.trim() || busy}>Continue with Email</button>
        </div>
        <div className="auth-divider" />
        <div className="auth-section-b">
          <button type="button" className="btn-social" onClick={() => social('google')} disabled={busy}>
            <img src="/assets/google.svg" alt="" /> Sign in with Google
          </button>
          <button type="button" className="btn-social" onClick={() => social('apple')} disabled={busy}>
            <img src="/assets/apple.svg" alt="" /> Sign in with Apple
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}

/* 3a (phone) — Sign in via mobile number */
function formatPhone(digits: string) {
  const d = digits.slice(0, 10);
  return d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d;
}

export function SignInPhone() {
  const nav = useNavigate();
  const { set } = useStore();
  const [digits, setDigits] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (digits.length !== 10) return setError('Please enter a valid 10-digit mobile number.');
    setBusy(true);
    try {
      const { phone } = await api.sendOtp(digits);
      set({ phone });
      nav('/signin/verify');
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };
  return (
    <AuthLayout>
      <form className="auth-card" onSubmit={submit} noValidate>
        <div className="auth-section-a tail">
          <Welcome />
          <div className="label-row">
            <label className="label" htmlFor="phone">Mobile number</label>
            <button type="button" className="toggle-link" onClick={() => nav('/signin')}>
              <EnvelopeSimple size={16} /> Use Email
            </button>
          </div>
          <div className="field">
            <div className={'textfield' + (error ? ' error' : '')}>
              <input
                id="phone" inputMode="tel" autoComplete="tel-national"
                placeholder="+91 00000 00000"
                value={digits ? `+91 ${formatPhone(digits)}` : ''}
                onChange={(e) => {
                  let d = e.target.value.replace(/\D/g, '');
                  if (d.startsWith('91') && e.target.value.trim().startsWith('+')) d = d.slice(2);
                  setDigits(d.slice(0, 10));
                  setError('');
                }}
              />
            </div>
            {error && <FieldError>{error}</FieldError>}
          </div>
          <button className="btn-primary" type="submit" disabled={digits.length === 0 || busy}>Send Code</button>
        </div>
      </form>
    </AuthLayout>
  );
}

function StepCard({ children, onBack, onSubmit }: { children: ReactNode; onBack: () => void; onSubmit?: (e: React.FormEvent) => void }) {
  return (
    <AuthLayout heavy>
      <form className="auth-card step-card" onSubmit={onSubmit ?? ((e) => e.preventDefault())} noValidate>
        <button type="button" className="back-btn" onClick={onBack} aria-label="Back">
          <ArrowLeft size={16} />
        </button>
        {children}
      </form>
    </AuthLayout>
  );
}

function IdentityPill({ value }: { value: string }) {
  const nav = useNavigate();
  return (
    <div className="identity-pill">
      <span>{value}</span>
      <button type="button" onClick={() => nav('/signin')}>Edit</button>
    </div>
  );
}

function PasswordInput({ value, onChange, placeholder, error, id }: { value: string; onChange: (v: string) => void; placeholder: string; error?: boolean; id: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className={'textfield' + (error ? ' error' : '')}>
      <input
        id={id} type={show ? 'text' : 'password'} placeholder={placeholder} value={value}
        autoComplete={id === 'new-password' ? 'new-password' : 'current-password'}
        onChange={(e) => onChange(e.target.value)}
      />
      <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeSlash size={20} /> : <Eye size={20} />}
      </button>
    </div>
  );
}

/* 3b — Continue with email (existing account) */
export function EnterPassword() {
  const nav = useNavigate();
  const { s } = useStore();
  const finish = useFinishAuth();
  const email = s.email || 'aanya@example.com';
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { finish((await api.login(email, pw)).user); } catch (err) { setError(errMsg(err)); setBusy(false); }
  };
  return (
    <StepCard onBack={() => nav('/signin')} onSubmit={submit}>
      <div style={{ marginTop: 18 }}><IdentityPill value={email} /></div>
      <h2 className="step-title first">Enter your password</h2>
      <p className="step-sub">Welcome back! Enter your password to continue.</p>
      <div className="field" style={{ marginTop: 24 }}>
        <PasswordInput id="password" value={pw} onChange={(v) => { setPw(v); setError(''); }} placeholder="Enter your password" error={!!error} />
        {error && <FieldError>{error}</FieldError>}
      </div>
      <button type="button" className="forgot" onClick={() => nav('/signin/reset')}>Forgot password?</button>
      <button className="btn-primary" type="submit" disabled={!pw || busy} style={{ marginTop: 24 }}>Log In</button>
    </StepCard>
  );
}

/* 3c — Continue with email (new account) */
export function CreatePassword() {
  const nav = useNavigate();
  const { s } = useStore();
  const finish = useFinishAuth();
  const email = s.email || 'new.creator@example.com';
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!strongPw(pw)) return setError('Password must be 8+ characters and include a letter, a number, and a symbol.');
    setBusy(true);
    try { finish((await api.signup(email, pw)).user); } catch (err) { setError(errMsg(err)); setBusy(false); }
  };
  return (
    <StepCard onBack={() => nav('/signin')} onSubmit={submit}>
      <div style={{ marginTop: 18 }}><IdentityPill value={email} /></div>
      <h2 className="step-title first">Create a password</h2>
      <p className="step-sub">You're creating a new Creators.app account.</p>
      <div className="field" style={{ marginTop: 24 }}>
        <PasswordInput id="new-password" value={pw} onChange={(v) => { setPw(v); setError(''); }} placeholder="Create a password" error={!!error} />
        {error
          ? <FieldError>{error}</FieldError>
          : <p className="field-help" style={{ fontSize: 12 }}>Use 8+ characters with a mix of letters, numbers &amp; symbols.</p>}
      </div>
      <button className="btn-primary" type="submit" disabled={!pw || !!error || busy} style={{ marginTop: 24 }}>Create Account</button>
    </StepCard>
  );
}

/* 3e — OTP verification */
export function VerifyOtp() {
  const nav = useNavigate();
  const { s } = useStore();
  const finish = useFinishAuth();
  const phone = s.phone || '+91 98765 43210';
  const [code, setCode] = useState<string[]>(Array(6).fill(''));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [secs, setSecs] = useState(30);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (secs <= 0) return;
    const t = setTimeout(() => setSecs(secs - 1), 1000);
    return () => clearTimeout(t);
  }, [secs]);

  const put = (i: number, v: string) => {
    const digits = v.replace(/\D/g, '');
    if (!digits) {
      const next = [...code]; next[i] = ''; setCode(next); setError(''); return;
    }
    const next = [...code];
    digits.split('').slice(0, 6 - i).forEach((d, k) => { next[i + k] = d; });
    setCode(next);
    setError('');
    refs.current[Math.min(i + digits.length, 5)]?.focus();
  };
  const full = code.every(Boolean);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { finish((await api.verifyOtp(phone, code.join(''))).user); } catch (err) { setError(errMsg(err)); setBusy(false); }
  };
  return (
    <StepCard onBack={() => nav('/signin/phone')} onSubmit={submit}>
      <h2 className="step-title" style={{ marginTop: 18 }}>Enter verification code</h2>
      <p className="step-sub">We sent a 6-digit code to {phone}.</p>
      <div className="otp-row">
        {code.map((c, i) => (
          <input
            key={i} ref={(el) => { refs.current[i] = el; }} className={'otp-box' + (error ? ' error' : '')}
            inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} aria-label={`Digit ${i + 1}`}
            value={c}
            onChange={(e) => put(i, e.target.value.slice(c ? 1 : 0) || e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Backspace' && !c && i > 0) refs.current[i - 1]?.focus(); }}
            onPaste={(e) => { e.preventDefault(); put(i, e.clipboardData.getData('text')); }}
          />
        ))}
      </div>
      {error && <div style={{ marginTop: 16 }}><FieldError>{error}</FieldError></div>}
      <p className="resend">
        Didn't get a code?{' '}
        {secs > 0
          ? <b>Resend in 00:{secs.toString().padStart(2, '0')}</b>
          : <button type="button" onClick={() => { api.sendOtp(phone).catch(() => undefined); setSecs(30); setCode(Array(6).fill('')); setError(''); }}>Resend code</button>}
      </p>
      <button className="btn-primary" type="submit" disabled={!full || busy} style={{ marginTop: 24 }}>Verify</button>
    </StepCard>
  );
}

/* 3b-recovery — reset password */
export function ResetPassword() {
  const nav = useNavigate();
  const { s } = useStore();
  const email = s.email || 'aanya@example.com';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await api.resetPassword(email); nav('/signin/reset-sent'); } catch (err) { setError(errMsg(err)); setBusy(false); }
  };
  return (
    <StepCard onBack={() => nav('/signin/password')} onSubmit={submit}>
      <div style={{ marginTop: 18 }}><IdentityPill value={email} /></div>
      <h2 className="step-title first">Reset your password</h2>
      <p className="step-sub">We'll send a reset link to the email above.</p>
      {error && <div style={{ marginTop: 16 }}><FieldError>{error}</FieldError></div>}
      <button className="btn-primary" type="submit" disabled={busy} style={{ marginTop: 24 }}>Send Reset Link</button>
    </StepCard>
  );
}

export function ResetSent() {
  const nav = useNavigate();
  const { s } = useStore();
  const email = s.email || 'aanya@example.com';
  const [resent, setResent] = useState(false);
  return (
    <StepCard onBack={() => nav('/signin/reset')}>
      <div style={{ marginTop: 18 }}><IdentityPill value={email} /></div>
      <h2 className="step-title first">Check your inbox</h2>
      <p className="step-sub">We've sent a password reset link to {email}.</p>
      <button className="btn-primary" type="button" style={{ marginTop: 24 }} onClick={() => nav('/signin/password')}>Back to Log In</button>
      <p className="resend-link" style={{ marginTop: 20 }}>
        {resent ? 'Link sent again.' : <>Didn't get it? <button type="button" onClick={() => { api.resetPassword(email).catch(() => undefined); setResent(true); }}>Resend link</button></>}
      </p>
    </StepCard>
  );
}
