import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  BookOpen, Calendar, CaretDown, CaretRight, CaretUp, ChartBar, ChatCircleDots, CheckCircle, Handshake, House, Images, Lightning, SignOut, Wallet,
} from '@phosphor-icons/react';
import { useStore } from '../store';

export function initials(first: string, last: string, fallback = 'AK') {
  const s = `${first.trim()[0] ?? ''}${last.trim()[0] ?? ''}`.toUpperCase();
  return s || fallback;
}

/** Lets a page intercept sidebar navigation (e.g. unsaved changes). Return true to block. */
export const NavGuard = createContext<((to: string) => boolean) | null>(null);

function Item({ to, icon, label, badge }: { to?: string; icon: ReactNode; label: string; badge?: number }) {
  const inner = (
    <>
      <span className="l">{icon}{label}</span>
      {badge ? <span className="sb-badge">{badge}</span> : null}
    </>
  );
  if (!to) return <button type="button" className="sb-item" style={{ width: '100%' }}>{inner}</button>;
  return <GuardedLink to={to} className={({ isActive }) => 'sb-item' + (isActive ? ' active' : '')}>{inner}</GuardedLink>;
}

function GuardedLink({ to, className, children, style }: { to: string; className: string | ((a: { isActive: boolean }) => string); children: ReactNode; style?: React.CSSProperties }) {
  const guard = useContext(NavGuard);
  return (
    <NavLink to={to} className={className as never} style={style} onClick={(e) => { if (guard && guard(to)) e.preventDefault(); }}>
      {children}
    </NavLink>
  );
}

export function Sidebar() {
  const { s, logout } = useStore();
  const nav = useNavigate();
  const [menu, setMenu] = useState(false);
  const user = s.username || 'aanya';
  const fullName = `${s.firstName} ${s.lastName}`.trim() || 'Creator';
  const contact = s.user?.email || s.user?.phone || '';
  return (
    <aside className="sidebar">
      <div className="sb-brand"><i />Creators.app</div>
      <div>
        <div className="sb-cap flush">YOUR WEBSITE</div>
        <GuardedLink to="/website" className="sb-site" style={{ textDecoration: 'none' }}>
          <span className="av-dark">{initials(s.firstName, s.lastName)}</span>
          <span className="grow">creators.app/{user}</span>
          <CaretRight size={16} color="#353241" />
        </GuardedLink>
      </div>
      <div className="sb-group">
        <div className="sb-cap">OVERVIEW</div>
        <Item to="/home" icon={<House size={16} />} label="Home" />
        <Item to="/bookings" icon={<Calendar size={16} />} label="Bookings" />
        <Item icon={<ChatCircleDots size={16} />} label="Messages" />
        <Item icon={<ChartBar size={16} />} label="Analytics" />
      </div>
      <div className="sb-group">
        <div className="sb-cap">MAIN</div>
        <Item icon={<Handshake size={16} />} label="Brands & Work" badge={3} />
        <Item icon={<Lightning size={16} />} label="DM Automation" />
        <Item icon={<Images size={16} />} label="Scheduling Posts" />
      </div>
      <div className="sb-group">
        <div className="sb-cap">MORE</div>
        <Item icon={<Wallet size={16} />} label="Wallet & Earnings" />
        <Item icon={<BookOpen size={16} />} label="Learn & Earn" />
      </div>
      <div className="sb-spacer" />
      <div style={{ position: 'relative' }}>
        {menu && (
          <div className="menu" role="menu" style={{ bottom: 70, top: 'auto', left: 0, right: 0 }}>
            <button role="menuitem" className="danger" onClick={async () => { await logout(); nav('/signin'); }}><SignOut size={14} /> Log out</button>
          </div>
        )}
        <button className="sb-account" style={{ width: '100%', textAlign: 'left' }} onClick={() => setMenu(!menu)} aria-haspopup="menu" aria-expanded={menu}>
          <span className="av-dark">{initials(s.firstName, s.lastName, 'C')}</span>
          <div className="who">
            <b>{fullName}</b>
            <span>{contact}</span>
          </div>
          <span className="carets"><CaretUp size={16} /><CaretDown size={16} /></span>
        </button>
      </div>
    </aside>
  );
}

export function Shell({ children, guard }: { children: ReactNode; guard?: (to: string) => boolean }) {
  return (
    <NavGuard.Provider value={guard ?? null}>
    <div className="shell">
      <Sidebar />
      <main className="main">{children}</main>
    </div>
    </NavGuard.Provider>
  );
}

export type ToastMsg = { text: string; undo?: () => void } | null;

export function Toast({ msg, onDone }: { msg: ToastMsg; onDone: () => void }) {
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(onDone, 5000);
    return () => clearTimeout(t);
  }, [msg, onDone]);
  if (!msg) return null;
  return (
    <div className="toast" role="status">
      <CheckCircle size={16} weight="regular" />
      {msg.text}
      {msg.undo && <button onClick={() => { msg.undo!(); onDone(); }}>Undo</button>}
    </div>
  );
}

export function useToast() {
  const [msg, setMsg] = useState<ToastMsg>(null);
  return { msg, show: setMsg, clear: () => setMsg(null) };
}

/* Fan avatars built from the design's avatar assets (background + face layers) */
const FACES: Record<string, { bg: string; face: string; inset: string }> = {
  priya: { bg: 'av1-bg.svg', face: 'av1-face.png', inset: '5% 0 0 0' },
  rohan: { bg: 'av2-bg.svg', face: 'av2-face.png', inset: '3.5% 5% 0 5%' },
  kabir: { bg: 'av3-bg.svg', face: 'av3-face.png', inset: '0 7% 0 13%' },
  ananya: { bg: 'av2-bg.svg', face: 'av4-face.png', inset: '0 9%' },
  meera: { bg: 'av5-bg.svg', face: 'av5-face.png', inset: '10.5% 4% 0 1%' },
};

export function Face({ who }: { who: string }) {
  const f = FACES[who];
  if (!f) return <span className="initial">{who[0]?.toUpperCase()}</span>;
  return (
    <span className="face">
      <img src={`/assets/${f.bg}`} alt="" style={{ inset: 0, width: '100%', height: '100%' }} />
      <span style={{ position: 'absolute', inset: f.inset }}>
        <img src={`/assets/${f.face}`} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      </span>
    </span>
  );
}
