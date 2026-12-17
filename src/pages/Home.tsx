import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { VideoCamera, X } from '@phosphor-icons/react';
import { Shell } from '../components/Shell';
import { useStore } from '../store';

/* C51 / C51b — "Any page" call notifications, shown on the Home dashboard */
export default function Home() {
  const nav = useNavigate();
  const { s } = useStore();
  const [params] = useSearchParams();
  const [stage, setStage] = useState<'none' | 'off' | 'soon' | 'live'>(params.get('call') === 'live' ? 'live' : 'none');

  useEffect(() => {
    if (stage !== 'none') return;
    const t = setTimeout(() => setStage('soon'), 1200);
    return () => clearTimeout(t);
  }, [stage]);

  const snooze = () => {
    setStage('off');
    // demo: the call "starts" a few seconds later
    setTimeout(() => setStage('live'), 6000);
  };

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <Shell>
      <h1 style={{ fontSize: 24, fontWeight: 600, color: 'var(--ink)' }}>{greet}, {s.firstName || 'there'}</h1>
      <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 18 }}>Here’s what’s happening with your page today.</p>
      <div className="home-grid4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i}><div className="skel" style={{ width: 90, height: 8 }} /><div className="skel" style={{ width: 60, height: 20, marginTop: 14, background: '#e7e6ea' }} /></div>
        ))}
      </div>
      <div className="home-grid2">
        {[0, 1].map((i) => (
          <div key={i}>
            {[320, 220, 320, 220, 320, 220].map((w, k) => <div key={k} className="skel" style={{ width: w, maxWidth: '100%', height: 8, background: k === 0 ? '#dcdad3' : '#e7e6ea' }} />)}
          </div>
        ))}
      </div>

      {stage === 'soon' && (
        <div className="notif" role="alert">
          <div className="r">
            <span className="av">K</span>
            <div>
              <small>STARTS IN 10 MIN</small>
              <b>Your call with Kabir is coming up</b>
              <span className="s">Kabir Singh · Video · 30 min</span>
            </div>
            <button className="x" aria-label="Dismiss" onClick={() => setStage('off')}><X size={14} /></button>
          </div>
          <div className="bs">
            <button className="btn btn-outline" onClick={snooze}>Remind me in 5 min</button>
            <button className="btn btn-dark" onClick={() => nav('/bookings?call=soon')}><VideoCamera size={14} /> Open lobby</button>
          </div>
        </div>
      )}
      {stage === 'live' && (
        <div className="notif" role="alert">
          <div className="r">
            <span className="av">K</span>
            <div>
              <small className="live"><i />LIVE NOW</small>
              <b>Kabir is waiting — your call has started</b>
              <span className="s">Kabir Singh · Video · 30 min</span>
            </div>
            <button className="x" aria-label="Dismiss" onClick={() => setStage('off')}><X size={14} /></button>
          </div>
          <div className="bs">
            <button className="btn btn-outline" onClick={() => setStage('off')}>Dismiss</button>
            <button className="btn btn-danger" onClick={() => nav('/bookings?call=live')}><VideoCamera size={14} /> Join now</button>
          </div>
        </div>
      )}
    </Shell>
  );
}
