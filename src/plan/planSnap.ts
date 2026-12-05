// "The AI finds, the pixels measure." The reader says roughly where a room's walls, openings and
// furniture are; on a plan seen square on, the drawing itself says exactly where: a wall is a dark band,
// a door or window is a gap in it, a piece of furniture is an outline. This moves each thing the reader
// found onto the nearest such line in the image, and leaves it alone when the image does not clearly
// show one (a photo at an angle, a faint sketch, a wall hidden by a label). No AI here, only pixels.
import { orderCorners, type P } from '../photo/plane';
import type { Opening } from './planGeom';
import type { ReadRoom } from './planRead';

/** The image as brightness, 0 (black) to 255 (white), row by row. */
export interface Gray { w: number; h: number; data: Uint8Array | Uint8ClampedArray }

/** Brightness below which a pixel is ink: halfway between the page (90th percentile) and the ink (3rd). */
export function inkLevel(g: Gray): number {
  const hist = new Uint32Array(256);
  const step = Math.max(1, Math.floor((g.w * g.h) / 200000));
  let n = 0;
  for (let i = 0; i < g.data.length; i += step) { hist[g.data[i]]++; n++; }
  const pct = (p: number) => { let acc = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= n * p) return v; } return 255; };
  return (pct(0.03) + pct(0.9)) / 2;
}

type Side = 'left' | 'top' | 'right' | 'bottom';
const SIDES: Side[] = ['left', 'top', 'right', 'bottom'];
const upright = (s: Side) => s === 'left' || s === 'right';
const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

class Ink {
  private g: Gray;
  private level: number;
  constructor(g: Gray) { this.g = g; this.level = inkLevel(g); }
  /** Whether the pixel at `along` on the line `across` is ink; the line runs down for an upright side. */
  at(side: Side, across: number, along: number): boolean {
    const x = Math.round(upright(side) ? across : along), y = Math.round(upright(side) ? along : across);
    return x >= 0 && y >= 0 && x < this.g.w && y < this.g.h && this.g.data[y * this.g.w + x] < this.level;
  }
  get span() { return Math.max(this.g.w, this.g.h); }
}

interface Face { pos: number; thick: number }

/**
 * The inside face of the wall near `pos`: on several lines across the wall, the thickest dark run within
 * reach is the wall, and its room-side end is the face. Null unless most lines agree to within 2 px.
 */
function wallFace(ink: Ink, side: Side, pos: number, from: number, to: number, reach: number): Face | null {
  const N = 15, faces: Face[] = [];
  const inwardUp = side === 'left' || side === 'top'; // the room lies at larger coordinates
  for (let i = 0; i < N; i++) {
    const along = from + (to - from) * (0.12 + (0.76 * i) / (N - 1));
    let best: { s: number; e: number } | null = null;
    let s = -1;
    for (let p = Math.floor(pos - reach); p <= Math.ceil(pos + reach) + 1; p++) {
      const d = p <= Math.ceil(pos + reach) && ink.at(side, p, along);
      if (d && s < 0) s = p;
      if (!d && s >= 0) {
        const run = { s, e: p - 1 };
        const t = run.e - run.s + 1, bt = best ? best.e - best.s + 1 : 0;
        const near = (r: { s: number; e: number }) => Math.abs((inwardUp ? r.e + 1 : r.s) - pos);
        if (t >= 2 && (t > bt + 1 || (best && Math.abs(t - bt) <= 1 && near(run) < near(best)))) best = run;
        s = -1;
      }
    }
    if (best) faces.push({ pos: inwardUp ? best.e + 1 : best.s, thick: best.e - best.s + 1 });
  }
  // The position most lines agree on (to within 2 px). A long window or a doorway hides the band on
  // some lines, so two lines in five are enough, as long as nothing else gathers as many.
  const votes = (f: Face) => faces.filter((o) => Math.abs(o.pos - f.pos) <= 2).length;
  const most = Math.max(0, ...faces.map(votes));
  if (most < N * 0.4) return null;
  // Furniture drawn against the wall thickens the band by its outline on the lines that cross it, so of
  // the positions a fair share of lines agree on, the one nearest the wall is the face.
  const fair = faces.filter((f) => votes(f) >= Math.max(3, N * 0.25));
  const m = inwardUp ? Math.min(...fair.map((f) => f.pos)) : Math.max(...fair.map((f) => f.pos));
  const agree = faces.filter((f) => Math.abs(f.pos - m) <= 1);
  return { pos: m, thick: median(agree.map((f) => f.thick)) };
}

