import { useEffect, useRef, useState } from 'react';
import { GOOGLE_CLIENT_ID, loadGoogle, signOut, useAuth, userFromCredential, type GoogleUser } from '../auth/google';
import './signin.css';

function Avatar({ user, size }: { user: GoogleUser; size: number }) {
  const [broken, setBroken] = useState(false);
  const letter = (user.givenName || user.name || user.email || '?').trim()[0]?.toUpperCase() ?? '?';
  if (!user.picture || broken) {
    return <span className="avatar letter" style={{ width: size, height: size, fontSize: size * 0.45 }} aria-hidden="true">{letter}</span>;
  }
  return <img className="avatar" src={user.picture} width={size} height={size} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
}

/** Top-bar control: your photo when signed in, a Sign in button when not. Hidden until a client ID is set. */
export function AccountButton() {
  const user = useAuth((s) => s.user);
  if (!GOOGLE_CLIENT_ID) return null;
  if (!user) return <a className="btn" href="#/signin">Sign in</a>;
  return (
    <a className="btn account" href="#/signin" aria-label={`Account: ${user.name || user.email}`}>
      <Avatar user={user} size={22} />
      <span>{user.givenName || user.name}</span>
    </a>
  );
}

type Status = 'loading' | 'ready' | 'offline' | 'unset';

function GoogleButton({ onUser }: { onUser: (u: GoogleUser) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>(GOOGLE_CLIENT_ID ? 'loading' : 'unset');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let live = true;
    loadGoogle().then((id) => {
      if (!live || !box.current) return;
      id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        ux_mode: 'popup',
        context: 'signin',
        callback: (r) => {
          const u = userFromCredential(r.credential);
          if (u) { setError(''); onUser(u); } else setError('Google sent back something we could not read. Try again.');
        },
      });
      id.renderButton(box.current, { type: 'standard', theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', logo_alignment: 'left', width: 300 });
      setStatus('ready');
    }).catch(() => live && setStatus('offline'));
    return () => { live = false; };
  }, [onUser]);

  return (
    <div className="gsi">
      <div ref={box} className="gsi-slot" hidden={status !== 'ready'} />
      {status === 'loading' && <div className="gsi-wait" aria-live="polite">Connecting to Google…</div>}
      {status === 'offline' && <p className="gsi-note" role="status">Can’t reach Google right now. Everything still works without signing in.</p>}
      {status === 'unset' && <p className="gsi-note" role="status">Sign in with Google isn’t set up on this copy of Muat Tak. Everything still works without it.</p>}
      {error && <p className="gsi-note error" role="alert">{error}</p>}
    </div>
  );
}

export function SignIn() {
  const { user, setUser } = useAuth();

  if (user) {
    return (
      <div className="welcome signin">
        <div className="welcome-card signin-card">
          <Avatar user={user} size={72} />
          <h1>{user.givenName ? `Hi, ${user.givenName}` : 'Signed in'}</h1>
          <p className="lead">You’re signed in with Google{user.email ? <> as <strong>{user.email}</strong></> : null}.</p>
          <div className="signin-actions">
            <a className="btn primary large" href="#/">Continue</a>
            <button className="btn large" onClick={() => signOut()}>Sign out</button>
          </div>
          <p className="small muted signin-fine">
            Your rooms and listings are kept in this browser, not uploaded.{' '}
            <button className="link" onClick={() => signOut(true)}>Remove your Google account from Muat Tak</button>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="welcome signin">
      <div className="welcome-card signin-card">
        <div className="eyebrow">Muat Tak?</div>
        <h1>Sign in</h1>
        <p className="lead">Sign in to put your name on this device’s rooms and saved listings. You can use everything without an account.</p>
        <GoogleButton onUser={setUser} />
        <a className="btn large plain" href="#/">Continue without signing in</a>
        <p className="small muted signin-fine">Muat Tak only reads your name, email and photo from Google. Nothing is posted to your account.</p>
      </div>
    </div>
  );
}
