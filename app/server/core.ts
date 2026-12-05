// The listing reader's core: the prompt, the AI providers and the fallback order. Uses only fetch and
// Web Crypto, so the same code runs in Node (server/reader.ts, for npm run dev and npm run serve) and in
// the public Cloudflare Worker (worker/index.ts). API keys are passed in and never reach the browser.
//
// Providers are tried in order (Gemini, then Mistral, then OpenRouter free models). Model names are
// not hard-coded: each provider's model list is fetched once and the candidates are ordered by
// preference; the first model that answers is remembered. Answers are cached by input hash.

export interface ReadInput {
  images?: string[]; // data URLs
  text?: string;
  url?: string;
}

export interface ReadOutput {
  raw: unknown;
  provider: string;
  model: string;
  cached: boolean;
}

export type Env = Record<string, string | undefined>;

/** Where answers are kept between calls: files on the laptop, memory in the Worker. */
export interface AnswerCache {
  get(key: string): Promise<Omit<ReadOutput, 'cached'> | null>;
  set(key: string, value: Omit<ReadOutput, 'cached'>): Promise<void>;
}

export const noCache: AnswerCache = { get: async () => null, set: async () => {} };

export const PROMPT = `You read furniture listings for people in Malaysia who need to know if an item will get up their stairs and fit their room.
The input is one or more screenshots and/or pasted text of ONE product listing, in any language (often Chinese, Malay or English).

Return ONLY a JSON object with exactly these keys:
{
  "platform": "taobao" | "shopee" | "lazada" | "ikea" | "other",
  "language": ISO 639-1 code of the listing's main language,
  "titleOriginal": the product title as written,
  "titleEn": a short English title,
  "kind": "sofa" | "wardrobe" | "bookcase" | "desk" | "bed" | "other",
  "price": { "value": number | null, "currency": "MYR" | "CNY" | "USD" | "other" | null, "quote": string | null },
  "assembled": { "width": number | null, "depth": number | null, "height": number | null, "unit": "mm" | "cm" | "m" | "in" | null, "quote": string | null },
  "shipsAssembled": true | false | null,
  "shipsAssembledQuote": the exact text that says it ships assembled or flat-packed, or null,
  "boxes": [ { "label": string, "length": number | null, "width": number | null, "height": number | null, "unit": "mm" | "cm" | "m" | "in" | null, "weightKg": number | null, "count": number, "quote": string | null } ],
  "shippingFee": { "value": number | null, "quote": string | null },
  "upstairsFee": { "value": number | null, "quote": string | null },
  "assemblyFee": { "value": number | null, "quote": string | null },
  "missing": [ { "field": string, "askSellerOriginal": string, "askSellerEn": string } ]
}

Rules:
- Use only what the input shows. Never estimate or fill in typical sizes. If a value is not shown, use null.
- Keep numbers in the unit the listing uses and say which unit. Do not convert.
- "assembled" is the finished item: width along the wall, depth front to back, overall height. Use only overall sizes of the whole item. A part's size (seat height, backrest height, armrest height, shelf depth, bed length) is not the overall size: if only part sizes are given, use null for that dimension and list it in "missing".
- "boxes" are the shipping packages (package size, carton size, 包装尺寸, saiz kotak). If the listing says it ships fully assembled (整装, 已组装, no assembly needed), set shipsAssembled true and leave boxes empty. If it shows no package sizes, leave boxes empty. Set shipsAssembled only when the listing says so in words you can quote; otherwise null.
- For every number, put in "quote" the exact text it came from, copied as written (keep the original language).
- If several sizes or variants are shown, use the one that is selected or highlighted; if none is, use the first and say so in "missing".
- "missing": "field" is plain English words a shopper understands (for example "Overall height", "Shipping box size", "Box weight", "Delivery fee", "Fee to carry it upstairs", "Whether it ships assembled"), never a JSON key. List every one of these that is not shown: assembled width, depth or height; each box's size; each box's weight; whether it ships assembled; the delivery fee; the fee to carry it upstairs. For each, write a short polite question to the seller in the listing's language (askSellerOriginal) and in English (askSellerEn).`;

