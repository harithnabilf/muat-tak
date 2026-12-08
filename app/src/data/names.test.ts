import { describe, expect, it } from 'vitest';
import { CATALOG } from './catalog';
import { LISTINGS } from './listings';
import { displayName, tidyName } from './names';

describe('display names', () => {
  it('shows every listing that comes with the app by a short, plain name', () => {
    for (const l of [...LISTINGS, ...CATALOG]) {
      const n = displayName(l);
      expect(n, l.id).not.toMatch(/[A-Z]{4,}/); // no shouting, IKEA aside (none of the names say it)
      expect(n, l.id).not.toMatch(/[(),[\]]/); // no notes in brackets, no ", grey" after a comma
      expect(n.length, l.id).toBeLessThanOrEqual(30);
    }
  });

  it('keeps the full titles as the data', () => {
    const klippan = LISTINGS.find((l) => l.id === 'ikea-klippan')!;
    expect(displayName(klippan)).toBe('Klippan 2-seat sofa');
    expect(klippan.titleEn).toBe('KLIPPAN 2-seat sofa');
    expect(displayName(CATALOG.find((l) => l.id === 'lazada-4303720655')!)).toBe('Naijia 3-seat sofa');
  });

  it('tidies a name typed in or read from a screenshot', () => {
    expect(tidyName('GLOSTAD 2-seat sofa (flat-pack)')).toBe('Glostad 2-seat sofa');
    expect(tidyName('IKEA BILLY bookcase')).toBe('IKEA Billy bookcase');
    expect(tidyName('F&F OSKAR TV cabinet')).toBe('F&F Oskar TV cabinet');
    expect(tidyName('(only a note)')).toBe('(only a note)');
  });
});
