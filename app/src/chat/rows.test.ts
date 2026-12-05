import { describe, expect, it } from 'vitest';
import { CATALOG } from '../data/catalog';
import { EXAMPLE_ROOM } from '../data/fixtures';
import { LISTINGS } from '../data/listings';
import { chatListings, chatRoom, fitWord, modelName, overBudget, typeOf } from './rows';

const all = [...LISTINGS, ...CATALOG];
const opt = { includeAssembly: false, ikeaZone: null };

describe('chatListings', () => {
  it('gives every listing a row with the numbers the app shows', () => {
    const rows = chatListings(all, {}, EXAMPLE_ROOM, opt);
    expect(rows).toHaveLength(all.length);
    for (const [i, r] of rows.entries()) {
      const l = all[i];
      expect(r.id).toBe(l.id);
      expect(r.size).toEqual([l.assembled.l.value, l.assembled.w.value, l.assembled.h.value]);
      if (l.currency === 'MYR') expect(r.priceRM).toBe(l.price.value);
      if (r.deliveredRM !== null && r.priceRM !== null) expect(r.deliveredRM).toBeGreaterThanOrEqual(r.priceRM);
    }
  });

  it('marks fits that have not been worked out as unknown, and missing sizes as such', () => {
    const id = all[0].id;
    expect(chatListings([all[0]], {}, EXAMPLE_ROOM, opt)[0].fit).toBe('unknown');
    expect(chatListings([all[0]], { [id]: null }, EXAMPLE_ROOM, opt)[0].fit).toBe('size unknown');
    expect(chatListings([all[0]], { [id]: 'close' }, EXAMPLE_ROOM, opt)[0].fit).toBe('close');
    expect(fitWord(undefined)).toBe('unknown');
  });
});

describe('typeOf', () => {
  it('keeps a mattress apart from a bed frame', () => {
    expect(typeOf(LISTINGS.find((l) => l.id === 'lazada-spinarez-mattress')!)).toBe('mattress');
    expect(new Set(CATALOG.filter((l) => l.kind === 'bed').map(typeOf))).toEqual(new Set(['mattress', 'bed frame']));
    expect(typeOf(LISTINGS.find((l) => l.id === 'ikea-billy')!)).toBe('bookshelf');
  });
});

describe('chatRoom', () => {
  it('says whose room it is and what is in it', () => {
    expect(chatRoom(EXAMPLE_ROOM, false)).toEqual({ whose: 'example', width: 300, depth: 340, ceiling: 270, floor: null, hasLift: null, furniture: ['Bed', 'Wardrobe'] });
  });
});

describe('overBudget', () => {
  const row = { id: 'x', kind: 'desk', title: 'Desk', priceRM: 180, deliveredRM: 215, subtotal: false, size: [120, 60, 75] as [number, number, number], fit: 'yes' as const, arrivesAssembled: null };
  it('is judged from the listing, by price first, then delivered', () => {
    expect(overBudget(row, null)).toBeNull();
    expect(overBudget(row, 250)).toBeNull();
    expect(overBudget(row, 200)).toBe('delivered');
    expect(overBudget(row, 150)).toBe('price');
    expect(overBudget({ ...row, priceRM: null, deliveredRM: null }, 100)).toBeNull();
  });
});

describe('modelName', () => {
  it('reads like a product name', () => {
    expect(modelName('gemini-flash-lite-latest')).toBe('Gemini Flash-Lite');
    expect(modelName('gemini-3.5-flash-lite')).toBe('Gemini 3.5 Flash-Lite');
    expect(modelName('gemini-flash-latest')).toBe('Gemini Flash');
  });
});
