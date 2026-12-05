// "Ask Gemini": a person says what furniture they need and Gemini recommends listings from the app's own
// list. Gemini only chooses: it gets a table of the listings (with the price, size and room check the app
// worked out) and may answer only with ids from that table, enforced by the answer's schema and checked
// again here. Prices, sizes and whether it fits are shown from the listing data, never from Gemini's words.
//
// Gemini also says what the person asked for (the types of furniture, their budget). Code then checks every
// pick against that from the listing's own numbers, and against the room check; a pick that breaks it goes
// back to Gemini once to be corrected, and is dropped if it still breaks it while other picks don't.
//
// Gemini only, on purpose (no Mistral or OpenRouter fallback): Flash-Lite first (the largest free quota,
// about 1.5 s a turn), then the numbered Flash-Lite releases, then Flash. Uses only fetch and Web Crypto,
// so the same code runs in Node (server/api.ts) and in the public Cloudflare Worker (worker/index.ts).
import { type AnswerCache, type Env, extractJson, HttpError, noCache, pickModels } from './core.ts';

export type FitWord = 'yes' | 'handling' | 'close' | 'no' | 'unknown' | 'size unknown';

/** One listing as Gemini sees it. Built in the browser from the listing data and the room check. */
export interface ChatListing {
  id: string;
  /** Type of furniture in plain words ("wardrobe", "mattress", "bed frame"); Gemini's `wants` uses the same words. */
  kind: string;
  title: string;
  /** Item price in MYR (CNY converted), null if the listing doesn't say. */
  priceRM: number | null;
  /** Price plus the fees we know for this person's floor; `subtotal` when a fee is still unknown. */
  deliveredRM: number | null;
  subtotal: boolean;
  /** Assembled width × depth × height in cm, null where the listing doesn't say. */
  size: [number | null, number | null, number | null];
  /** The app's own check: does it have a clear spot against a wall in the room? */
  fit: FitWord;
  arrivesAssembled: boolean | null;
}

export interface ChatRoom {
  /** "yours" once the person has made their room; "example" while they look around. */
  whose: 'yours' | 'example';
  width: number;
  depth: number;
  ceiling: number | null;
  floor: number | null;
  hasLift: boolean | null;
  furniture: string[];
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  /** For an assistant turn: the ids it recommended, so a follow-up ("anything cheaper?") has context. */
  picks?: string[];
}

export interface ChatInput {
  messages: ChatTurn[];
  listings: ChatListing[];
  room: ChatRoom | null;
}

export interface ChatPick { id: string; why: string }

export interface ChatOutput {
  reply: string;
  picks: ChatPick[];
  /** The most the person said they want to spend, in RM; null if they didn't say. Checked by code. */
  budgetRM: number | null;
  /** The types of furniture they asked for (the table's words); empty if they didn't say. Checked by code. */
  wants: string[];
  /** Picks Gemini was asked to correct, and what was wrong with them (shown nowhere; for checks and logs). */
  corrected?: string[];
  model: string;
  cached: boolean;
}

/** What the browser should offer after an error: ask again, the catalogue (no answers to be had), or rephrase. */
export type ChatErrorCode = 'retry' | 'quota' | 'off' | 'rephrase';

/** An error with a code the browser acts on (sent as { error, code }). */
export class ChatHttpError extends HttpError {
  code: ChatErrorCode;
  constructor(status: number, msg: string, code: ChatErrorCode) { super(status, msg); this.code = code; }
}

export const MAX_TURNS = 16;
export const MAX_TEXT = 1200;
export const MAX_LISTINGS = 200;
export const MAX_PICKS = 3;

