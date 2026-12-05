// Lepas: does each shipping box get from the kerb to the room? Deterministic, no AI.
import { cornerPasses, perpendicularHeadroom, rectFits, rectNeedsTilt, slack, sortDims } from './geometry';
import { SEARCH_CAUTION_CM, landingWorld, search } from './planSearch';
import {
  DEFAULT_OPTIONS, worstState,
  type BoxResult, type BoxSpec, type Meas, type PlanPath, type Route, type RouteResult, type Segment,
  type SegmentResult, type SolveOptions, type VerdictState,
} from './types';

const r0 = (n: number) => Math.round(n);
const r1 = (n: number) => Math.round(n * 10) / 10;
const cm = (n: number) => `${r0(n)} cm`;

function missingOf(seg: Segment, fields: [string, Meas][]): string[] {
  return fields.filter(([, m]) => m.value === null || m.status === 'unknown').map(([name]) => `${seg.label}: ${name}`);
}
const v = (m: Meas) => m.value as number;

function stateFromMargin(margin: number, tol: number): VerdictState {
  if (margin < 0) return 'no';
  if (margin < tol) return 'close';
  return 'yes';
}

function headlineFor(state: VerdictState, margin: number, tol: number): string {
  if (state === 'no') return `Too big by ${cm(-margin)}`;
  if (state === 'close') return `Only ${cm(margin)} to spare, inside the ${tol} cm measuring tolerance`;
  return `Clears with ${cm(margin)} to spare`;
}

function unknownResult(seg: Segment, missing: string[]): SegmentResult {
  return {
    segmentId: seg.id, label: seg.label, kind: seg.kind, state: 'unknown',
    headline: `Can't tell yet: measure ${missing.map((m) => m.split(': ')[1]).join(', ')}`,
    detail: 'A needed measurement is missing. Unknown is an answer, not a guess.', missing,
  };
}

/** Moving straight through an opening or along a corridor: the box end (a x b) must fit the cross-section. */
function crossSection(seg: Segment, a: number, b: number, W: number, H: number, what: string, tol: number): SegmentResult {
  const margin = slack((m) => rectFits(b + m, a + m, W, H));
  let state = stateFromMargin(margin, tol);
  let handling: string | undefined;
  if (state === 'yes' && rectNeedsTilt(b, a, W, H)) { state = 'handling'; handling = 'Tilt it diagonally to get it through'; }
  return {
    segmentId: seg.id, label: seg.label, kind: seg.kind, state, margin, handling,
    headline: handling && state === 'handling' ? `${handling} (${cm(margin)} to spare)` : headlineFor(state, margin, tol),
    detail: `Box end ${r1(b)} × ${r1(a)} cm through ${what} ${r1(W)} × ${r1(H)} cm.`,
  };
}

interface Carry { name: 'level' | 'end'; footprint: [number, number]; vertical: number; handling?: string }

function carries(a: number, b: number, c: number): Carry[] {
  return [
    { name: 'level', footprint: [c, a], vertical: b },
    { name: 'end', footprint: [b, a], vertical: c, handling: 'Stand it on end' },
  ];
}

function checkCorner(seg: Extract<Segment, { kind: 'corner' }>, d: [number, number, number], box: BoxSpec, tol: number): SegmentResult {
  const [a, b, c] = d;
  const A = v(seg.widthIn), B = v(seg.widthOut), H = v(seg.ceiling);
  let best: SegmentResult | null = null;
  for (const k of carries(a, b, c)) {
    if (k.handling && box.mayStandOnEnd === false) continue;
    const [l, w] = k.footprint;
    const mPlan = slack((m) => cornerPasses(l + m, w + m, A, B).pass);
    const margin = Math.min(mPlan, H - k.vertical);
    let state = stateFromMargin(margin, tol);
    if (state === 'yes' && k.handling) state = 'handling';
    const res: SegmentResult = {
      segmentId: seg.id, label: seg.label, kind: seg.kind, state, margin, handling: k.handling,
      headline: state === 'handling' ? `${k.handling} to get round (${cm(margin)} to spare)` : state === 'no' ? 'No level or on-end way round this corner' : headlineFor(state, margin, tol),
      detail: `Footprint ${r1(l)} × ${r1(w)} cm carried ${k.name === 'level' ? 'level' : 'on end'} round a corner from ${r1(A)} cm into ${r1(B)} cm; ceiling ${r1(H)} cm. Closed-form corner formula; tilting it up in the corner is not modelled.`,
    };
    if (!best || rank(res) < rank(best)) best = res;
  }
  return best ?? { segmentId: seg.id, label: seg.label, kind: seg.kind, state: 'no', headline: 'No way round', detail: '' };
}

