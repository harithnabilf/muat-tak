// Installing Muat Tak? as an app. On Android, Chrome installs the site as a real app (a WebAPK), which
// then shows up in the share sheet (manifest.webmanifest, share_target; sw.js receives the share).
// iPhone has no web share target, so there the share sheet entry is an Apple Shortcut (see GetApp).
import { useSyncExternalStore } from 'react';

interface InstallPrompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let offer: InstallPrompt | null = null;
let justInstalled = false;
const subs = new Set<() => void>();
const ping = () => subs.forEach((f) => f());

/** Call once at start-up: registers the service worker and listens for Chrome's install offer. */
export function startInstall(): void {
  if ('serviceWorker' in navigator && window.isSecureContext) {
    const go = () => navigator.serviceWorker.register('./sw.js').catch(() => {});
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as InstallPrompt; ping(); });
  window.addEventListener('appinstalled', () => { offer = null; justInstalled = true; ping(); });
}

export const isIPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const isAndroid = () => /Android/.test(navigator.userAgent);
export const runningAsApp = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

export interface InstallState { canPrompt: boolean; installed: boolean; install: () => Promise<boolean> }

export function useInstall(): InstallState {
  const snap = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => `${!!offer}|${justInstalled}`);
  const [can, done] = snap.split('|');
  return {
    canPrompt: can === 'true',
    installed: done === 'true' || runningAsApp(),
    install: async () => {
      if (!offer) return false;
      const o = offer;
      offer = null;
      await o.prompt();
      const { outcome } = await o.userChoice;
      ping();
      return outcome === 'accepted';
    },
  };
}