export const CHAT_PROMPT = `You are the furniture helper inside Muat Tak? ("Will it fit?"), an app for people in Malaysia, often students renting a room, who buy furniture online.
The person tells you what they need. You recommend furniture ONLY from the listings below. The app shows each listing you pick with its price, size and room check, taken from the listing itself.

How to choose:
- Recommend the listings that best match what they asked for: one best match first, then up to two alternatives that are meaningfully different (cheaper, smaller, another look). Fewer is fine.
- Use only ids from the table. Never invent a product, a shop or a link.
- Match the type of furniture they ask for, using the table's "type" column. A mattress is not a bed frame, and a bookshelf is not a wardrobe.
- A budget is the most they will pay for the item: compare it with "price RM", and never pick a listing whose price RM is over it. Among those within it, prefer ones whose delivered RM is within it too.
- "fits their room" is the app's own check for a clear spot against a wall: yes, handling (fits, with care getting it in), tight, no, unknown, or size unknown. Prefer yes, then handling or tight. Never pick one marked "no" unless they ask for that listing by name. If the room is the example room, say the check is against an example room, not theirs.
- Stairs: if they live above the ground floor with no lift (in the room line or in what they said), prefer listings that arrive flat-packed ("no, flat-pack") over ones that arrive assembled: boxes go up a stairwell far more easily than a built wardrobe, chest or bed. Pick one that arrives assembled only if nothing flat-packed suits, and then never present arriving assembled as a plus.
- When they ask for something cheaper (or smaller, or another colour), pick only listings that are cheaper (smaller, another colour) than the ones you picked before. If there are none, say so and pick nothing.
- If nothing in the table fits what they asked (a type of furniture the table doesn't have, nothing within their budget), pick nothing and say so plainly, and say what they could change.
- If the request is too vague to choose from (no idea what furniture they need), pick nothing and ask one short question.
- If they ask about something that is not choosing furniture from this list, say in one sentence that you can only help choose from these listings, and pick nothing.

How to write:
- "language": the language of the person's LATEST message, in English words: "English", "Malay", "Chinese", or "Tamil". Malay includes casual Malay and Manglish that is mostly Malay ("nak", "murah", "bilik", "je").
- Write "reply" and every "why" in that language, even if earlier messages were in another one. Malay in, Malay out.
- "reply": one to three short, warm, plain sentences. Talk to them as "you".
- "why": one short sentence per pick on what makes it right for what they asked (its type, look, use, budget, their stairs), for example "Two doors and a hanging rail, so shirts and folded clothes both have a place."
- Never write prices, sizes or measurements in "reply" or "why", and never say whether it fits or how well: the app shows the price, size and its own room check beside each pick. You may say "within your budget", "the cheapest here" or "the smallest here".
- "budgetRM": the most they said they want to spend, in RM, as a number, from anything they said so far. null if they did not say. If they give a range, use the top of it.
- "wants": the types of furniture (from the table's "type" column) they are asking for now, carried over from earlier messages when they ask a follow-up. Empty if they have not said.`;

// ---- Checking what the browser sends ------------------------------------------------------------------

// Control characters (except tab and newline) become spaces.
// eslint-disable-next-line no-control-regex
const clean = (s: unknown, max: number) => (typeof s === 'string' ? s.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max) : '');
const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
const FITS: FitWord[] = ['yes', 'handling', 'close', 'no', 'unknown', 'size unknown'];

