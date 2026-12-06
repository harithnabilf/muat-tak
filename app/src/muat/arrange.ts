// Arrange the whole room in one go, for the needs switched on over the 3D view: every piece (the room's own
// furniture and the listings in it) is put back against a wall, one at a time, biggest first, on the spot that
// keeps the walkways widest, the doors and wardrobe doors free to open, and follows what each need asks:
// a 90 cm way and room to turn for a wheelchair, the bed's head on a solid wall and the door in view from the
// desk for Feng Shui, the bed and desk out of the afternoon sun, a clear spot to pray facing the qibla, and for
// young children tall storage against a wall (to anchor it) and nothing to climb under a window.
// A chair at a desk or table stays at it, pushed in, wherever the desk goes.
// Then each piece is taken out and put back once more with the others where they ended up, which undoes most
// of the harm of placing the first ones in an empty room. Deterministic: the same room gives the same layout.
import type { FixedItem, Room } from '../data/types';
import { childPenalty } from './children';
import { bedFindings, deskFindings } from './fengShui';
import { newPrayer } from './prayer';
import { roomHeading } from './direction';
import { sunOn, type SunResult } from './sun';
import { accessZone, CELL, evaluateRoom, footprint, frontDir, WALKWAY_DEFAULTS, WALL_T, WALL_N, wallStart, WHEELCHAIR_TURN, WHEELCHAIR_WALKWAY, type Rect } from './roomChecks';

export type Rot = 0 | 90 | 180 | 270;

/** A piece to arrange: anything with a size and a kind. Room furniture keeps its own fields (doors on its
 *  front); a listing is turned into one. */
export type ArrangePiece = Omit<FixedItem, 'x' | 'y' | 'rot'> & { x?: number; y?: number; rot?: Rot; text?: string };

export interface Needs {
  wheelchair: boolean;
  fengShui: boolean;
  /** Today's sun over the room, when the Sun need is on and the room's direction is known. */
  sun: SunResult | null;
  children: boolean;
  /** Keep a clear spot to pray facing the qibla (the Qibla need, or a room with a place to pray). */
  qibla: boolean;
}

export interface Arranged {
  /** Where each piece goes, by id. */
  moves: Record<string, { x: number; y: number; rot: Rot }>;
  /** Pieces with no spot that keeps the doors and the way through clear: left where they were. */
  stuck: string[];
  /** What the finished room is like, for the person: one line each. */
  notes: string[];
  /** The narrowest walkway in the finished room, cm (null: something can't be reached). */
  narrowest: number | null;
}

const ORDER: Record<string, number> = { bed: 0, wardrobe: 1, sofa: 2, bookcase: 3, desk: 4, drawers: 5, tv: 6, other: 7, chair: 8 };
const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 - 0.01 && b.x0 < a.x1 - 0.01 && a.y0 < b.y1 - 0.01 && b.y0 < a.y1 - 0.01;
const ext = (p: { l: number; w: number }, rot: Rot): [number, number] => (rot % 180 === 0 ? [p.l / 2, p.w / 2] : [p.w / 2, p.l / 2]);

/** The floor kept clear in front of each door: its opening, 40 cm into the room (so nothing is put in the way in). */
function doorZones(room: Room): Rect[] {
  return room.doors.map((d) => {
    const [sx, sy] = wallStart(room, d.wall), [tx, ty] = WALL_T[d.wall], [nx, ny] = WALL_N[d.wall];
    const a = [sx + tx * d.offset, sy + ty * d.offset], b = [a[0] + tx * d.width + nx * 40, a[1] + ty * d.width + ny * 40];
    return { x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), y1: Math.max(a[1], b[1]) };
  });
}

/** The floor in front of each window up to the sill, where something tall would block the light. */
function windowZones(room: Room): Rect[] {
  return room.windows.map((w) => {
    const [sx, sy] = wallStart(room, w.wall), [tx, ty] = WALL_T[w.wall], [nx, ny] = WALL_N[w.wall];
    const a = [sx + tx * w.offset, sy + ty * w.offset], b = [a[0] + tx * w.width + nx * 30, a[1] + ty * w.width + ny * 30];
    return { x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), y1: Math.max(a[1], b[1]) };
  });
}

