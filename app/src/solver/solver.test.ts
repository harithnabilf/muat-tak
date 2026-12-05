import { describe, expect, it } from 'vitest';
import { cornerMaxLength, cornerPasses, ladderLimit, perpendicularHeadroom, rectFits, slack } from './geometry';
import { SEARCH_CAUTION_CM, cornerWorld, corners, landingWorld, poseCollides, search } from './planSearch';
import { checkSegment, routeLimit, solveBox } from './solve';
import type { BoxSpec, LandingSeg, Meas, Route, Segment } from './types';

const m = (value: number | null): Meas => ({ value, status: value === null ? 'unknown' : 'measured' });
const box = (l: number | null, w: number | null, h: number | null, mayStandOnEnd: boolean | null = true): BoxSpec => ({ id: 'b', label: 'Box', dims: [l, w, h], mayStandOnEnd });

/** Brute force: try every rotation angle in 0.01 degree steps. */
function rectFitsBrute(p: number, q: number, P: number, Q: number): boolean {
  for (let i = 0; i <= 9000; i++) {
    const t = (i / 9000) * (Math.PI / 2);
    const w = p * Math.cos(t) + q * Math.sin(t), h = p * Math.sin(t) + q * Math.cos(t);
    if ((w <= P + 1e-9 && h <= Q + 1e-9) || (w <= Q + 1e-9 && h <= P + 1e-9)) return true;
  }
  return false;
}

describe('rectangle in rectangle (Carver)', () => {
  it('axis-aligned cases', () => {
    expect(rectFits(80, 40, 90, 200)).toBe(true);
    expect(rectFits(95, 40, 90, 90)).toBe(false);
    expect(rectFits(91, 91, 90, 200)).toBe(false); // both sides wider than the narrow side
  });
  it('a long thin rectangle fits diagonally', () => {
    // 110 x 10 in a 100 x 70: fits only tilted (about 31 degrees); in 100 x 60 it does not fit at all
    expect(rectFits(110, 10, 100, 70)).toBe(true);
    expect(rectFitsBrute(110, 10, 100, 70)).toBe(true);
    expect(rectFits(110, 10, 100, 60)).toBe(false);
    expect(rectFitsBrute(110, 10, 100, 60)).toBe(false);
  });
  it('agrees with brute-force rotation on 400 random cases', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let agree = 0, n = 0;
    for (let i = 0; i < 400; i++) {
      const P = 40 + rnd() * 160, Q = 20 + rnd() * 120, p = 20 + rnd() * 200, q = 5 + rnd() * 80;
      const a = rectFits(p, q, P, Q), b = rectFitsBrute(p, q, P, Q);
      n++;
      if (a === b) agree++;
    }
    // The brute force samples angles, so allow it to miss razor-thin tilted fits at the boundary.
    expect(agree / n).toBeGreaterThan(0.995);
  });
  it('never says fits when the brute force finds no angle with 0.5 cm of room', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 300; i++) {
      const P = 40 + rnd() * 160, Q = 20 + rnd() * 120, p = 20 + rnd() * 200, q = 5 + rnd() * 80;
      if (rectFits(p + 0.5, q + 0.5, P, Q)) expect(rectFitsBrute(p, q, P, Q)).toBe(true);
    }
  });
});

describe('corner formula', () => {
  it('reduces to the ladder limit when the width is zero', () => {
    for (const [A, B] of [[100, 100], [90, 120], [75, 150], [110, 80]]) {
      expect(cornerMaxLength(A, B, 0)).toBeCloseTo(ladderLimit(A, B), 3);
    }
    expect(ladderLimit(100, 100)).toBeCloseTo(282.84, 1);
  });
  it('matches the symmetric closed form at 45 degrees', () => {
    // A = B: minimum at 45 degrees, L = 2 (A sqrt2 - w)
    expect(cornerMaxLength(100, 100, 60)).toBeCloseTo(2 * (100 * Math.SQRT2 - 60), 3);
  });
  it('passes by straight translation when no turn is needed', () => {
    expect(cornerPasses(90, 90, 100, 100)).toEqual({ pass: true, rotates: false });
  });
  it('rejects a footprint wider than a corridor', () => {
    expect(cornerPasses(150, 101, 100, 120).pass).toBe(false);
    // 101 x 100 passes without turning: 100 across the first corridor, 101 across the 120 one
    expect(cornerPasses(100, 101, 100, 120)).toEqual({ pass: true, rotates: false });
  });
});