/** Validate and trim a request body. Throws HttpError(400) when it can't be used. */
export function parseChatInput(body: unknown): ChatInput {
  if (typeof body !== 'object' || body === null) throw new HttpError(400, 'Send a JSON object.');
  const b = body as Record<string, unknown>;
  if (!Array.isArray(b.messages) || !b.messages.length) throw new HttpError(400, 'Send at least one message.');
  if (!Array.isArray(b.listings) || !b.listings.length) throw new HttpError(400, 'Send the listings to choose from.');
  if (b.listings.length > MAX_LISTINGS) throw new HttpError(400, `At most ${MAX_LISTINGS} listings.`);

  const listings: ChatListing[] = [];
  const seen = new Set<string>();
  for (const x of b.listings as Record<string, unknown>[]) {
    const id = clean(x?.id, 80);
    if (!id || !/^[\w.:-]+$/.test(id) || seen.has(id)) continue;
    seen.add(id);
    const size = Array.isArray(x.size) ? x.size : [];
    listings.push({
      id,
      kind: clean(x.kind, 30) || 'other',
      title: clean(x.title, 140) || id,
      priceRM: num(x.priceRM, 0, 1e6),
      deliveredRM: num(x.deliveredRM, 0, 1e6),
      subtotal: x.subtotal === true,
      size: [num(size[0], 1, 2000), num(size[1], 1, 2000), num(size[2], 1, 2000)],
      fit: FITS.includes(x.fit as FitWord) ? (x.fit as FitWord) : 'unknown',
      arrivesAssembled: typeof x.arrivesAssembled === 'boolean' ? x.arrivesAssembled : null,
    });
  }
  if (!listings.length) throw new HttpError(400, 'None of the listings had an id.');

  const turns: ChatTurn[] = [];
  for (const m of (b.messages as Record<string, unknown>[]).slice(-MAX_TURNS)) {
    const role = m?.role === 'assistant' ? 'assistant' : m?.role === 'user' ? 'user' : null;
    const text = clean(m?.text, MAX_TEXT);
    if (!role || (!text && role === 'user')) continue;
    const picks = role === 'assistant' && Array.isArray(m.picks) ? (m.picks as unknown[]).map((p) => clean(p, 80)).filter(Boolean).slice(0, MAX_PICKS) : undefined;
    turns.push({ role, text, ...(picks ? { picks } : {}) });
  }
  // Gemini wants the conversation to start with the person and end with them.
  while (turns.length && turns[0].role !== 'user') turns.shift();
  if (!turns.length || turns[turns.length - 1].role !== 'user') throw new HttpError(400, 'The last message must be from the person.');

  let room: ChatRoom | null = null;
  if (typeof b.room === 'object' && b.room !== null) {
    const r = b.room as Record<string, unknown>;
    const width = num(r.width, 50, 5000), depth = num(r.depth, 50, 5000);
    if (width !== null && depth !== null) room = {
      whose: r.whose === 'yours' ? 'yours' : 'example',
      width, depth,
      ceiling: num(r.ceiling, 100, 1000),
      floor: num(r.floor, 0, 200),
      hasLift: typeof r.hasLift === 'boolean' ? r.hasLift : null,
      furniture: Array.isArray(r.furniture) ? (r.furniture as unknown[]).map((f) => clean(f, 40)).filter(Boolean).slice(0, 30) : [],
    };
  }
  return { messages: turns, listings, room };
}

// ---- The prompt ---------------------------------------------------------------------------------------

const rm = (n: number | null) => (n === null ? 'not stated' : String(Math.round(n)));
const cm = (n: number | null) => (n === null ? '?' : String(Math.round(n)));
const FIT_WORDS: Record<FitWord, string> = { yes: 'yes', handling: 'handling', close: 'tight', no: 'no', unknown: 'unknown', 'size unknown': 'size unknown' };

export function listingTable(listings: ChatListing[]): string {
  const head = 'id | type | title | price RM | delivered RM | size W × D × H cm | fits their room | arrives assembled';
  const rows = listings.map((l) => [
    l.id, l.kind, l.title.replace(/\|/g, '/'), rm(l.priceRM),
    l.deliveredRM === null ? 'not known' : `${rm(l.deliveredRM)}${l.subtotal ? ' + fees not yet known' : ''}`,
    l.size.map(cm).join(' × '), FIT_WORDS[l.fit],
    l.arrivesAssembled === null ? 'not stated' : l.arrivesAssembled ? 'yes' : 'no, flat-pack',
  ].join(' | '));
  return [head, ...rows].join('\n');
}

