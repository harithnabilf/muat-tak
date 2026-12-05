import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerSchema, breaches, ChatCore, checkAnswer, listingTable, MAX_CALLS, MAX_TURNS, parseChatInput, roomLine } from './chat.ts';
import { type AnswerCache, HttpError } from './core.ts';

const listing = (id: string, extra: Record<string, unknown> = {}) => ({
  id, kind: 'wardrobe', title: `Wardrobe ${id}`, priceRM: 289, deliveredRM: 320, subtotal: false,
  size: [80, 50, 180], fit: 'yes', arrivesAssembled: false, ...extra,
});
const body = (extra: Record<string, unknown> = {}) => ({
  messages: [{ role: 'user', text: 'A wardrobe under RM300' }],
  listings: [listing('a'), listing('b')],
  room: { whose: 'yours', width: 300, depth: 340, ceiling: 270, floor: 3, hasLift: false, furniture: ['Bed'] },
  ...extra,
});

describe('parseChatInput', () => {
  it('keeps a good request as sent', () => {
    const c = parseChatInput(body());
    expect(c.messages).toEqual([{ role: 'user', text: 'A wardrobe under RM300' }]);
    expect(c.listings.map((l) => l.id)).toEqual(['a', 'b']);
    expect(c.room).toMatchObject({ whose: 'yours', width: 300, floor: 3, hasLift: false });
  });

  it('refuses a conversation that does not end with the person', () => {
    expect(() => parseChatInput(body({ messages: [{ role: 'user', text: 'hi' }, { role: 'assistant', text: 'hello' }] }))).toThrow(HttpError);
    expect(() => parseChatInput(body({ messages: [] }))).toThrow(/at least one message/);
    expect(() => parseChatInput(body({ listings: [] }))).toThrow(/listings/);
  });

  it('drops a leading assistant turn, keeps only the last turns, and cuts long text', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: `m${i}`, picks: ['a'] }));
    const c = parseChatInput(body({ messages: [...many, { role: 'user', text: 'x'.repeat(5000) }] }));
    expect(c.messages.length).toBeLessThanOrEqual(MAX_TURNS);
    expect(c.messages[0].role).toBe('user');
    expect(c.messages.at(-1)!.text.length).toBe(1200);
  });

  it('cleans listings: bad ids and duplicates go, bad numbers become unknown', () => {
    const c = parseChatInput(body({ listings: [listing('a'), listing('a'), listing('bad id!'), listing('c', { priceRM: -5, size: [80, 'wide', 1e9], fit: 'maybe' })] }));
    expect(c.listings.map((l) => l.id)).toEqual(['a', 'c']);
    expect(c.listings[1]).toMatchObject({ priceRM: null, size: [80, null, null], fit: 'unknown' });
  });

  it('treats a room without sizes as no room', () => {
    expect(parseChatInput(body({ room: { width: 'big' } })).room).toBeNull();
  });
});

describe('the prompt', () => {
  it('writes one row per listing, with unknowns said in words', () => {
    const t = listingTable(parseChatInput(body({ listings: [listing('a'), listing('b', { priceRM: null, deliveredRM: null, size: [120, null, 75], fit: 'size unknown', arrivesAssembled: null, title: 'Desk | oak' })] })).listings);
    const rows = t.split('\n');
    expect(rows).toHaveLength(3);
    expect(rows[1]).toBe('a | wardrobe | Wardrobe a | 289 | 320 | 80 × 50 × 180 | yes | no, flat-pack');
    expect(rows[2]).toBe('b | wardrobe | Desk / oak | not stated | not known | 120 × ? × 75 | size unknown | not stated');
  });

  it('says when the room is only the example', () => {
    expect(roomLine(parseChatInput(body({ room: { whose: 'example', width: 300, depth: 340 } })).room)).toMatch(/EXAMPLE room/);
    expect(roomLine(parseChatInput(body()).room)).toMatch(/floor 3; no lift/);
  });

  it('lets Gemini name only the listings it was given', () => {
    const s = answerSchema(['a', 'b'], ['wardrobe', 'desk']);
    expect(s.properties.picks.items.properties.id.enum).toEqual(['a', 'b']);
    expect(s.properties.wants.items.enum).toEqual(['wardrobe', 'desk']);
  });
});