describe('grid search cross-check against the exact corner formula', () => {
  // The search must never beat the exact answer (that would be a fake path), and must come within
  // SEARCH_CAUTION_CM of it (the caution the verdicts allow for).
  for (const [A, B, w] of [[100, 100, 60], [80, 120, 40], [90, 90, 30], [120, 80, 70], [110, 110, 50], [85, 95, 55]]) {
    it(`corner ${A} into ${B} cm, footprint ${w} cm wide`, () => {
      const exact = cornerMaxLength(A, B, w);
      const run = (l: number) => {
        const reach = Math.hypot(l / 2, w / 2) + 5;
        return search(cornerWorld({ a: A, b: B, reach, step: 2.5 }), { halfL: l / 2, halfW: w / 2, extra: 0, step: 2.5, maxAngleStepDeg: 1.5 }).found;
      };
      expect(run(exact + 0.5)).toBe(false);
      expect(run(exact - SEARCH_CAUTION_CM)).toBe(true);
    });
  }
});

describe('every found landing path is a real path (soundness)', () => {
  it('the un-inflated box never touches a wall along the animated path', () => {
    const world = landingWorld({ total: 240, depth: 110, gap: 20, f1: 110, divider: 'wall', removeDivider: false, reach: 110, step: 2.5 });
    const r = search(world, { halfL: 85, halfW: 30, extra: 0, step: 2.5, maxAngleStepDeg: 3 });
    expect(r.found).toBe(true);
    for (let i = 0; i < r.poses.length - 1; i++) {
      const a = r.poses[i], b = r.poses[i + 1];
      for (let t = 0; t <= 1; t += 0.05) {
        const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, th = a.theta + (b.theta - a.theta) * t;
        expect(poseCollides(world, x, y, th, 85, 30)).toBe(false);
      }
    }
    // Starts in flight 1 and ends in flight 2.
    const first = corners(r.poses[0], 85, 30), last = corners(r.poses[r.poses.length - 1], 85, 30);
    expect(Math.max(...first.map((c) => c[0]))).toBeLessThanOrEqual(110 + 1e-6);
    expect(Math.min(...last.map((c) => c[0]))).toBeGreaterThanOrEqual(130 - 1e-6);
  });
});

const pick = (x: number | null | undefined, d: number) => (x === undefined ? d : x);
const landing = (o: Partial<Record<'depth' | 'totalWidth' | 'gap' | 'railHeight' | 'ceiling', number | null>> & { divider?: 'wall' | 'rail' } = {}): LandingSeg => ({
  kind: 'landing', id: 'L', label: 'Half landing',
  depth: m(pick(o.depth, 110)), totalWidth: m(pick(o.totalWidth, 240)), gap: m(pick(o.gap, 20)),
  divider: o.divider ?? 'wall', railHeight: m(pick(o.railHeight, 90)), ceiling: m(pick(o.ceiling, 280)),
});

describe('segment checks', () => {
  it('opening: a box end exactly as wide as the door is too close to call', () => {
    const seg: Segment = { kind: 'opening', id: 'd', label: 'Door', width: m(80), height: m(200) };
    const r = checkSegment(seg, [80, 90, 200], box(200, 90, 80));
    expect(r.state).toBe('close'); // 90 x 80 end: 80 across an 80 cm door, zero slack
    expect(checkSegment(seg, [81, 90, 200], box(200, 90, 81)).state).toBe('no');
  });
  it('opening: margin is the total slack', () => {
    const seg: Segment = { kind: 'opening', id: 'd', label: 'Door', width: m(85), height: m(200) };
    const r = checkSegment(seg, [60, 70, 200], box(60, 70, 200));
    expect(r.state).toBe('yes');
    expect(r.margin).toBeCloseTo(25, 1); // 60 across an 85 wide door
  });
  it('opening: 1.5 cm of slack is inside a 3 cm tolerance', () => {
    const seg: Segment = { kind: 'opening', id: 'd', label: 'Door', width: m(81.5), height: m(200) };
    expect(checkSegment(seg, [80, 90, 150], box(80, 90, 150)).state).toBe('close');
  });
  it('a missing measurement gives unknown and names it', () => {
    const seg: Segment = { kind: 'opening', id: 'd', label: 'Gate', width: m(null), height: m(200) };
    const r = checkSegment(seg, [50, 60, 100], box(50, 60, 100));
    expect(r.state).toBe('unknown');
    expect(r.missing).toEqual(['Gate: clear width']);
  });
  it('flight: headroom is measured square to the slope', () => {
    // 3-4-5 triangle: riser 15, tread 20 => cos = 0.8
    expect(perpendicularHeadroom(200, 15, 20)).toBeCloseTo(160, 6);
  });
  it('corner: on end is offered only when the listing allows it', () => {
    const seg: Segment = { kind: 'corner', id: 'c', label: 'Corner', widthIn: m(90), widthOut: m(90), ceiling: m(260) };
    const long = checkSegment(seg, [40, 60, 220], box(220, 60, 40, true));
    expect(long.state).toBe('handling');
    expect(long.handling).toMatch(/on end/);
    expect(checkSegment(seg, [40, 60, 220], box(220, 60, 40, false)).state).toBe('no');
  });
  it('lift: a long box fits diagonally in the car, as handling', () => {
    // 230 cm box, car 110 x 150 x 230: the depth x height diagonal is 275 cm
    const seg: Segment = { kind: 'lift', id: 'l', label: 'Lift', doorWidth: m(80), doorHeight: m(200), carWidth: m(110), carDepth: m(150), carHeight: m(230) };
    const r = checkSegment(seg, [30, 50, 230], box(230, 50, 30, true));
    expect(r.state).toBe('handling');
  });
});

