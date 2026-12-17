import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ImageSquare, Warning, WarningCircle } from '@phosphor-icons/react';
import { AuthLayout } from './Auth';
import { useStore } from '../store';
import { ApiError, api } from '../api';

type CropState = { src: string } | null;

export default function Profile() {
  const nav = useNavigate();
  const { s, setUser } = useStore();
  const [first, setFirst] = useState(s.firstName);
  const [last, setLast] = useState(s.lastName);
  const [username, setUsername] = useState(s.username);
  const [photo, setPhoto] = useState<string | null>(s.photo);
  const [photoError, setPhotoError] = useState('');
  const [userError, setUserError] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [crop, setCrop] = useState<CropState>(null);
  const [failed, setFailed] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const filled = first.trim() && last.trim() && username.trim();

  const pick = () => fileRef.current?.click();
  const onFile = (f: File | undefined) => {
    if (!f) return;
    const okType = ['image/png', 'image/jpeg'].includes(f.type);
    if (!okType || f.size > 5 * 1024 * 1024) {
      setPhotoError('This file is too large. Please use a PNG or JPG under 5MB.');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setFailed(true);
    reader.onload = () => {
      const src = reader.result as string;
      const test = new Image();
      test.onload = () => { setPhotoError(''); setCrop({ src }); };
      test.onerror = () => setFailed(true);
      test.src = src;
    };
    reader.readAsDataURL(f);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photo) { setPhotoError('A profile photo is required'); return; }
    setBusy(true);
    setFormError('');
    try {
      const { user } = await api.saveProfile({ firstName: first.trim(), lastName: last.trim(), username: username.trim().toLowerCase(), photo });
      setUser(user);
      nav('/website');
    } catch (err) {
      const field = err instanceof ApiError ? err.data.field : undefined;
      const msg = err instanceof Error ? err.message : 'Something went wrong.';
      if (field === 'username') { setUserError(msg); setSuggestions((err as ApiError).data.suggestions ?? []); }
      else if (field === 'photo') setPhotoError(msg);
      else setFormError(msg);
    } finally {
      setBusy(false);
    }
  };

  const btnClass = 'btn-primary' + (photoError ? ' muted' : photo && filled && !userError ? ' purple' : '');

  return (
    <AuthLayout heavy>
      <form className="profile-card" onSubmit={submit} noValidate>
        <h1>Complete your profile</h1>
        <p className="sub">This is how fans will see you.</p>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <button type="button" className="avatar-upload" onClick={pick} aria-label={photo ? 'Replace photo' : 'Upload a profile photo'}>
            <span className={'circle' + (photoError ? ' error' : '')}>
              {photo ? <img className="photo" src={photo} alt="Profile" /> : <img className="user" src="/assets/user-01.svg" alt="" />}
            </span>
            {!photo && <span className="plus">+</span>}
          </button>
          {photo && <button type="button" className="replace-photo" style={{ marginTop: 0 }} onClick={pick}>Replace Photo</button>}
          {photoError && (
            <div className="field-error" style={{ fontSize: 12 }}>
              <Warning size={14} /> {photoError}
            </div>
          )}
          <input ref={fileRef} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
        </div>

        <div className="profile-row">
          <label className="profile-field">
            <span>First Name</span>
            <div className="textfield"><input placeholder="First name" value={first} autoComplete="given-name" onChange={(e) => setFirst(e.target.value)} /></div>
          </label>
          <label className="profile-field">
            <span>Last Name</span>
            <div className="textfield"><input placeholder="Last name" value={last} autoComplete="family-name" onChange={(e) => setLast(e.target.value)} /></div>
          </label>
        </div>
        <div className="profile-field" style={{ width: '100%' }}>
          <span>Username</span>
          <div className={'textfield' + (userError ? ' error' : '')}>
            <input
              placeholder="Choose a username" value={username} aria-label="Username"
              onChange={(e) => { setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, '')); setUserError(''); }}
            />
          </div>
          {userError && (
            <>
              <div className="field-error" style={{ fontSize: 12 }}><WarningCircle size={14} /> {userError}</div>
              <div className="suggestions">
                Try:
                {suggestions.length > 0 && suggestions.map((x) => (
                  <button type="button" key={x} onClick={() => { setUsername(x); setUserError(''); }}>{x}</button>
                ))}
              </div>
            </>
          )}
        </div>
        <p className="profile-url">creators.app/{username || 'username'}</p>
        {formError && <div className="field-error" role="alert" style={{ fontSize: 12, marginTop: -12 }}><WarningCircle size={14} /> {formError}</div>}
        <button className={btnClass} type="submit" disabled={!filled || busy}>Continue</button>
      </form>

      {crop && (
        <CropModal
          src={crop.src}
          onCancel={() => setCrop(null)}
          onSave={(data) => { setPhoto(data); setPhotoError(''); setCrop(null); }}
        />
      )}
      {failed && (
        <div className="modal-scrim">
          <div className="crop-card">
            <h2>Upload failed</h2>
            <p className="hint">Check your connection and try again.</p>
            <div className="upload-failed">
              <span className="ic"><Warning size={24} /></span>
              Upload failed
            </div>
            <div className="crop-actions" style={{ marginTop: 16 }}>
              <button type="button" className="cancel" onClick={() => setFailed(false)}>Cancel</button>
              <button type="button" className="btn-primary" onClick={() => { setFailed(false); pick(); }}>Try Again</button>
            </div>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}

function CropModal({ src, onCancel, onSave }: { src: string; onCancel: () => void; onSave: (data: string) => void }) {
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [nat, setNat] = useState({ w: 1, h: 1 });
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [size, setSize] = useState(376);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setNat({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = src;
    if (stageRef.current) setSize(stageRef.current.clientWidth);
  }, [src]);

  const cover = Math.max(size / nat.w, size / nat.h); // fit image to cover stage
  const scale = cover * zoom;
  const w = nat.w * scale;
  const h = nat.h * scale;
  const clamp = (o: { x: number; y: number }) => ({
    x: Math.max(-(w - size) / 2, Math.min((w - size) / 2, o.x)),
    y: Math.max(-(h - size) / 2, Math.min((h - size) / 2, o.y)),
  });
  const o = clamp(off);

  const save = () => {
    const out = 400;
    const ring = size * 0.76; // inset 12% each side
    const c = document.createElement('canvas');
    c.width = out; c.height = out;
    const ctx = c.getContext('2d')!;
    const img = new Image();
    img.onload = () => {
      // stage coords: image center at size/2 + o; ring top-left at size*0.12
      const k = out / ring;
      const left = size / 2 + o.x - w / 2 - size * 0.12;
      const top = size / 2 + o.y - h / 2 - size * 0.12;
      ctx.drawImage(img, left * k, top * k, w * k, h * k);
      onSave(c.toDataURL('image/jpeg', 0.9));
    };
    img.src = src;
  };

  return (
    <div className="modal-scrim">
      <div className="crop-card" role="dialog" aria-label="Crop your photo">
        <h2>Crop your photo</h2>
        <p className="hint">For best results, use a PNG or JPG image at least 300 × 300px.</p>
        <div
          ref={stageRef}
          className="crop-stage"
          onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, ox: o.x, oy: o.y }; }}
          onPointerMove={(e) => { if (drag.current) setOff({ x: drag.current.ox + e.clientX - drag.current.x, y: drag.current.oy + e.clientY - drag.current.y }); }}
          onPointerUp={() => { drag.current = null; }}
          onWheel={(e) => setZoom((z) => Math.min(3, Math.max(1, z - e.deltaY * 0.002)))}
        >
          <img src={src} alt="" style={{ width: w, height: h, transform: `translate(calc(-50% + ${o.x}px), calc(-50% + ${o.y}px))` }} />
          <div className="crop-ring" />
        </div>
        <div className="crop-zoom">
          <ImageSquare size={14} />
          <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(+e.target.value)} aria-label="Zoom" />
          <ImageSquare size={18} />
        </div>
        <div className="crop-actions">
          <button type="button" className="cancel" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn-primary" onClick={save}>Save Photo</button>
        </div>
      </div>
    </div>
  );
}