/**
 * The gap in a wall band that an opening sits in: runs of light along the middle of the band. The gap
 * that overlaps the reader's opening most wins. Null for thin walls (a sketch's pen line) or no overlap.
 */
function wallGap(ink: Ink, side: Side, face: Face, lo: number, hi: number, a: number, b: number): [number, number] | null {
  if (face.thick < 5) return null;
  const out = side === 'left' || side === 'top' ? -1 : 1;
  const edge = side === 'left' || side === 'top' ? face.pos - 1 : face.pos; // the band's first pixel from the room
  const lines = [0.3, 0.5, 0.7].map((f) => edge + out * Math.round((face.thick - 1) * f));
  const [a0, a1] = [Math.min(a, b), Math.max(a, b)];
  let best: [number, number] | null = null, most = 0, s = -1;
  for (let p = Math.floor(lo); p <= Math.ceil(hi) + 1; p++) {
    const light = p <= Math.ceil(hi) && lines.filter((l) => ink.at(side, l, p)).length < 2;
    if (light && s < 0) s = p;
    if (!light && s >= 0) {
      const run: [number, number] = [s, p];
      const over = Math.min(run[1], a1 + face.thick) - Math.max(run[0], a0 - face.thick);
      if (run[1] - run[0] >= 6 && over > most) { most = over; best = run; }
      s = -1;
    }
  }
  // A gap much longer than the opening is a missing wall, not this door.
  return best && best[1] - best[0] <= Math.max(3 * (a1 - a0), a1 - a0 + 6 * face.thick) ? best : null;
}

/**
 * The drawn line a furniture outline's side is on: of the lines between `lo` and `hi` that are ink along
 * most of that side, the outermost one (lines inside a piece, a pillow or a sofa's back, are not its edge).
 */
function outlineSide(ink: Ink, side: Side, from: number, to: number, lo: number, hi: number): number | null {
  const a0 = from + (to - from) * 0.12, a1 = to - (to - from) * 0.12;
  const n = Math.max(8, Math.min(60, Math.round(a1 - a0)));
  const score = (p: number) => {
    let hit = 0;
    for (let i = 0; i < n; i++) { const al = a0 + ((a1 - a0) * i) / (n - 1); if (ink.at(side, p, al) || ink.at(side, p - 1, al) || ink.at(side, p + 1, al)) hit++; }
    return hit / n;
  };
  const scores = new Map<number, number>();
  let top = 0;
  for (let p = Math.ceil(lo); p <= Math.floor(hi); p++) { const sc = score(p); scores.set(p, sc); top = Math.max(top, sc); }
  if (top < 0.6) return null;
  const strong = (p: number) => (scores.get(p) ?? 0) >= top * 0.92;
  const outward = side === 'left' || side === 'top' ? 1 : -1; // scan from the outside in
  let p = outward > 0 ? Math.ceil(lo) : Math.floor(hi);
  while (!strong(p)) p += outward;
  // The line's outer edge (a position scores as the line from one pixel outside it).
  return outward > 0 ? p + 1 : p;
}

export interface Snapped { room: ReadRoom; walls: number; openings: number; furniture: number }

/**
 * A read room with its walls, openings and furniture moved onto the lines of the drawing, where the
 * drawing shows them. Counts say how many of each were moved. Only for rooms the reader gave as an
 * upright rectangle (a plan seen square on); anything else comes back unchanged.
 */
