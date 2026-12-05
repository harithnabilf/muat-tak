// Plan reader accuracy check against plans we drew from known rooms (tools/make-test-plans.py writes
// each PNG with a .truth.json). The AI's reading and the truth go through the same code the app uses
// (normalisePlan, seedFromReading, planToRoom), and the two rooms are compared in centimetres.
// Calls the AI providers, so it is skipped unless PLAN_CHECK_DIR names the folder of plans.
//   PLAN_CHECK_DIR=../validation/plan-inputs PLAN_CHECK_MODEL=gemini-flash-lite-latest PLAN_CHECK_OUT=../validation/plan-check-run.md npx vitest run scripts/plan-check
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { footprint } from '../src/muat/roomChecks';
import type { P } from '../src/photo/plane';
import { parseLength, planToRoom, type PlanRoom } from '../src/plan/planGeom';
import { normalisePlan, seedFromReading, type ReadRoom } from '../src/plan/planRead';
import { loadEnv, Reader } from '../server/reader.ts';

const DIR = process.env.PLAN_CHECK_DIR;

interface TruthRoom {
  name: string; acrossCm: number; downCm: number; corners: P[];
  doors: { a: P; b: P; hinge: 'a' | 'b'; swingsIn: boolean }[]; windows: { a: P; b: P }[];
  furniture: { kind: string; label: string; quad: P[] }[];
}

function toRoom(r: ReadRoom): { room: PlanRoom | null; problem: string; notes: string[] } {
  const s = seedFromReading(r);
  if (!s.door) return { room: null, problem: 'no door read', notes: s.notes };
  const res = planToRoom(s.corners, s.door, parseLength(s.doorText, s.unit), parseLength(s.sideText, s.unit), { doors: s.doors, windows: s.windows, furniture: s.furniture }, true);
  return res.ok ? { room: res.room, problem: '', notes: s.notes } : { room: null, problem: res.problem, notes: s.notes };
}

const bounds = (c: P[]) => ({ x0: Math.min(...c.map((p) => p[0])), y0: Math.min(...c.map((p) => p[1])), x1: Math.max(...c.map((p) => p[0])), y1: Math.max(...c.map((p) => p[1])) });
function iou(a: P[], b: P[]): number {
  const A = bounds(a), B = bounds(b);
  const ix = Math.max(0, Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0)), iy = Math.max(0, Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0));
  const u = (A.x1 - A.x0) * (A.y1 - A.y0) + (B.x1 - B.x0) * (B.y1 - B.y0) - ix * iy;
  return u > 0 ? (ix * iy) / u : 0;
}
const r1 = (n: number) => Math.round(n * 10) / 10;

