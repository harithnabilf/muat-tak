// The /api proxy. Mounted into the Vite dev server (vite.config.ts) and into server/serve.ts.
//   GET  /api/health  -> { ok, providers }   (provider names only, never keys)
//   POST /api/read    -> { raw, provider, model, cached }  body: { images?: dataURL[], text?, url? }
//   POST /api/plan    -> { raw, provider, model, cached }  body: { image: dataURL }   (a floor plan)
//   POST /api/chat    -> { reply, picks, budgetRM, model, cached }  body: { messages, listings, room }   (Ask Gemini)
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { ChatCore, ChatHttpError } from './chat.ts';
import { fileCache, HttpError, loadEnv, Reader } from './reader.ts';

const MAX_BODY = 12 * 1024 * 1024;

export function createApi(root: string, log: (msg: string) => void = (m) => console.log(`[api] ${m}`)) {
  const env = loadEnv(root);
  const reader = new Reader(env, join(root, 'server', '.cache'), log);
  const chat = new ChatCore(env, fileCache(join(root, 'server', '.cache')), log);
  log(reader.providerNames.length ? `listing reader ready: ${reader.providerNames.join(', ')}` : 'listing reader off: no API keys found');

  const send = (res: ServerResponse, status: number, body: unknown) => {
    res.statusCode = status;
    res.setHeader('content-type', 'application/json');
    res.setHeader('cache-control', 'no-store');
    res.end(JSON.stringify(body));
  };

  const readBody = (req: IncomingMessage) => new Promise<string>((ok, fail) => {
    let n = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => { n += c.length; if (n > MAX_BODY) { fail(new HttpError(413, 'Screenshots too large (12 MB in all).')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => ok(Buffer.concat(chunks).toString('utf8')));
    req.on('error', fail);
  });

  return async function api(req: IncomingMessage, res: ServerResponse, next?: () => void) {
    const url = (req.url ?? '').split('?')[0];
    if (!url.startsWith('/api/')) return next?.();
    try {
      if (url === '/api/health' && req.method === 'GET') return send(res, 200, { ok: reader.providerNames.length > 0, providers: reader.providerNames, chat: chat.ready });
      if (url === '/api/read' && req.method === 'POST') {
        const body = JSON.parse(await readBody(req));
        return send(res, 200, await reader.read({ images: body.images, text: body.text, url: body.url }));
      }
      if (url === '/api/plan' && req.method === 'POST') {
        const body = JSON.parse(await readBody(req));
        return send(res, 200, await reader.readPlan(body.image));
      }
      if (url === '/api/chat' && req.method === 'POST') return send(res, 200, await chat.chat(JSON.parse(await readBody(req))));
      return send(res, 404, { error: 'Not found' });
    } catch (e) {
      const status = e instanceof HttpError ? e.status : e instanceof SyntaxError ? 400 : 500;
      return send(res, status, { error: (e as Error).message, ...(e instanceof ChatHttpError ? { code: e.code } : {}) });
    }
  };
}
