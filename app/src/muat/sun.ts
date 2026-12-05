// Where the sun comes in: the sun's position (NOAA's general solar position formulas, with the equation of
// time), which way each window faces, and the patches of floor the sun reaches through it in the morning
// and in the hot afternoon. Deterministic, no AI. Advice follows Malaysia's Building Energy Efficiency
// Technical Guideline for Passive Design (BSEEP): expose windows to the north and south, limit the east
// and west, where the sun is low and strikes the glass straight on.
import type { Room, RoomWindow } from '../data/types';
import type { Mark, Pt } from './layers';
import { roomHeading } from './direction';
import { compassWords, dirOf, norm360, PLACES } from './prayer';
import { CELL, footprint, WALL_N, WALL_T, wallStart, type Placed } from './roomChecks';

const rad = Math.PI / 180;

/** The sun seen from a place at a moment: azimuth clockwise from true north and altitude above the
 *  horizon, degrees. */
export function sunPosition(at: Date, lat: number, lon: number): { azimuth: number; altitude: number } {
  const y = at.getUTCFullYear();
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const day = Math.floor((at.getTime() - Date.UTC(y, 0, 1)) / 86400000) + 1;
  const hour = at.getUTCHours() + at.getUTCMinutes() / 60 + at.getUTCSeconds() / 3600;
  const g = ((2 * Math.PI) / (leap ? 366 : 365)) * (day - 1 + (hour - 12) / 24);
  // Equation of time (minutes) and declination (radians).
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const solarMinutes = hour * 60 + eqt + 4 * lon;
  const ha = (solarMinutes / 4 - 180) * rad;
  const phi = lat * rad;
  const cosZen = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(ha);
  const altitude = 90 - Math.acos(Math.max(-1, Math.min(1, cosZen))) / rad;
  const azimuth = norm360(Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(phi) - Math.tan(decl) * Math.cos(phi)) / rad + 180);
  return { azimuth, altitude };
}

/** Where the room is, for the sun: the place to pray's city when it has one, else Kuala Lumpur (the sun's
 *  path differs little across Peninsular Malaysia). Coordinates are never kept with the room. */
export function roomPlace(room: Pick<Room, 'prayer'>): { name: string; lat: number; lon: number } {
  return PLACES.find((p) => p.name === room.prayer?.qiblaFrom) ?? PLACES[0];
}

/** Out of the room through each wall, as an angle clockwise from facing the far wall. */
const OUT_ANGLE = [180, 90, 0, 270];

/** The compass bearing a window looks out towards. */
export function windowFacing(room: Pick<Room, 'heading' | 'prayer'>, w: Pick<RoomWindow, 'wall'>): number | null {
  const h = roomHeading(room);
  return h === null ? null : norm360(h + OUT_ANGLE[w.wall]);
}

/** Top of a window above the floor when it isn't measured: a common head height, our assumption. */
export const WINDOW_HEAD = 210;
/** Sill height when it isn't measured: our assumption. */
export const WINDOW_SILL = 90;

/** The floor the sun reaches through one window at one moment, as a polygon on the plan (it may run past
 *  the walls), or null when the sun is down or on the other side of the wall. */
export function sunPatch(room: Room, w: RoomWindow, sun: { azimuth: number; altitude: number }): Pt[] | null {
  const h = roomHeading(room);
  if (h === null || sun.altitude <= 2) return null;
  const [sx, sy] = dirOf(norm360(sun.azimuth - h)); // towards the sun, on the plan
  const [nx, ny] = WALL_N[w.wall]; // into the room
  if (sx * nx + sy * ny >= -0.02) return null; // the sun is not outside this wall
  const reach = 1 / Math.tan(sun.altitude * rad); // floor distance per cm of height
  const [x0, y0] = wallStart(room, w.wall), [tx, ty] = WALL_T[w.wall];
  const along = (t: number, z: number): Pt => [x0 + tx * t - sx * z * reach, y0 + ty * t - sy * z * reach];
  const sill = w.sill ?? WINDOW_SILL, head = Math.max(sill + 10, WINDOW_HEAD);
  return [along(w.offset, sill), along(w.offset + w.width, sill), along(w.offset + w.width, head), along(w.offset, head)];
}

function inside(p: Pt, poly: Pt[]): boolean {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    if (c !== 0) { if (s === 0) s = Math.sign(c); else if (Math.sign(c) !== s) return false; }
  }
  return true;
}

/** Every half hour of daylight on one day, 7:00 to 18:30 Malaysia time. */
export function sunMoments(day: Date): Date[] {
  const out: Date[] = [];
  // Malaysia is UTC+8: midnight there, on the date it is there.
  const local = new Date(day.getTime() + 8 * 3600e3);
  const base = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - 8 * 3600e3;
  for (let m = 7 * 60; m <= 18 * 60 + 30; m += 30) out.push(new Date(base + m * 60e3));
  return out;
}

