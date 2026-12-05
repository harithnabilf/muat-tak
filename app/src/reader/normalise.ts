// Turns the listing reader's raw JSON (from any model, so trust nothing) into a Listing.
// Units are converted to cm; implausible values are dropped to "unknown" with a reason instead of
// being shown; every read value keeps the quote it came from so the person can check it.
import { BNM_CNY } from '../berbaloi/cost';
import type { Listing, ListingBox, Platform, Sourced } from '../data/types';

export interface ReadMeta {
  provider: string;
  model: string;
  /** e.g. "5 Dec 2026" */
  when: string;
  how: 'screenshot' | 'pasted text';
  url?: string;
}

export interface Normalised {
  listing: Listing;
  /** Values the reader gave that were rejected or need a look, in plain words. */
  problems: string[];
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const str = (v: unknown, max = 300): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const num = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') { const n = Number(v.replace(/,/g, '').trim()); return Number.isFinite(n) && v.trim() !== '' ? n : null; }
  return null;
};

export type Unit = 'mm' | 'cm' | 'm' | 'in';
const FACTOR: Record<Unit, number> = { mm: 0.1, cm: 1, m: 100, in: 2.54 };

/** The unit the reader named, or failing that one written in the quote. Null when neither says. */
export function unitOf(unit: unknown, quote: string | null): Unit | null {
  const u = typeof unit === 'string' ? unit.trim().toLowerCase() : '';
  if (u in FACTOR) return u as Unit;
  const q = (quote ?? '').toLowerCase();
  if (/mm|毫米/.test(q)) return 'mm';
  if (/cm|厘米|公分/.test(q)) return 'cm';
  if (/\d\s*(m|米)(?![a-z])/.test(q)) return 'm';
  if (/inch|\d\s*(in|")(?![a-z])/.test(q)) return 'in';
  return null;
}

export const toCm = (v: number, unit: Unit) => Math.round(v * FACTOR[unit] * 10) / 10;

// Words that mark a part's size rather than the whole item's (English, Malay, Chinese).
const PART = /(back\s*rest|seat|arm\s*rest|\barms?\b|headboard|\blegs?\b|shelf|drawer|cushion|mattress|tempat duduk|sandaran|靠背|座|扶手|床头|抽屉|坐垫)/i;

/** True when the text right before the number in the quote names a part (e.g. "Height backrest 68 cm"). */
export function partSizeNear(quote: string | null, value: number): boolean {
  if (!quote) return false;
  const re = new RegExp(`(^|[^0-9.])${String(value).replace('.', '[.]')}(?![0-9])`, 'g');
  for (let m = re.exec(quote); m; m = re.exec(quote)) {
    const before = quote.slice(0, m.index + 1).split(/\n|[;,，；|]/).pop() ?? '';
    if (PART.test(before)) return true;
  }
  return false;
}

const PLAUSIBLE = {
  assembled: [10, 400] as const,
  box: [3, 300] as const,
  kg: [0.2, 250] as const,
  price: [1, 200000] as const,
  fee: [0, 10000] as const,
};

export function normalise(raw: unknown, meta: ReadMeta, id = `read-${Date.now().toString(36)}`): Normalised {
  const r = obj(raw);
  const problems: string[] = [];
  const src = (quote: string | null) => `Read by ${meta.provider} (${meta.model}) from your ${meta.how}, ${meta.when}${quote ? `: "${quote}"` : ''}. Check it.`;
  const unknown = <T,>(why: string): Sourced<T> => ({ value: null, status: 'unknown', source: why });

  const length = (value: unknown, unit: Unit | null, quote: string | null, range: readonly [number, number], what: string): Sourced<number> => {
    const v = num(value);
    if (v === null) return unknown('Not stated in the listing');
    if (!unit) { problems.push(`${what}: read ${v} with no unit, so it was not used.`); return unknown(`Read ${v} with no unit`); }
    const cm = toCm(v, unit);
    if (cm < range[0] || cm > range[1]) { problems.push(`${what}: read ${v} ${unit} (${cm} cm), which is not plausible, so it was not used.`); return unknown(`Read ${v} ${unit}, not plausible`); }
    return { value: cm, status: 'stated', source: src(quote) };
  };
  const amount = (value: unknown, quote: string | null, range: readonly [number, number], what: string): Sourced<number> => {
    const v = num(value);
    if (v === null) return unknown('Not stated in the listing');
    if (v < range[0] || v > range[1]) { problems.push(`${what}: read ${v}, which is not plausible, so it was not used.`); return unknown(`Read ${v}, not plausible`); }
    return { value: v, status: 'stated', source: src(quote) };
  };

  // Item.
  const platform: Platform = (['taobao', 'shopee', 'lazada', 'ikea', 'other'] as const).find((p) => p === r.platform) ?? 'other';
  const kind: Listing['kind'] = (['sofa', 'wardrobe', 'bookcase', 'desk', 'bed', 'other'] as const).find((k) => k === r.kind) ?? 'other';
  const titleOriginal = str(r.titleOriginal) ?? str(r.titleEn) ?? 'Listing read from a screenshot';
  const titleEn = str(r.titleEn, 80) ?? titleOriginal.slice(0, 80);

  // Price and currency.
  const p = obj(r.price);
  const pq = str(p.quote);
  let currency: Listing['currency'] = 'MYR';
  let price = amount(p.value, pq, PLAUSIBLE.price, 'Price');
  const cur = typeof p.currency === 'string' ? p.currency.toUpperCase() : null;
  if (cur === 'CNY' || cur === 'RMB') currency = 'CNY';
  else if (cur !== 'MYR' && price.value !== null) {
    problems.push(`Price: read ${price.value} ${cur ?? 'in an unnamed currency'}; only ringgit and yuan are converted, so it was not used.`);
    price = unknown(`Price in ${cur ?? 'an unnamed currency'}`);
  }

  // Assembled size.
  const a = obj(r.assembled);
  const aq = str(a.quote);
  const au = unitOf(a.unit, aq);
  // A part's size (backrest height, seat depth) is not the item's size: drop it rather than use it.
  const whole = (v: unknown, what: string): unknown => {
    const n = num(v);
    if (n !== null && partSizeNear(aq, n)) {
      const line = aq!.split(/\n/).find((x) => x.includes(String(n)))?.trim();
      problems.push(`${what}: read ${n} from "${line}", which is a part's size, not the whole item's, so it was not used.`);
      return null;
    }
    return v;
  };
  const assembled = {
    l: length(whole(a.width, 'Assembled width'), au, aq, PLAUSIBLE.assembled, 'Assembled width'),
    w: length(whole(a.depth, 'Assembled depth'), au, aq, PLAUSIBLE.assembled, 'Assembled depth'),
    h: length(whole(a.height, 'Assembled height'), au, aq, PLAUSIBLE.assembled, 'Assembled height'),
  };

  // Boxes.
  // Models tend to guess this one, so it is only used when they can quote the listing saying it.
  const saQuote = str(r.shipsAssembledQuote);
  const shipsAssembled: Sourced<boolean> = typeof r.shipsAssembled === 'boolean' && saQuote
    ? { value: r.shipsAssembled, status: 'stated', source: src(saQuote) }
    : unknown('The listing does not say');
  if (typeof r.shipsAssembled === 'boolean' && !saQuote) problems.push(`Whether it ships assembled: the reader said ${r.shipsAssembled ? 'yes' : 'no'} but could not quote the listing, so it was left as not stated.`);
  const boxes: ListingBox[] = [];
  for (const [i, b0] of (Array.isArray(r.boxes) ? r.boxes : []).slice(0, 12).entries()) {
    const b = obj(b0), q = str(b.quote), u = unitOf(b.unit, q);
    const name = str(b.label, 60) ?? `Box ${i + 1}`;
    const count = Math.max(1, Math.min(20, Math.round(num(b.count) ?? 1)));
    boxes.push({
      label: name,
      l: length(b.length, u, q, PLAUSIBLE.box, `${name} length`),
      w: length(b.width, u, q, PLAUSIBLE.box, `${name} width`),
      h: length(b.height, u, q, PLAUSIBLE.box, `${name} height`),
      kg: amount(b.weightKg, q, PLAUSIBLE.kg, `${name} weight`),
      count,
    });
  }
  if (!boxes.length && shipsAssembled.value === true) {
    // It arrives whole: the item is the box.
    const as = (s: Sourced<number>): Sourced<number> => (s.value === null ? s : { ...s, source: `Ships assembled, so the item is the box. ${s.source}` });
    boxes.push({ label: 'The item itself (ships assembled)', l: as(assembled.l), w: as(assembled.w), h: as(assembled.h), kg: unknown('Not stated in the listing'), count: 1 });
  }
  if (!boxes.length) {
    boxes.push({ label: 'Shipping box (size not stated)', l: unknown('Not stated'), w: unknown('Not stated'), h: unknown('Not stated'), kg: unknown('Not stated'), count: 1 });
  }

  // Fees.
  const fee = (k: string, what: string) => { const f = obj(r[k]); return amount(f.value, str(f.quote), PLAUSIBLE.fee, what); };

  // What to ask the seller, in the listing's language and in English.
  // Some models answer with JSON keys; show people words.
  const FIELD_WORDS: Record<string, string> = {
    boxes: 'Shipping box size', box: 'Shipping box size', boxsize: 'Shipping box size', box_size: 'Shipping box size', box_weight: 'Box weight', weightkg: 'Box weight',
    shippingfee: 'Delivery fee', deliveryfee: 'Delivery fee', upstairsfee: 'Fee to carry it upstairs', assemblyfee: 'Assembly fee',
    shipsassembled: 'Whether it ships assembled', 'assembled.width': 'Assembled width', 'assembled.depth': 'Assembled depth', 'assembled.height': 'Overall height',
    width: 'Assembled width', depth: 'Assembled depth', height: 'Overall height', price: 'Price',
  };
  const words = (f: string) => FIELD_WORDS[f.replace(/\s+/g, '').toLowerCase()] ?? (/^[a-z]+[A-Z_]/.test(f) ? f.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, (c) => c.toUpperCase()) : f);
  const missing: Listing['missing'] = [];
  for (const m0 of (Array.isArray(r.missing) ? r.missing : []).slice(0, 8)) {
    const m = obj(m0), field = str(m.field, 80), original = str(m.askSellerOriginal), en = str(m.askSellerEn);
    if (field && (original || en) && !missing.some((x) => x.field === words(field))) missing.push({ field: words(field), askSeller: { original: original ?? en!, en: en ?? original! } });
  }

  const listing: Listing = {
    id,
    platform,
    url: meta.url ?? '',
    titleOriginal,
    titleEn,
    kind,
    price,
    currency,
    ...(currency === 'CNY' ? { fxRate: BNM_CNY } : {}),
    assembled,
    shipsAssembled,
    boxes,
    shipping: fee('shippingFee', 'Delivery fee'),
    upstairsFee: fee('upstairsFee', 'Upstairs fee'),
    assemblyFee: fee('assemblyFee', 'Assembly fee'),
    mayStandOnEnd: unknown('The listing does not say'),
    missing,
    provenance: `Read by ${meta.provider} (${meta.model}) from your ${meta.how}, ${meta.when}. Every value needs checking against the listing.`,
  };
  return { listing, problems };
}
