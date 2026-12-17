import { useNavigate } from 'react-router-dom';
import { CheckCircle, CreditCard, Image, LinkSimple, PaperPlaneTilt, PushPin, CaretDown, Image as Img } from '@phosphor-icons/react';
import { useStore } from '../store';
import { api } from '../api';

const COLORS: { name: string; hex: string }[] = [
  { name: 'Purple', hex: '#592eff' },
  { name: 'Charcoal', hex: '#060606' },
  { name: 'Orange', hex: '#ff5b0a' },
  { name: 'Red', hex: '#e8302a' },
];
const FONTS: { name: string; css: string }[] = [
  { name: 'Geist', css: "'Geist Variable', sans-serif" },
  { name: 'Figtree', css: "'Figtree Variable', sans-serif" },
  { name: 'DM Sans', css: "'DM Sans Variable', sans-serif" },
  { name: 'Urbanist', css: "'Urbanist Variable', sans-serif" },
];

function Ph() {
  return <Img size={9} />;
}

function MiniSite({ color, font, name, photo, username }: { color: string; font: string; name: string; photo: string; username: string }) {
  return (
    <div className="mini" style={{ fontFamily: font }}>
      <div className="mini-nav">
        <span className="tab on">Home</span>
        <span className="tab">Exclusive</span>
        <div className="right">
          <span style={{ fontSize: 9 }}>Log In</span>
          <span className="mini-btn" style={{ background: color }}>Join</span>
          <PaperPlaneTilt size={11} />
        </div>
      </div>
      <div className="mini-wrap">
        <div>
          <div className="mini-profile">
            <div className="mini-cover" style={{ backgroundImage: 'url(/assets/yoga-cover.jpg)' }}>
              <div className="mini-ava" style={{ borderColor: color }}><img src={photo} alt="" /></div>
            </div>
            <div className="body">
              <h4>{name} <CheckCircle size={9} style={{ verticalAlign: -1 }} /></h4>
              <p>Yoga teacher &amp; wellness coach · slow living advocate. Sharing what's helping me build a life that feels good, one mindful step at a time <b style={{ color }}>see more</b></p>
              <div className="mini-row">
                <button style={{ background: color, color: '#fff' }}>Send Enquiry</button>
                <button style={{ background: '#fff' }}>Connect <CaretDown size={7} /></button>
              </div>
            </div>
          </div>
          <div className="mini-high">
            <b>Highlights</b>
            <div className="row">
              {['Yoga', 'Recipes', 'Studio', 'Q&A', 'Travel'].map((x) => <div key={x}><i />{x}</div>)}
            </div>
          </div>
        </div>
        <div className="mini-feed">
          <div className="chips"><span className="on">All</span><span>Members Only</span><span>Public</span></div>
          <div style={{ fontSize: 7.5, fontWeight: 600 }}>Recent</div>
          <div className="meta"><PushPin size={7} /> Pinned · 1h ago</div>
          <div className="mini-grid">
            <div className="big"><Ph /></div><div><Ph /></div><div><Ph /></div><div><Ph /></div><div className="more">+3</div>
          </div>
          <div className="mini-post">Sunday market haul + what's in my studio bag this week</div>
          <div className="meta">2h ago</div>
          <div className="mini-post">Three things I wish someone told me before my first year of teaching yoga: your body will not look like your students' bodies, rest is a practice not a reward, and the… <b>see more</b></div>
          <div className="meta">5h ago</div>
          <div className="mini-grid" style={{ gridTemplateColumns: '1fr 1fr', gridTemplateRows: '94px 94px' }}>
            <div className="big"><Ph /></div><div><Ph /></div><div><Ph /></div>
          </div>
          <div className="mini-post">Studio shoot</div>
          <div className="meta">18h ago</div>
        </div>
        <div className="mini-side">
          <div className="event">
            <span className="tag">● UPCOMING EVENT</span>
            <div><b>Live Q&amp;A: Building a Slow Morning Routine</b></div>
            <button>Set Reminder</button>
          </div>
          <h5>Subscriptions <span style={{ fontWeight: 500, fontSize: 6 }}>View all ›</span></h5>
          <div className="mini-sub">
            <div className="n">Community</div>
            <div className="p">₹199 <small>/mo</small></div>
            <div className="d">Community posts &amp; Lives</div>
            <button style={{ background: color }}>Subscribe</button>
          </div>
          <div className="mini-sub">
            <div className="n">Inner Circle</div>
            <div className="p">₹599 <small>/mo</small></div>
            <div className="d">Everything + 1:1 access</div>
            <button style={{ background: color }}>Subscribe</button>
          </div>
        </div>
      </div>
      <div style={{ fontSize: 8, color: '#888', padding: '0 40px 20px' }}>creators.app/{username}</div>
    </div>
  );
}

export default function Website() {
  const nav = useNavigate();
  const { s, patchUser } = useStore();
  const choose = (p: { siteColor?: string; siteFont?: string }) => {
    const next = { siteColor: p.siteColor ?? s.siteColor, siteFont: p.siteFont ?? s.siteFont };
    patchUser(next);
    api.saveSite(next.siteColor, next.siteFont).catch(() => undefined);
  };
  const color = COLORS.find((c) => c.name === s.siteColor) ?? COLORS[0];
  const font = FONTS.find((f) => f.name === s.siteFont) ?? FONTS[0];
  const username = s.username || 'aanya';
  const name = s.firstName ? `${s.firstName} ${s.lastName}`.trim() : 'Maya Chen';
  const photo = s.photo || '/assets/maya-avatar.jpg';
  return (
    <div className="site-page">
      <div className="site-inner">
        <div className="site-head">
          <h1>Here's your website</h1>
          <p>Preview and customize the look — you can always change this later.</p>
        </div>
        <div className="site-grid">
          <div className="browser">
            <div className="browser-bar"><i /><i /><i /><span className="url">creators.app/{username}</span></div>
            <div className="browser-body">
              <MiniSite color={color.hex} font={font.css} name={name} photo={photo} username={username} />
            </div>
          </div>
          <div className="customize">
            <div className="panel" style={{ minHeight: 572 }}>
              <h2>Make it yours</h2>
              <p className="desc">Pick a look for your site. You can change this anytime.</p>
              <p className="lbl">Color</p>
              <div className="swatches" role="radiogroup" aria-label="Color">
                {COLORS.map((c) => (
                  <button key={c.name} role="radio" aria-checked={c.name === color.name} className={'swatch' + (c.name === color.name ? ' active' : '')} onClick={() => choose({ siteColor: c.name })}>
                    <span className="dot" style={{ background: c.hex }} />
                    {c.name}
                  </button>
                ))}
              </div>
              <p className="lbl">Font</p>
              <div className="font-opts" role="radiogroup" aria-label="Font">
                {FONTS.map((f) => (
                  <button key={f.name} role="radio" aria-checked={f.name === font.name} className={'font-opt' + (f.name === font.name ? ' active' : '')} style={{ fontFamily: f.css }} onClick={() => choose({ siteFont: f.name })}>
                    <span className="aa">Aa</span> {f.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="panel perks">
              <div><Image size={18} /> Post exclusive content for your subscribers</div>
              <div><CreditCard size={18} /> Sell memberships &amp; one-off unlocks</div>
              <div><LinkSimple size={18} /> Replace every other bio link with this one</div>
            </div>
          </div>
        </div>
        <div className="site-ctas">
          <button className="go" style={{ background: color.hex }} onClick={() => nav('/bookings')}>Complete Building the Website</button>
          <button className="skip" onClick={() => nav('/bookings')}>Skip to Dashboard</button>
        </div>
      </div>
    </div>
  );
}
