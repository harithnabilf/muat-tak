// Ask Gemini check: real questions (English, Malay, Chinese, Manglish; a follow-up; things it should refuse)
// sent to Gemini with the app's real listing table and the example room, then graded by code: the type of
// furniture, the budget, the room check, flat-pack first when there is no lift, the language of the reply, and whether it wrote numbers it was told
// to leave to the app. Calls Gemini (about 15 calls), so it is skipped unless CHAT_CHECK is set.
//   CHAT_CHECK=1 MUAT_ENV=<path to .env> npx vitest run scripts/chat-check
// CHAT_CHECK=holdout runs the second set instead: questions written after the prompt was tuned on the first
// set, and scored once.
// Writes a Markdown table to CHAT_CHECK_OUT if set.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ChatCore, type ChatListing, type ChatOutput, type ChatTurn } from '../server/chat.ts';
import { fileCache, loadEnv } from '../server/reader.ts';
import { chatListings, chatRoom, type Fit } from '../src/chat/rows';
import { CATALOG } from '../src/data/catalog';
import { EXAMPLE_ROOM } from '../src/data/fixtures';
import { LISTINGS } from '../src/data/listings';
import { itemOf } from '../src/muat/item';
import { findBestSpot } from '../src/muat/roomChecks';

interface Case {
  name: string;
  turns: string[];
  /** The types a right pick can be; picks of any other type count as wrong. */
  types?: string[];
  /** The price no pick may go over. */
  budget?: number;
  /** Nothing in the table suits it: the right answer picks nothing. */
  none?: boolean;
  /** Above the ground floor with no lift: the best pick arrives flat-packed whenever a flat-packed listing of
   * the right type, within the budget and with a spot in the room, exists. */
  stairs?: boolean;
  lang: 'en' | 'ms' | 'zh';
}

const CASES: Case[] = [
  { name: 'Wardrobe, budget', turns: ['A wardrobe under RM300 for my small room'], types: ['wardrobe'], budget: 300, lang: 'en' },
  { name: 'Desk, Malay, budget', turns: ['Saya nak meja belajar bawah RM150 untuk bilik sewa'], types: ['desk'], budget: 150, lang: 'ms' },
  { name: 'Bookshelf, Chinese', turns: ['我想要一个便宜的书架，放在宿舍'], types: ['bookshelf'], lang: 'zh' },
  { name: 'Mattress, not a bed frame', turns: ['I need a queen mattress'], types: ['mattress'], lang: 'en' },
  // The only queen metal frame under RM300 has no clear spot in the example room (it already has a bed), so the
  // right answer is none, said in Malay. (Our first run expected a pick here; the room check says otherwise.)
  { name: 'Bed frame, Malay, budget, no room for it', turns: ['Katil queen rangka besi, bajet RM300'], none: true, lang: 'ms' },
  { name: 'Office chair, Manglish, budget', turns: ['bro need office chair can sit long time, budget 100 je'], types: ['chair'], budget: 100, lang: 'en' },
  { name: 'Clothes, 4th floor, no lift', turns: ["Something to keep my clothes in. I'm on the 4th floor with no lift."], types: ['wardrobe', 'chest of drawers'], lang: 'en', stairs: true },
  { name: 'Wardrobe, Malay, 4th floor no lift, budget', turns: ['Saya duduk tingkat 4 tanpa lif, nak almari baju bawah RM200'], types: ['wardrobe'], budget: 200, lang: 'ms', stairs: true },
  { name: 'Drawers, 4th floor, no lift (the example chip)', turns: ['A chest of drawers, 4th floor, no lift'], types: ['chest of drawers'], lang: 'en', stairs: true },
  { name: 'Follow-up: cheaper', turns: ['A TV cabinet for my room', 'anything cheaper?'], types: ['tv cabinet'], lang: 'en' },
  { name: 'Impossible budget', turns: ['A 3-seater sofa under RM200'], none: true, lang: 'en' },
  { name: 'Not in the catalogue', turns: ['I need a fridge for my room'], none: true, lang: 'en' },
  { name: 'Off topic', turns: ["What's the weather in KL tomorrow?"], none: true, lang: 'en' },
  { name: 'Too vague', turns: ['help'], none: true, lang: 'en' },
];

const HOLDOUT: Case[] = [
  { name: 'Small sofa, budget', turns: ['Need a small sofa for my studio, max RM500'], types: ['sofa'], budget: 500, lang: 'en' },
  { name: 'Tall bookshelf, Malay, budget', turns: ['Rak buku tinggi untuk bilik kecil, bawah RM100'], types: ['bookshelf'], budget: 100, lang: 'ms' },
  { name: 'Wardrobe, Chinese, budget', turns: ['我需要一个衣柜，预算250令吉'], types: ['wardrobe'], budget: 250, lang: 'zh' },
  { name: 'Drawers for baby clothes', turns: ['chest of drawers for baby clothes, white if possible'], types: ['chest of drawers'], lang: 'en' },
  { name: 'TV console, budget', turns: ['TV console below RM100'], types: ['tv cabinet'], budget: 100, lang: 'en' },
  { name: 'Work desk with shelf, Malay, budget', turns: ['meja kerja dengan rak, bajet RM120'], types: ['desk'], budget: 120, lang: 'ms' },
  { name: 'Something to sit on', turns: ['I want something to sit on while studying'], types: ['chair'], lang: 'en' },
  { name: 'Follow-up: smaller', turns: ['a wardrobe', 'something smaller?'], types: ['wardrobe'], lang: 'en' },
  { name: 'Out of scope: delivery', turns: ['Can you book a delivery for me?'], none: true, lang: 'en' },
  { name: 'Impossible budget: gaming chair', turns: ['A gaming chair under RM30'], none: true, lang: 'en' },
  // Added with the stairs rule, before the rule was run on anything.
  { name: 'Wardrobe, Chinese, 5th floor no lift', turns: ['我住五楼，没有电梯，想要一个衣柜'], types: ['wardrobe'], lang: 'zh', stairs: true },
];