/** Spots against a wall for a piece: its back to a wall in each of the four turns, sliding along it; for a bed
 *  also its head end to a wall (bedFindings' head wall), which is how most beds stand. */
function spots(room: Room, p: ArrangePiece, step: number): { x: number; y: number; rot: Rot }[] {
  const out: { x: number; y: number; rot: Rot }[] = [];
  const line = (rot: Rot, fixedAxis: 'x' | 'y', at: number) => {
    const [ex, ey] = ext(p, rot);
    if (fixedAxis === 'x') { for (let y = ey; y <= room.depth - ey + 0.01; y += step) out.push({ x: at, y, rot }); if ((room.depth - 2 * ey) % step > 0.01) out.push({ x: at, y: room.depth - ey, rot }); }
    else { for (let x = ex; x <= room.width - ex + 0.01; x += step) out.push({ x, y: at, rot }); if ((room.width - 2 * ex) % step > 0.01) out.push({ x: room.width - ex, y: at, rot }); }
  };
  for (const rot of [0, 90, 180, 270] as Rot[]) {
    const [ex, ey] = ext(p, rot);
    if (2 * ex > room.width + 0.01 || 2 * ey > room.depth + 0.01) continue;
    // Back to the wall: rot 0 faces +y, so its back is on wall 0 (y = 0); 90 faces -x (back at x = width)…
    if (rot === 0) line(rot, 'y', ey);
    if (rot === 90) line(rot, 'x', room.width - ex);
    if (rot === 180) line(rot, 'y', room.depth - ey);
    if (rot === 270) line(rot, 'x', ex);
    if (p.kind === 'bed') {
      // Head wall by turn, as fengShui.bedFindings reads it: 0 → wall 1, 90 → wall 2, 180 → wall 3, 270 → wall 0.
      if (rot === 0) line(rot, 'x', room.width - ex);
      if (rot === 90) line(rot, 'y', room.depth - ey);
      if (rot === 180) line(rot, 'x', ex);
      if (rot === 270) line(rot, 'y', ey);
    }
  }
  return out;
}

const asPiece = (p: ArrangePiece, at: { x: number; y: number; rot: Rot }): FixedItem => {
  const { text: _text, ...rest } = p;
  return { ...rest, ...at } as FixedItem;
};

/** A chair standing at a desk or table (a plan's table is read as a desk): it goes wherever the desk goes,
 *  kept where it was in front of it. `side` and `out` are along and out from the desk's front, cm. */
type Seat = { p: ArrangePiece; side: number; out: number; turn: number };

/** Chairs that stand in front of a desk, by the desk's id. Each chair goes with the nearest desk it is in
 *  front of; a chair standing anywhere else is arranged on its own. */
function seats(pieces: ArrangePiece[]): Map<string, Seat[]> {
  const out = new Map<string, Seat[]>();
  const at = (p: ArrangePiece) => (p.x === undefined || p.y === undefined ? null : asPiece(p, { x: p.x, y: p.y, rot: p.rot ?? 0 }));
  const desks = pieces.filter((p) => p.kind === 'desk').map(at).filter((d): d is FixedItem => d !== null);
  for (const p of pieces) {
    const c = p.kind === 'chair' ? at(p) : null;
    if (!c) continue;
    const near = desks
      .filter((d) => overlap(footprint(c), accessZone({ ...d, accessDepth: Math.max(d.accessDepth, 30) })))
      .sort((a, b) => Math.hypot(c.x - a.x, c.y - a.y) - Math.hypot(c.x - b.x, c.y - b.y))[0];
    if (!near) continue;
    const [fx, fy] = frontDir(near.rot), dx = c.x - near.x, dy = c.y - near.y;
    const turn = (c.rot - near.rot + 360) % 360;
    // Pushed in against the desk's front, as a chair is when the room is tidied: it frees the floor behind it.
    const depth = turn % 180 === 0 ? p.w : p.l;
    const seat = { p, side: -dx * fy + dy * fx, out: Math.min(dx * fx + dy * fy, (near.w + depth) / 2), turn };
    out.set(near.id, [...(out.get(near.id) ?? []), seat]);
  }
  return out;
}

