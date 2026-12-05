// The public listing reader: a Cloudflare Worker that runs the same reader as server/ (core.ts), so
// anyone on the public site can read a listing from screenshots or pasted text. The API keys are
// Worker secrets: they are never in this repo and never reach the browser.
//   GET  /api/health  -> { ok, providers }
//   POST /api/read    -> { raw, provider, model, cached }   body: { images?: dataURL[], text?, url? }
//   POST /api/plan    -> { raw, provider, model, cached }   body: { image: dataURL }   (a floor plan)
//   POST /api/chat    -> { reply, picks, budgetRM, model, cached }   body: { messages, listings, room }   (Ask Gemini)
//   /api/share        screenshots shared from an iPhone shortcut, held briefly (worker/share.ts)
// Deploy with tools/deploy-reader.sh (from the repo root).
import { ChatCore, ChatHttpError } from '../server/chat.ts';
import { type AnswerCache, HttpError, type ReadOutput, ReaderCore } from '../server/core.ts';
import { type ShareStore, shareRoute } from './share.ts';

interface RateLimit { limit(o: { key: string }): Promise<{ success: boolean }> }
interface WorkerEnv {
  GEMINI_API_KEY?: string;
  MISTRAL_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  LIMIT?: RateLimit; // Cloudflare rate-limit binding: a few reads a minute per visitor
  SHARES?: ShareStore; // Workers KV namespace for screenshots shared from iPhone (kept 15 minutes)
}

// Only the public site and a local dev server may call it from a browser.
const ORIGINS = [/^https:\/\/harithnabilf\.github\.io$/, /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];
const MAX_BODY = 8 * 1024 * 1024;
const PER_HOUR = 60; // reads per visitor per hour, counted in this Worker instance (best effort)
const CHAT_PER_HOUR = 150; // Ask Gemini turns per visitor per hour, counted apart from reads
const MAX_CHAT_BODY = 256 * 1024;

// Kept per Worker instance; instances are short-lived, so this only saves repeat reads of the same listing.
const answers = new Map<string, Omit<ReadOutput, 'cached'>>();
const memoryCache: AnswerCache = {
  async get(k) { return answers.get(k) ?? null; },
  async set(k, v) { if (answers.size > 100) answers.delete(answers.keys().next().value!); answers.set(k, v); },
};
const hourly = new Map<string, { n: number; since: number }>();
let reader: ReaderCore | null = null;
let chat: ChatCore | null = null;

function cors(origin: string | null): Record<string, string> {
  if (!origin || !ORIGINS.some((o) => o.test(origin))) return {};
  return { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' };
}

function send(status: number, body: unknown, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
}

async function allowed(env: WorkerEnv, ip: string, key = ip, perHour = PER_HOUR): Promise<boolean> {
  if (env.LIMIT && !(await env.LIMIT.limit({ key: ip })).success) return false;
  const now = Date.now();
  const h = hourly.get(key);
  if (!h || now - h.since > 3600_000) { hourly.set(key, { n: 1, since: now }); return true; }
  return ++h.n <= perHour;
}

export default {
  async fetch(req: Request, env: WorkerEnv): Promise<Response> {
    const origin = req.headers.get('origin');
    const h = cors(origin);
    const path = new URL(req.url).pathname.replace(/\/+$/, '');
    if (req.method === 'OPTIONS') return new Response(null, { status: h['access-control-allow-origin'] ? 204 : 403, headers: h });
    reader ??= new ReaderCore(env as Record<string, string | undefined>, memoryCache, (m) => console.log(m));
    chat ??= new ChatCore(env as Record<string, string | undefined>, memoryCache, (m) => console.log(m));
    try {
      if (path === '/api/health' && req.method === 'GET') return send(200, { ok: reader.providerNames.length > 0, providers: reader.providerNames, chat: chat.ready }, h);
      if (path === '/api/chat' && req.method === 'POST') {
        if (!h['access-control-allow-origin']) throw new HttpError(403, 'Ask Gemini only answers the Muat Tak? site.');
        if (Number(req.headers.get('content-length') ?? 0) > MAX_CHAT_BODY) throw new HttpError(413, 'That conversation is too long. Start over.');
        const ip = req.headers.get('cf-connecting-ip') ?? 'unknown';
        if (!(await allowed(env, ip, `chat:${ip}`, CHAT_PER_HOUR))) throw new HttpError(429, 'Too many questions from here just now. Wait a minute and ask again.');
        const text = await req.text();
        if (text.length > MAX_CHAT_BODY) throw new HttpError(413, 'That conversation is too long. Start over.');
        return send(200, await chat.chat(JSON.parse(text)), h);
      }
      if ((path === '/api/read' || path === '/api/plan') && req.method === 'POST') {
        const plan = path === '/api/plan';
        const tooBig = plan ? 'The plan image is too large (8 MB). Try a smaller image.' : 'Screenshots too large (8 MB in all). Try fewer or smaller screenshots.';
        if (!h['access-control-allow-origin']) throw new HttpError(403, 'This reader only answers the Muat Tak? site.');
        if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY) throw new HttpError(413, tooBig);
        const ip = req.headers.get('cf-connecting-ip') ?? 'unknown';
        if (!(await allowed(env, ip))) throw new HttpError(429, plan ? 'Too many plans read from here just now. Wait a minute, or place the dots yourself.' : 'Too many listings read from here just now. Wait a minute, or type the numbers in below.');
        const text = await req.text();
        if (text.length > MAX_BODY) throw new HttpError(413, tooBig);
        const body = JSON.parse(text);
        if (typeof body !== 'object' || body === null) throw new HttpError(400, 'Send a JSON object.');
        return send(200, plan ? await reader.readPlan(body.image) : await reader.read({ images: body.images, text: body.text, url: body.url }), h);
      }
      const shared = await shareRoute(req, path, env.SHARES, h, () => allowed(env, req.headers.get('cf-connecting-ip') ?? 'unknown'));
      if (shared) return shared;
      return send(404, { error: 'Not found' }, h);
    } catch (e) {
      const status = e instanceof HttpError ? e.status : e instanceof SyntaxError ? 400 : 500;
      return send(status, { error: (e as Error).message, ...(e instanceof ChatHttpError ? { code: e.code } : {}) }, h);
    }
  },
};
