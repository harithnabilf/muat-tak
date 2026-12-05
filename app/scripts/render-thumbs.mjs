// Draws the listing rail's thumbnails from the 3D models and saves them to public/thumbs/:
// <listing id>.webp for each listing with a Hi3D model, kind-<kind>.webp for each kind's stand-in.
// Starts the dev server and a headless Chrome itself, then saves what thumbs.html draws.
//   node scripts/render-thumbs.mjs                  every thumbnail
//   node scripts/render-thumbs.mjs ikea-kleppstad   only these (listing ids or kind-<kind>)
// Set CHROME to the browser's path if it is not in the usual place. Needs no package beyond Vite.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(APP, 'public', 'thumbs');
const SAVE_PX = 192; // shown at 48 px: sharp up to 4x screens
const only = process.argv.slice(2);

const chrome = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => p && existsSync(p));
if (!chrome) throw new Error('No Chrome found: set CHROME to its path');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const vite = await createServer({ root: APP, logLevel: 'error', server: { port: 5199, strictPort: false } });
await vite.listen();
const base = vite.resolvedUrls.local[0];

const profile = mkdtempSync(join(tmpdir(), 'thumbs-'));
const browser = spawn(chrome, [
  // Port 0: Chrome picks a free port and writes it to DevToolsActivePort in the profile, so a
  // browser left over from an earlier run can never answer instead.
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
  '--enable-unsafe-swiftshader', '--window-size=700,700', 'about:blank',
], { stdio: 'ignore' });

let ws;
try {
  let page;
  for (let i = 0; i < 50 && !page; i++) {
    await wait(200);
    const port = (() => { try { return readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split(/\r?\n/)[0]; } catch { return ''; } })();
    if (!port) continue;
    page = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json()).then((t) => t.find((x) => x.type === 'page')).catch(() => undefined);
  }
  if (!page) throw new Error('Chrome did not start');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let nextId = 0;
  const pending = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); pending.get(d.id)?.[0](d); pending.delete(d.id); };
  ws.onclose = () => { for (const [, [, j]] of pending) j(new Error('Chrome closed the connection')); pending.clear(); };
  // Every call gives up after 30 s, so a browser that dies mid-run stops the script instead of hanging it.
  const send = (method, params = {}) => new Promise((r, j) => {
    const id = ++nextId;
    const t = setTimeout(() => { pending.delete(id); j(new Error(`${method}: no answer from Chrome in 30 s`)); }, 30000);
    pending.set(id, [(d) => { clearTimeout(t); r(d); }, (e) => { clearTimeout(t); j(e); }]);
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const d = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (d.result?.exceptionDetails) throw new Error(d.result.exceptionDetails.exception?.description ?? 'page error');
    return d.result?.result?.value;
  };
  const open = async (query) => {
    await send('Page.navigate', { url: `${base}thumbs.html?${query}` });
    for (let i = 0; i < 300; i++) { // up to a minute: a model is a few hundred kB to fetch and decode
      await wait(200);
      // Ready only on the page asked for: never the previous item's page before the new one loads.
      if (await evaluate(`location.search === ${JSON.stringify(`?${query}`)} && window.thumbReady === true`).catch(() => false)) return;
    }
    throw new Error(`${query}: never ready (a model that fails to load shows the stand-in, which is not saved)`);
  };

  await send('Page.enable');
  await open('kind=other');
  const targets = (await evaluate('window.thumbTargets'))
    .map((t) => ({ query: t, name: t.startsWith('id=') ? t.slice(3) : `kind-${t.slice(5)}` }))
    .filter((t) => !only.length || only.includes(t.name));
  if (!targets.length) throw new Error(`Nothing matches ${only.join(', ')}`);
  mkdirSync(OUT, { recursive: true });

  for (const t of targets) {
    await open(t.query);
    const url = await evaluate(`window.thumbCapture(${SAVE_PX})`);
    // How much of the square the item covers: an empty or near-empty picture means it did not draw.
    const cover = await evaluate(`(async () => {
      const img = new Image(); img.src = ${JSON.stringify(url)}; await img.decode();
      const c = document.createElement('canvas'); c.width = c.height = ${SAVE_PX};
      const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      const a = x.getImageData(0, 0, ${SAVE_PX}, ${SAVE_PX}).data; let n = 0;
      for (let i = 3; i < a.length; i += 4) if (a[i] > 128) n++;
      return n / (${SAVE_PX} * ${SAVE_PX});
    })()`);
    if (!url?.startsWith('data:image/webp') || cover < 0.05) throw new Error(`${t.name}: blank picture (${Math.round(cover * 100)}% drawn)`);
    const bytes = Buffer.from(url.split(',')[1], 'base64');
    writeFileSync(join(OUT, `${t.name}.webp`), bytes);
    // The model's size against the listing's, as the app measures it: off by more than 12% and the
    // app tells the person their variant may be wrong, so it is worth knowing here first.
    const p = await evaluate('window.thumbProportions');
    const fit = p ? `  model l ${Math.round(p.l * 100)}% w ${Math.round(p.w * 100)}% h ${Math.round(p.h * 100)}% of the listing${[p.l, p.w, p.h].some((v) => Math.abs(v - 1) > 0.12) ? '  OFF BY MORE THAN 12%' : ''}` : '';
    console.log(`${t.name}.webp  ${(bytes.length / 1024).toFixed(1)} kB  ${Math.round(cover * 100)}% of the square${fit}`);
  }
} finally {
  ws?.close();
  // On Windows, killing chrome.exe leaves its child processes holding the profile; end the whole tree.
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(browser.pid), '/T', '/F'], { stdio: 'ignore' });
  else browser.kill();
  await vite.close();
  await wait(1000);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome may still hold a file */ }
}
