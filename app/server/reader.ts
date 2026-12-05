// Node side of the listing reader (npm run dev, npm run serve, the reader check): reads the API keys
// from the environment or a .env file and keeps answers in server/.cache. The prompt and providers are
// in core.ts, shared with the public Cloudflare Worker in worker/.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { type AnswerCache, type Env, ReaderCore } from './core.ts';

export { extractJson, HttpError, pickModels, PROMPT, type ReadInput, type ReadOutput } from './core.ts';

/** Keys come from process.env, then MUAT_ENV, then the first .env.local or .env in this folder or its parents. */
export function loadEnv(start = process.cwd()): Env {
  const out: Env = {};
  const files: string[] = [];
  if (process.env.MUAT_ENV) files.push(process.env.MUAT_ENV);
  let dir = resolve(start);
  for (let i = 0; i < 6; i++) {
    for (const f of ['.env.local', '.env']) files.push(join(dir, f));
    const up = dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  for (const f of files) {
    if (!existsSync(f)) continue;
    for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = /^([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
      if (m && !(m[1] in out)) out[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
    }
    break; // first file found wins
  }
  for (const k of ['GEMINI_API_KEY', 'MISTRAL_API_KEY', 'OPENROUTER_API_KEY']) if (process.env[k]) out[k] = process.env[k]!;
  return out;
}

export function fileCache(dir: string): AnswerCache {
  return {
    async get(key) { const f = join(dir, `${key}.json`); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; },
    async set(key, value) { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, `${key}.json`), JSON.stringify(value)); },
  };
}

export class Reader extends ReaderCore {
  constructor(env: Env, cacheDir: string, log: (msg: string) => void = () => {}) {
    super(env, fileCache(cacheDir), log);
  }
}
