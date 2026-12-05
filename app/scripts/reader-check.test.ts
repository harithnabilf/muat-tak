// Listing reader accuracy check against IKEA's published package sizes (the ground truth in
// src/data/listings.ts). Uses the same Reader and normaliser as the app. Calls the AI providers,
// so it is skipped unless READER_CHECK_DIR names a folder of inputs: ikea-<name>.md (page text)
// and/or ikea-<name>.png|jpg (screenshots). Writes the result to READER_CHECK_OUT if set.
//   READER_CHECK_DIR=../validation/reader-inputs npx vitest run scripts/reader-check
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LISTINGS } from '../src/data/listings';
import { normalise } from '../src/reader/normalise';
import { loadEnv, Reader } from '../server/reader.ts';

const DIR = process.env.READER_CHECK_DIR;
const close = (a: number | null, b: number | null, tol: number) => a !== null && b !== null && Math.abs(a - b) <= tol;
const sorted = (d: (number | null)[]) => [...d].sort((x, y) => (y ?? 0) - (x ?? 0));

describe.skipIf(!DIR)('listing reader accuracy on IKEA items', () => {
  it('reads package sizes and weights', async () => {
    const dir = resolve(DIR!);
    const reader = new Reader(loadEnv(process.cwd()), join(process.cwd(), 'server', '.cache'));
    const rows: string[] = [];
    let boxesRight = 0, boxesTested = 0, weightsRight = 0, assembledRight = 0, assembledTested = 0;
    for (const truth of LISTINGS.filter((l) => l.platform === 'ikea')) {
      const name = truth.id.replace(/^ikea-/, '');
      for (const f of readdirSync(dir).filter((f) => f.startsWith(`ikea-${name}.`))) {
        const isImg = /\.(png|jpe?g|webp)$/i.test(f);
        const data = readFileSync(join(dir, f));
        const out = await reader.read(isImg
          ? { images: [`data:image/${f.endsWith('png') ? 'png' : 'jpeg'};base64,${data.toString('base64')}`] }
          : { text: data.toString('utf8') });
        const { listing } = normalise(out.raw, { provider: out.provider, model: out.model, when: 'check', how: isImg ? 'screenshot' : 'pasted text' });
        // Compare boxes as a multiset of sorted size triples (expanded by count).
        const want = truth.boxes.flatMap((b) => Array.from({ length: b.count }, () => ({ d: sorted([b.l.value, b.w.value, b.h.value]), kg: b.kg.value })));
        const got = listing.boxes.flatMap((b) => Array.from({ length: b.count }, () => ({ d: sorted([b.l.value, b.w.value, b.h.value]), kg: b.kg.value })));
        let right = 0, wRight = 0;
        const pool = [...got];
        for (const w of want) {
          const i = pool.findIndex((g) => g.d.every((v, k) => close(v, w.d[k], 0.5)));
          if (i >= 0) { right++; if (close(pool[i].kg, w.kg, 0.05)) wRight++; pool.splice(i, 1); }
        }
        boxesRight += right; boxesTested += want.length; weightsRight += wRight;
        const aw = [truth.assembled.l.value, truth.assembled.w.value, truth.assembled.h.value];
        const ag = [listing.assembled.l.value, listing.assembled.w.value, listing.assembled.h.value];
        let aRight = 0, aTested = 0;
        // A size the page does not state must stay unknown: a read value there counts as wrong.
        aw.forEach((v, k) => { aTested++; if (v === null ? ag[k] === null : close(ag[k], v, 0.5)) aRight++; });
        assembledRight += aRight; assembledTested += aTested;
        rows.push(`| ${truth.titleEn} | ${isImg ? 'screenshot' : 'page text'} | ${out.provider} ${out.model} | ${right}/${want.length} | ${wRight}/${want.length} | ${aRight}/${aTested} | ${pool.length} |`);
      }
    }
    const report = [
      `Listing reader accuracy, IKEA Malaysia items, ground truth = IKEA's published package data (read 5 Dec 2026).`,
      '',
      '| Item | Input | Model | Box sizes right | Box weights right | Assembled sizes right | Extra boxes read |',
      '|---|---|---|---|---|---|---|',
      ...rows,
      '',
      `Total: box sizes ${boxesRight}/${boxesTested}, box weights ${weightsRight}/${boxesTested}, assembled sizes ${assembledRight}/${assembledTested}. Sizes count as right within 0.5 cm, weights within 0.05 kg. Where the page gives no overall size, only \`unknown\` counts as right.`,
    ].join('\n');
    if (process.env.READER_CHECK_OUT) writeFileSync(process.env.READER_CHECK_OUT, report + '\n');
    expect(existsSync(dir)).toBe(true);
    expect(boxesTested).toBeGreaterThan(0);
  }, 600000);
});