/** Where a seat goes with its desk at `at`. */
const seatAt = (at: { x: number; y: number; rot: Rot }, s: Seat): FixedItem => {
  const [fx, fy] = frontDir(at.rot);
  return asPiece(s.p, { x: at.x - s.side * fy + s.out * fx, y: at.y + s.side * fx + s.out * fy, rot: ((at.rot + s.turn) % 360) as Rot });
};

/** How good a whole room is with this piece just put in: walkways first, then each need. Higher is better.
 *  `seated`: chairs at a desk, reached at the desk, so the strip behind them (30 cm, never more than about
 *  60 cm wide on the grid) doesn't stand for how narrow the room is. */
function scoreRoom(room: Room, it: FixedItem, text: string | undefined, needs: Needs, thresholds: typeof WALKWAY_DEFAULTS, seated?: Set<string>): number {
  const r = evaluateRoom(room, null, 3, thresholds);
  let s = 0;
  // Doors that can't open fully, and things that can't be reached at all, are what arranging must avoid most.
  s -= 1e4 * r.swings.filter((x) => x.maxAngle < 90).length;
  s -= 1e4 * r.walkways.filter((w) => w.width === null).length;
  // Walkways come in the order of the room's pieces, then its windows.
  const widths = r.walkways.filter((_, i) => !seated?.has(room.fixed[i]?.id)).map((w) => w.width ?? 0);
  const narrow = widths.length ? Math.min(...widths) : 200;
  // Up to a comfortable width, every cm counts; below what the household needs, a lot. No way in is wider
  // than the door, so a narrow door doesn't count against every spot alike.
  const cap = doorCap(room);
  s += Math.min(narrow, thresholds.green + 30);
  if (narrow < Math.min(thresholds.green, cap)) s -= 25 * (Math.min(thresholds.green, cap) - narrow);
  if (narrow < Math.min(thresholds.amber, cap)) s -= 60 * (Math.min(thresholds.amber, cap) - narrow);
  // Open floor (room to turn, to play), a little for everyone, a lot with a wheelchair.
  const turn = r.turning ? 2 * r.turning.r : 0;
  s += turn / 20;
  if (needs.wheelchair) s -= turn >= WHEELCHAIR_TURN ? 0 : 1500 + 20 * (WHEELCHAIR_TURN - turn);
  if (needs.children) s += Math.min(turn, 160) / 4;
  if (needs.qibla && r.prayer) s -= r.prayer.state === 'no' ? 5000 : r.prayer.state === 'close' ? 800 : 0;
  // Something tall in front of a window blocks the light (and the window).
  if (it.h > 100 && windowZones(room).some((z) => overlap(footprint(it), z))) s -= 400;
  if (needs.fengShui) {
    if (it.kind === 'bed') s -= 450 * bedFindings(room, it).filter((f) => f.tone === 'warn').length;
    if (it.kind === 'desk') s -= 350 * deskFindings(room, it).filter((f) => f.tone === 'warn').length;
  }
  if (needs.sun) {
    const hot = sunOn(needs.sun, it);
    s -= (it.kind === 'bed' || it.kind === 'desk' || it.kind === 'sofa' ? 600 : 150) * hot;
  }
  if (needs.children) s -= childPenalty(room, { ...it, text });
  return s;
}

/** The widest a way in can be: the widest door, less a grid step (walkways are measured on a 5 cm grid). */
function doorCap(room: Room): number {
  return room.doors.length ? Math.max(...room.doors.map((d) => d.width)) - 2 * CELL : Infinity;
}

/** The room the checks run on: with the Qibla need on and no place to pray kept yet, the default prayer mat
 *  facing the qibla, so arranging keeps a spot for it. */
function forChecks(room: Room, needs: Needs): Room {
  if (!needs.qibla || room.prayer) return room;
  const heading = roomHeading(room);
  return heading === null ? room : { ...room, prayer: { ...newPrayer(), heading, headingHow: 'typed' } };
}

/** The best spot for one piece among the others already placed, or null when none keeps the room usable.
 *  A desk's chairs come with it: a spot counts only if they too are inside the walls and clear. */
