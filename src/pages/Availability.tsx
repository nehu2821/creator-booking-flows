import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowUpRight, CaretDown, CaretLeft, CaretRight, Calendar, Check, CurrencyCircleDollar, Globe, Phone, Shield, VideoCamera, Warning, X,
} from '@phosphor-icons/react';
import { Shell, Toast, useToast } from '../components/Shell';
import { DAYS, fmtRange, fmtTime, useStore, type Override, type Range, type Week } from '../store';
import { api, type AvailabilityData, type Pricing as PricingT, type Rules } from '../api';

const RULE_OPTS = {
  breakBetween: ['No break', '5 min', '10 min', '15 min', '30 min'],
  notice: ['2 hours', '12 hours', '24 hours', '48 hours'],
  ahead: ['7 days ahead', '14 days ahead', '30 days ahead', '60 days ahead'],
};
const RECOMMENDED = { breakBetween: '15 min', notice: '24 hours', ahead: '30 days ahead' };
const TIMEZONES = ['Asia/Kolkata (IST)', 'Asia/Dubai (GST)', 'Europe/London (GMT)', 'America/New_York (EST)'];

function useOutside<T extends HTMLElement>(fn: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) fn(); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [fn]);
  return ref;
}

const sameRanges = (a: Range[], b: Range[]) => a.length === b.length && a.every((r, i) => r.start === b[i].start && r.end === b[i].end);

export default function Availability() {
  const [data, setData] = useState<AvailabilityData | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    api.availability().then(setData).catch((e) => setError(e instanceof Error ? e.message : 'Could not load availability.'));
  }, []);
  useEffect(() => { load(); }, [load]);
  if (!data) {
    return (
      <Shell>
        <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
          {error ? <>{error} <button className="link-caret sm" onClick={load}>Try again</button></> : 'Loading availability…'}
        </p>
      </Shell>
    );
  }
  return <AvailabilityEditor initial={data} />;
}

