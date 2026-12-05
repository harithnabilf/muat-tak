// Chinese Feng Shui (风水) placement tips for the bed, the desk and the door, each with what to draw on the
// floor: a cultural tradition, said as one, not a prediction. The rules and their sources are in
// data/fengShuiGuide.
import type { FixedItem, Room } from '../data/types';
import type { Mark, Pt, Tone } from './layers';
import { frontDir } from './roomChecks';

type Piece = Pick<FixedItem, 'label' | 'x' | 'y' | 'rot' | 'l' | 'w'> & { h?: number };

/** One thing the tradition says about the layout: a tip to act on ('warn') or a sign it is already
 *  followed ('good'), with a short label for the side panel and what to draw on the floor (only the tips
 *  are labelled there too, to keep the room readable). */
export interface Finding { tone: Extract<Tone, 'good' | 'warn'>; text: string; label: string; marks: Mark[] }

/** Out of the room through each wall: 0 (y = 0), 1 (x = width), 2 (y = depth), 3 (x = 0). */
const OUT: Pt[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

function openingCentre(room: Room, opening: Room['doors'][number] | Room['windows'][number]): Pt {
  const mid = opening.offset + opening.width / 2;
  return ([[mid, 0], [room.width, mid], [room.width - mid, room.depth], [0, room.depth - mid]] as Pt[])[opening.wall];
}

export function bedFindings(room: Room, bed: Piece): Finding[] {
  // The scene draws the pillow at local -X and rotates the model by rot + 180°.
  const footWall = ({ 0: 3, 90: 0, 180: 1, 270: 2 } as const)[bed.rot];
  const headWall = (footWall + 2) % 4;
  const [ox, oy] = OUT[footWall];
  const foot: Pt = [bed.x + ox * bed.l / 2, bed.y + oy * bed.l / 2];
  // The head end of the mattress, where the mark is drawn (the floor behind a bed is hidden by it).
  const head: Pt = [bed.x - ox * (bed.l / 2 - 8), bed.y - oy * (bed.l / 2 - 8)];
  const top = bed.h === undefined ? 46 : bed.h >= 70 ? 33 : bed.h + 1; // a frame sold alone is drawn with a 32 cm platform
  const headEdge: [Pt, Pt] = [[head[0] - oy * bed.w / 2, head[1] + ox * bed.w / 2], [head[0] + oy * bed.w / 2, head[1] - ox * bed.w / 2]];
  const alongWall = [bed.x, bed.y, room.width - bed.x, room.depth - bed.y];
  const overlaps = (opening: { wall: number; offset: number; width: number }) =>
    alongWall[opening.wall] + bed.w / 2 > opening.offset &&
    alongWall[opening.wall] - bed.w / 2 < opening.offset + opening.width;
  const out: Finding[] = [];
  for (const door of room.doors) {
    if (door.wall === footWall && overlaps(door)) {
      out.push({
        tone: 'warn', label: 'Bed foot faces the door',
        text: `${bed.label}: the foot faces ${door.label}. In feng shui, a doorway is a path for qi and a bed directly in that path is considered less sheltered. Try moving it sideways.`,
        marks: [{ kind: 'line', from: foot, to: openingCentre(room, door), tone: 'warn', arrow: true, label: 'Foot faces the door' }],
      });
    }
  }
  const gap = [bed.y, room.width - bed.x, room.depth - bed.y, bed.x][headWall] - bed.l / 2;
  const openingBehind = [...room.windows, ...room.doors].some(o => o.wall === headWall && overlaps(o));
  if (openingBehind || gap > 10) {
    out.push({
      tone: 'warn', label: 'No solid wall behind the head',
      text: `${bed.label}: try placing the head of the bed against a solid section of wall. In feng shui, solid backing symbolises stability and support.`,
      marks: [{ kind: 'band', from: headEdge[0], to: headEdge[1], width: 10, h: top, tone: 'warn', label: openingBehind ? 'Opening behind the head' : 'No wall behind the head' }],
    });
  } else {
    out.push({
      tone: 'good', label: 'Head against a solid wall', text: `${bed.label}: the head is against a solid wall.`,
      marks: [{ kind: 'band', from: headEdge[0], to: headEdge[1], width: 10, h: top, tone: 'good' }],
    });
  }
  const parallelToX = bed.rot % 180 === 0;
  const sideGaps = parallelToX ? [bed.y, room.depth - bed.y] : [bed.x, room.width - bed.x];
  if (Math.min(...sideGaps) - bed.w / 2 < 10) {
    out.push({ tone: 'warn', label: 'One side against a wall', text: `${bed.label}: one long side is close to a wall. If you prefer access on both sides, try shifting the bed towards the centre.`, marks: [] });
  }
  return out;
}

export function deskFindings(room: Room, desk: Piece): Finding[] {
  const [fx, fy] = frontDir(desk.rot);
  const seat: Pt = [desk.x + fx * desk.w / 2, desk.y + fy * desk.w / 2];
  const out: Finding[] = [];
  for (const door of room.doors) {
    const c = openingCentre(room, door);
    const behind = (c[0] - seat[0]) * fx + (c[1] - seat[1]) * fy;
    if (behind > 0) {
      out.push({
        tone: 'warn', label: 'Door behind your seat',
        text: `${desk.label}: ${door.label} is behind the seated position. In feng shui, seeing arrivals symbolises being prepared. Try turning the desk.`,
        marks: [{ kind: 'line', from: seat, to: c, tone: 'warn', arrow: true, label: 'Door behind your seat' }],
      });
    } else if (behind < 0 && (door.wall % 2 === 0 ? fy !== 0 : fx !== 0)
      && Math.abs((c[0] - seat[0]) * fy - (c[1] - seat[1]) * fx) < door.width / 2) {
      out.push({
        tone: 'warn', label: 'Seat faces straight at the door',
        text: `${desk.label}: your seat faces straight down the centre line of ${door.label}'s opening. Feng shui favours seeing the entrance from a sheltered position. Shift the desk to one side.`,
        marks: [{ kind: 'line', from: seat, to: c, tone: 'warn', arrow: true, label: 'Seat faces straight at the door' }],
      });
    } else if (behind < 0) {
      out.push({
        tone: 'good', label: 'Door in view from the seat', text: `${desk.label}: you can see ${door.label} from your seat.`,
        marks: [{ kind: 'line', from: seat, to: c, tone: 'good', dashed: true }],
      });
    }
  }
  return out;
}

export function openingFindings(room: Room): Finding[] {
  return room.doors.flatMap(door => room.windows.flatMap((window, index) => {
    if ((door.wall + 2) % 4 !== window.wall) return [];
    const axis = door.wall % 2;
    const d = openingCentre(room, door), w = openingCentre(room, window);
    if (Math.abs(d[axis] - w[axis]) >= (door.width + window.width) / 2) return [];
    return [{
      tone: 'warn' as const, label: 'Door lines up with a window',
      text: `${door.label} lines up with window ${index + 1} on the opposite wall. Some practitioners describe this as qi passing straight through. Try placing your chair outside that line.`,
      marks: [{ kind: 'line' as const, from: d, to: w, tone: 'warn' as const, dashed: true, label: 'Door lines up with the window' }],
    }];
  }));
}

/** Everything the tradition says about this layout: the beds, the desks, then the openings. */
export function fengShuiFindings(room: Room, beds: Piece[], desks: Piece[]): Finding[] {
  return [...beds.flatMap((b) => bedFindings(room, b)), ...desks.flatMap((d) => deskFindings(room, d)), ...openingFindings(room)];
}

const tips = (f: Finding[]) => f.filter((x) => x.tone === 'warn').map((x) => x.text);
export const bedTips = (room: Room, bed: Piece): string[] => tips(bedFindings(room, bed));
export const deskTips = (room: Room, desk: Piece): string[] => tips(deskFindings(room, desk));
export const openingTips = (room: Room): string[] => tips(openingFindings(room));