function checkFlight(seg: Extract<Segment, { kind: 'flight' }>, d: [number, number, number], tol: number): SegmentResult {
  const [a, b] = d;
  const W = v(seg.width);
  const Hp = perpendicularHeadroom(v(seg.headroom), v(seg.riser), v(seg.tread));
  const slope = (Math.atan2(v(seg.riser), v(seg.tread)) * 180) / Math.PI;
  const res = crossSection(seg, a, b, W, Hp, 'the stair (clear width × headroom square to the slope)', tol);
  res.detail = `Carried up the ${r0(slope)}° slope, long side first. Box end ${r1(b)} × ${r1(a)} cm against ${r1(W)} cm clear width and ${r1(Hp)} cm headroom measured square to the slope.`;
  return res;
}

function checkLift(seg: Extract<Segment, { kind: 'lift' }>, d: [number, number, number], box: BoxSpec, tol: number): SegmentResult {
  const [a, b, c] = d;
  const doorM = slack((m) => rectFits(b + m, a + m, v(seg.doorWidth), v(seg.doorHeight)));
  const car = [v(seg.carWidth), v(seg.carDepth), v(seg.carHeight)];
  const sc = sortDims(car as [number, number, number]);
  const straightM = Math.min(sc[0] - a, sc[1] - b, sc[2] - c);
  // Diagonal: the longest side across one face of the car, the remaining side along the third car dimension.
  let diagM = -Infinity;
  const faces: [number, number, number][] = [[car[1], car[2], car[0]], [car[0], car[2], car[1]], [car[0], car[1], car[2]]];
  for (const [P, Q, R] of faces) {
    for (const [x, y] of [[a, b], [b, a]]) {
      const m = Math.min(slack((mm) => rectFits(c + mm, x + mm, P, Q)), R - y);
      diagM = Math.max(diagM, m);
    }
  }
  const useDiag = straightM < tol && diagM > straightM && box.mayStandOnEnd !== false;
  const carM = useDiag ? diagM : straightM;
  const margin = Math.min(doorM, carM);
  let state = stateFromMargin(margin, tol);
  let handling: string | undefined;
  if (state === 'yes' && useDiag) { state = 'handling'; handling = 'Stand it diagonally in the lift car'; }
  return {
    segmentId: seg.id, label: seg.label, kind: seg.kind, state, margin, handling,
    headline: handling ? `${handling} (${cm(margin)} to spare)` : headlineFor(state, margin, tol),
    detail: `Door ${r1(v(seg.doorWidth))} × ${r1(v(seg.doorHeight))} cm; car ${car.map(r1).join(' × ')} cm (w × d × h). Box ${r1(a)} × ${r1(b)} × ${r1(c)} cm. Getting it from the door into a diagonal position is not modelled.`,
  };
}