function AvailabilityEditor({ initial }: { initial: AvailabilityData }) {
  const nav = useNavigate();
  const { s, patchUser } = useStore();
  const [week, setWeek] = useState<Week>(initial.week);
  const [saved, setSaved] = useState<Week>(initial.week);
  const [savedPricing, setSavedPricing] = useState<PricingT>(initial.pricing);
  const [overrides, setOverrides] = useState<Override[]>(initial.overrides);
  const [rules, setRules] = useState<Rules>(initial.rules);
  const [tab, setTab] = useState<'availability' | 'pricing'>('availability');
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [copyFrom, setCopyFrom] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<null | { kind: 'leave' | 'tab'; to?: string }>(null);
  const [addDays, setAddDays] = useState(false);
  const [tz, setTz] = useState(initial.timezone || TIMEZONES[0]);
  const [tzOpen, setTzOpen] = useState(false);
  const [pricing, setPricing] = useState<PricingT>(initial.pricing);
  const toast = useToast();

  const dirty = JSON.stringify(week) !== JSON.stringify(saved) || JSON.stringify(pricing) !== JSON.stringify(savedPricing);

  const save = async (after?: () => void) => {
    setSaving(true);
    try {
      await api.saveAvailability({ week, pricing, timezone: tz, markSetUp: true });
      patchUser({ bookingsSetUp: true });
      setSaved(week);
      setSavedPricing(pricing);
      toast.show({ text: 'Availability saved · Your booked calls stay as they are' });
      after?.();
    } catch (e) {
      toast.show({ text: e instanceof Error ? e.message : 'Could not save. Please try again.' });
    } finally {
      setSaving(false);
    }
  };
  const saveRules = (next: Rules) => {
    const prev = rules;
    setRules(next);
    api.saveAvailability({ rules: next }).catch((e) => { setRules(prev); toast.show({ text: e instanceof Error ? e.message : 'Could not save.' }); });
  };
  const removeOverride = (o: Override) => {
    const prev = overrides;
    setOverrides(overrides.filter((x) => x.id !== o.id));
    api.removeUnavailable(o.id).catch((e) => { setOverrides(prev); toast.show({ text: e instanceof Error ? e.message : 'Could not remove.' }); });
  };

  const updateDay = (i: number, d: Partial<Week[number]>) => setWeek(week.map((x, k) => (k === i ? { ...x, ...d } : x)));
  const toggleDay = (i: number) => {
    const d = week[i];
    updateDay(i, d.on ? { on: false } : { on: true, ranges: d.ranges.length ? d.ranges : [{ start: 600, end: 1080 }] });
  };

  const back = () => (dirty ? setConfirm({ kind: 'leave' }) : nav('/bookings'));
  const switchTab = (t: 'availability' | 'pricing') => {
    if (t === tab) return;
    if (dirty && tab === 'availability') return setConfirm({ kind: 'tab' });
    setTab(t);
  };

  const tzRef = useOutside<HTMLDivElement>(useCallback(() => setTzOpen(false), []));

  const guard = (to: string) => {
    if (!dirty) return false;
    setConfirm({ kind: 'leave', to });
    return true;
  };

  return (
    <Shell guard={guard}>
      <div style={{ paddingTop: 0, marginTop: -4 }}>
        <button className="back-link" onClick={back}><ArrowLeft size={14} /> Bookings</button>
      </div>
      <div className="page-head" style={{ marginTop: 24 }}>
        <div className="t">
          <h1>Availability &amp; pricing</h1>
          <p>Set when people can book you, and what your calls cost.</p>
        </div>
        <div style={{ position: 'relative' }} ref={tzRef}>
          <button className="tz" onClick={() => setTzOpen(!tzOpen)}><Globe size={14} />{tz}<CaretDown size={12} /></button>
          {tzOpen && (
            <div className="pop sel-pop" role="listbox">
              {TIMEZONES.map((z) => (
                <button key={z} role="option" aria-selected={z === tz} onClick={() => { setTz(z); setTzOpen(false); }}>{z}{z === tz && <Check size={12} />}</button>
              ))}
            </div>
          )}
        </div>
        <button className="btn btn-dark btn-lg" disabled={!dirty || saving} onClick={() => save()}>{saving ? 'Saving…' : 'Save availability'}</button>
      </div>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'availability'} className={tab === 'availability' ? 'on' : ''} onClick={() => switchTab('availability')}><Calendar size={14} /> Availability</button>
        <button role="tab" aria-selected={tab === 'pricing'} className={tab === 'pricing' ? 'on' : ''} onClick={() => switchTab('pricing')}><CurrencyCircleDollar size={14} /> Pricing</button>
      </div>

      {tab === 'availability' ? (
        <div className="av-body">
          <section className="card weekly">
            <div>
              <h3>Weekly hours</h3>
              <p className="d">Set when you’re free. Fans and brands book from these hours — you approve every request. Brand calls follow your AI agent’s hours while it’s on.</p>
            </div>
            <div>
              {week.map((d, i) => (
                <div key={DAYS[i]} className={'day' + (d.on ? '' : ' off')}>
                  <button className={'cb' + (d.on ? '' : ' off')} role="checkbox" aria-checked={d.on} aria-label={DAYS[i]} onClick={() => toggleDay(i)}>
                    {d.on && <Check size={13} weight="bold" />}
                  </button>
                  <span className="dn">{DAYS[i]}</span>
                  <div className="blocks">
                    {!d.on ? (
                      <span className="unavail">Unavailable</span>
                    ) : (
                      <>
                        {d.ranges.map((r, k) => (
                          <span key={k} className="tblock" title="Click × to remove">
                            {fmtRange(r)}
                            {d.ranges.length > 1 && editing !== i && (
                              <button className="tblock-x" aria-label="Remove time block" style={{ color: '#8a8a96' }}
                                onClick={() => updateDay(i, { ranges: d.ranges.filter((_, j) => j !== k) })}><X size={9} /></button>
                            )}
                          </span>
                        ))}
                        {editing === i ? (
                          <AddHours
                            existing={d.ranges}
                            onCancel={() => setEditing(null)}
                            onAdd={(r) => { updateDay(i, { ranges: [...d.ranges, r].sort((a, b) => a.start - b.start) }); setEditing(null); }}
                          />
                        ) : (
                          <button className="add" aria-label={`Add hours on ${DAYS[i]}`} onClick={() => { setEditing(i); setCopyFrom(null); }}>+</button>
                        )}
                      </>
                    )}
                  </div>
                  <div style={{ position: 'relative' }}>
                    <button className={'copy' + (copyFrom === i ? ' on' : '')} onClick={() => setCopyFrom(copyFrom === i ? null : i)} disabled={!d.on} style={!d.on ? { cursor: 'default' } : undefined}>Copy</button>
                    {copyFrom === i && (
                      <CopyPopover
                        from={i} week={week}
                        onClose={() => setCopyFrom(null)}
                        onApply={(targets) => {
                          setWeek(week.map((x, k) => (targets.includes(k) ? { on: true, ranges: [...week[i].ranges] } : x)));
                          setCopyFrom(null);
                        }}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="approval">
              <Shield size={14} />
              <p>Changes to your hours only apply to new bookings — calls already booked won’t change. Every request needs your approval, and unanswered requests expire after 48h or 2h before the call.</p>
            </div>
          </section>

          <div className="right-col">
            <section className="card rcard">
              <h3>Unavailable days</h3>
              <p className="d">No one can book you on these days. If your AI agent is on, it still takes brand calls.</p>
              {overrides.map((o) => (
                <div className="override" key={o.id}>
                  <div className="dt"><small>{o.month}</small><span>{o.label}</span></div>
                  <div className="t"><b>{o.title}</b><span>{o.detail}</span></div>
                  <button className="rm" aria-label={`Remove ${o.title}`} onClick={() => removeOverride(o)}><X size={12} /></button>
                </div>
              ))}
              <button className="btn btn-outline btn-block" onClick={() => setAddDays(true)}>Add unavailable days</button>
            </section>

            <section className="card rcard" style={{ gap: 14 }}>
              <h3>Booking rules</h3>
              <p className="d">Recommended settings — most creators keep these.</p>
              <RuleSelect label="Break between calls" k="breakBetween" rules={rules} onChange={saveRules} />
              <RuleSelect label="Notice before a booking" k="notice" rules={rules} onChange={saveRules} />
              <RuleSelect label="Book up to" k="ahead" rules={rules} onChange={saveRules} />
              <button className="reset" onClick={() => saveRules(RECOMMENDED)}>Reset to recommended</button>
            </section>

            <section className="card rcard" style={{ gap: 10 }}>
              <h3>Barter collaborations</h3>
              <p className="d">Whether brands can offer you a product-exchange deal instead of a paid one — based on your Instagram follower count.</p>
              <div className="barter-status"><i />Available to you — under 10,000 Instagram followers</div>
              <p className="d">AI never takes a barter call, even if your AI agent is on. You’ll handle those yourself.</p>
            </section>
          </div>
        </div>
      ) : (
        <Pricing pricing={pricing} onChange={setPricing} />
      )}

      <div className="float-link">
        <Globe size={16} />
        <div className="v"><small>Your booking page</small><b>creator.link/{s.username || 'aisha'}</b></div>
        <button className="pill-btn btn-outline" onClick={() => { navigator.clipboard?.writeText(`https://creator.link/${s.username || 'aisha'}`); toast.show({ text: 'Booking link copied' }); }}>Copy</button>
        <button className="pill-btn btn-dark" onClick={() => nav('/website')}><ArrowUpRight size={14} /> Open</button>
      </div>

      {confirm && (
        <div className="d-scrim" onMouseDown={(e) => e.target === e.currentTarget && setConfirm(null)}>
          <div className="confirm" role="dialog" aria-label="Save changes to availability?">
            <h3>Save changes to availability?</h3>
            <p>{confirm.kind === 'leave'
              ? 'You changed your weekly hours. If you leave now, these changes won’t be saved.'
              : 'You changed your weekly hours. Save them before you switch to Pricing, or they’ll be lost.'}</p>
            <div className="row">
              <button className="btn btn-outline" onClick={() => {
                setWeek(saved); setPricing(savedPricing); setConfirm(null);
                confirm.kind === 'leave' ? nav(confirm.to ?? '/bookings') : setTab('pricing');
              }}>Discard</button>
              <button className="btn btn-dark" onClick={() => {
                const { kind: k, to } = confirm; setConfirm(null);
                save(() => (k === 'leave' ? nav(to ?? '/bookings') : setTab('pricing')));
              }}>{confirm.kind === 'leave' ? 'Save and leave' : 'Save availability'}</button>
            </div>
            <button className="keep" onClick={() => setConfirm(null)}>{confirm.kind === 'leave' ? 'Keep editing' : 'Stay on Availability'}</button>
          </div>
        </div>
      )}

      {addDays && (
        <UnavailableModal
          existing={overrides}
          onClose={() => setAddDays(false)}
          onAdd={async (start, end, title) => {
            const { override: o } = await api.addUnavailable(start, end, title);
            setOverrides([...overrides, o].sort((a, b) => a.start.localeCompare(b.start)));
            setAddDays(false);
            toast.show({ text: `${o.month.charAt(0)}${o.month.slice(1).toLowerCase()} ${o.label} marked unavailable` });
          }}
        />
      )}
      <Toast msg={toast.msg} onDone={toast.clear} />
    </Shell>
  );
}

function RuleSelect({ label, k, rules, onChange }: { label: string; k: keyof typeof RULE_OPTS; rules: Rules; onChange: (r: Rules) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useOutside<HTMLDivElement>(useCallback(() => setOpen(false), []));
  return (
    <div className="rule" ref={ref}>
      <span>{label}</span>
      <button className="select" onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open}>{rules[k]}<CaretDown size={11} /></button>
      {open && (
        <div className="pop sel-pop" role="listbox">
          {RULE_OPTS[k].map((o) => (
            <button key={o} role="option" aria-selected={o === rules[k]} onClick={() => { onChange({ ...rules, [k]: o }); setOpen(false); }}>
              {o}{o === rules[k] && <Check size={12} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* C25 — + Add hours inline edit */
const SLOTS = Array.from({ length: 48 }, (_, i) => i * 30);
function AddHours({ existing, onAdd, onCancel }: { existing: Range[]; onAdd: (r: Range) => void; onCancel: () => void }) {
  const lastEnd = existing.length ? existing[existing.length - 1].end : 540;
  const [start, setStart] = useState(Math.min(lastEnd + 60, 1380));
  const [end, setEnd] = useState(Math.min(lastEnd + 180, 1410));
  const [open, setOpen] = useState<'start' | 'end' | null>(null);
  const ref = useOutside<HTMLDivElement>(useCallback(() => setOpen(null), []));
  const inUse = (m: number) => existing.some((r) => m >= r.start && m < r.end);
  const valid = end > start && !existing.some((r) => start < r.end && end > r.start);

  const List = ({ value, onPick, min }: { value: number; onPick: (m: number) => void; min?: number }) => {
    const listRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
      const el = listRef.current?.querySelector('.sel') as HTMLElement | null;
      if (el && listRef.current) listRef.current.scrollTop = el.offsetTop - 70;
    }, []);
    return (
      <div className="pop time-list" role="listbox">
        <div className="scroll" ref={listRef}>
          {SLOTS.filter((m) => min === undefined || m > min).map((m) => (
            <button key={m} role="option" aria-selected={m === value} disabled={inUse(m)} className={m === value ? 'sel' : ''} onClick={() => { onPick(m); setOpen(null); }}>
              {fmtTime(m)}{inUse(m) ? <small>In use</small> : m === value ? <Check size={12} /> : null}
            </button>
          ))}
        </div>
        <div className="foot">Times already in your hours are greyed out.</div>
      </div>
    );
  };

  return (
    <div className="edit-row" ref={ref}>
      <div style={{ position: 'relative' }}>
        <button className={'tsel' + (open === 'start' ? ' on' : '')} onClick={() => setOpen(open === 'start' ? null : 'start')}>{fmtTime(start)}<CaretDown size={11} /></button>
        {open === 'start' && <List value={start} onPick={(m) => { setStart(m); if (end <= m) setEnd(Math.min(m + 60, 1410)); }} />}
      </div>
      <span style={{ color: '#8a8a96' }}>–</span>
      <div style={{ position: 'relative' }}>
        <button className={'tsel' + (open === 'end' ? ' on' : '')} onClick={() => setOpen(open === 'end' ? null : 'end')}>{fmtTime(end)}<CaretDown size={11} /></button>
        {open === 'end' && <List value={end} min={start} onPick={setEnd} />}
      </div>
      <button className="sq ok" aria-label="Add these hours" disabled={!valid} style={!valid ? { opacity: 0.4 } : undefined} onClick={() => onAdd({ start, end })}><Check size={13} weight="bold" /></button>
      <button className="sq no" aria-label="Cancel" onClick={onCancel}><X size={12} /></button>
    </div>
  );
}

/* C26 / C26b — Copy hours popover */
function CopyPopover({ from, week, onApply, onClose }: { from: number; week: Week; onApply: (t: number[]) => void; onClose: () => void }) {
  const src = week[from].ranges;
  const same = week.map((d, i) => i !== from && d.on && sameRanges(d.ranges, src));
  const [picked, setPicked] = useState<number[]>(() => week.map((d, i) => (i !== from && d.on && !same[i] && i < 5 ? i : -1)).filter((i) => i >= 0));
  const ref = useOutside<HTMLDivElement>(onClose);
  const sameNames = DAYS.filter((_, i) => same[i]).map((d) => d.slice(0, 3));
  const toggle = (i: number) => setPicked(picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i]);
  return (
    <div className="pop copy-pop" ref={ref} role="dialog" aria-label={`Copy ${DAYS[from]}'s hours`}>
      <h4>Copy {DAYS[from]}’s hours to</h4>
      <p className="hrs">{src.map((r) => fmtRange(r)).join(', ')}</p>
      {sameNames.length >= 2 && (
        <div className="same-note">
          {sameNames.slice(0, -1).join(', ')} and {sameNames[sameNames.length - 1]} already have these hours — nothing to copy there.
        </div>
      )}
      {DAYS.map((d, i) => i === from ? null : same[i] ? (
        <div key={d} className="opt disabled"><span className="cbox dim"><Check size={11} /></span>{d}<em>Same hours</em></div>
      ) : (
        <button key={d} className="opt" onClick={() => toggle(i)}>
          <span className={'cbox' + (picked.includes(i) ? ' on' : '')}>{picked.includes(i) && <Check size={11} weight="bold" />}</span>
          {d}{!week[i].on && <em>Turns it on</em>}
        </button>
      ))}
      <p className="foot">Replaces the hours on the days you pick.</p>
      <div className="btns">
        <button className="btn btn-outline" onClick={onClose}>Cancel</button>
        <button className="btn btn-dark" disabled={!picked.length} onClick={() => onApply(picked)}>Copy to {picked.length} day{picked.length === 1 ? '' : 's'}</button>
      </div>
    </div>
  );
}

/* C27 — Add unavailable days modal (October 2026 demo calendar) */
const BOOKED = [
  { day: 21, name: 'Ananya Rao', detail: 'Wed, Oct 21 · 6:00 PM · Voice' },
  { day: 22, name: 'Mamaearth', detail: 'Thu, Oct 22 · 2:00 PM · Video' },
];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function UnavailableModal({ existing, onAdd, onClose }: { existing: Override[]; onAdd: (start: string, end: string, title: string) => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [month, setMonth] = useState(9); // October
  const year = 2026;
  const today = { m: 9, d: 12 };
  const [start, setStart] = useState<number | null>(20);
  const [end, setEnd] = useState<number | null>(22);
  const [note, setNote] = useState('Goa shoot');
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const days = new Date(year, month + 1, 0).getDate();
  const lead = (new Date(year, month, 1).getDay() + 6) % 7; // Monday-first
  const iso = (d: number) => `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const blocked = (d: number) => existing.some((o) => iso(d) >= o.start && iso(d) <= o.end);
  const past = (d: number) => month < today.m || (month === today.m && d < today.d);
  const pick = (d: number) => {
    if (start === null || end !== null) { setStart(d); setEnd(null); return; }
    if (d < start) { setStart(d); return; }
    setEnd(d);
  };
  const lo = start, hi = end ?? start;
  const count = lo !== null && hi !== null ? hi - lo + 1 : 0;
  const dname = (d: number) => new Date(year, month, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const clashes = month === 9 && lo !== null && hi !== null ? BOOKED.filter((b) => b.day >= lo && b.day <= hi) : [];
  const mon = MONTHS[month].slice(0, 3).toUpperCase();

  return (
    <div className="d-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="d-modal" style={{ width: 432, padding: '24px 22px 24px' }} role="dialog" aria-label="Add unavailable days">
        <button className="x" style={{ top: 22, right: 20 }} onClick={onClose} aria-label="Close"><X size={16} /></button>
        <h3 style={{ fontSize: 18 }}>Add unavailable days</h3>
        <p className="sub" style={{ fontSize: 12 }}>Pick the days you’re not available. No one can book you on these days.</p>
        <div className="cal">
          <div className="ch">
            <button aria-label="Previous month" onClick={() => setMonth(Math.max(9, month - 1))}><CaretLeft size={12} /></button>
            {MONTHS[month]} {year}
            <button aria-label="Next month" onClick={() => setMonth(Math.min(11, month + 1))}><CaretRight size={12} /></button>
          </div>
          <div className="grid">
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((w) => <div key={w} className="wd">{w}</div>)}
            {Array.from({ length: lead }, (_, i) => <div key={'l' + i} />)}
            {Array.from({ length: days }, (_, i) => i + 1).map((d) => {
              if (past(d) || blocked(d)) return <div key={d} className={'c ' + (past(d) ? 'past' : 'blocked')}>{d}</div>;
              const inR = lo !== null && hi !== null && d >= lo && d <= hi;
              const cls = 'c' + (inR ? ' in' : '') + (d === lo ? ' start' : '') + (d === hi ? ' end' : '');
              return <div key={d} className={cls}><button onClick={() => pick(d)} aria-pressed={inR}>{d}</button></div>;
            })}
          </div>
          {existing.filter((o) => o.month === MONTHS[month].slice(0, 3).toUpperCase()).map((o) => (
            <p key={o.id} className="note">{MONTHS[month].slice(0, 3)} {o.label} is already unavailable ({o.title})</p>
          ))}
        </div>
        {count > 0 && lo !== null && hi !== null && (
          <div className="range-bar"><Calendar size={13} />{lo === hi ? dname(lo) : `${dname(lo)} – ${dname(hi)}`} · {count} day{count > 1 ? 's' : ''} unavailable</div>
        )}
        <p className="d-label" style={{ fontSize: 12, margin: '16px 0 6px' }}>Note for yourself (optional)</p>
        <input className="plain-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Travelling" />
        {clashes.length > 0 && (
          <div className="warn">
            <div className="wh"><Warning size={14} /> {clashes.length} booked call{clashes.length > 1 ? 's' : ''} fall{clashes.length > 1 ? '' : 's'} on these days</div>
            {clashes.map((c) => <div key={c.name} className="wr"><b>{c.name}</b><span>{c.detail}</span></div>)}
            <p>These calls stay booked. If you can’t make one, cancel it from Upcoming — they’ll get your booking link to pick another time.</p>
          </div>
        )}
        {err && <div className="field-error" role="alert" style={{ marginTop: 12 }}>{err}</div>}
        <div className="m-actions" style={{ marginTop: 18 }}>
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-dark" disabled={!count || busy} onClick={async () => {
            if (lo === null || hi === null) return;
            setBusy(true); setErr('');
            try { await onAdd(iso(lo), iso(hi), note.trim() || 'Unavailable'); } catch (e) { setErr(e instanceof Error ? e.message : 'Could not add these days.'); setBusy(false); }
          }}>Add unavailable days</button>
        </div>
      </div>
    </div>
  );
}

function Pricing({ pricing, onChange }: { pricing: { videoOn: boolean; video: number; voiceOn: boolean; voice: number }; onChange: (p: typeof pricing) => void }) {
  const rows = useMemo(() => [
    { key: 'video' as const, on: 'videoOn' as const, icon: <VideoCamera size={14} />, title: 'Video call · 30 min', sub: 'Face-to-face 1:1 with a fan' },
    { key: 'voice' as const, on: 'voiceOn' as const, icon: <Phone size={14} />, title: 'Voice call · 15 min', sub: 'Quick audio chat' },
  ], []);
  return (
    <div className="av-body">
      <section className="card pricing">
        <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink)' }}>Call prices</h3>
        <p className="d" style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 8 }}>Fans pay when they book. You get paid once the call is done.</p>
        {rows.map((r) => (
          <div className="price-row" key={r.key}>
            <button className={'switch' + (pricing[r.on] ? ' on' : '')} role="switch" aria-checked={pricing[r.on]} aria-label={r.title} onClick={() => onChange({ ...pricing, [r.on]: !pricing[r.on] })} />
            <div className="k"><b>{r.icon}{r.title}</b><span>{r.sub}</span></div>
            <label className="money">₹<input type="number" min={0} step={50} value={pricing[r.key]} disabled={!pricing[r.on]} onChange={(e) => onChange({ ...pricing, [r.key]: Math.max(0, +e.target.value) })} /></label>
          </div>
        ))}
      </section>
      <div className="right-col">
        <section className="card rcard">
          <h3>How pricing works</h3>
          <p className="d">Payments are held safely until you accept a request. If you decline, the fan is refunded automatically.</p>
        </section>
      </div>
    </div>
  );
}