/** The hot afternoon sun: past the meridian, in the western half of the sky. In Kuala Lumpur that is from
 *  about 13:00 (about 12:15 in Kota Kinabalu), not from 12:00 by the clock: the time zone runs ahead of the sun. */
export const isAfternoon = (sun: { azimuth: number }) => sun.azimuth > 180;

export interface SunWindow { id: string; index: number; facing: number; words: string; afternoon: boolean; morning: boolean }
export interface SunResult {
  /** Floor tinted square by square: 3 morning sun, 4 afternoon sun. */
  tones: Uint8Array; nx: number; ny: number;
  windows: SunWindow[];
}

/** The last answer: furniture doesn't change it, so dragging a piece doesn't work it out again. */
let lastSun: { key: string; out: SunResult | null } | null = null;

/** The sun through every window over one day. */
export function sunOver(room: Room, day: Date): SunResult | null {
  const key = JSON.stringify([room.width, room.depth, room.windows, roomHeading(room), roomPlace(room).name, day.getTime()]);
  if (lastSun?.key !== key) lastSun = { key, out: workSunOver(room, day) };
  return lastSun.out;
}

function workSunOver(room: Room, day: Date): SunResult | null {
  if (roomHeading(room) === null) return null;
  const place = roomPlace(room);
  const nx = Math.round(room.width / CELL), ny = Math.round(room.depth / CELL);
  const tones = new Uint8Array(nx * ny);
  const moments = sunMoments(day).map((at) => { const sun = sunPosition(at, place.lat, place.lon); return { sun, afternoon: isAfternoon(sun) }; });
  const windows: SunWindow[] = room.windows.map((w, index) => {
    let morning = false, afternoon = false;
    for (const m of moments) {
      const poly = sunPatch(room, w, m.sun);
      if (!poly) continue;
      const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
      const i0 = Math.max(0, Math.floor(Math.min(...xs) / CELL)), i1 = Math.min(nx - 1, Math.floor(Math.max(...xs) / CELL));
      const j0 = Math.max(0, Math.floor(Math.min(...ys) / CELL)), j1 = Math.min(ny - 1, Math.floor(Math.max(...ys) / CELL));
      let hit = false;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        if (!inside([(i + 0.5) * CELL, (j + 0.5) * CELL], poly)) continue;
        hit = true;
        const c = j * nx + i;
        if (m.afternoon) tones[c] = 4; else if (!tones[c]) tones[c] = 3;
      }
      if (hit) { if (m.afternoon) afternoon = true; else morning = true; }
    }
    const facing = windowFacing(room, w)!;
    return { id: w.id, index, facing, words: compassWords(facing), afternoon, morning };
  });
  return { tones, nx, ny, windows };
}

/** The pieces the afternoon sun falls on: a tenth of one, or about a tenth of a square metre, is enough to
 *  feel the heat. The new item is named "new …". */
export function hotPieces(room: Room, s: SunResult, placed: Placed | null): string[] {
  const pieces = [...room.fixed, ...(placed ? [{ ...placed, label: `new ${placed.label.toLowerCase()}` }] : [])];
  return pieces.filter((p) => { const f = sunOn(s, p), r = footprint(p); return f > 0 && (f >= 0.1 || f * (r.x1 - r.x0) * (r.y1 - r.y0) >= 1000); }).map((p) => p.label);
}

/** How much of a placed piece's floor the afternoon sun reaches, 0 to 1. */
export function sunOn(s: SunResult, p: Pick<Placed, 'x' | 'y' | 'l' | 'w' | 'rot'>): number {
  const r = footprint(p);
  let n = 0, all = 0;
  for (let j = Math.max(0, Math.floor(r.y0 / CELL)); j < Math.min(s.ny, Math.ceil(r.y1 / CELL)); j++)
    for (let i = Math.max(0, Math.floor(r.x0 / CELL)); i < Math.min(s.nx, Math.ceil(r.x1 / CELL)); i++) { all++; if (s.tones[j * s.nx + i] === 4) n++; }
  return all ? n / all : 0;
}

/** The sun layer: the floor the sun reaches today, morning and afternoon, and a word on each window that
 *  takes the afternoon sun. */
export function sunMarks(room: Room, s: SunResult): Mark[] {
  const marks: Mark[] = [{ kind: 'floor', nx: s.nx, ny: s.ny, tones: s.tones }];
  for (const w of s.windows) {
    const win = room.windows[w.index];
    const [x0, y0] = wallStart(room, win.wall), [tx, ty] = WALL_T[win.wall], [nx, ny] = WALL_N[win.wall];
    const mid = win.offset + win.width / 2;
    const at: Pt = [x0 + tx * mid + nx * 20, y0 + ty * mid + ny * 20];
    if (w.afternoon) marks.push({ kind: 'note', at, tone: 'warn', label: `Faces ${w.words}: afternoon sun` });
  }
  return marks;
}
