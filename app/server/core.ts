// The reader's core: the prompts (a furniture listing, a floor plan), the AI providers and the fallback order. Uses only fetch and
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

/** What is being read: a furniture listing (screenshots or text) or a floor plan (one image). */
export type Task = 'listing' | 'plan';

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

export const PLAN_PROMPT = `You read floor plans for people in Malaysia who are checking whether furniture will fit a room.
The input is ONE image: a plan of a single room or of a whole home. It may be a listing's floor plan, a screenshot of a PDF, a photo of a paper plan, or a hand-drawn sketch, labelled in any language.

Return ONLY a JSON object with exactly these keys:
{
  "planKind": "single room" | "whole home" | "not a floor plan",
  "rooms": [ {
    "name": the room's name as written on the plan, or a short plain name if none is written ("Room", "Bedroom"),
    "shape": "rectangle" | "other",
    "left": number, "top": number, "right": number, "bottom": number,
    "corners": [ { "x": number, "y": number }, { "x": number, "y": number }, { "x": number, "y": number }, { "x": number, "y": number } ],
    "across": { "text": string | null, "unit": "mm" | "cm" | "m" | "ft" | null, "from": "dimension line" | "room label" | null },
    "down": { "text": string | null, "unit": "mm" | "cm" | "m" | "ft" | null, "from": "dimension line" | "room label" | null },
    "doors": [ { "left": number, "top": number, "right": number, "bottom": number, "type": "swing" | "sliding" | "opening", "hinge": "left" | "right" | "top" | "bottom" | null, "opensInto": "this room" | "the other side" | null, "isEntrance": true | false } ],
    "windows": [ { "left": number, "top": number, "right": number, "bottom": number } ],
    "furniture": [ { "kind": "bed" | "wardrobe" | "desk" | "sofa" | "table" | "chair" | "bookcase" | "drawers" | "tv" | "other", "label": string, "left": number, "top": number, "right": number, "bottom": number } ]
  } ],
  "notes": [ string ]
}

Positions:
- Every x and y is a position in the image on a 0 to 1000 scale: x = 0 is the image's left edge and x = 1000 its right edge; y = 0 is the image's top edge and y = 1000 its bottom edge. "left" and "right" are x values; "top" and "bottom" are y values.
- A room's "left", "top", "right", "bottom" are the edges of its floor: the INSIDE faces of its walls. Walls are usually drawn as thick dark bands: the room's edge is where the floor meets the band, never the outer side of the band and never a dimension line. Check yourself: a piece of furniture standing against a wall has the same coordinate as that edge of the room.
- "corners" are the four corners of that floor, clockwise starting from the top-left one. On a plan seen square on they are (left, top), (right, top), (right, bottom), (left, bottom). On a photo taken at an angle, give each corner where it really is in the image.
- A door's "left", "top", "right", "bottom" are a box tightly around the whole door symbol: the gap in the wall together with the drawn leaf and its arc. For a sliding door or an open gap, the box is around the gap in the wall.
- A window's "left", "top", "right", "bottom" are a box tightly around the window symbol in the wall.
- A piece of furniture's "left", "top", "right", "bottom" are the edges of its outline as drawn.

Lengths:
- "across" is the labelled length of the room measured left to right in the image; "down" is the labelled length measured top to bottom in the image.
- Copy "text" exactly as the plan writes that one length ("3400", "3.4", "11'2\"", "3.2 m"). Say the unit the plan uses. If the plan does not state a unit, work it out only from the size of the numbers for a room (3400 is mm, 340 is cm, 3.4 is m) and otherwise use null.
- If a room has a label like "3400 x 3050" that does not say which wall is which, give the number that matches the room's longer side in the drawing to that side, and set "from" to "room label".
- If a length is not written on the plan, use null. Never estimate a length, never measure one from the drawing, and never assume a typical size.

Rules:
- List only rooms a person could furnish (bedrooms, living and dining rooms, studies, studios). Leave out bathrooms, kitchens, balconies, corridors and stores, unless the plan shows only that one room.
- For a room that is not a rectangle, set "shape" to "other" and give the largest rectangle of its floor.
- Doors: list every door of the room. Set "isEntrance" true for the one door you walk through to enter the room (for a home's main room, the front door). "hinge" is the end of the gap the leaf is fixed to, read from the drawn leaf or arc: "left" or "right" for a door in a top or bottom wall, "top" or "bottom" for a door in a side wall. "opensInto" says which side the arc is on. Use null when the plan does not draw it. A sliding door or an open gap has hinge null and opensInto null.
- Furniture: list each piece drawn inside the room, with the plan's own word for it as "label" if it has one, otherwise a plain English name. Do not list sanitary ware, kitchen counters, doors or text labels. Do not list a chair or stool tucked at a desk or table; list other seating (an armchair, a bench) as "chair".
- "notes": anything the person should know in one short sentence each, for example "The plan says it is not to scale", "Bedroom 2's label gives the lengths without saying which wall is which". Empty if nothing.
- If the image is not a floor plan, return "planKind": "not a floor plan" with empty "rooms".`;