function checkLanding(seg: Extract<Segment, { kind: 'landing' }>, d: [number, number, number], box: BoxSpec, opt: SolveOptions): SegmentResult {
  const [a, b, c] = d;
  const total = v(seg.totalWidth), depth = v(seg.depth), gap = v(seg.gap), ceil = v(seg.ceiling);
  const f1 = (total - gap) / 2;
  const rail = seg.divider === 'rail' && seg.railHeight.value !== null ? v(seg.railHeight) : null;
  interface Variant { carry: 'side' | 'end'; overRail: boolean; l: number; w: number; vert: number; handling?: string }
  const variants: Variant[] = [{ carry: 'side', overRail: false, l: c, w: a, vert: b }];
  if (box.mayStandOnEnd !== false) variants.push({ carry: 'end', overRail: false, l: b, w: a, vert: c, handling: 'Stand it on end to turn' });
  if (rail !== null) variants.push({ carry: 'side', overRail: true, l: c, w: a, vert: b, handling: 'Lift it over the handrail to turn' });

  const repeat = seg.repeat && seg.repeat > 1 ? ` (same for all ${seg.repeat} landings)` : '';
  const resolution = (r: { step: number; angleStepDeg: number }) => ({ step: r.step, angleDeg: Math.round(r.angleStepDeg * 100) / 100 });
  const runVariant = (vt: Variant, extra: number) => {
    const reach = Math.hypot(vt.l / 2, vt.w / 2) + extra + opt.gridStep;
    const world = landingWorld({ total, depth, gap, f1, divider: seg.divider, removeDivider: vt.overRail, reach, step: opt.gridStep });
    return search(world, { halfL: vt.l / 2, halfW: vt.w / 2, extra, step: opt.gridStep, maxAngleStepDeg: opt.maxAngleStepDeg });
  };
  const heightOk = (vt: Variant, need: number) => (vt.overRail ? (rail as number) + vt.vert : vt.vert) + need <= ceil;
  const pathOf = (vt: Variant, r: ReturnType<typeof search>): PlanPath => ({
    carry: vt.carry, overRail: vt.overRail, footprint: [vt.l, vt.w], vertical: vt.vert,
    poses: r.poses, reachedGoal: r.found, contact: r.contact, resolution: resolution(r),
  });
  const limits = (r: { step: number; angleStepDeg: number }) =>
    `Searched the landing's plan at ${r.step} cm and ${r1(r.angleStepDeg)}° steps, box rigid, carried level${box.mayStandOnEnd !== false ? ' or on end' : ''}${rail !== null ? ' or over the rail' : ''}. Tilting it along the stair slope is not modelled.`;

  // Pass 1: every width 3 cm narrower than measured (tolerance), in order of least handling.
  let levelFail: PlanPath | undefined;
  for (const vt of variants) {
    if (!heightOk(vt, opt.tolerance)) continue;
    const r = runVariant(vt, opt.tolerance / 2);
    if (!r.found && !vt.handling && !levelFail) {
      // Keep the plain level attempt (as measured, no tolerance) to show before the handling solution.
      const asMeasured = runVariant(vt, 0);
      if (!asMeasured.found) levelFail = pathOf(vt, asMeasured);
    }
    if (r.found) {
      const state: VerdictState = vt.handling ? 'handling' : 'yes';
      return {
        segmentId: seg.id, label: seg.label, kind: seg.kind, state, handling: vt.handling, searched: true, margin: opt.tolerance,
        headline: (vt.handling ? `${vt.handling}` : 'Gets round the landing') + ` with at least ${opt.tolerance} cm to spare${repeat}`,
        detail: `Footprint ${r1(vt.l)} × ${r1(vt.w)} cm turned through 180° on a ${r1(total)} × ${r1(depth)} cm landing with a ${r1(gap)} cm ${seg.divider} between flights. ${limits(r)}`,
        path: pathOf(vt, r),
        levelAttempt: vt.handling ? levelFail : undefined,
      };
    }
  }
  // Pass 2: exactly as measured.
  let lastFail: { vt: Variant; r: ReturnType<typeof search> } | null = null;
  for (const vt of variants) {
    if (!heightOk(vt, 0)) continue;
    const r = runVariant(vt, 0);
    if (r.found) {
      return {
        segmentId: seg.id, label: seg.label, kind: seg.kind, state: 'close', handling: vt.handling, searched: true, margin: 0,
        headline: `Only gets round with less than ${opt.tolerance} cm to spare${vt.handling ? ` (${vt.handling.toLowerCase()})` : ''}: too close to call`,
        detail: `A path exists with the measurements as entered, but not with every width ${opt.tolerance} cm narrower. ${limits(r)}`,
        path: pathOf(vt, r),
      };
    }
    // Animate the plain level carry when it fails: it is the attempt people make first.
    if (!lastFail) lastFail = { vt, r };
  }
  // Pass 3: the search can be up to SEARCH_CAUTION_CM short of the true limit. If a box that much
  // shorter gets round, the search cannot tell: say so instead of saying no.
  for (const vt of variants) {
    if (!lastFail || !heightOk(vt, 0) || vt.l - SEARCH_CAUTION_CM <= vt.w) continue;
    const r = runVariant({ ...vt, l: vt.l - SEARCH_CAUTION_CM }, 0);
    if (r.found) {
      return {
        segmentId: seg.id, label: seg.label, kind: seg.kind, state: 'close', handling: vt.handling, searched: true, margin: 0,
        headline: `Too close to call: the search only gets a box ${SEARCH_CAUTION_CM} cm shorter round${repeat}`,
        detail: `No path found for this box, but one exists for a box ${SEARCH_CAUTION_CM} cm shorter, and the search can be that cautious. ${limits(r)}`,
        path: pathOf(lastFail.vt, lastFail.r),
      };
    }
  }
  if (!lastFail) {
    return {
      segmentId: seg.id, label: seg.label, kind: seg.kind, state: 'no', searched: true,
      headline: `Too tall for the ${r0(ceil)} cm ceiling above the landing`,
      detail: `The box needs ${cm(b)} carried level.`,
    };
  }
  const { vt, r } = lastFail;
  return {
    segmentId: seg.id, label: seg.label, kind: seg.kind, state: 'no', searched: true,
    headline: `No level or on-end path found: it jams against the ${r.contact?.against ?? 'walls'}${repeat}`,
    detail: `${limits(r)} A mover tilting it may still get it round; this check cannot prove that either way.`,
    path: pathOf(vt, r),
  };
}

