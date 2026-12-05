// Browser side of the listing reader. The keys stay on a server; here we only find a reader, ask
// whether it is up, and send it screenshots or text. A local proxy (npm run dev or npm run serve) is
// tried first, then the public reader (a Cloudflare Worker, worker/index.ts) that the public site uses.
// If neither answers, the app offers typing the numbers in instead.
import { useEffect, useState } from 'react';

/** The public reader (deployed by tools/deploy-reader.sh). VITE_READER_URL overrides it at build time; empty turns it off. */
export const PUBLIC_READER: string = (import.meta.env.VITE_READER_URL ?? 'https://muat-tak-reader.harithnabilf.workers.dev').trim().replace(/\/+$/, '');

export interface Health { ok: boolean; providers: string[]; base: string; public: boolean }

async function probe(base: string, ms: number): Promise<Health | null> {
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    const r = await fetch(`${base}/api/health`, { signal: ctl.signal });
    clearTimeout(t);
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null;
    const j = (await r.json()) as { ok: boolean; providers: string[] };
    return j.ok ? { ...j, base, public: base !== '.' } : null;
  } catch {
    return null;
  }
}

let healthOnce: Promise<Health | null> | null = null;
export function checkHealth(): Promise<Health | null> {
  healthOnce ??= (async () => (await probe('.', 2500)) ?? (PUBLIC_READER ? await probe(PUBLIC_READER, 8000) : null))();
  return healthOnce;
}

export function useReaderHealth(): Health | null | 'checking' {
  const [h, setH] = useState<Health | null | 'checking'>('checking');
  useEffect(() => { let live = true; checkHealth().then((x) => live && setH(x)); return () => { live = false; }; }, []);
  return h;
}

export interface ReadResult { raw: unknown; provider: string; model: string; cached: boolean }

export async function readListing(input: { images: string[]; text: string; url: string }): Promise<ReadResult> {
  const base = (await checkHealth())?.base ?? '.';
  let r: Response;
  try {
    r = await fetch(`${base}/api/read`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) });
  } catch {
    throw new Error('Could not reach the listing reader. Check your connection, or type the numbers in below.');
  }
  if (r.status === 502 || r.status === 503) throw new Error('The AI reader is busy or out of free reads for today. Try again later, or type the numbers in below.');
  const j = await r.json().catch(() => ({ error: `The reader answered ${r.status}` }));
  if (!r.ok) throw new Error(j.error ?? `The reader answered ${r.status}`);
  return j as ReadResult;
}

/** Shrink very wide screenshots (keeps long phone screenshots readable) and re-encode as JPEG. */
export async function fileToDataUrl(file: File, maxW = 1400, maxH = 6000): Promise<string> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, maxW / bmp.width, maxH / bmp.height);
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.9);
}

/** Read a floor plan image (a data URL). The answer is raw: plan/planRead.ts checks it. */
export async function readPlan(image: string): Promise<ReadResult> {
  const base = (await checkHealth())?.base ?? '.';
  let r: Response;
  try {
    // A read takes 3 to 11 s; a minute means the reader is stuck trying busy models.
    r = await fetch(`${base}/api/plan`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image }), signal: AbortSignal.timeout(60000) });
  } catch (e) {
    throw new Error((e as Error).name === 'TimeoutError' ? 'The plan reader took too long to answer.' : 'Could not reach the plan reader. Check your connection.');
  }
  if (r.status === 404) throw new Error("This reader can't read plans yet.");
  if (r.status === 502 || r.status === 503) throw new Error("The AI reader couldn't read this plan just now (it may be busy or out of free reads for today).");
  const j = await r.json().catch(() => ({ error: `The reader answered ${r.status}` }));
  if (!r.ok) throw new Error(j.error ?? `The reader answered ${r.status}`);
  return j as ReadResult;
}

/** An image already on screen (an object URL) as a JPEG data URL at most `max` px on its long side. */
export async function urlToDataUrl(url: string, max = 1600): Promise<string> {
  const img = new Image();
  await new Promise<void>((ok, bad) => { img.onload = () => ok(); img.onerror = () => bad(new Error('unreadable')); img.src = url; });
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * s);
  c.height = Math.round(img.naturalHeight * s);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  const out = c.toDataURL('image/jpeg', 0.88);
  c.width = c.height = 0;
  return out;
}
