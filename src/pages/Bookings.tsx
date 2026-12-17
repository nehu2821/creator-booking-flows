import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight, Broadcast, Calendar, CaretRight, Check, Clock, CreditCard, Handshake, Phone, Sparkle, TrendUp, VideoCamera, X,
} from '@phosphor-icons/react';
import { Face, Shell, Toast, useToast } from '../components/Shell';
import { useStore } from '../store';
import { api, type Booking } from '../api';

type Req = Booking;
type Up = Booking;
const isBrand = (b: { aud?: string }) => b.aud === 'brands';

const inr = (n: number) => '₹' + n.toLocaleString('en-IN');
const priceOf = (r: { price: number; priceLabel?: string }) => r.priceLabel ?? inr(r.price);
const KindIcon = ({ kind, size }: { kind: 'Video' | 'Voice'; size: number }) =>
  kind === 'Video' ? <VideoCamera size={size} /> : <Phone size={size} />;

export default function Bookings() {
  const { s } = useStore();
  return s.bookingsSetUp ? <BookingsLanding /> : <BookingsIntro />;
}

/* C0 (alt) — first-time intro */
function BookingsIntro() {
  const nav = useNavigate();
  return (
    <Shell>
      <div className="page-head">
        <div className="t">
          <h1>Bookings</h1>
          <p>Get booked for 1:1 calls by fans and brands.</p>
        </div>
      </div>
      <section className="hero">
        <div className="rings">{[180, 300, 420, 540].map((d) => <i key={d} style={{ width: d, height: d }} />)}</div>
        <div className="float-card" aria-hidden>
          <div className="r">
            <span className="initial" style={{ width: 20, height: 20, fontSize: 9 }}>P</span>
            <div><b>Priya Sharma</b><span>Video · 30 min · Thu 4:00 PM</span></div>
            <span className="p">₹1,500</span>
          </div>
          <div className="bs">
            <div style={{ border: '1px solid #e2e0e6' }}>Decline</div>
            <div style={{ background: '#18171d', color: '#fff' }}>Accept</div>
          </div>
        </div>
        <div className="nike" aria-hidden><Handshake size={12} /> Nike wants a collab call</div>
        <div style={{ position: 'relative' }}>
          <div className="eyebrow">BOOKINGS · 1:1 CALLS</div>
          <h2>Get paid for your time,<br />and let brands come to you</h2>
          <p>Fans book paid video or voice calls with you. Brands book calls to talk collabs. You set the hours and prices — and approve every request.</p>
          <button className="cta" onClick={() => nav('/bookings/availability')}>Set up bookings <ArrowUpRight size={16} /></button>
          <p className="fine">Takes about 3 minutes. Nothing goes live until you share your link.</p>
        </div>
      </section>
      <section className="steps">
        <div className="h">
          <span>GET STARTED · 2 STEPS + 2 S OPTIONAL</span>
          <span className="prog"><i /><i />0 of 2 done</span>
        </div>
        <div className="cols">
          <div className="s">
            <span className="num">1</span>
            <h4>Set your hours &amp; prices</h4>
            <p>Pick when people can book you and what each call costs — all on one page.</p>
            <button className="btn btn-dark btn-md go" onClick={() => nav('/bookings/availability')}><Calendar size={14} /> Set hours &amp; prices</button>
          </div>
          <div className="s">
            <span className="num">2</span>
            <h4>Let AI take brand calls <span className="chip soft">Optional</span></h4>
            <p>Your AI agent talks in your voice, finds out budget and timeline, and sends you a summary.</p>
          </div>
        </div>
      </section>
    </Shell>
  );
}

