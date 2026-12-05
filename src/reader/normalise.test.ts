import { describe, expect, it } from 'vitest';
import { normalise, partSizeNear, toCm, unitOf } from './normalise';

const meta = { provider: 'Test', model: 'm', when: '5 Dec 2026', how: 'screenshot' as const };

describe('listing reader normaliser', () => {
  it('converts units to cm', () => {
    expect(toCm(1800, 'mm')).toBe(180);
    expect(toCm(1.8, 'm')).toBe(180);
    expect(toCm(70, 'in')).toBe(177.8);
    expect(unitOf(null, '长 180厘米')).toBe('cm');
    expect(unitOf(null, '1800mm')).toBe('mm');
    expect(unitOf('CM', null)).toBe('cm');
    expect(unitOf(null, 'size 180 x 90')).toBeNull();
  });

  it('reads a Taobao sofa that ships assembled, in yuan, with the item as the box', () => {
    const { listing, problems } = normalise({
      platform: 'taobao', titleOriginal: '小户型布艺沙发', titleEn: 'Fabric sofa', kind: 'sofa',
      price: { value: 1299, currency: 'CNY', quote: '¥1299' },
      assembled: { width: 1800, depth: 850, height: 820, unit: 'mm', quote: '1800*850*820mm' },
      shipsAssembled: true, shipsAssembledQuote: '整装发货', boxes: [],
      missing: [{ field: 'Upstairs fee', askSellerOriginal: '请问送货上楼要加钱吗？', askSellerEn: 'Is there a charge to carry it upstairs?' }],
    }, meta);
    expect(problems).toEqual([]);
    expect(listing.currency).toBe('CNY');
    expect(listing.fxRate?.rate).toBeGreaterThan(0);
    expect([listing.assembled.l.value, listing.assembled.w.value, listing.assembled.h.value]).toEqual([180, 85, 82]);
    expect(listing.boxes).toHaveLength(1);
    expect(listing.boxes[0].l.value).toBe(180);
    expect(listing.boxes[0].l.source).toMatch(/Ships assembled/);
    expect(listing.assembled.l.source).toMatch(/1800\*850\*820mm/);
    expect(listing.missing[0].askSeller.original).toMatch(/送货上楼/);
    expect(listing.mayStandOnEnd.status).toBe('unknown');
  });

  it('drops implausible or unit-less numbers instead of showing them', () => {
    const { listing, problems } = normalise({
      price: { value: 349, currency: 'MYR' },
      assembled: { width: 121, depth: 78, height: 6800, unit: 'cm' },
      boxes: [{ label: 'Box', length: 118, width: 66, height: 21, unit: null, weightKg: 20.15, count: 1, quote: '118 x 66 x 21' }],
    }, meta);
    expect(listing.assembled.h.value).toBeNull();
    expect(listing.boxes[0].l.value).toBeNull();
    expect(listing.boxes[0].kg.value).toBe(20.15);
    expect(problems.join(' ')).toMatch(/not plausible/);
    expect(problems.join(' ')).toMatch(/no unit/);
  });

  it('keeps an unknown box when no package size is given, so the seller is asked', () => {
    const { listing } = normalise({ titleEn: 'Wardrobe', kind: 'wardrobe', boxes: [] }, meta);
    expect(listing.boxes).toHaveLength(1);
    expect(listing.boxes[0].l.status).toBe('unknown');
    expect(listing.price.status).toBe('unknown');
  });

  it('refuses currencies it cannot convert and survives junk input', () => {
    const { listing, problems } = normalise({ price: { value: 99, currency: 'USD' } }, meta);
    expect(listing.price.value).toBeNull();
    expect(problems[0]).toMatch(/USD/);
    expect(() => normalise('nonsense', meta)).not.toThrow();
    expect(() => normalise({ boxes: [null, 5, 'x'], assembled: [] }, meta)).not.toThrow();
  });
});

describe('seller question fields', () => {
  it('turns JSON keys into words and drops duplicates', () => {
    const { listing } = normalise({ missing: [
      { field: 'shippingFee', askSellerOriginal: 'Berapa caj penghantaran?', askSellerEn: 'How much is delivery?' },
      { field: 'boxes', askSellerOriginal: 'Saiz kotak?', askSellerEn: 'Box size?' },
      { field: 'box', askSellerOriginal: 'Saiz kotak?', askSellerEn: 'Box size?' },
      { field: 'Overall height', askSellerOriginal: 'Tinggi?', askSellerEn: 'Height?' },
    ] }, { provider: 'T', model: 'm', when: 'd', how: 'screenshot' });
    expect(listing.missing.map((m) => m.field)).toEqual(['Delivery fee', 'Shipping box size', 'Overall height']);
  });
});

describe('ships assembled', () => {
  it('is only used with a quote', () => {
    const m = { provider: 'T', model: 'm', when: 'd', how: 'screenshot' as const };
    expect(normalise({ shipsAssembled: false, shipsAssembledQuote: null }, m).listing.shipsAssembled.value).toBeNull();
    expect(normalise({ shipsAssembled: false, shipsAssembledQuote: null }, m).problems[0]).toMatch(/doesn't say clearly/);
    expect(normalise({ shipsAssembled: true, shipsAssembledQuote: '整装发货' }, m).listing.shipsAssembled.value).toBe(true);
  });
});

describe('part sizes', () => {
  const glostad = 'Width 121 cm\nDepth 78 cm\nHeight backrest 68 cm';
  it('spots a part size next to the number', () => {
    expect(partSizeNear(glostad, 68)).toBe(true);
    expect(partSizeNear(glostad, 121)).toBe(false);
    expect(partSizeNear('Width 177 cm\n    *   Depth 88 cm\n    *   Height 66 cm', 66)).toBe(false);
    expect(partSizeNear('座高45cm，长180cm', 45)).toBe(true);
    expect(partSizeNear('座高45cm，长180cm', 180)).toBe(false);
    expect(partSizeNear('Seat depth 61 cm\n Width 225 cm', 225)).toBe(false);
    expect(partSizeNear('Height 83 cm\n Seat height 46 cm', 83)).toBe(false);
  });
  it('drops a backrest height read as the overall height', () => {
    const { listing, problems } = normalise({ assembled: { width: 121, depth: 78, height: 68, unit: 'cm', quote: glostad } }, meta);
    expect([listing.assembled.l.value, listing.assembled.w.value, listing.assembled.h.value]).toEqual([121, 78, null]);
    expect(problems[0]).toMatch(/part's size/);
  });
});

