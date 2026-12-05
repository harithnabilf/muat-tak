import { describe, expect, it } from 'vitest';
import { MAX_SHARE_BYTES, SITE, type ShareStore, shareRoute, sniffImage } from './share.ts';

const SITE_CORS = { 'access-control-allow-origin': 'https://harithnabilf.github.io' };
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82]);

function store() {
  const m = new Map<string, { v: string; ttl: number }>();
  const s: ShareStore & { m: typeof m } = {
    m,
    async get(k) { return m.get(k)?.v ?? null; },
    async put(k, v, o) { m.set(k, { v, ttl: o.expirationTtl }); },
    async delete(k) { m.delete(k); },
  };
  return s;
}
const yes = async () => true;
const post = (body: RequestInit["body"], headers: Record<string, string> = {}) => new Request('https://r.example/api/share', { method: 'POST', body, headers });
const idOf = async (r: Response) => (await r.text()).slice(`${SITE}#/shared/`.length);

describe('share relay', () => {
  it('knows images by their bytes, not their name', () => {
    expect(sniffImage(JPEG)).toBe('image/jpeg');
    expect(sniffImage(PNG)).toBe('image/png');
    expect(sniffImage(new TextEncoder().encode('<html>hello there</html>'))).toBeNull();
  });

  it('takes a raw image from the shortcut, answers the address to open, and keeps it 15 minutes', async () => {
    const s = store();
    const r = (await shareRoute(post(JPEG, { 'content-type': 'image/jpeg' }), '/api/share', s, {}, yes))!;
    expect(r.status).toBe(200);
    const text = await r.clone().text();
    expect(text.startsWith(`${SITE}#/shared/`)).toBe(true);
    const id = await idOf(r);
    expect(id).toMatch(/^[A-Za-z0-9_-]{24}$/);
    expect(s.m.get(`share:${id}`)?.ttl).toBe(900);
  });

  it('takes several images from a form, up to four, and drops anything that is not an image', async () => {
    const s = store();
    const f = new FormData();
    for (let i = 0; i < 5; i++) f.append('image', new Blob([i % 2 ? PNG : JPEG]), `s${i}.jpg`);
    f.append('note', 'hello');
    f.append('evil', new Blob(['<script>']), 'x.jpg');
    const id = await idOf((await shareRoute(post(f), '/api/share', s, {}, yes))!);
    const g = (await shareRoute(new Request(`https://r.example/api/share/${id}`), `/api/share/${id}`, s, SITE_CORS, yes))!;
    const { images } = await g.json() as { images: string[] };
    expect(images).toHaveLength(4);
    expect(images[0].startsWith('data:image/jpeg;base64,')).toBe(true);
    expect(images[1].startsWith('data:image/png;base64,')).toBe(true);
  });

  it('opens the app with a reason when the upload is not usable', async () => {
    const s = store();
    const say = async (r: Response | null) => (await r!.text()).slice(`${SITE}#/shared/`.length);
    expect(await say(await shareRoute(post('just text'), '/api/share', s, {}, yes))).toBe('error?why=notimage');
    expect(await say(await shareRoute(post(JPEG), '/api/share', s, {}, async () => false))).toBe('error?why=busy');
    expect(await say(await shareRoute(post(JPEG), '/api/share', undefined, {}, yes))).toBe('error?why=off');
    expect(await say(await shareRoute(post(JPEG, { 'content-length': String(MAX_SHARE_BYTES + 1) }), '/api/share', s, {}, yes))).toBe('error?why=big');
    expect(s.m.size).toBe(0);
  });

  it('hands a share back only to the site, and deletes it when asked', async () => {
    const s = store();
    const id = await idOf((await shareRoute(post(PNG), '/api/share', s, {}, yes))!);
    const get = (cors: Record<string, string>) => shareRoute(new Request(`https://r.example/api/share/${id}`), `/api/share/${id}`, s, cors, yes);
    expect((await get({}))!.status).toBe(403);
    expect((await get(SITE_CORS))!.status).toBe(200);
    const del = (await shareRoute(new Request(`https://r.example/api/share/${id}`, { method: 'DELETE' }), `/api/share/${id}`, s, SITE_CORS, yes))!;
    expect(del.status).toBe(204);
    expect((await get(SITE_CORS))!.status).toBe(404);
    expect((await shareRoute(new Request('https://r.example/api/share/../x'), '/api/share/..', s, SITE_CORS, yes))!.status).toBe(404);
  });

  it('leaves other paths alone', async () => {
    expect(await shareRoute(new Request('https://r.example/api/read'), '/api/read', store(), SITE_CORS, yes)).toBeNull();
  });
});