/* C1 — Calls landing (fans) + C23 / C36 / C32 / C48 / C49 / C50 states */
function BookingsLanding() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const callState = params.get('call'); // demo: 'soon' (C48) | 'live' (C50)
  const [aud, setAud] = useState<'fans' | 'brands'>('fans');
  const [reqs, setReqs] = useState<Req[]>([]);
  const [ups, setUps] = useState<Up[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [panel, setPanel] = useState<Req | null>(null);
  const [declining, setDeclining] = useState<Req | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const toast = useToast();
  const menuRef = useRef<HTMLDivElement>(null);

  const load = async () => {
    try {
      const d = await api.bookings();
      setReqs(d.requests);
      setUps(d.upcoming);
      setLoadError('');
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load bookings.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  /** Optimistic update: change the UI now, roll back if the server refuses. */
  const run = async (apply: () => void, rollback: () => void, call: () => Promise<unknown>, okText: string, undoIds?: () => string[]) => {
    apply();
    try {
      const res = await call();
      const ids = undoIds ? undoIds() : [];
      const fromRes = (res as { ids?: string[] })?.ids;
      const all = fromRes ?? ids;
      toast.show({ text: okText, undo: all.length ? async () => { await api.undo(all).catch(() => undefined); load(); } : undefined });
    } catch (e) {
      rollback();
      toast.show({ text: e instanceof Error ? e.message : 'Something went wrong.' });
    }
  };

  useEffect(() => {
    const close = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(null); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const sortUps = (list: Up[]) => [...list].sort((a, b) => (a.today ? -1 : b.today ? 1 : a.date - b.date));
  const accept = (r: Req) => {
    const prevR = reqs, prevU = ups;
    setPanel(null);
    run(
      () => { setReqs(reqs.filter((x) => x.id !== r.id)); setUps(sortUps([...ups, { ...r, status: 'accepted' }])); },
      () => { setReqs(prevR); setUps(prevU); },
      () => api.accept(r.id),
      `Request accepted · ${r.name.split(' ')[0]}'s call is booked`,
      () => [r.id],
    );
  };
  const decline = (r: Req, reason: string, message: string) => {
    const prev = reqs;
    setDeclining(null);
    setPanel(null);
    run(
      () => setReqs(reqs.filter((x) => x.id !== r.id)),
      () => setReqs(prev),
      () => api.decline(r.id, reason, message),
      isBrand(r) ? `Request declined · ${r.name} has been notified` : `Request declined · ${r.name.split(' ')[0]} is refunded ${inr(r.price)}`,
      () => [r.id],
    );
  };
  const cancelUp = (u: Up) => {
    const prev = ups;
    setMenu(null);
    run(
      () => setUps(ups.filter((x) => x.id !== u.id)),
      () => setUps(prev),
      () => api.cancel(u.id),
      isBrand(u) ? `Call cancelled · ${u.name} has been notified` : `Call cancelled · ${u.name.split(' ')[0]} is refunded ${inr(u.price)}`,
      () => [u.id],
    );
  };
  const cancelAll = () => {
    const prev = ups;
    setMenu(null);
    run(
      () => setUps(ups.filter((x) => (aud === 'brands') !== isBrand(x))),
      () => setUps(prev),
      () => api.cancelAll(aud),
      aud === 'brands' ? 'All upcoming brand calls cancelled · Brands are notified' : 'All upcoming calls cancelled · Fans are refunded',
    );
  };

  const next = ups.filter((u) => !isBrand(u))[0];
  const shownReqs = reqs.filter((r) => (aud === 'brands') === isBrand(r));
  const shownUps = ups.filter((u) => (aud === 'brands') === isBrand(u));

  return (
    <Shell>
      <div className="page-head">
        <div className="t">
          <h1>Bookings</h1>
          <p>Manage 1:1 call requests from fans and brands, and your upcoming calls.</p>
        </div>
        <button className="btn btn-outline btn-lg" onClick={() => nav('/bookings/availability')}>
          <Calendar size={16} /> Manage availability &amp; Pricing
        </button>
      </div>

      <div className="stats" style={{ marginTop: 32 }}>
        {['Total live streams', 'Total video calls', 'Total audio calls', 'Total bookings'].map((l) => (
          <div className="stat" key={l}>
            <div className="top">
              <span className="ic"><Broadcast size={15} /></span>
              <div><div className="lbl">{l}</div><div className="val">1,000</div></div>
            </div>
            <div className="trend"><TrendUp size={17} /><b>+12</b><span>from last week</span></div>
          </div>
        ))}
      </div>
      <div className="hr" />

      <div className="body-cols">
        <div className="col-left">
          <div className="past-row" style={{ marginBottom: -12, justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="seg" role="tablist" aria-label="Requests from">
              <button role="tab" aria-selected={aud === 'brands'} className={aud === 'brands' ? 'on' : ''} onClick={() => { setAud('brands'); setMenu(null); }}>Brands</button>
              <button role="tab" aria-selected={aud === 'fans'} className={aud === 'fans' ? 'on' : ''} onClick={() => { setAud('fans'); setMenu(null); }}>Fans</button>
            </div>
            <button className="link-caret">Past calls <CaretRight size={12} /></button>
          </div>

          <section className="sec">
            <div className="sec-head">
              <span className="cap">NEEDS YOUR RESPONSE</span>
              <span className="count">{shownReqs.length}</span>
              <span className="note">Unanswered requests expire after 48h, or 2h before the call</span>
            </div>
            {(loading || loadError || shownReqs.length === 0) && (
              <div className="req" style={{ alignItems: 'center', color: 'var(--text-secondary)', fontSize: 13 }}>
                {loading ? 'Loading requests…' : loadError ? <>{loadError} <button className="link-caret sm" onClick={() => { setLoading(true); load(); }}>Try again</button></> : 'You’re all caught up — no requests waiting.'}
              </div>
            )}
            {shownReqs.map((r) => (
              <article key={r.id} className={'req' + (panel?.id === r.id ? ' selected' : '')}>
                <div className="top">
                  <div className="who">
                    <Face who={r.who} />
                    <div style={{ minWidth: 0 }}>
                      <div className="name-row">
                        <b>{r.name}</b>
                        <span className="chip"><KindIcon kind={r.kind} size={12} />{r.kind} · {r.mins} min</span>
                      </div>
                      <p className="handle">{r.handle} · {r.history}</p>
                    </div>
                  </div>
                  <div className="price">
                    <b>{priceOf(r)}</b>
                    <span className="chip amber"><Clock size={11} />{r.respond}</span>
                  </div>
                </div>
                <div className="meta">
                  <span className="when"><Calendar size={14} />{r.when}</span>
                  {r.conflict && callState == null && (
                    <span className="conflict"><Clock size={11} />1 other request for this time · the first one you accept gets the slot</span>
                  )}
                  <p className="quote">“{r.short}”</p>
                </div>
                <div className="actions">
                  <button className="link-caret sm" onClick={() => setPanel(r)}>View details <CaretRight size={12} /></button>
                  <span className="grow" />
                  <button className="btn btn-outline btn-md" onClick={() => setDeclining(r)}>Decline</button>
                  <button className="btn btn-dark btn-md" onClick={() => accept(r)}>Accept</button>
                </div>
              </article>
            ))}
          </section>

          <section className="sec" ref={menuRef}>
            <div className="sec-head">
              <span className="cap">UPCOMING</span>
              <span className="count">{shownUps.length}</span>
            </div>
            <div className="uplist">
              {!loading && shownUps.length === 0 && <div className="uprow" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>No upcoming calls.</div>}
              {shownUps.map((u) => (
                <div className="uprow" key={u.id}>
                  <div className={'date' + (u.today ? ' today' : '')}><small>{u.day}</small><span>{u.date}</span></div>
                  <div className="info">
                    <Face who={u.who} />
                    <div style={{ minWidth: 0 }}>
                      <b>{u.name}</b>
                      <div className="m"><KindIcon kind={u.kind} size={13} />{u.time} · {u.kind} · {u.mins} min{isBrand(u) ? ' · Brand call' : ` · ${inr(u.price)}`}</div>
                    </div>
                  </div>
                  {u.today ? (
                    callState === 'live' ? (
                      <>
                        <span className="chip live"><i />Live</span>
                        <button className="btn btn-danger btn-md"><VideoCamera size={14} /> Join now</button>
                      </>
                    ) : callState === 'soon' ? (
                      <>
                        <span className="chip green" style={{ padding: '6px 10px', fontSize: 12 }}><Clock size={12} />Starts in 8 min</span>
                        <button className="btn btn-dark btn-md"><VideoCamera size={14} /> Join</button>
                      </>
                    ) : (
                      <span className="chip" style={{ padding: '6px 10px', fontSize: 12 }}><Clock size={12} />Starts in 2h 15m</span>
                    )
                  ) : (
                    <button className="btn btn-outline btn-md">Details</button>
                  )}
                  <button className={'more-btn' + (menu === u.id ? ' on' : '')} aria-label="More" onClick={() => setMenu(menu === u.id ? null : u.id)}>⋯</button>
                  {menu === u.id && (
                    <div className="menu" role="menu">
                      <button role="menuitem" onClick={() => setMenu(null)}><Calendar size={14} /> Reschedule</button>
                      <button role="menuitem" className="danger" onClick={() => cancelUp(u)}><X size={14} /> Cancel this call</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {menu && shownUps.length > 0 && (
              <button className="btn btn-danger btn-lg cancel-all" style={{ fontWeight: 500, fontSize: 13, marginTop: 24 }} onClick={cancelAll}>Cancel all upcoming calls</button>
            )}
          </section>
        </div>

        <div className="col-right">
          {next && (
            <div className="next-card">
              <div className="nh">
                <span className="chip">{callState === 'live' ? 'Live now' : 'Next call'}</span>
                <span>{callState === 'live' ? 'Started 2 min ago' : callState === 'soon' ? 'in 8 min' : next.today ? 'in 2h 15m' : `${next.day} ${next.date}`}</span>
              </div>
              <div className="np">
                <span className="av">{next.name[0]}</span>
                <div>
                  <b>{next.name}</b>
                  <span>{next.today ? 'Today · 4:00 PM' : `${next.day} ${next.date} · ${next.time.split(' – ')[0]}`} · {next.kind} · {next.mins} min</span>
                </div>
              </div>
              {callState === 'live' ? (
                <button className="join live">Join now</button>
              ) : callState === 'soon' ? (
                <button className="join">Join call</button>
              ) : (
                <div className="opens">Opens at 3:50 PM</div>
              )}
              <p className="fine">
                {callState === 'live' ? `${next.name.split(' ')[0]} is waiting for you.` : callState === 'soon' ? `Check your camera and mic in the lobby before ${next.name.split(' ')[0]} joins.` : 'You can join 10 minutes before the call.'}
              </p>
            </div>
          )}
          <div className="ai-banner">
            <Sparkle size={16} />
            <p>Your AI agent spoke with 2 brands — Zomato and Lenskart</p>
            <button className="link-caret">View all <CaretRight size={12} /></button>
          </div>
        </div>
      </div>

      {panel && <SidePanel r={panel} onClose={() => setPanel(null)} onAccept={() => accept(panel)} onDecline={() => setDeclining(panel)} />}
      {declining && <DeclineModal r={declining} onClose={() => setDeclining(null)} onConfirm={(reason, message) => decline(declining, reason, message)} />}
      <Toast msg={toast.msg} onDone={toast.clear} />
    </Shell>
  );
}

function useEsc(fn: () => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && fn();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [fn]);
}

/* C23 — View details side panel */
function SidePanel({ r, onClose, onAccept, onDecline }: { r: Req; onClose: () => void; onAccept: () => void; onDecline: () => void }) {
  useEsc(onClose);
  const first = r.name.split(' ')[0];
  return (
    <>
      <div className="dim" onClick={onClose} />
      <aside className="panel-side" role="dialog" aria-label={`${r.name} request details`}>
        <div className="ps-head">
          <span className="av">{r.name[0]}</span>
          <div>
            <h3>{r.name}</h3>
            <p className="sub">{r.handle} · {isBrand(r) ? `On Creators.app since ${r.since}` : `Fan since ${r.since}`}</p>
            <div className="chips">
              <span className="chip soft">{r.history}</span>
              <span className="chip amber"><Clock size={11} />{r.respond}</span>
            </div>
          </div>
          <button className="ps-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="ps-body">
          <div className="ps-item">
            <span className="ic"><KindIcon kind={r.kind} size={14} /></span>
            <div><small>Call</small><b>{r.kind} call · {r.mins} min</b></div>
          </div>
          <div className="ps-item">
            <span className="ic"><Calendar size={14} /></span>
            <div>
              <small>When</small><b>{r.when} IST</b>
              {r.conflict && <span>1 other request for this time — the first one you accept gets the slot</span>}
            </div>
          </div>
          <div className="ps-item">
            <span className="ic"><CreditCard size={14} /></span>
            {isBrand(r) ? <div><small>Budget</small><b>{r.priceLabel}</b><span>Shared by the brand. Final rate is agreed on the call.</span></div> : <div><small>Payment</small><b>{inr(r.price)} paid</b><span>Held safely until you accept. Refunded to {first} automatically if you decline.</span></div>}
          </div>
          <div className="ps-msg">
            <small>Message from {first}</small>
            <p>“{r.message}”</p>
          </div>
        </div>
        <div className="ps-foot">
          <button className="btn btn-danger-outline btn-md" style={{ padding: '9px 16px' }} onClick={onDecline}>Decline</button>
          <button className="btn btn-dark btn-md" style={{ padding: '9px 16px' }} onClick={onAccept}>Accept</button>
        </div>
      </aside>
    </>
  );
}

/* C36 — Decline modal */
const REASONS = ['I’m not available then', 'Not something I offer', 'Fully booked this week', 'Other'];
function DeclineModal({ r, onClose, onConfirm }: { r: Req; onClose: () => void; onConfirm: (reason: string, message: string) => void }) {
  useEsc(onClose);
  const first = r.name.split(' ')[0];
  const [reason, setReason] = useState(REASONS[0]);
  const [msg, setMsg] = useState('');
  const [sendLink, setSendLink] = useState(true);
  return (
    <div className="d-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="d-modal" role="dialog" aria-label={`Decline ${first}'s request`}>
        <button className="x" onClick={onClose} aria-label="Close"><X size={16} /></button>
        <h3>Decline {first}’s request?</h3>
        <p className="sub">{r.whenShort} · {r.kind} · {r.mins} min · {priceOf(r)}</p>
        <p className="d-label" style={{ marginTop: 22 }}>Reason</p>
        <div className="reasons" role="radiogroup">
          {REASONS.map((x) => (
            <button key={x} role="radio" aria-checked={reason === x} className={'reason' + (reason === x ? ' on' : '')} onClick={() => setReason(x)}>{x}</button>
          ))}
        </div>
        <p className="d-label">Message for {first}<em>(optional)</em></p>
        <p className="helper">{first} will see this. A short note on why helps.</p>
        <div className="ta">
          <textarea maxLength={300} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={`e.g. “So sorry ${first}, I’m travelling that day — would love to chat another time!”`} autoFocus />
          <div className="n">{msg.length} / 300</div>
        </div>
        <button className="check-row" onClick={() => setSendLink(!sendLink)} style={{ textAlign: 'left' }}>
          <span className={'cbox' + (sendLink ? ' on' : '')}>{sendLink && <Check size={12} weight="bold" />}</span>
          <span>Send my booking link so {first} can pick another time<small>They’ll see your open times for the next 30 days.</small></span>
        </button>
        <div className="info-bar"><CreditCard size={14} />{isBrand(r) ? `${first} will be notified. The slot opens up for others.` : `${first} gets ${r.who === 'rohan' ? 'his' : 'her'} ${inr(r.price)} back automatically. The slot opens up for others.`}</div>
        <div className="m-actions">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-danger" onClick={() => onConfirm(reason, msg)}>Decline request</button>
        </div>
      </div>
    </div>
  );
}

