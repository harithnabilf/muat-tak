// Takes the landing page's pictures of the real app and saves them to public/landing/ as WebP:
//   app.webp     the wheelchair example room on a laptop (1440 × 900), Wheelchair and Sun on, after Arrange
//   fit.webp     the Room fit panel beside it, before Arrange; cost.webp the Cost panel after
//   editor.webp  the room made from the sample floor plan, in the room editor (laptop)
//   before.webp, after.webp   the laptop's 3D room before and after Arrange
//   phone-arranged.webp   the arranged room on a phone (390 × 844), its note closed: the hero on small screens
//   og.jpg       the share picture (1200 × 630) that link previews show, cut from the top of app.webp
// Starts the dev server and a headless Chrome itself, like render-thumbs.mjs. Run it after the app's look changes:
//   node scripts/render-landing-shots.mjs
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(APP, 'public', 'landing');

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
// The wheelchair example room with the Wheelchair and Sun needs on: the demo's story.
const SAVED = JSON.stringify({ state: { exampleId: 'access', household: { youngChildren: false, mobility: true }, layers: { fengShui: false, sun: true, qibla: false }, ikeaZone: 'A' }, version: 1 });

const vite = await createServer({ root: APP, logLevel: 'error', server: { port: 5198, strictPort: false } });
await vite.listen();
const base = vite.resolvedUrls.local[0];

const profile = mkdtempSync(join(tmpdir(), 'landing-shots-'));
const browser = spawn(chrome, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
  '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=1440,900', 'about:blank',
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
  const send = (method, params = {}) => new Promise((r, j) => {
    const id = ++nextId;
    const t = setTimeout(() => { pending.delete(id); j(new Error(`${method}: no answer from Chrome in 60 s`)); }, 60000);
    pending.set(id, [(d) => { clearTimeout(t); if (d.error) j(new Error(`${method}: ${d.error.message}`)); else r(d); }, (e) => { clearTimeout(t); j(e); }]);
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const d = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (d.result?.exceptionDetails) throw new Error(d.result.exceptionDetails.exception?.description ?? 'page error');
    return d.result?.result?.value;
  };
  const until = async (what, expression, ms = 30000) => {
    for (let t = 0; t < ms; t += 250) { if (await evaluate(expression).catch(() => false)) return; await wait(250); }
    throw new Error(`Timed out waiting for ${what}`);
  };
  const size = (width, height, scale, mobile) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
  // A fresh start each time: the saved room state, then the page.
  const open = async (hash) => {
    await send('Page.navigate', { url: `${base}${hash}` });
    await until('the page', 'document.readyState === "complete"');
    // Set after the page is on its hash, then reload, so the running app can't write over it.
    await evaluate(`localStorage.clear(); sessionStorage.clear(); localStorage.setItem('muat-tak-v2', ${JSON.stringify(SAVED)}); true`);
    await send('Page.reload', { ignoreCache: true });
    await wait(500);
    await until('the app', 'document.readyState === "complete" && !!document.querySelector("canvas, input")');
    await wait(3000); // models load and the scene settles
  };
  const click = (re) => evaluate(`(() => { const b = [...document.querySelectorAll('button')].find((b) => ${re}.test(b.textContent)); if (!b) throw new Error('No button ' + ${JSON.stringify(String(re))}); b.click(); return true; })()`);
  const shot = async (name, clip, format = 'webp', scale = 1) => {
    const d = await send('Page.captureScreenshot', { format, quality: format === 'jpeg' ? 84 : 82, ...(clip ? { clip: { ...clip, scale } } : {}) });
    const bytes = Buffer.from(d.result.data, 'base64');
    const file = `${name}.${format === 'jpeg' ? 'jpg' : format}`;
    writeFileSync(join(OUT, file), bytes);
    console.log(`${file}  ${(bytes.length / 1024).toFixed(0)} kB`);
  };

  await send('Page.enable');
  mkdirSync(OUT, { recursive: true });

  // Laptop: arranged for the wheelchair and the sun, with the note on what Arrange did.
  const stage = () => evaluate('(() => { const r = document.querySelector(".stage").getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: Math.min(r.height, innerHeight - r.y) }; })()');
  const arrange = async () => {
    await click('/Arrange/');
    await until('Arrange', '![...document.querySelectorAll("button")].some((b) => /Arranging/.test(b.textContent))', 60000);
    await wait(2500);
  };
  await size(1440, 900, 2, false);
  await open('#/');
  await shot('before', await stage());
  const side = async () => evaluate('(() => { const r = document.querySelector("aside.side").getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: Math.min(r.height, innerHeight - r.y) }; })()');
  await shot('fit', await side());
  await arrange();
  await shot('app');
  // 1440 × 756 CSS px at 2x, scaled to 1200 × 630.
  await shot('og', { x: 0, y: 0, width: 1440, height: 756 }, 'jpeg', 1200 / 1440 / 2);
  // The same room without the note on what Arrange did, for the before-and-after pair.
  await click('/^×$/');
  await wait(800);
  await shot('after', await stage());
  // The Cost panel: the side column from its top, as tall as a laptop shows it.
  await click('/^Cost/');
  await wait(800);
  await shot('cost', await side());

  // The room editor, with the room the sample floor plan makes.
  await open('#/room?new');
  await click('/Try our sample plan/');
  await until('the room editor', '[...document.querySelectorAll("button")].some((b) => /Use this room/.test(b.textContent))');
  await wait(3000);
  await shot('editor');

  // Phone: the same room, then measuring a room.
  await size(390, 844, 3, true);
  await open('#/');
  await arrange();
  await click('/^×$/'); // the note would cover the room on a phone's screen
  await wait(800);
  await shot('phone-arranged');
} finally {
  ws?.close();
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(browser.pid), '/T', '/F'], { stdio: 'ignore' });
  else browser.kill();
  await vite.close();
  await wait(1000);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome may still hold a file */ }
}