export function snapToDrawing(room: ReadRoom, img: Gray): Snapped {
  const same: Snapped = { room, walls: 0, openings: 0, furniture: 0 };
  if (room.corners.length !== 4) return same;
  const q = orderCorners(room.corners);
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  const box = { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
  const ink = new Ink(img);
  const tol = ink.span * 0.006;
  const isUpright = q.every((p) => Math.min(Math.abs(p[0] - box.left), Math.abs(p[0] - box.right)) <= tol && Math.min(Math.abs(p[1] - box.top), Math.abs(p[1] - box.bottom)) <= tol);
  if (!isUpright || box.right - box.left < 20 || box.bottom - box.top < 20) return same;

  // Walls: each side to the inside face of its band.
  const reach = ink.span * 0.035;
  const face = {} as Record<Side, Face | null>;
  const at = { ...box };
  let walls = 0;
  for (const s of SIDES) {
    const [from, to] = upright(s) ? [box.top, box.bottom] : [box.left, box.right];
    face[s] = wallFace(ink, s, box[s], from, to, reach);
    if (face[s]) { if (Math.abs(face[s]!.pos - box[s]) >= 0.5) walls++; at[s] = face[s]!.pos; }
  }
  if (at.right - at.left < 20 || at.bottom - at.top < 20) return same;

  // Openings: onto the moved wall, and into the gap in its band.
  let openings = 0;
  const sideOf = (o: Opening): Side | null => {
    const d = (s: Side) => Math.abs((upright(s) ? o.a[0] : o.a[1]) - box[s]) + Math.abs((upright(s) ? o.b[0] : o.b[1]) - box[s]);
    const s = [...SIDES].sort((a, b) => d(a) - d(b))[0];
    return d(s) <= 2 ? s : null;
  };
  const moveOpening = <T extends Opening>(o: T): T => {
    const s = sideOf(o);
    if (!s) return o;
    const k = upright(s) ? 1 : 0; // the coordinate that runs along the wall
    const [lo, hi] = upright(s) ? [at.top, at.bottom] : [at.left, at.right];
    const gap = face[s] ? wallGap(ink, s, face[s]!, lo, hi, o.a[k], o.b[k]) : null;
    const end = (_p: P, v: number): P => (upright(s) ? [at[s], v] : [v, at[s]]);
    const clamp = (v: number) => Math.max(lo, Math.min(hi, v));
    if (!gap) return { ...o, a: end(o.a, clamp(o.a[k])), b: end(o.b, clamp(o.b[k])) };
    openings++;
    const [g0, g1] = [clamp(gap[0]), clamp(gap[1])];
    return o.a[k] <= o.b[k] ? { ...o, a: end(o.a, g0), b: end(o.b, g1) } : { ...o, a: end(o.a, g1), b: end(o.b, g0) };
  };
  const doors = room.doors.map(moveOpening), windows = room.windows.map(moveOpening);

  // Furniture: each side onto the room's wall when it is drawn against it, else onto its own outline.
  let furniture = 0;
  const near = ink.span * 0.016;
  const pieces = room.furniture.map((f) => {
    const fx = f.quad.map((p) => p[0]), fy = f.quad.map((p) => p[1]);
    const b = { left: Math.min(...fx), top: Math.min(...fy), right: Math.max(...fx), bottom: Math.max(...fy) };
    const n = { ...b };
    for (const s of SIDES) {
      const [from, to] = upright(s) ? [b.top, b.bottom] : [b.left, b.right];
      // Drawn at a wall (as the reader placed that wall, or as it is): against it.
      const gap = Math.min(Math.abs(b[s] - box[s]), Math.abs(b[s] - at[s]));
      if (gap <= near) { n[s] = at[s]; continue; }
      // Else onto its own outline, looked for inside the room (and clear of the wall's own line):
      // first just outside where the reader put this side, where the outermost line is the edge.
      const [lo, hi] = upright(s) ? [at.left + 3, at.right - 3] : [at.top + 3, at.bottom - 3];
      const low = s === 'left' || s === 'top';
      const outer = low ? outlineSide(ink, s, from, to, Math.max(lo, b[s] - near), Math.min(hi, b[s])) : outlineSide(ink, s, from, to, Math.max(lo, b[s]), Math.min(hi, b[s] + near));
      if (outer !== null) { n[s] = outer; continue; }
      // No line of its own there and a wall within two wall thicknesses: its edge is the wall.
      if (face[s] && gap <= Math.min(2 * face[s]!.thick, ink.span * 0.045)) { n[s] = at[s]; continue; }
      // A reader's box is more often too big than too small: look inwards, up to a quarter of the piece.
      const size = upright(s) ? b.right - b.left : b.bottom - b.top;
      const inward = Math.max(near, Math.min(size * 0.25, ink.span * 0.04));
      const inner = low ? outlineSide(ink, s, from, to, Math.max(lo, b[s]), Math.min(hi, b[s] + inward)) : outlineSide(ink, s, from, to, Math.max(lo, b[s] - inward), Math.min(hi, b[s]));
      if (inner !== null) n[s] = inner;
    }
    if (n.right - n.left < 6 || n.bottom - n.top < 6) return f;
    if (SIDES.some((s) => Math.abs(n[s] - b[s]) >= 0.5)) furniture++;
    return { ...f, quad: [[n.left, n.top], [n.right, n.top], [n.right, n.bottom], [n.left, n.bottom]] as P[] };
  });

  const corners: P[] = [[at.left, at.top], [at.right, at.top], [at.right, at.bottom], [at.left, at.bottom]];
  return { room: { ...room, corners, doors, windows, furniture: pieces }, walls, openings, furniture };
}
