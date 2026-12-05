// Which way the room faces, and what follows from it on the floor: the compass points round the room and
// the qibla. The room's direction is one compass bearing, kept with the place to pray when the room has
// one (where it was first asked for), otherwise on the room itself.
import type { Room } from '../data/types';
import type { Mark, Pt } from './layers';
import { compassWords, dirOf, findPrayerSpot, MAT_DEFAULT, newPrayer, norm360, type PrayerSpot } from './prayer';
import type { MuatResult, Placed } from './roomChecks';

/** The compass bearing, degrees clockwise from north, of the way you face standing at the door wall looking
 *  at the far wall (+y on the plan); null until it is set. */
export function roomHeading(room: Pick<Room, 'heading' | 'prayer'>): number | null {
  return room.prayer?.heading ?? room.heading ?? null;
}

/** Where a compass bearing points in the room: degrees clockwise from facing the far wall. */
export function inRoom(room: Pick<Room, 'heading' | 'prayer'>, bearing: number): number | null {
  const h = roomHeading(room);
  return h === null ? null : norm360(bearing - h);
}

/** "straight ahead" / "40° to the right of straight ahead", facing the far wall from the door wall. */
export function fromDoorWall(a: number): string {
  const r = Math.round(a);
  if (r === 0 || r === 360) return 'straight ahead';
  if (r === 180) return 'straight behind you';
  return r < 180 ? `${r}° to the right of straight ahead` : `${360 - r}° to the left of straight ahead`;
}

/** N, E, S and W just outside the walls, where those directions leave the room. */
export function compassMarks(room: Room): Mark[] {
  if (roomHeading(room) === null) return [];
  const cx = room.width / 2, cy = room.depth / 2;
  return ([[0, 'N'], [90, 'E'], [180, 'S'], [270, 'W']] as const).map(([b, letter]) => {
    const [dx, dy] = dirOf(inRoom(room, b)!);
    // Out to the walls along that direction, then a little further.
    const t = Math.min(dx ? (room.width / 2) / Math.abs(dx) : Infinity, dy ? (room.depth / 2) / Math.abs(dy) : Infinity) + 30;
    return { kind: 'note' as const, at: [cx + dx * t, cy + dy * t] as Pt, tone: 'info' as const, label: letter };
  });
}

type Suggested = { angle: number; qibla: number; from: string; spot: PrayerSpot | null; roomy: boolean };
/** The last answer, for the qibla card and the qibla layer asking about the same room in one render. */
let lastSuggested: { room: Room; placed: Placed | null; out: Suggested | null } | null = null;

/** Where to pray when the room has no place set yet: the clear spot the prayer check would keep, facing
 *  the qibla from the room's city (Kuala Lumpur until one is chosen). A room with its own place to pray
 *  has its spot from the prayer check, so none is looked for here. */
export function suggestedPrayer(room: Room, placed: Placed | null): Suggested | null {
  if (lastSuggested && lastSuggested.room === room && lastSuggested.placed === placed) return lastSuggested.out;
  const p = room.prayer ?? newPrayer();
  const angle = inRoom(room, p.qibla);
  const f = angle === null || room.prayer ? null : findPrayerSpot(room, placed, angle, MAT_DEFAULT);
  const out = angle === null ? null : { angle, qibla: p.qibla, from: p.qiblaFrom, spot: f?.spot ?? null, roomy: !!f?.roomy };
  lastSuggested = { room, placed, out };
  return out;
}

/** The qibla layer: an arrow along the qibla and a mat on the spot to pray (the room's own when it has a
 *  place to pray, which the room already draws; else the suggested one). The compass points are drawn
 *  once for this and the sun layer (compassMarks). */
export function qiblaMarks(room: Room, result: MuatResult, placed: Placed | null): Mark[] {
  const s = suggestedPrayer(room, placed);
  if (!s) return [];
  const own = result.prayer?.spot ?? null;
  const spot = own ?? s.spot;
  const [dx, dy] = dirOf(s.angle);
  const from: Pt = spot ? [spot.x, spot.y] : [room.width / 2, room.depth / 2];
  const len = Math.min(room.width, room.depth) * 0.4;
  const marks: Mark[] = [];
  if (spot && !own) marks.push({ kind: 'mat', spot, tight: !s.roomy, label: 'A clear spot to pray' });
  marks.push({ kind: 'line', from, to: [from[0] + dx * len, from[1] + dy * len], tone: 'good', arrow: true, label: `Qibla ${Math.round(s.qibla)}° ${compassWords(s.qibla)}` });
  return marks;
}
