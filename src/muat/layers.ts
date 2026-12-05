// What the switches above the 3D room draw on its floor, as plain data in room centimetres (x along the
// door wall, y into the room), so it can be tested without a browser. three/Marks.tsx draws it.
import type { Room } from '../data/types';
import type { PrayerSpot } from './prayer';
import { CELL, WALL_N, WALL_T, WHEELCHAIR_TURN, WHEELCHAIR_WALKWAY, wallStart, type MuatResult } from './roomChecks';

export type Tone = 'good' | 'warn' | 'bad' | 'info';
export type Pt = [number, number];
export type Mark =
  /** A line on the floor, with an arrowhead at `to` when `arrow` is set. */
  | { kind: 'line'; from: Pt; to: Pt; tone: Tone; dashed?: boolean; arrow?: boolean; label?: string }
  /** A flat strip `width` cm wide from `from` to `to`, on the floor or `h` cm above it (on a bed). */
  | { kind: 'band'; from: Pt; to: Pt; width: number; tone: Tone; label?: string; h?: number }
  /** A circle on the floor. */
  | { kind: 'ring'; at: Pt; r: number; tone: Tone; label?: string }
  /** Floor tinted square by square (CELL cm, rows from y = 0): 0 none, 1 good, 2 warn, 3 morning sun,
   *  4 afternoon sun. */
  | { kind: 'floor'; nx: number; ny: number; tones: Uint8Array }
  /** A label alone. */
  | { kind: 'note'; at: Pt; tone: Tone; label: string }
  /** A prayer mat on a spot facing the qibla. */
  | { kind: 'mat'; spot: PrayerSpot; tight: boolean; label?: string };

/** A door's clear width against what a wheelchair needs. */
export interface DoorWidth { id: string; label: string; width: number; ok: boolean; a: Pt; b: Pt }

/** Each door's opening, its two ends a few cm inside the room, and whether a wheelchair gets through. */
export function doorWidths(room: Room): DoorWidth[] {
  return room.doors.map((d) => {
    const [sx, sy] = wallStart(room, d.wall), [tx, ty] = WALL_T[d.wall], [nx, ny] = WALL_N[d.wall];
    const end = (t: number): Pt => [sx + tx * t + nx * 3, sy + ty * t + ny * 3];
    return { id: d.id, label: d.label, width: Math.round(d.width), ok: d.width >= WHEELCHAIR_WALKWAY.amber, a: end(d.offset), b: end(d.offset + d.width) };
  });
}

/** The floor a wheelchair can cover coming in from the door: green where its way there is at least 90 cm
 *  wide all along, amber where it is 80 to 90 cm. The door itself is left out (it is shown on its own), so
 *  a narrow door doesn't hide the rest of the room. Each place the chair's centre can reach is painted as
 *  wide as the chair's way, so the tint covers the floor the chair passes over. */
export function wheelchairFloor(room: Room, c: MuatResult['clearance']): Extract<Mark, { kind: 'floor' }> | null {
  if (!room.doors.length) return null;
  const { nx, ny, clear } = c;
  // Start on the floor just inside each door, up to 60 cm in.
  const seeds: number[] = [];
  for (const d of room.doors) {
    const [sx, sy] = wallStart(room, d.wall), [tx, ty] = WALL_T[d.wall], [mx, my] = WALL_N[d.wall];
    for (let a = d.offset + CELL / 2; a < d.offset + d.width; a += CELL)
      for (let b = CELL / 2; b < 60; b += CELL) {
        const i = Math.floor((sx + tx * a + mx * b) / CELL), j = Math.floor((sy + ty * a + my * b) / CELL);
        if (i >= 0 && j >= 0 && i < nx && j < ny) seeds.push(j * nx + i);
      }
  }
  const tones = new Uint8Array(nx * ny);
  let any = false;
  // Tight first, then clear over it.
  for (const [half, tone] of [[WHEELCHAIR_WALKWAY.amber / 2, 2], [WHEELCHAIR_WALKWAY.green / 2, 1]] as const) {
    const seen = new Uint8Array(nx * ny), q: number[] = [];
    for (const s of seeds) if (!seen[s] && clear[s] >= half) { seen[s] = 1; q.push(s); }
    for (let k = 0; k < q.length; k++) {
      const i = q[k], x = i % nx, y = (i - x) / nx;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x2 = x + dx, y2 = y + dy;
        if (x2 < 0 || y2 < 0 || x2 >= nx || y2 >= ny) continue;
        const j = y2 * nx + x2;
        if (!seen[j] && clear[j] >= half) { seen[j] = 1; q.push(j); }
      }
    }
    const R = Math.floor(half / CELL);
    for (const i of q) {
      const x = i % nx, y = (i - x) / nx;
      for (let dy = -R; dy <= R; dy++) {
        const y2 = y + dy;
        if (y2 < 0 || y2 >= ny) continue;
        for (let dx = -R; dx <= R; dx++) {
          const x2 = x + dx;
          if (x2 >= 0 && x2 < nx && dx * dx + dy * dy <= R * R) tones[y2 * nx + x2] = tone;
        }
      }
    }
    if (q.length) any = true;
  }
  return any ? { kind: 'floor', nx, ny, tones } : null;
}

/** Whether a wheelchair can turn round: the biggest clear circle the door leads to, against 150 cm. */
export function turningSpace(r: MuatResult): { at: Pt; d: number; ok: boolean } | null {
  if (!r.turning) return null;
  const d = Math.floor((2 * r.turning.r) / CELL) * CELL;
  return { at: [r.turning.x, r.turning.y], d, ok: d >= WHEELCHAIR_TURN };
}

/** The wheelchair layer: the floor a chair can cover, each door's width, and where it can turn round. */
export function wheelchairMarks(room: Room, r: MuatResult): Mark[] {
  const marks: Mark[] = [];
  const floor = wheelchairFloor(room, r.clearance);
  if (floor) marks.push(floor);
  for (const d of doorWidths(room)) {
    // Coloured only: the walkway mark at a narrow door says how much it lets through, and the side panel
    // lists every door's width against what a chair needs.
    marks.push({ kind: 'line', from: d.a, to: d.b, tone: d.ok ? 'good' : 'warn' });
  }
  const t = turningSpace(r);
  if (t) {
    marks.push(t.ok
      ? { kind: 'ring', at: t.at, r: WHEELCHAIR_TURN / 2, tone: 'good', label: `Room to turn round · ${WHEELCHAIR_TURN} cm` }
      : { kind: 'ring', at: t.at, r: t.d / 2, tone: 'warn', label: `Widest turn ${t.d} cm · needs ${WHEELCHAIR_TURN}` });
  }
  return marks;
}