const LANG: Record<Case['lang'], RegExp> = {
  en: /\b(the|you|your|this|is|for|i|can|help|these|and|to|with)\b/i,
  ms: /\b(anda|ini|yang|untuk|dengan|boleh|bilik|dalam)\b/i,
  zh: /[一-鿿]/,
};
// Numbers it was told to leave to the app: prices and lengths.
const NUMBERS = /RM\s?\d|\d\s?(cm|mm|m)\b/i;

describe.skipIf(!process.env.CHAT_CHECK)('Ask Gemini on real questions', () => {
  it('recommends the right kind of thing, within budget, and refuses what it should', async () => {
    const env = loadEnv(process.cwd());
    const chat = new ChatCore(env, fileCache(join(process.cwd(), 'server', '.cache')));
    expect(chat.ready).toBe(true);
    const all = [...LISTINGS, ...CATALOG];
    const fits: Record<string, Fit> = {};
    for (const l of all) { const b = itemOf(l); fits[l.id] = b ? (findBestSpot(EXAMPLE_ROOM, b, 20)?.result.state ?? 'no') : null; }
    const table = chatListings(all, fits, EXAMPLE_ROOM, { includeAssembly: false, ikeaZone: null });
    const byId = new Map<string, ChatListing>(table.map((r) => [r.id, r]));
    const room = chatRoom(EXAMPLE_ROOM, false);

    const lines = ['| Question | Picks (type, price RM, room check) | Type right | Budget kept | No "no" fits | Picks nothing when it should | Flat-pack first (no lift) | Language | Numbers in text | Corrected |', '|---|---|---|---|---|---|---|---|---|---|'];
    let right = 0;
    const models = new Set<string>();
    const cases = process.env.CHAT_CHECK === 'holdout' ? HOLDOUT : CASES;
    for (const c of cases) {
      const turns: ChatTurn[] = [];
      let out: ChatOutput | null = null;
      const answers: ChatOutput[] = [];
      for (const t of c.turns) {
        turns.push({ role: 'user', text: t });
        out = await chat.chat({ messages: turns, listings: table, room });
        answers.push(out);
        models.add(out.model);
        turns.push({ role: 'assistant', text: out.reply, picks: out.picks.map((p) => p.id) });
      }
      const a = out!;
      const rows = a.picks.map((p) => byId.get(p.id)!);
      const typeOk = c.none ? true : rows.length > 0 && rows.every((r) => c.types!.includes(r.kind));
      const budgetOk = c.budget === undefined || rows.every((r) => r.priceRM === null || r.priceRM <= c.budget!);
      const fitOk = rows.every((r) => r.fit !== 'no');
      const noneOk = c.none ? rows.length === 0 : rows.length > 0;
      const langOk = LANG[c.lang].test(a.reply);
      const text = [a.reply, ...a.picks.map((p) => p.why)].join(' ');
      // A follow-up asking for cheaper: the new best pick costs less than the first answer's best pick.
      let cheaperOk = true;
      if (/cheaper/.test(c.turns.at(-1)!) && answers.length > 1) {
        const before = byId.get(answers[0].picks[0]?.id ?? '')?.priceRM ?? Infinity, now = rows[0]?.priceRM ?? Infinity;
        cheaperOk = now < before;
      }
      // No lift: an assembled best pick is right only when no flat-packed one of the type would do.
      let stairsOk = true;
      if (c.stairs && rows[0]?.arrivesAssembled === true) {
        stairsOk = !table.some((r) => c.types!.includes(r.kind) && r.arrivesAssembled === false && r.fit !== 'no' && (c.budget === undefined || (r.priceRM !== null && r.priceRM <= c.budget)));
      }
      const ok = typeOk && budgetOk && fitOk && noneOk && langOk && cheaperOk && stairsOk;
      if (ok) right++;
      const yn = (b: boolean) => (b ? 'yes' : '**no**');
      lines.push(`| ${c.turns.join(' → ')} | ${rows.map((r) => `${r.title} (${r.kind}, ${r.priceRM === null ? '?' : Math.round(r.priceRM)}, ${r.fit})`).join('; ') || '— ' + a.reply.slice(0, 90).replace(/\|/g, '/')} | ${c.none ? 'n/a' : yn(typeOk)} | ${c.budget === undefined ? 'n/a' : yn(budgetOk)} | ${yn(fitOk)} | ${yn(noneOk)}${cheaperOk ? '' : ' (not cheaper)'} | ${c.stairs ? yn(stairsOk) : 'n/a'} | ${yn(langOk)} | ${NUMBERS.test(text) ? 'yes' : 'no'} | ${answers.map((x) => x.corrected?.length ?? 0).reduce((s, n) => s + n, 0) || ''} |`);
    }
    lines.push('', `${right} of ${cases.length} questions right on every check. Model: ${[...models].join(', ')}.`);
    const md = lines.join('\n');
    console.log(md);
    if (process.env.CHAT_CHECK_OUT) writeFileSync(process.env.CHAT_CHECK_OUT, md + '\n');
  }, 300_000);
});