interface Provider {
  name: string;
  key: string;
  candidates(): Promise<string[]>;
  call(model: string, input: ReadInput): Promise<string>;
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, msg: string) { super(msg); this.status = status; }
}

async function json(url: string, init: RequestInit, timeoutMs = 60000): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { ...init, signal: ctl.signal });
    const body = await r.text();
    if (!r.ok) throw new HttpError(r.status, body.slice(0, 300));
    return JSON.parse(body);
  } finally {
    clearTimeout(t);
  }
}

const splitDataUrl = (d: string) => {
  const m = /^data:([^;]+);base64,(.*)$/s.exec(d);
  if (!m) throw new HttpError(400, 'Images must be data URLs');
  return { mime: m[1], b64: m[2] };
};

const userText = (i: ReadInput) =>
  [i.url ? `Listing URL: ${i.url}` : '', i.text ? `Pasted listing text:\n${i.text.slice(0, 20000)}` : '', i.images?.length ? `${i.images.length} screenshot(s) attached.` : '']
    .filter(Boolean).join('\n\n') || 'Read the attached listing.';

/** Order a provider's model list by our preference patterns; unknown names are dropped. */
export function pickModels(names: string[], prefs: RegExp[], limit = 3): string[] {
  const out: string[] = [];
  for (const p of prefs) {
    const hits = names.filter((n) => p.test(n) && !out.includes(n)).sort().reverse();
    out.push(...hits);
  }
  return out.slice(0, limit);
}

function gemini(key: string): Provider {
  const base = 'https://generativelanguage.googleapis.com/v1beta';
  return {
    name: 'Gemini',
    key,
    async candidates() {
      const r = await json(`${base}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } }, 15000);
      const names: string[] = (r.models ?? [])
        .filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes('generateContent'))
        .map((m: { name: string }) => m.name.replace(/^models\//, ''))
        .filter((n: string) => !/tts|image|audio|live|embed|omni|preview|customtools/.test(n));
      // Stable "latest" aliases first (they track the current release). Flash-Lite first: on 5 Dec 2026 it read
      // a screenshot in about 7 s against about 30 s for Flash, with the same result, and has the larger free quota.
      return pickModels(names, [/^gemini-flash-lite-latest$/, /^gemini-flash-latest$/, /^gemini-[\d.]+-flash-lite$/, /^gemini-[\d.]+-flash$/], 4);
    },
    async call(model, input) {
      const parts: unknown[] = [{ text: userText(input) }];
      for (const d of input.images ?? []) { const { mime, b64 } = splitDataUrl(d); parts.push({ inline_data: { mime_type: mime, data: b64 } }); }
      const r = await json(`${base}/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: PROMPT }] },
          contents: [{ role: 'user', parts }],
          generationConfig: { temperature: 0, responseMimeType: 'application/json' },
        }),
      });
      return r.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    },
  };
}

