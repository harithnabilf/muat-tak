// Hand-off for screenshots shared from an iPhone. iOS gives web pages no place in the share sheet, so
// the "Muat Tak?" shortcut (made once in Apple's Shortcuts app, see README) uploads the screenshots
// here and opens the address this answers in Safari. The app fetches them, then deletes them; anything
// not opened is gone after SHARE_TTL. Nothing is read by AI here: that happens only when the person
// reads the listing in the app, as with any screenshot.
//   POST   /api/share       body: an image, or multipart with up to 4 images  -> text/plain address to open
//   GET    /api/share/<id>  (the site only)                                    -> { images: dataURL[] }
//   DELETE /api/share/<id>  (the site only)                                    -> 204

export interface ShareStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts: { expirationTtl: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export const SITE = 'https://harithnabilf.github.io/muat-tak/';
export const SHARE_TTL = 15 * 60; // seconds
export const MAX_SHARE_BYTES = 8 * 1024 * 1024;
const MAX_IMAGES = 4;
const ID = /^[A-Za-z0-9_-]{16,64}$/;

/** What the bytes are, from their first bytes (the file name and stated type are not trusted). */
export function sniffImage(b: Uint8Array): string | null {
  const at = (i: number, s: string) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0));
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && at(1, 'PNG')) return 'image/png';
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp';
  if (at(4, 'ftyp') && ['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].some((x) => at(8, x))) return 'image/heic';
  return null;
}

function base64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

function newId(): string {
  const r = crypto.getRandomValues(new Uint8Array(18));
  return base64(r).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The address the shortcut opens. Problems open the app too, which says what went wrong. */
const openApp = (rest: string) => new Response(`${SITE}#/shared/${rest}`, { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });

async function images(req: Request): Promise<{ type: string; bytes: Uint8Array }[]> {
  const ct = req.headers.get('content-type') ?? '';
  const blobs: Blob[] = [];
  if (ct.startsWith('multipart/form-data')) {
    for (const [, v] of await req.formData()) if (typeof v !== 'string') blobs.push(v);
  } else {
    blobs.push(new Blob([await req.arrayBuffer()]));
  }
  const out: { type: string; bytes: Uint8Array }[] = [];
  for (const blob of blobs) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const type = sniffImage(bytes);
    if (type) out.push({ type, bytes });
    if (out.length === MAX_IMAGES) break;
  }
  return out;
}

/**
 * Handles /api/share. `site` holds the CORS headers when the request comes from the site itself
 * (empty otherwise); `allowed` is the per-visitor rate limit. Returns null for any other path.
 */
export async function shareRoute(req: Request, path: string, store: ShareStore | undefined, site: Record<string, string>, allowed: () => Promise<boolean>): Promise<Response | null> {
  const json = (status: number, body: unknown) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...site } });

  if (path === '/api/share' && req.method === 'POST') {
    // From the shortcut, which sends no Origin: anyone may upload, but only images, only a few, briefly.
    if (!store) return openApp('error?why=off');
    if (Number(req.headers.get('content-length') ?? 0) > MAX_SHARE_BYTES) return openApp('error?why=big');
    if (!(await allowed())) return openApp('error?why=busy');
    let got: { type: string; bytes: Uint8Array }[];
    try { got = await images(req); } catch { return openApp('error?why=unreadable'); }
    const total = got.reduce((n, x) => n + x.bytes.length, 0);
    if (total > MAX_SHARE_BYTES) return openApp('error?why=big');
    if (!got.length) return openApp('error?why=notimage');
    const id = newId();
    await store.put(`share:${id}`, JSON.stringify({ at: Date.now(), images: got.map((x) => `data:${x.type};base64,${base64(x.bytes)}`) }), { expirationTtl: SHARE_TTL });
    return openApp(id);
  }

  const m = path.match(/^\/api\/share\/([^/]+)$/);
  if (!m) return null;
  if (!site['access-control-allow-origin']) return json(403, { error: 'Only the Muat Tak? site can open a share.' });
  if (!ID.test(m[1])) return json(404, { error: 'No such share.' });
  if (!store) return json(503, { error: 'Sharing from iPhone is off on this server.' });
  const key = `share:${m[1]}`;
  if (req.method === 'GET') {
    const v = await store.get(key);
    if (!v) return json(404, { error: 'This share has expired or was already opened.' });
    const { images: imgs } = JSON.parse(v) as { images: string[] };
    return json(200, { images: imgs });
  }
  if (req.method === 'DELETE') { await store.delete(key); return json(204, null); }
  return json(405, { error: 'Use GET or DELETE.' });
}