const PROMPTS: Record<Task, string> = { listing: PROMPT, plan: PLAN_PROMPT };

interface Provider {
  name: string;
  key: string;
  candidates(): Promise<string[]>;
  call(model: string, input: ReadInput, task: Task): Promise<string>;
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

const userText = (i: ReadInput, task: Task) => task === 'plan' ? 'Read the attached floor plan.' :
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
      // Flash-Lite does all the reading: on 5 Dec 2026 it read a screenshot in about 7 s against about 30 s for
      // Flash with the same result, reads a floor plan in 3 to 11 s, and has the larger free quota. The "latest"
      // alias first (it tracks the current release), then the numbered Flash-Lite releases, which often still
      // answer when the newest one is busy. Flash is the last resort.
      return pickModels(names, [/^gemini-flash-lite-latest$/, /^gemini-[\d.]+-flash-lite$/, /^gemini-flash-latest$/], 5);
    },
    async call(model, input, task) {
      const parts: unknown[] = [{ text: userText(input, task) }];
      for (const d of input.images ?? []) { const { mime, b64 } = splitDataUrl(d); parts.push({ inline_data: { mime_type: mime, data: b64 } }); }
      const r = await json(`${base}/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: PROMPTS[task] }] },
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
    async call(model, input, task) {
      const content: unknown[] = [{ type: 'text', text: userText(input, task) }];
      for (const d of input.images ?? []) content.push({ type: 'image_url', image_url: { url: d } });
      const r = await json(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}`, ...extraHeaders },
        body: JSON.stringify({
          model,
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: PROMPTS[task] }, { role: 'user', content }],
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
  private working: Partial<Record<Task, { provider: Provider; model: string }>> = {};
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
    this.only = env.READER_MODEL || null;
  }

  /** READER_MODEL names the one model to use (for accuracy checks of a single model); normally unset. */
  private only: string | null;

  get providerNames() { return this.providers.map((p) => p.name); }

  private models(p: Provider) {
    if (!this.lists.has(p.name)) this.lists.set(p.name, p.candidates().then((names) => (this.only ? names.filter((n) => n === this.only) : names)).catch((e) => { this.log(`${p.name}: could not list models (${(e as Error).message.slice(0, 80)})`); this.lists.delete(p.name); return []; }));
    return this.lists.get(p.name)!;
  }

  /** Read a listing (up to 4 screenshots and/or text). */
  async read(input: ReadInput): Promise<ReadOutput> {
    if (!input.images?.length && !input.text?.trim()) throw new HttpError(400, 'Send at least one screenshot or the listing text.');
    if ((input.images?.length ?? 0) > 4) throw new HttpError(400, 'At most 4 screenshots.');
    return this.run('listing', input);
  }

  /** Read a floor plan (one image). */
  async readPlan(image: unknown): Promise<ReadOutput> {
    if (typeof image !== 'string' || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]{100,}={0,2}$/.test(image)) throw new HttpError(400, 'Send one image of the plan (PNG, JPEG or WebP).');
    if (image.length > 6 * 1024 * 1024) throw new HttpError(413, 'The plan image is too large. Try a smaller image.');
    return this.run('plan', { images: [image] });
  }

  private async run(task: Task, input: ReadInput): Promise<ReadOutput> {
    const key = (await sha256(JSON.stringify([PROMPTS[task], input.images ?? [], input.text ?? '', input.url ?? '']))).slice(0, 24);
    const hit = await this.cache.get(key);
    if (hit) return { ...hit, cached: true };

    const order: { provider: Provider; model: string }[] = [];
    const working = this.working[task];
    if (working) order.push(working);
    for (const p of this.providers) for (const m of await this.models(p)) if (!(working && working.provider === p && working.model === m)) order.push({ provider: p, model: m });
    if (!order.length) throw new HttpError(503, 'No AI provider is configured on this server.');

    const errors: string[] = [];
    for (const o of order) {
      try {
        // A busy model (503) usually answers a moment later: one more try before moving to the next.
        const text = await o.provider.call(o.model, input, task).catch(async (e) => {
          if (!(e instanceof HttpError && e.status === 503)) throw e;
          await new Promise((ok) => setTimeout(ok, 1500));
          return o.provider.call(o.model, input, task);
        });
        const raw = extractJson(text);
        this.working[task] = o;
        const out = { raw, provider: o.provider.name, model: o.model };
        // A plan answer with no rooms is not kept, so trying again asks again.
        if (task !== 'plan' || ((raw as { rooms?: unknown[] } | null)?.rooms?.length ?? 0) > 0) await this.cache.set(key, out);
        this.log(`${task} read with ${o.provider.name} ${o.model}`);
        return { ...out, cached: false };
      } catch (e) {
        const s = e instanceof HttpError ? e.status : 0;
        errors.push(`${o.provider.name} ${o.model}: ${s || (e as Error).message.slice(0, 60)}`);
        this.log(`failed ${o.provider.name} ${o.model} (${s || (e as Error).message.slice(0, 60)})`);
        if (this.working[task] === o) delete this.working[task];
      }
    }
    throw new HttpError(502, `Every AI provider failed: ${errors.join('; ')}`);
  }
}