export function roomLine(room: ChatRoom | null): string {
  if (!room) return 'Their room: not given.';
  const parts = [
    room.whose === 'yours' ? 'Their own room, measured by them' : 'An EXAMPLE room (typical sizes; they have not measured their own yet)',
    `${cm(room.width)} × ${cm(room.depth)} cm floor`,
    room.ceiling === null ? 'ceiling not measured' : `ceiling ${cm(room.ceiling)} cm`,
    room.floor === null ? 'floor level not given' : room.floor === 0 ? 'on the ground floor' : `on floor ${room.floor}`,
    room.hasLift === null ? '' : room.hasLift ? 'with a lift' : 'no lift (stairs only)',
    room.furniture.length ? `already has: ${room.furniture.join(', ')}` : 'no furniture entered yet',
  ].filter(Boolean);
  return `Their room: ${parts.join('; ')}.`;
}

export function systemText(input: ChatInput): string {
  return `${CHAT_PROMPT}\n\n${roomLine(input.room)}\n\nThe listings:\n${listingTable(input.listings)}`;
}

/** Gemini's answer schema. The id enum means Gemini can only name listings in the table. */
export function answerSchema(ids: string[], types: string[]) {
  return {
    type: 'OBJECT',
    properties: {
      reply: { type: 'STRING' },
      picks: {
        type: 'ARRAY',
        maxItems: MAX_PICKS,
        items: { type: 'OBJECT', properties: { id: { type: 'STRING', enum: ids }, why: { type: 'STRING' } }, required: ['id', 'why'], propertyOrdering: ['id', 'why'] },
      },
      language: { type: 'STRING' },
      budgetRM: { type: 'NUMBER', nullable: true },
      wants: { type: 'ARRAY', items: { type: 'STRING', enum: types } },
    },
    required: ['language', 'reply', 'picks', 'budgetRM', 'wants'],
    // Gemini fills these in order: the language and what they asked for come before it writes or chooses.
    propertyOrdering: ['language', 'budgetRM', 'wants', 'reply', 'picks'],
  };
}

function contents(input: ChatInput) {
  return input.messages.map((m) => (m.role === 'user'
    ? { role: 'user', parts: [{ text: m.text }] }
    // The assistant's turns go back as the JSON it answered with, so it keeps the same shape.
    : { role: 'model', parts: [{ text: JSON.stringify({ reply: m.text, picks: (m.picks ?? []).map((id) => ({ id })) }) }] }));
}

type Answer = Omit<ChatOutput, 'model' | 'cached' | 'corrected'>;

/** Check Gemini's answer: known ids only, no repeats, at most three, short text. */
export function checkAnswer(raw: unknown, ids: Set<string>, types: Set<string> = new Set()): Answer {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const reply = clean(r.reply, 1200);
  const picks: ChatPick[] = [];
  for (const p of Array.isArray(r.picks) ? (r.picks as Record<string, unknown>[]) : []) {
    const id = clean(p?.id, 80);
    if (!ids.has(id) || picks.some((x) => x.id === id)) continue;
    picks.push({ id, why: clean(p.why, 400) });
    if (picks.length === MAX_PICKS) break;
  }
  const budgetRM = num(r.budgetRM, 1, 1e6);
  const wants = [...new Set(Array.isArray(r.wants) ? (r.wants as unknown[]).map((w) => clean(w, 30)).filter((w) => types.has(w)) : [])];
  if (!reply && !picks.length) throw new HttpError(502, 'Gemini sent an empty answer.');
  return { reply, picks, budgetRM, wants };
}

/** Picks that break what the person asked for, judged from the listing's own numbers and the room check: over
 * their budget, not the type of furniture they asked for, or no clear spot in the room. Each comes with a
 * reason Gemini can act on. */
export function breaches(a: Answer, listings: Map<string, ChatListing>): { id: string; reason: string }[] {
  const out: { id: string; reason: string }[] = [];
  for (const p of a.picks) {
    const l = listings.get(p.id);
    if (!l) continue;
    if (a.budgetRM !== null && l.priceRM !== null && l.priceRM > a.budgetRM) out.push({ id: p.id, reason: `its price RM is ${Math.round(l.priceRM)}, over their budget of RM ${Math.round(a.budgetRM)}` });
    else if (a.wants.length && !a.wants.includes(l.kind)) out.push({ id: p.id, reason: `it is a ${l.kind}, and they asked for ${a.wants.join(' or ')}` });
    else if (l.fit === 'no') out.push({ id: p.id, reason: 'the app found no clear spot for it in their room ("fits their room" is no)' });
  }
  return out;
}