describe('checkAnswer', () => {
  const ids = new Set(['a', 'b', 'c', 'd']);
  it('keeps known ids once each, at most three', () => {
    const out = checkAnswer({ reply: 'Here you go', picks: [{ id: 'a', why: '1' }, { id: 'zz', why: 'made up' }, { id: 'a', why: 'again' }, { id: 'b', why: '2' }, { id: 'c', why: '3' }, { id: 'd', why: '4' }], budgetRM: 300 }, ids);
    expect(out.picks.map((p) => p.id)).toEqual(['a', 'b', 'c']);
    expect(out.budgetRM).toBe(300);
  });

  it('allows no picks (a question back, or nothing suitable)', () => {
    expect(checkAnswer({ reply: 'What kind of furniture?', picks: [], budgetRM: null, wants: [] }, ids)).toEqual({ reply: 'What kind of furniture?', picks: [], budgetRM: null, wants: [] });
  });

  it('keeps only furniture types that are in the table', () => {
    expect(checkAnswer({ reply: 'ok', picks: [], budgetRM: null, wants: ['desk', 'spaceship', 'desk'] }, ids, new Set(['desk', 'sofa'])).wants).toEqual(['desk']);
  });

  it('refuses an empty answer and ignores a nonsense budget', () => {
    expect(() => checkAnswer({ reply: '', picks: [] }, ids)).toThrow(HttpError);
    expect(checkAnswer({ reply: 'ok', picks: [], budgetRM: -1 }, ids).budgetRM).toBeNull();
  });
});

describe('breaches', () => {
  const rows = parseChatInput(body({ listings: [listing('a'), listing('b', { priceRM: 399 }), listing('c', { kind: 'desk' }), listing('d', { priceRM: null })] })).listings;
  const byId = new Map(rows.map((l) => [l.id, l]));
  const picks = ['a', 'b', 'c', 'd'].map((id) => ({ id, why: '' }));
  it('finds picks over the budget or of another type, from the listing numbers', () => {
    expect(breaches({ reply: '', picks, budgetRM: 300, wants: ['wardrobe'] }, byId)).toEqual([
      { id: 'b', reason: 'its price RM is 399, over their budget of RM 300' },
      { id: 'c', reason: 'it is a desk, and they asked for wardrobe' },
    ]);
  });
  it('finds a pick the room check says has no clear spot', () => {
    const rows2 = parseChatInput(body({ listings: [listing('a', { fit: 'no' }), listing('b', { fit: 'close' })] })).listings;
    expect(breaches({ reply: '', picks: [{ id: 'a', why: '' }, { id: 'b', why: '' }], budgetRM: null, wants: [] }, new Map(rows2.map((l) => [l.id, l]))).map((x) => x.id)).toEqual(['a']);
  });
  it('finds nothing when the person set no budget and no type', () => {
    expect(breaches({ reply: '', picks, budgetRM: null, wants: [] }, byId)).toEqual([]);
  });
});

describe('ChatCore', () => {
  it('says Gemini is not set up when there is no key', async () => {
    const c = new ChatCore({});
    expect(c.ready).toBe(false);
    await expect(c.chat(body())).rejects.toMatchObject({ status: 503, code: 'off' });
  });
});

