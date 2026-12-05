import type { FixedItem, Room } from '../data/types';
import { frontDir } from './roomChecks';

type Bed = Pick<FixedItem, 'label' | 'x' | 'y' | 'rot' | 'l' | 'w'>;

export function bedTips(room: Room, bed: Bed): string[] {
  // The scene draws the pillow at local -X and rotates the model by rot + 180°.
  const footWall = ({ 0: 3, 90: 0, 180: 1, 270: 2 } as const)[bed.rot];
  const headWall = (footWall + 2) % 4;
  const alongWall = [bed.x, bed.y, room.width - bed.x, room.depth - bed.y];
  const overlaps = (opening: { wall: number; offset: number; width: number }) =>
    alongWall[opening.wall] + bed.w / 2 > opening.offset &&
    alongWall[opening.wall] - bed.w / 2 < opening.offset + opening.width;
  const tips: string[] = [];
  for (const door of room.doors) {
    if (door.wall === footWall && overlaps(door)) {
      tips.push(`${bed.label}: the foot faces ${door.label}. In feng shui, a doorway is a path for qi and a bed directly in that path is considered less sheltered. Try moving it sideways.`);
    }
  }
  const gap = [bed.y, room.width - bed.x, room.depth - bed.y, bed.x][headWall] - bed.l / 2;
  const openingBehind = [...room.windows, ...room.doors].some(o => o.wall === headWall && overlaps(o));
  if (openingBehind || gap > 10) {
    tips.push(`${bed.label}: try placing the head of the bed against a solid section of wall. In feng shui, solid backing symbolises stability and support.`);
  }
  const parallelToX = bed.rot % 180 === 0;
  const sideGaps = parallelToX ? [bed.y, room.depth - bed.y] : [bed.x, room.width - bed.x];
  if (Math.min(...sideGaps) - bed.w / 2 < 10) {
    tips.push(`${bed.label}: one long side is close to a wall. If you prefer access on both sides, try shifting the bed towards the centre.`);
  }
  return tips;
}

function openingCentre(room: Room, opening: Room['doors'][number] | Room['windows'][number]) {
  const mid = opening.offset + opening.width / 2;
  return [[mid, 0], [room.width, mid], [room.width - mid, room.depth], [0, room.depth - mid]][opening.wall];
}

export function deskTips(room: Room, desk: Bed): string[] {
  const [fx, fy] = frontDir(desk.rot);
  const seatX = desk.x + fx * desk.w / 2;
  const seatY = desk.y + fy * desk.w / 2;
  const tips: string[] = [];
  for (const door of room.doors) {
    const [x, y] = openingCentre(room, door);
    const behind = (x - seatX) * fx + (y - seatY) * fy;
    if (behind > 0) {
      tips.push(`${desk.label}: ${door.label} is behind the seated position. In feng shui, seeing arrivals symbolises being prepared. Try turning the desk.`);
    } else if (behind < 0 && (door.wall % 2 === 0 ? fy !== 0 : fx !== 0)
      && Math.abs((x - seatX) * fy - (y - seatY) * fx) < door.width / 2) {
      tips.push(`${desk.label}: your seat faces straight down the centre line of ${door.label}'s opening. Feng shui favours seeing the entrance from a sheltered position. Shift the desk to one side.`);
    }
  }
  return tips;
}

export function openingTips(room: Room): string[] {
  return room.doors.flatMap(door => room.windows.flatMap((window, index) => {
    if ((door.wall + 2) % 4 !== window.wall) return [];
    const axis = door.wall % 2;
    const distance = Math.abs(openingCentre(room, door)[axis] - openingCentre(room, window)[axis]);
    if (distance >= (door.width + window.width) / 2) return [];
    return [`${door.label} lines up with window ${index + 1} on the opposite wall. Some practitioners describe this as qi passing straight through. Try placing your chair outside that line.`];
  }));
}