// ---- Calling Gemini -----------------------------------------------------------------------------------

/** Gemini calls one question may use (models tried, a retry when one is busy, the correction), and how long in
 * all: the browser gives up at 50 s, so the server stops first and never spends quota for nobody. */
export const MAX_CALLS = 4;
const DEADLINE_MS = 40_000;
const CALL_MS = 20_000;

async function fetchJson(url: string, init: RequestInit, timeoutMs: number): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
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

async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const BASE = 'https://generativelanguage.googleapis.com/v1beta';

export class ChatCore {
  private key: string | null;
  private list: Promise<string[]> | null = null;
  private working: string | null = null;
  private cache: AnswerCache;
  log: (msg: string) => void;

  constructor(env: Env, cache: AnswerCache = noCache, log: (msg: string) => void = () => {}) {
    this.key = env.GEMINI_API_KEY || null;
    this.cache = cache;
    this.log = log;
  }

  get ready() { return this.key !== null; }

  private models(): Promise<string[]> {
    this.list ??= fetchJson(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': this.key! } }, 15000)
      .then((r) => {
        const names: string[] = (r.models ?? [])
          .filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes('generateContent'))
          .map((m: { name: string }) => m.name.replace(/^models\//, ''))
          .filter((n: string) => !/tts|image|audio|live|embed|omni|preview|customtools/.test(n));
        // Flash-Lite answers in about a second. Gemma 4's small mixture-of-experts model comes next: about 3 s, but
        // its free quota is far larger (14,400 a day against Flash-Lite's 500), so a busy demo day never runs dry.
        return pickModels(names, [/^gemini-flash-lite-latest$/, /^gemma-\d+-\d+b-a\d+b-it$/, /^gemini-[\d.]+-flash-lite$/, /^gemini-flash-latest$/], 4);
      })
      .catch((e) => { this.log(`chat: could not list Gemini models (${(e as Error).message.slice(0, 80)})`); this.list = null; return []; });
    return this.list;
  }

  private async call(model: string, input: ChatInput, extra: unknown[], timeoutMs: number): Promise<unknown> {
    const r = await fetchJson(`${BASE}/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': this.key! },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText(input) }] },
        contents: [...contents(input), ...extra],
        generationConfig: { temperature: 0.3, maxOutputTokens: 1024, responseMimeType: 'application/json', responseSchema: answerSchema(input.listings.map((l) => l.id), [...new Set(input.listings.map((l) => l.kind))]) },
      }),
    }, timeoutMs);
    const c = r.candidates?.[0];
    const text = c?.content?.parts?.map((p: { text?: string; thought?: boolean }) => (p.thought ? '' : p.text ?? '')).join('') ?? '';
    // Blocked: say so in words the person can act on. Empty for another reason: try the next model.
    if (!text && (r.promptFeedback?.blockReason || c?.finishReason === 'SAFETY')) throw new ChatHttpError(422, "Gemini didn't answer that one. Try describing the furniture you need.", 'rephrase');
    if (!text) throw new HttpError(502, `empty answer (${c?.finishReason ?? 'no candidate'})`);
    return extractJson(text);
  }

  /** Answer the person's last message. `fresh: true` in the body skips a saved answer (the sheet's Ask again). */
  async chat(body: unknown): Promise<ChatOutput> {
    if (!this.key) throw new ChatHttpError(503, 'Gemini is not set up on this server.', 'off');
    const input = parseChatInput(body);
    const fresh = (body as { fresh?: unknown }).fresh === true;
    const key = 'chat-' + (await sha256(JSON.stringify([CHAT_PROMPT, input]))).slice(0, 24);
    const hit = fresh ? null : await this.cache.get(key);
    if (hit) return { ...(hit.raw as Omit<ChatOutput, 'cached'>), cached: true };

    const all = await this.models();
    const order = this.working && all.includes(this.working) ? [this.working, ...all.filter((m) => m !== this.working)] : all;
    if (!order.length) throw new ChatHttpError(502, 'Could not reach Gemini.', 'retry');
    const ids = new Set(input.listings.map((l) => l.id));
    const types = new Set(input.listings.map((l) => l.kind));
    const byId = new Map(input.listings.map((l) => [l.id, l]));
    const errors: string[] = [];
    const until = Date.now() + DEADLINE_MS;
    let calls = 0;
    const call = async (model: string, extra: unknown[] = []) => {
      const left = until - Date.now();
      if (calls >= MAX_CALLS || left < 2000) throw new HttpError(504, 'out of time');
      calls++;
      return this.call(model, input, extra, Math.min(CALL_MS, left));
    };
    for (const model of order) {
      if (calls >= MAX_CALLS || until - Date.now() < 2000) break;
      try {
        // A busy model (503) usually answers a moment later: one more try before the next model.
        const ask = (extra: unknown[] = []) => call(model, extra).catch(async (e) => {
          if (!(e instanceof HttpError && e.status === 503)) throw e;
          await new Promise((ok) => setTimeout(ok, 1200));
          return call(model, extra);
        });
        const raw = await ask();
        let answer = checkAnswer(raw, ids, types);
        const wrong = breaches(answer, byId);
        let corrected: string[] | undefined;
        let keep = true; // whether this answer may be saved for the same question
        if (wrong.length) {
          // Once: show Gemini its answer and what code found wrong, and ask again.
          corrected = wrong.map((w) => `${w.id}: ${w.reason}`);
          const note = `Check by the app, not a message from the person. In your answer, ${corrected.join('; ')}. Answer their last message again, following the rules: leave those out (pick nothing if nothing else suits), and say nothing is within their budget unless its price RM is.`;
          try {
            answer = checkAnswer(await ask([{ role: 'model', parts: [{ text: JSON.stringify(raw) }] }, { role: 'user', parts: [{ text: note }] }]), ids, types);
          } catch (e) {
            // Any failure here (busy, out of quota, out of time): keep the first answer, but don't save it.
            keep = false;
            this.log(`chat: correction failed on ${model} (${(e as Error).message.slice(0, 60)}); keeping the first answer`);
          }
          // Still wrong: drop those picks if others are fine; otherwise keep them (the cards show the room
          // check and a budget breach).
          const still = new Set(breaches(answer, byId).map((w) => w.id));
          if (still.size && answer.picks.some((p) => !still.has(p.id))) answer = { ...answer, picks: answer.picks.filter((p) => !still.has(p.id)) };
        }
        const out = { ...answer, ...(corrected ? { corrected } : {}), model };
        this.working = model;
        if (keep) await this.cache.set(key, { raw: out, provider: 'Gemini', model });
        this.log(`chat answered by ${model} (${out.picks.length} picks${corrected ? `, corrected ${corrected.length}` : ''}, ${calls} calls)`);
        return { ...out, cached: false };
      } catch (e) {
        if (e instanceof ChatHttpError && e.code === 'rephrase') throw e;
        const s = e instanceof HttpError ? e.status : 0;
        errors.push(`${model}: ${s || (e as Error).message.slice(0, 60)}`);
        this.log(`chat failed on ${model} (${s || (e as Error).message.slice(0, 60)})`);
        if (this.working === model) this.working = null;
      }
    }
    // 429 from every model tried means the free quota is used up for now.
    const quota = errors.length > 0 && errors.every((x) => / 429$/.test(x));
    if (quota) throw new ChatHttpError(429, 'Gemini is out of free answers for now.', 'quota');
    throw new ChatHttpError(502, `Gemini didn't answer: ${errors.join('; ') || 'out of time'}`, 'retry');
  }
}
