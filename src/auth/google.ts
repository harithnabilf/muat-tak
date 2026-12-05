// Sign in with Google, using Google Identity Services loaded at run time (no npm package).
// The site is static, so nothing checks the token on a server: this tells the app who you are
// (name and photo on this device). It is not access control.
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const GOOGLE_CLIENT_ID: string = (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim();

export interface GoogleUser {
  sub: string;
  name: string;
  givenName: string;
  email: string;
  picture: string;
}

interface AuthState {
  user: GoogleUser | null;
  setUser: (u: GoogleUser | null) => void;
}

export const useAuth = create<AuthState>()(
  persist((set) => ({ user: null, setUser: (user) => set({ user }) }), { name: 'muat-tak-account' }),
);

// Minimal types for the parts of google.accounts.id this file uses.
interface CredentialResponse { credential: string }
interface GoogleId {
  initialize(o: { client_id: string; callback: (r: CredentialResponse) => void; auto_select?: boolean; ux_mode?: 'popup' | 'redirect'; context?: 'signin' | 'signup' | 'use' }): void;
  renderButton(el: HTMLElement, o: Record<string, string | number>): void;
  disableAutoSelect(): void;
  revoke(hint: string, done?: () => void): void;
}
declare global {
  interface Window { google?: { accounts: { id: GoogleId } } }
}

let loading: Promise<GoogleId> | null = null;

/** Loads the Google Identity Services script once. Rejects when offline or blocked. */
export function loadGoogle(): Promise<GoogleId> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (!loading) {
    loading = new Promise<GoogleId>((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error('Google sign-in did not start')));
      s.onerror = () => reject(new Error('Could not reach Google'));
      document.head.appendChild(s);
    }).catch((e) => { loading = null; throw e; });
  }
  return loading;
}

/** Reads the profile out of Google's ID token (a JWT). Returns null if it is malformed. */
export function userFromCredential(jwt: string): GoogleUser | null {
  try {
    const part = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '=')), (c) => c.charCodeAt(0));
    const p = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    if (typeof p.sub !== 'string') return null;
    if (p.aud !== GOOGLE_CLIENT_ID) return null;
    if (typeof p.exp === 'number' && p.exp * 1000 < Date.now()) return null;
    const str = (k: string) => (typeof p[k] === 'string' ? (p[k] as string) : '');
    return { sub: p.sub, name: str('name'), givenName: str('given_name') || str('name'), email: str('email'), picture: str('picture') };
  } catch {
    return null;
  }
}

/** Signs out on this device, and stops Google picking the account automatically next time. */
export function signOut(forget = false): void {
  const { user, setUser } = useAuth.getState();
  setUser(null);
  const id = window.google?.accounts?.id;
  if (!id) return;
  id.disableAutoSelect();
  if (forget && user) id.revoke(user.sub);
}
