// Where a piece may stand on the floor: the same rules for the 2D plan and the 3D room.
// Centres snap to a 5 cm grid, the footprint stays inside the walls, and a piece within 8 cm of a
// wall is pushed against it (people put furniture against walls, not 3 cm off them).

export type Rot = 0 | 90 | 180 | 270;
interface Sized { l: number; w: number; rot: Rot }
type Floor = { width: number; depth: number };

const GRID = 5, WALL_SNAP = 8;

/** Half the footprint along x and along y, for the piece turned by rot. */
export function halfExtent(it: Sized): [number, number] {
  const side = it.rot === 0 || it.rot === 180;
  return [(side ? it.l : it.w) / 2, (side ? it.w : it.l) / 2];
}

function inside(v: number, half: number, len: number): number {
  if (2 * half >= len) return len / 2; // wider than the room: centre it, the checks report the overlap
  return Math.min(len - half, Math.max(half, v));
}

function onAxis(v: number, half: number, len: number): number {
  if (2 * half >= len) return len / 2;
  let x = inside(Math.round(v / GRID) * GRID, half, len);
  if (x - half < WALL_SNAP) x = half;
  if (len - half - x < WALL_SNAP) x = len - half;
  return x;
}

/** The spot a dragged piece lands on when its centre is wanted at (x, y). */
export function placeOnFloor(room: Floor, it: Sized, x: number, y: number): [number, number] {
  const [ex, ey] = halfExtent(it);
  return [onAxis(x, ex, room.width), onAxis(y, ey, room.depth)];
}

/** Against a wall where it would land against one; otherwise exactly where it was pulled to. */
function followAxis(v: number, half: number, len: number): number {
  const land = onAxis(v, half, len);
  return land === half || land === len - half ? land : inside(v, half, len);
}

/** Where a piece is drawn while a finger or the mouse drags it: inside the walls and off the grid, so it
 *  follows smoothly, and against a wall whenever it would land there. When it is let go it lands on
 *  placeOnFloor's spot, at most half a grid step (2.5 cm) away. */
export function followOnFloor(room: Floor, it: Sized, x: number, y: number): [number, number] {
  const [ex, ey] = halfExtent(it);
  return [followAxis(x, ex, room.width), followAxis(y, ey, room.depth)];
}

/** The piece turned 90°, moved only as far as needed to stay inside the walls. */
export function turnOnFloor(room: Floor, it: Sized & { x: number; y: number }): { x: number; y: number; rot: Rot } {
  const rot = ((it.rot + 90) % 360) as Rot;
  const [ex, ey] = halfExtent({ ...it, rot });
  return { x: inside(it.x, ex, room.width), y: inside(it.y, ey, room.depth), rot };
}