function rank(r: SegmentResult): number {
  return ['yes', 'handling', 'close', 'unknown', 'no'].indexOf(r.state) * 10000 - (r.margin ?? 0);
}

export function checkSegment(seg: Segment, d: [number, number, number], box: BoxSpec, opt: SolveOptions = DEFAULT_OPTIONS): SegmentResult {
  const [a, b] = d;
  const tol = opt.tolerance;
  switch (seg.kind) {
    case 'opening': {
      const miss = missingOf(seg, [['clear width', seg.width], ['clear height', seg.height]]);
      return miss.length ? unknownResult(seg, miss) : crossSection(seg, a, b, v(seg.width), v(seg.height), 'an opening', tol);
    }
    case 'corridor': {
      const miss = missingOf(seg, [['narrowest width', seg.width], ['ceiling height', seg.ceiling]]);
      return miss.length ? unknownResult(seg, miss) : crossSection(seg, a, b, v(seg.width), v(seg.ceiling), 'a corridor', tol);
    }
    case 'corner': {
      const miss = missingOf(seg, [['width before the turn', seg.widthIn], ['width after the turn', seg.widthOut], ['ceiling height', seg.ceiling]]);
      return miss.length ? unknownResult(seg, miss) : checkCorner(seg, d, box, tol);
    }
    case 'flight': {
      const miss = missingOf(seg, [['clear width', seg.width], ['step height (riser)', seg.riser], ['step depth (tread)', seg.tread], ['headroom', seg.headroom]]);
      return miss.length ? unknownResult(seg, miss) : checkFlight(seg, d, tol);
    }
    case 'landing': {
      const miss = missingOf(seg, [['landing depth', seg.depth], ['total width', seg.totalWidth], ['gap between flights', seg.gap], ['ceiling height', seg.ceiling]]);
      return miss.length ? unknownResult(seg, miss) : checkLanding(seg, d, box, opt);
    }
    case 'lift': {
      const miss = missingOf(seg, [['door width', seg.doorWidth], ['door height', seg.doorHeight], ['car width', seg.carWidth], ['car depth', seg.carDepth], ['car height', seg.carHeight]]);
      return miss.length ? unknownResult(seg, miss) : checkLift(seg, d, box, tol);
    }
  }
}