// A fake Gemini: the model list, then one queued reply per generateContent call.
const answer = (o: unknown) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] }), { status: 200 });
const status = (n: number) => new Response('x', { status: n });
function fakeGemini(replies: (() => Response)[]) {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.includes('/models?')) return new Response(JSON.stringify({ models: ['gemini-flash-lite-latest', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-latest'].map((n) => ({ name: `models/${n}`, supportedGenerationMethods: ['generateContent'] })) }));
    calls.push(url.replace(/^.*models\/|:generateContent$/g, ''));
    const next = replies.shift();
    return next ? next() : status(500);
  });
  return calls;
}
function spyCache(hit: unknown = null) {
  const saved: unknown[] = [];
  const cache: AnswerCache = { get: async () => (hit ? { raw: hit, provider: 'Gemini', model: 'm' } : null), set: async (_k, v) => { saved.push(v); } };
  return { cache, saved };
}
// Two wardrobes: "b" is over a RM300 budget.
const budgetBody = () => body({ listings: [listing('a'), listing('b', { priceRM: 399 })] });

describe('ChatCore with a fake Gemini', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('sends a pick over the budget back once and keeps the corrected answer', async () => {
    const calls = fakeGemini([
      () => answer({ reply: 'Here', picks: [{ id: 'b', why: '' }, { id: 'a', why: '' }], budgetRM: 300, wants: ['wardrobe'] }),
      () => answer({ reply: 'Here', picks: [{ id: 'a', why: '' }], budgetRM: 300, wants: ['wardrobe'] }),
    ]);
    const { cache, saved } = spyCache();
    const out = await new ChatCore({ GEMINI_API_KEY: 'k' }, cache).chat(budgetBody());
    expect(out.picks.map((p) => p.id)).toEqual(['a']);
    expect(out.corrected).toEqual(['b: its price RM is 399, over their budget of RM 300']);
    expect(calls).toHaveLength(2);
    expect(saved).toHaveLength(1);
  });

  it('keeps the first answer when the correction fails (even out of quota), drops the breach, and saves nothing', async () => {
    fakeGemini([
      () => answer({ reply: 'Here', picks: [{ id: 'b', why: '' }, { id: 'a', why: '' }], budgetRM: 300, wants: [] }),
      () => status(429),
    ]);
    const { cache, saved } = spyCache();
    const out = await new ChatCore({ GEMINI_API_KEY: 'k' }, cache).chat(budgetBody());
    expect(out.picks.map((p) => p.id)).toEqual(['a']);
    expect(saved).toHaveLength(0);
  });

  it('says the quota is used up when every model answers 429', async () => {
    fakeGemini([() => status(429), () => status(429), () => status(429), () => status(429)]);
    await expect(new ChatCore({ GEMINI_API_KEY: 'k' }).chat(body())).rejects.toMatchObject({ status: 429, code: 'quota' });
  });

  it(`never makes more than ${MAX_CALLS} Gemini calls for one question`, async () => {
    const calls = fakeGemini(Array.from({ length: 20 }, () => () => status(503)));
    await expect(new ChatCore({ GEMINI_API_KEY: 'k' }).chat(body())).rejects.toMatchObject({ status: 502, code: 'retry' });
    expect(calls.length).toBe(MAX_CALLS);
  });

  it('tries the next model after an empty answer', async () => {
    const calls = fakeGemini([
      () => new Response(JSON.stringify({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [] } }] })),
      () => answer({ reply: 'Here', picks: [{ id: 'a', why: '' }], budgetRM: null, wants: [] }),
    ]);
    const out = await new ChatCore({ GEMINI_API_KEY: 'k' }).chat(body());
    expect(out.picks.map((p) => p.id)).toEqual(['a']);
    expect(calls).toEqual(['gemini-flash-lite-latest', 'gemini-3.5-flash-lite']);
  });

  it('stops at a blocked question and asks to put it differently', async () => {
    const calls = fakeGemini([() => new Response(JSON.stringify({ promptFeedback: { blockReason: 'SAFETY' } }))]);
    await expect(new ChatCore({ GEMINI_API_KEY: 'k' }).chat(body())).rejects.toMatchObject({ status: 422, code: 'rephrase' });
    expect(calls).toHaveLength(1);
  });

  it('reuses a saved answer, unless asked fresh', async () => {
    const saved = { reply: 'saved', picks: [], budgetRM: null, wants: [], model: 'm' };
    const calls = fakeGemini([() => answer({ reply: 'new', picks: [], budgetRM: null, wants: [] })]);
    const core = new ChatCore({ GEMINI_API_KEY: 'k' }, spyCache(saved).cache);
    expect((await core.chat(body())).reply).toBe('saved');
    expect(calls).toHaveLength(0);
    expect((await core.chat({ ...body(), fresh: true })).reply).toBe('new');
  });
});
