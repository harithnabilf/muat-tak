// Screenshots shared into Muat Tak? from the phone's share sheet.
// - Android, the installed app: sw.js keeps them in this site's Cache Storage and opens #/shared?n=…
//   They never leave the phone until the person reads the listing.
// - iPhone, the "Muat Tak?" shortcut: it uploads them to our reader (worker/share.ts) and opens
//   #/shared/<id> in Safari. They are fetched from there, then deleted.
// Loading runs once per page (StrictMode runs effects twice), and nothing is deleted until the person
// is done with it, so a reload in between still finds the screenshots.
import { PUBLIC_READER, fileToDataUrl } from '../reader/api';

export interface Shared {
  images: string[];
  text: string;
  url: string;
  via: 'phone' | 'iphone';
  id?: string;
  /** Images that could not be opened (e.g. a format this browser can't draw). */
  skipped: number;
  /** The first image as it was shared, full size (a floor plan's small labels need it). */
  original: Blob | null;
}

const BOX = 'muat-tak-share';
const WHY: Record<string, string> = {
  big: 'Those screenshots are too large to send (8 MB in all). Share fewer at a time.',
  busy: 'Too many screenshots shared from here just now. Wait a minute and share again.',
  notimage: 'Only screenshots and photos can be shared to Muat Tak?.',
  unreadable: "The screenshot couldn't be read. Share it again.",
  off: 'Sharing from iPhone is switched off on our server right now. Add the screenshot here instead.',
};

export type Route = { kind: 'phone' } | { kind: 'iphone'; id: string } | { kind: 'error'; why: string };

export function routeOf(hash: string): Route | null {
  if (!hash.startsWith('#/shared')) return null;
  const rest = hash.slice('#/shared'.length);
  const q = new URLSearchParams(rest.split('?')[1] ?? '');
  if (rest.startsWith('/error')) return { kind: 'error', why: WHY[q.get('why') ?? ''] ?? "The share didn't come through. Share the screenshot again." };
  if (q.get('failed')) return { kind: 'error', why: "Your phone's share didn't come through. Share the screenshot again, or add it here." };
  const id = rest.match(/^\/([A-Za-z0-9_-]{16,64})/)?.[1];
  return id ? { kind: 'iphone', id } : { kind: 'phone' };
}

const toDataUrl = async (b: Blob): Promise<string | null> => {
  try { return await fileToDataUrl(b as File); } catch { return null; }
};

/** Shrink each image for the reader; keep the first one as it was. */
async function opened(blobs: Blob[]): Promise<{ images: string[]; skipped: number; original: Blob | null }> {
  const imgs = await Promise.all(blobs.map(toDataUrl));
  const images = imgs.filter((x): x is string => !!x);
  const first = imgs.findIndex((x) => !!x);
  return { images, skipped: imgs.length - images.length, original: first >= 0 ? blobs[first] : null };
}

async function fromPhone(): Promise<Shared> {
  if (!('caches' in window)) throw new Error('This browser kept nothing to open. Add the screenshot here instead.');
  const box = await caches.open(BOX);
  const keys = await box.keys();
  const name = (r: Request) => new URL(r.url).pathname.split('/__shared/')[1] ?? '';
  const metaReq = keys.find((r) => name(r) === 'meta');
  if (!metaReq) throw new Error('Nothing to open: this share was already added or closed. Share the screenshot again.');
  const meta = (await (await box.match(metaReq))!.json()) as { title?: string; text?: string; url?: string };
  const files = keys.filter((r) => /^\d+$/.test(name(r))).sort((a, b) => Number(name(a)) - Number(name(b)));
  const blobs = (await Promise.all(files.map(async (r) => (await box.match(r))?.blob()))).filter((b): b is Blob => !!b);
  const words = [meta.title, meta.text].filter((x) => x && x.trim()).join('\n');
  const url = meta.url || words.match(/https?:\/\/\S+/)?.[0] || '';
  return { ...(await opened(blobs)), text: words, url, via: 'phone' };
}

async function fromIphone(id: string): Promise<Shared> {
  if (!PUBLIC_READER) throw new Error('Sharing from iPhone needs our server, which is off in this build.');
  // Just stored by the shortcut: give the store a moment to catch up before saying it's gone.
  for (let i = 0; ; i++) {
    let r: Response;
    try {
      r = await fetch(`${PUBLIC_READER}/api/share/${id}`, { signal: AbortSignal.timeout(20000) });
    } catch {
      throw new Error("Couldn't reach Muat Tak?'s server to open the screenshot. Check your connection and reload.");
    }
    if (r.ok) {
      // The images' bytes one after another; x-share-parts gives each one's type and length.
      const buf = await r.arrayBuffer();
      let at = 0;
      const blobs = (r.headers.get('x-share-parts') ?? '').split(',').filter(Boolean).map((p) => {
        const [type, n] = p.split(' ');
        const b = new Blob([buf.slice(at, at + Number(n))], { type });
        at += Number(n);
        return b;
      });
      return { ...(await opened(blobs)), text: '', url: '', via: 'iphone', id };
    }
    if (r.status !== 404 || i >= 3) throw new Error(r.status === 404 ? 'This share has expired (they last 15 minutes) or was already added. Share the screenshot again.' : `Muat Tak?'s server answered ${r.status}. Reload to try again.`);
    await new Promise((ok) => setTimeout(ok, 1200));
  }
}

const loads = new Map<string, Promise<Shared>>();

/** The screenshots behind this #/shared address, loaded once per page. */
export function loadShared(hash: string): Promise<Shared> {
  const r = routeOf(hash);
  if (!r) return Promise.reject(new Error('Not a share.'));
  if (r.kind === 'error') return Promise.reject(new Error(r.why));
  let p = loads.get(hash);
  if (!p) { p = r.kind === 'phone' ? fromPhone() : fromIphone(r.id); loads.set(hash, p); }
  return p;
}

/** The person is done with the share (added, cancelled or moved on): delete it everywhere. */
export function forgetShared(s: Shared): void {
  if (s.via === 'phone') {
    if ('caches' in window) caches.delete(BOX).catch(() => {});
  } else if (s.id && PUBLIC_READER) {
    // The page stays open (only the address changes), so this needs no keepalive.
    fetch(`${PUBLIC_READER}/api/share/${s.id}`, { method: 'DELETE' }).catch(() => {});
  }
}

// A shared floor plan waits here while the room editor opens its plan sheet.
let plan: { image: Blob; via: Shared['via'] } | null = null;
export async function handOverPlan(s: Shared): Promise<void> {
  plan = { image: s.original ?? (await (await fetch(s.images[0])).blob()), via: s.via };
}
export function takePlan(): { image: Blob; via: Shared['via'] } | null {
  const p = plan;
  plan = null;
  return p;
}