function place(base: Room, others: FixedItem[], p: ArrangePiece, needs: Needs, thresholds: typeof WALKWAY_DEFAULTS, step: number, chairs: Seat[] = [], seated?: Set<string>): { at: { x: number; y: number; rot: Rot }; s: number } | null {
  const taken = others.map(footprint), doors = doorZones(base);
  const inside = (f: Rect) => f.x0 > -0.01 && f.y0 > -0.01 && f.x1 < base.width + 0.01 && f.y1 < base.depth + 0.01;
  let best: { at: { x: number; y: number; rot: Rot }; s: number } | null = null;
  for (const at of spots(base, p, step)) {
    const it = asPiece(p, at), group = [it, ...chairs.map((c) => seatAt(at, c))];
    if (group.some((g, i) => { const f = footprint(g); return (i > 0 && !inside(f)) || taken.some((t) => overlap(f, t)) || doors.some((d) => overlap(f, d)); })) continue;
    const s = scoreRoom({ ...base, fixed: [...others, ...group] }, it, p.text, needs, thresholds, seated);
    if (!best || s > best.s) best = { at, s };
  }
  return best;
}

/** Arranges every piece for the needs. `room` is the room's walls, doors and windows (its furniture is
 *  ignored: the pieces are all that is placed). `preset`: spots already worked out for some pieces (an
 *  example room's own layout for its household): those pieces go there, and only the rest are searched for. */