describe.skipIf(!DIR)('plan reader accuracy on plans drawn from known rooms', () => {
  it('reads walls, doors, windows and furniture', async () => {
    const dir = resolve(DIR!);
    // PLAN_CHECK_MODEL scores one model on its own, with its own answer cache.
    const only = process.env.PLAN_CHECK_MODEL;
    const reader = new Reader({ ...loadEnv(process.cwd()), ...(only ? { READER_MODEL: only } : {}) }, join(process.cwd(), 'server', only ? `.cache-${only}` : '.cache'), (m) => console.log(m));
    const rows: string[] = [], detail: string[] = [];
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.png')).sort()) {
      const truth = JSON.parse(readFileSync(join(dir, f.replace(/\.png$/, '.truth.json')), 'utf8')) as { image: { w: number; h: number }; rooms: TruthRoom[] };
      const t0 = Date.now();
      const out = await reader.readPlan(`data:image/png;base64,${readFileSync(join(dir, f)).toString('base64')}`);
      const secs = out.cached ? 'cached' : `${Math.round((Date.now() - t0) / 1000)} s`;
      const reading = normalisePlan(out.raw, truth.image);
      detail.push(`### ${f} (${out.provider} ${out.model}, ${secs})`, '', reading.problem ?? `Rooms read: ${reading.rooms.map((r) => r.name).join(', ')}. Notes: ${reading.notes.join(' | ') || 'none'}`, '');
      for (const tr of truth.rooms) {
        const want = toRoom({
          name: tr.name, rectangle: true, corners: tr.corners,
          across: { text: String(tr.acrossCm), unit: 'cm', cm: tr.acrossCm, from: 'dimension line' }, down: { text: String(tr.downCm), unit: 'cm', cm: tr.downCm, from: 'dimension line' },
          doors: tr.doors.map((d) => ({ ...d })), windows: tr.windows,
          furniture: tr.furniture.map((x) => ({ kind: 'other', label: x.label, quad: x.quad })),
        }).room!;
        const best = reading.rooms.map((r) => ({ r, s: iou(r.corners, tr.corners) })).sort((a, b) => b.s - a.s)[0];
        const name = `${f.replace('.png', '')}: ${tr.name}`;
        if (!best || best.s < 0.3) { rows.push(`| ${name} | not found | | | | | |`); continue; }
        const got = toRoom(best.r);
        if (!got.room) { rows.push(`| ${name} | ${got.problem} | | | | | |`); detail.push(`- ${tr.name}: ${got.problem}. ${got.notes.join(' ')}`); continue; }
        const g = got.room;
        const walls = `${r1(g.width)} × ${r1(g.depth)} (true ${r1(want.width)} × ${r1(want.depth)})`;
        // Doors and windows: match by wall, then nearest offset.
        const openErr = (ws: PlanRoom['windows'], gs: PlanRoom['windows']) => {
          const errs: number[] = []; let found = 0;
          for (const w of ws) {
            const m = gs.filter((x) => x.wall === w.wall).sort((a, b) => Math.abs(a.offset - w.offset) - Math.abs(b.offset - w.offset))[0];
            if (!m || Math.abs(m.offset - w.offset) > 60) continue;
            found++; errs.push(Math.abs(m.offset - w.offset), Math.abs(m.width - w.width));
          }
          return `${found}/${ws.length}${errs.length ? `, worst ${r1(Math.max(...errs))} cm` : ''}${gs.length > found ? `, ${gs.length - found} extra` : ''}`;
        };
        const wd = want.doors[0], gd = g.doors[0];
        const swing = `${gd.hinge === wd.hinge ? 'hinge right' : gd.hinge ? 'hinge WRONG' : 'hinge not read'}, ${gd.swingsIn === wd.swingsIn ? 'side right' : gd.swingsIn === undefined ? 'side not read' : 'side WRONG'}`;
        // Furniture: match each true piece to the nearest read piece; compare the footprints' edges.
        const errs: number[] = []; let found = 0;
        const pool = [...(g.fixed ?? [])];
        for (const w of want.fixed ?? []) {
          const fw = footprint(w);
          const i = pool.map((x, k) => ({ k, d: Math.hypot(x.x - w.x, x.y - w.y) })).sort((a, b) => a.d - b.d)[0];
          if (!i || i.d > 60) continue;
          const fg = footprint(pool[i.k]);
          pool.splice(i.k, 1);
          found++; errs.push(Math.abs(fg.x0 - fw.x0), Math.abs(fg.x1 - fw.x1), Math.abs(fg.y0 - fw.y0), Math.abs(fg.y1 - fw.y1));
        }
        const furn = `${found}/${(want.fixed ?? []).length}${errs.length ? `, edges mean ${r1(errs.reduce((a, b) => a + b, 0) / errs.length)} cm, worst ${r1(Math.max(...errs))} cm` : ''}${pool.length ? `, ${pool.length} extra (${pool.map((x) => x.label).join(', ')})` : ''}`;
        rows.push(`| ${name} | ${walls} | ${openErr(want.doors, g.doors)} | ${swing} | ${openErr(want.windows, g.windows)} | ${furn} | ${out.model} |`);
        if (got.notes.length) detail.push(`- ${tr.name}: ${got.notes.join(' ')}`);
      }
      detail.push('');
    }
    const report = ['| Plan: room | Walls read, cm | Doors found | Room door swing | Windows found | Furniture found | Model |', '|---|---|---|---|---|---|---|', ...rows, '', ...detail].join('\n');
    console.log(report);
    if (process.env.PLAN_CHECK_OUT) writeFileSync(process.env.PLAN_CHECK_OUT, report);
    expect(rows.length).toBeGreaterThan(0);
  }, 600000);
});