function openaiStyle(name: string, base: string, key: string, list: () => Promise<string[]>, extraHeaders: Record<string, string> = {}): Provider {
  return {
    name,
    key,
    candidates: list,
    async call(model, input) {
      const content: unknown[] = [{ type: 'text', text: userText(input) }];
      for (const d of input.images ?? []) content.push({ type: 'image_url', image_url: { url: d } });
      const r = await json(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}`, ...extraHeaders },
        body: JSON.stringify({
          model,
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: PROMPT }, { role: 'user', content }],
        }),
      });
      return r.choices?.[0]?.message?.content ?? '';
    },
  };
}

function mistral(key: string): Provider {
  return openaiStyle('Mistral', 'https://api.mistral.ai/v1', key, async () => {
    const r = await json('https://api.mistral.ai/v1/models', { headers: { authorization: `Bearer ${key}` } }, 15000);
    const names: string[] = (r.data ?? []).filter((m: { capabilities?: { vision?: boolean } }) => m.capabilities?.vision).map((m: { id: string }) => m.id);
    return pickModels(names, [/^mistral-small-latest$/, /^mistral-medium-latest$/]);
  });
}

function openrouter(key: string): Provider {
  return openaiStyle('OpenRouter', 'https://openrouter.ai/api/v1', key, async () => {
    const r = await json('https://openrouter.ai/api/v1/models', {}, 15000);
    const names: string[] = (r.data ?? [])
      .filter((m: { id: string; architecture?: { input_modalities?: string[] } }) => m.id.endsWith(':free') && m.architecture?.input_modalities?.includes('image'))
      .map((m: { id: string }) => m.id);
    return pickModels(names, [/^google\/gemma-[\d.]+-\d+b-it:free$/, /vl:free$/], 2);
  }, { 'X-Title': 'Muat Tak' });
}

/** Pull the first JSON object out of a model's answer (some wrap it in prose or code fences). */
export function extractJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(t); } catch { /* fall through */ }
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
  throw new Error('No JSON in the answer');
}

async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export class ReaderCore {
  private providers: Provider[];
  private lists = new Map<string, Promise<string[]>>();
  private working: { provider: Provider; model: string } | null = null;
  private cache: AnswerCache;
  log: (msg: string) => void;

  constructor(env: Env, cache: AnswerCache = noCache, log: (msg: string) => void = () => {}) {
    this.providers = [
      env.GEMINI_API_KEY && gemini(env.GEMINI_API_KEY),
      env.MISTRAL_API_KEY && mistral(env.MISTRAL_API_KEY),
      env.OPENROUTER_API_KEY && openrouter(env.OPENROUTER_API_KEY),
    ].filter(Boolean) as Provider[];
    this.cache = cache;
    this.log = log;
  }

  get providerNames() { return this.providers.map((p) => p.name); }

  private models(p: Provider) {
    if (!this.lists.has(p.name)) this.lists.set(p.name, p.candidates().catch((e) => { this.log(`${p.name}: could not list models (${(e as Error).message.slice(0, 80)})`); this.lists.delete(p.name); return []; }));
    return this.lists.get(p.name)!;
  }

  async read(input: ReadInput): Promise<ReadOutput> {
    if (!input.images?.length && !input.text?.trim()) throw new HttpError(400, 'Send at least one screenshot or the listing text.');
    if ((input.images?.length ?? 0) > 4) throw new HttpError(400, 'At most 4 screenshots.');
    const key = (await sha256(JSON.stringify([PROMPT, input.images ?? [], input.text ?? '', input.url ?? '']))).slice(0, 24);
    const hit = await this.cache.get(key);
    if (hit) return { ...hit, cached: true };

    const order: { provider: Provider; model: string }[] = [];
    if (this.working) order.push(this.working);
    for (const p of this.providers) for (const m of await this.models(p)) if (!(this.working && this.working.provider === p && this.working.model === m)) order.push({ provider: p, model: m });
    if (!order.length) throw new HttpError(503, 'No AI provider is configured on this server.');

    const errors: string[] = [];
    for (const o of order) {
      try {
        const text = await o.provider.call(o.model, input);
        const raw = extractJson(text);
        this.working = o;
        const out = { raw, provider: o.provider.name, model: o.model };
        await this.cache.set(key, out);
        this.log(`read with ${o.provider.name} ${o.model}`);
        return { ...out, cached: false };
      } catch (e) {
        const s = e instanceof HttpError ? e.status : 0;
        errors.push(`${o.provider.name} ${o.model}: ${s || (e as Error).message.slice(0, 60)}`);
        this.log(`failed ${o.provider.name} ${o.model} (${s || (e as Error).message.slice(0, 60)})`);
        if (this.working === o) this.working = null;
      }
    }
    throw new HttpError(502, `Every AI provider failed: ${errors.join('; ')}`);
  }
}