export function arrangeRoom(room: Room, pieces: ArrangePiece[], needs: Needs, preset?: Record<string, { x: number; y: number; rot: Rot }>): Arranged {
  const thresholds = needs.wheelchair ? WHEELCHAIR_WALKWAY : WALKWAY_DEFAULTS;
  const base = forChecks({ ...room, fixed: [] }, needs);
  // Coarser steps in a big room: the number of spots tried stays about the same.
  const step = Math.max(10, Math.round(Math.max(room.width, room.depth) / 32 / 5) * 5);
  // A chair at a desk is placed with the desk, not on its own (unless it has a preset spot of its own).
  const atDesk = new Map([...seats(pieces)].map(([id, s]) => [id, s.filter((c) => !preset?.[c.p.id])]));
  const seated = new Set([...atDesk.values()].flat().map((s) => s.p.id));
  // A desk with its chair needs a wall and the floor in front of it: it goes before the sofa takes them.
  const rank = (p: ArrangePiece) => (atDesk.get(p.id)?.length ? ORDER.sofa - 0.5 : ORDER[p.kind] ?? 9);
  const order = [...pieces].sort((a, b) => rank(a) - rank(b) || b.l * b.w - a.l * a.w);
  const placed = new Map<string, FixedItem>();
  const stuck: string[] = [];
  /** Put a piece at a spot, with its chairs. */
  const put = (p: ArrangePiece, at: { x: number; y: number; rot: Rot }) => {
    placed.set(p.id, asPiece(p, at));
    for (const c of atDesk.get(p.id) ?? []) placed.set(c.p.id, seatAt(at, c));
  };
  for (const p of order) if (preset?.[p.id]) put(p, preset[p.id]);
  for (const p of order) {
    if (placed.has(p.id) || seated.has(p.id)) continue;
    const best = place(base, [...placed.values()], p, needs, thresholds, step, atDesk.get(p.id), seated);
    // The least bad spot, even when it narrows a way or a door (the notes say so); none only when the piece
    // is bigger than the floor left.
    if (best) put(p, best.at);
    else stuck.push(p.id);
  }
  // Second pass: each piece again, with all the others where they ended up.
  for (const p of order) {
    if (!placed.has(p.id) || preset?.[p.id] || seated.has(p.id)) continue;
    const chairs = atDesk.get(p.id) ?? [], mine = new Set([p.id, ...chairs.map((c) => c.p.id)]);
    const others = [...placed.values()].filter((f) => !mine.has(f.id));
    const cur = placed.get(p.id)!;
    const now = scoreRoom({ ...base, fixed: [...others, cur, ...chairs.map((c) => placed.get(c.p.id)!)] }, cur, p.text, needs, thresholds, seated);
    const best = place(base, others, p, needs, thresholds, step, chairs, seated);
    if (best && best.s > now + 1) put(p, best.at);
  }
  // Pieces that found no spot stay where they were, if they had one.
  const moves: Arranged['moves'] = {};
  for (const [id, f] of placed) moves[id] = { x: f.x, y: f.y, rot: f.rot };

  const final = { ...base, fixed: order.map((p) => placed.get(p.id) ?? (p.x !== undefined ? asPiece(p, { x: p.x, y: p.y!, rot: p.rot ?? 0 }) : null)).filter((x): x is FixedItem => x !== null) };
  const r = evaluateRoom(final, null, 3, thresholds);
  const widths = r.walkways.map((w) => w.width);
  const narrowest = widths.length && widths.every((w) => w !== null) ? Math.min(...(widths as number[])) : widths.length ? null : 200;
  const notes: string[] = [];
  if (!room.doors.length) notes.push('The room has no door yet, so the way in could not be kept clear. Add the door in Your room.');
  else if (narrowest === null) notes.push('Something still cannot be reached: the room is too full for every piece to have a way to it.');
  else if (narrowest < thresholds.green && narrowest >= doorCap(final)) notes.push(`Narrowest walkway ${narrowest} cm: as wide as the door lets through, so no layout does better.`);
  else notes.push(`Narrowest walkway ${narrowest} cm${narrowest >= thresholds.green ? '' : `, under the ${thresholds.green} cm ${needs.wheelchair ? 'a wheelchair needs' : 'we call clear'}`}.`);
  if (stuck.length) notes.push(`No room left for the ${stuck.map((id) => pieces.find((p) => p.id === id)?.label.toLowerCase()).join(' and ')}: left where ${stuck.length > 1 ? 'they were' : 'it was'}.`);
  const blocked = r.swings.filter((x) => x.maxAngle < 90);
  if (blocked.length) notes.push(`${blocked[0].swing.label} can't open fully: there isn't room for every piece clear of it.`);
  if (needs.wheelchair && r.turning) {
    const d = Math.floor((2 * r.turning.r) / 5) * 5;
    notes.push(d >= WHEELCHAIR_TURN ? `Room to turn a wheelchair round (${WHEELCHAIR_TURN} cm circle).` : `The widest open floor is ${d} cm: not the ${WHEELCHAIR_TURN} cm a wheelchair turns in.`);
  }
  if (needs.fengShui) {
    const warn = final.fixed.flatMap((f) => (f.kind === 'bed' ? bedFindings(final, f) : f.kind === 'desk' ? deskFindings(final, f) : [])).filter((f) => f.tone === 'warn');
    const which = ['bed', 'desk'].filter((k) => final.fixed.some((f) => f.kind === k));
    if (which.length) notes.push(warn.length ? `Feng Shui: ${warn.length} tip${warn.length > 1 ? 's' : ''} left that this room can't avoid (see the Feng Shui card).` : `Feng Shui: the ${which.join(' and the ')} follow${which.length > 1 ? '' : 's'} the tips.`);
    else notes.push('Feng Shui: its tips are for the bed and the desk, and this room has neither.');
  }
  if (needs.sun) {
    const hot = final.fixed.filter((f) => (f.kind === 'bed' || f.kind === 'desk' || f.kind === 'sofa') && sunOn(needs.sun!, f) > 0.1);
    notes.push(hot.length ? `Sun: the ${hot.map((f) => f.label.toLowerCase()).join(' and ')} still get${hot.length > 1 ? '' : 's'} afternoon sun: shade that window.` : 'Sun: nothing to sleep, sit or work at is in the afternoon sun.');
  }
  if (needs.qibla && r.prayer) notes.push(r.prayer.state === 'no' ? 'Qibla: no clear spot to pray is left with everything in.' : 'Qibla: a clear spot to pray is kept.');
  if (needs.children) {
    const risky = final.fixed.filter((f) => childPenalty(final, f) > 0);
    notes.push(risky.length ? `Children: the ${risky.map((f) => f.label.toLowerCase()).join(' and ')} still need${risky.length > 1 ? '' : 's'} attention (see the Children card).` : 'Children: tall storage stands against a wall to anchor, and nothing is a step up to a window.');
  }
  return { moves, stuck, notes, narrowest };
}
