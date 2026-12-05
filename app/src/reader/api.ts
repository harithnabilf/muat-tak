// Browser side of the listing reader. The proxy holds the keys; here we only ask whether it is there
// and send it screenshots or text. On the public static site there is no proxy, so health fails and
// the app offers typing the numbers in instead.
import { useEffect, useState } from 'react';

export interface Health { ok: boolean; providers: string[] }

let healthOnce: Promise<Health | null> | null = null;
export function checkHealth(): Promise<Health | null> {
  healthOnce ??= (async () => {
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 2500);
      const r = await fetch('./api/health', { signal: ctl.signal });
      clearTimeout(t);
      if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null;
      const j = (await r.json()) as Health;
      return j.ok ? j : null;
    } catch {
      return null;
    }
  })();
  return healthOnce;
}

export function useReaderHealth(): Health | null | 'checking' {
  const [h, setH] = useState<Health | null | 'checking'>('checking');
  useEffect(() => { let live = true; checkHealth().then((x) => live && setH(x)); return () => { live = false; }; }, []);
  return h;
}

export interface ReadResult { raw: unknown; provider: string; model: string; cached: boolean }

export async function readListing(input: { images: string[]; text: string; url: string }): Promise<ReadResult> {
  const r = await fetch('./api/read', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) });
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