export function solveBox(route: Route, box: BoxSpec, opt: SolveOptions = DEFAULT_OPTIONS): BoxResult {
  const missingDims = box.dims.some((x) => x === null || !(x > 0));
  if (missingDims) {
    return {
      boxId: box.id, label: box.label, dims: null, state: 'unknown',
      headline: "Can't tell yet: the listing doesn't give this box's size",
      segments: [], missing: [`${box.label}: package length, width and height`],
      sellerQuestions: ['What are the length, width and height of each shipping box?'],
    };
  }
  const d = sortDims(box.dims as [number, number, number]);
  const segments = route.segments.map((s) => checkSegment(s, d, box, opt));
  const state = worstState(segments.map((s) => s.state));
  const deciding = segments.find((s) => s.state === state);
  const missing = segments.flatMap((s) => s.missing ?? []);
  const sellerQuestions: string[] = [];
  if (box.mayStandOnEnd === null && segments.some((s) => s.handling?.toLowerCase().includes('on end') || s.handling?.toLowerCase().includes('diagonal'))) {
    sellerQuestions.push('Can the box be stood on end or tilted while it is carried?');
  }
  const headline = state === 'yes' ? 'Gets in all the way'
    : state === 'handling' ? `Gets in, with handling: ${deciding?.handling?.toLowerCase() ?? ''}`
    : state === 'close' ? `Too close to call at ${deciding?.label ?? ''}`
    : state === 'unknown' ? `Can't tell yet: ${missing.length} measurement${missing.length === 1 ? '' : 's'} missing`
    : `Stuck at ${deciding?.label ?? ''}`;
  return { boxId: box.id, label: box.label, dims: d, state, headline, segments, decidingSegmentId: deciding?.segmentId, missing, sellerQuestions };
}

export function solveRoute(route: Route, boxes: BoxSpec[], opt: SolveOptions = DEFAULT_OPTIONS): RouteResult {
  const results = boxes.map((b) => solveBox(route, b, opt));
  return { state: worstState(results.map((r) => r.state)), boxes: results };
}

/**
 * The route limit: the longest box with this end (a x b) that still passes with the tolerance
 * margin ("yes", or "yes with handling" when handling is allowed). Binary search to 1 cm.
 */
export function routeLimit(route: Route, end: [number, number], allowHandling: boolean, opt: SolveOptions = DEFAULT_OPTIONS, hi = 400): { length: number | null; limitedBy?: string } {
  const [a, b] = [Math.min(...end), Math.max(...end)];
  const box = (len: number): BoxSpec => ({ id: 'limit', label: 'limit', dims: [a, b, len], mayStandOnEnd: allowHandling });
  const passes = (len: number) => {
    const r = solveBox(route, box(len), opt);
    return { ok: r.state === 'yes' || (allowHandling && r.state === 'handling'), r };
  };
  const first = passes(b);
  if (first.r.state === 'unknown') return { length: null };
  if (!first.ok) return { length: null, limitedBy: first.r.segments.find((s) => s.state !== 'yes')?.label };
  if (passes(hi).ok) return { length: hi };
  let lo = b, up = hi;
  while (up - lo > 1) {
    const mid = Math.floor((lo + up) / 2);
    if (passes(mid).ok) lo = mid; else up = mid;
  }
  const fail = passes(up).r;
  return { length: lo, limitedBy: fail.segments.find((s) => !(s.state === 'yes' || (allowHandling && s.state === 'handling')))?.label };
}