describe('landing search verdicts', () => {
  it('a short box gets round a roomy landing', () => {
    expect(checkSegment(landing(), [40, 50, 120], box(120, 50, 40)).state).toBe('yes');
  });
  it('a very long box finds no level path and says what it hit', () => {
    const r = checkSegment(landing(), [80, 90, 240], box(240, 90, 80, false));
    expect(r.state).toBe('no');
    expect(r.headline).toMatch(/No level or on-end path found/);
    expect(r.path?.contact).toBeDefined();
    expect(r.path?.reachedGoal).toBe(false);
  });
  it('the same long box gets round on end when allowed and the ceiling is high enough', () => {
    const r = checkSegment(landing({ ceiling: 280 }), [80, 90, 240], box(240, 90, 80, true));
    expect(r.state).toBe('handling');
    expect(r.handling).toMatch(/on end/i);
  });
  it('over the rail works only when there is height above the rail', () => {
    const low = checkSegment(landing({ divider: 'rail', ceiling: 150, railHeight: 90 }), [80, 90, 240], box(240, 90, 80, false));
    expect(low.state).toBe('no');
    const high = checkSegment(landing({ divider: 'rail', ceiling: 260, railHeight: 90 }), [60, 70, 240], box(240, 70, 60, false));
    expect(high.state).toBe('handling');
    expect(high.handling).toMatch(/handrail/);
  });
  it('unknown when the gap between flights was not measured', () => {
    const r = checkSegment(landing({ gap: null }), [40, 50, 120], box(120, 50, 40));
    expect(r.state).toBe('unknown');
    expect(r.missing?.[0]).toMatch(/gap between flights/);
  });
});

describe('whole route', () => {
  const route: Route = {
    id: 'r', name: 'Test walk-up', floor: 4, hasLift: false, source: 'test', placeholder: false,
    segments: [
      { kind: 'opening', id: 'gate', label: 'Gate', width: m(90), height: m(210) },
      { kind: 'flight', id: 'f', label: 'Flight', width: m(105), riser: m(17), tread: m(26), headroom: m(220) },
      landing(),
    ],
  };
  it('unknown box size asks the seller', () => {
    const r = solveBox(route, box(null, 60, 50));
    expect(r.state).toBe('unknown');
    expect(r.sellerQuestions.length).toBeGreaterThan(0);
  });
  it('the route limit is consistent: passes at the limit, fails above it', () => {
    const lim = routeLimit(route, [60, 80], false);
    expect(lim.length).not.toBeNull();
    const L = lim.length as number;
    expect(L).toBeGreaterThan(100);
    expect(L).toBeLessThan(400);
    expect(solveBox(route, box(L, 80, 60, false)).state).toBe('yes');
    expect(solveBox(route, box(L + 2, 80, 60, false)).state).not.toBe('yes');
    expect(lim.limitedBy).toBe('Half landing');
  });
  it('slack helper finds the boundary', () => {
    expect(slack((x) => x <= 12.5)).toBeCloseTo(12.5, 6);
  });
});
