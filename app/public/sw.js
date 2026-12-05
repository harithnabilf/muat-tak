// Muat Tak? service worker. It does one job: when the installed app is picked in Android's share
// sheet, the phone POSTs the screenshots here (manifest.webmanifest, share_target). They are kept in
// this site's Cache Storage on the device, and the app opens at #/shared to read them.
// Every other request goes straight to the network: nothing is cached, so a new deploy is never stale.
const BOX = 'muat-tak-share';
const MAX_FILES = 4;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'POST') return;
  if (new URL(e.request.url).pathname !== new URL('./share-target', self.registration.scope).pathname) return;
  e.respondWith(receive(e.request));
});

async function receive(req) {
  const scope = self.registration.scope;
  const open = (q) => Response.redirect(new URL(`./#/shared${q}`, scope).href, 303);
  try {
    const form = await req.formData();
    const files = form.getAll('images').filter((f) => typeof f === 'object' && f.size > 0).slice(0, MAX_FILES);
    const word = (k) => { const v = form.get(k); return typeof v === 'string' ? v.slice(0, 4000) : ''; };
    const box = await caches.open(BOX);
    for (const k of await box.keys()) await box.delete(k); // a new share replaces the last one
    await Promise.all(files.map((f, i) => box.put(new URL(`./__shared/${i}`, scope).href,
      new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream' } }))));
    const meta = { at: Date.now(), count: files.length, title: word('title'), text: word('text'), url: word('url') };
    await box.put(new URL('./__shared/meta', scope).href, new Response(JSON.stringify(meta), { headers: { 'content-type': 'application/json' } }));
    return open(`?n=${meta.at}`);
  } catch {
    return open('?failed=1');
  }
}
