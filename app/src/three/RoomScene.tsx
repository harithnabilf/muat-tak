// The rented room in 3D at true scale (cm). Tap a piece to select it, drag it on the floor with a mouse or
// a finger: it follows smoothly and lands on the 5 cm grid, inside the walls (the same rules as the plan);
// door swings and the narrowest walkways are recomputed as it moves by the deterministic checks in
// muat/roomChecks.
import { Line, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { FixedItem, Room } from '../data/types';
import { followOnFloor, placeOnFloor } from '../muat/place';
import { footprint, itemDoorSwings, roomDoorSwings, type MuatResult, type Placed, type Swing, type Walkway } from '../muat/roomChecks';
import type { Mark } from '../muat/layers';
import { Furniture } from './Furniture';
import { PrayerMat } from './PrayerMat';
import { Label3D } from './Label3D';
import { Marks } from './Marks';
import { planks, StudioLight } from './look';
import { WINDOW_HEAD, WINDOW_SILL } from '../muat/sun';

const V = (x: number, y: number, h = 0) => new THREE.Vector3(x, h, -y);
const rotY = (rot: number) => (rot * Math.PI) / 180 + Math.PI;

function SwingArc({ s, maxAngle, label = true }: { s: Swing; maxAngle: number; label?: boolean }) {
  const blocked = maxAngle < 90;
  const pts = useMemo(() => {
    const out: THREE.Vector3[] = [V(s.hinge[0], s.hinge[1], 0.6)];
    for (let d = 0; d <= 90; d += 3) {
      const a = (d * Math.PI) / 180;
      out.push(V(s.hinge[0] + s.width * (s.closed[0] * Math.cos(a) + s.open[0] * Math.sin(a)), s.hinge[1] + s.width * (s.closed[1] * Math.cos(a) + s.open[1] * Math.sin(a)), 0.6));
    }
    out.push(V(s.hinge[0], s.hinge[1], 0.6));
    return out;
  }, [s]);
  const shape = useMemo(() => {
    const sh = new THREE.Shape();
    sh.moveTo(pts[0].x, -pts[0].z);
    for (const p of pts.slice(1)) sh.lineTo(p.x, -p.z);
    return sh;
  }, [pts]);
  const leafAngle = (maxAngle * Math.PI) / 180;
  const leafEnd = V(s.hinge[0] + s.width * (s.closed[0] * Math.cos(leafAngle) + s.open[0] * Math.sin(leafAngle)), s.hinge[1] + s.width * (s.closed[1] * Math.cos(leafAngle) + s.open[1] * Math.sin(leafAngle)), 0);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.5, 0]}>
        <shapeGeometry args={[shape]} />
        <meshBasicMaterial color={blocked ? '#ff3b30' : '#8e8e93'} transparent opacity={blocked ? 0.32 : 0.1} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <Line points={pts.slice(1, -1)} color={blocked ? '#d70015' : '#8e8e93'} lineWidth={blocked ? 2.5 : 1.2} dashed={!blocked} dashSize={4} gapSize={3} />
      {/* the leaf, opened as far as it can go */}
      <mesh position={[(s.hinge[0] + leafEnd.x) / 2, 100, (-s.hinge[1] + leafEnd.z) / 2]} rotation-y={Math.atan2(-(leafEnd.z + s.hinge[1]), leafEnd.x - s.hinge[0])}>
        <boxGeometry args={[s.width, 200, 3]} />
        <meshStandardMaterial color={blocked ? '#ffb3ad' : '#f2efe9'} transparent opacity={s.owner ? 0 : 0.9} />
      </mesh>
      {blocked && label && (
        <Label3D position={[leafEnd.x, 20, leafEnd.z]} className="label3d red">{s.owner ? 'Doors blocked' : 'Door blocked'}</Label3D>
      )}
    </group>
  );
}

const WALL_T: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const WALL_N: [number, number][] = [[0, 1], [-1, 0], [0, -1], [1, 0]];
function wallStart(room: Room, wall: number): [number, number] {
  return wall === 0 ? [0, 0] : wall === 1 ? [room.width, 0] : wall === 2 ? [room.width, room.depth] : [0, room.depth];
}

/** Where a window shows in the cut-away wall: from its sill (taken as usual when not measured) up to the cut. */
const windowSill = (w: Room['windows'][number]) => Math.max(0, w.sill ?? WINDOW_SILL);

/** A vertical fade (opaque at the bottom, clear at the top) for the part of a window above the cut-away wall. */
let fadeTex: THREE.Texture | null = null;
function fadeUp(): THREE.Texture {
  if (fadeTex) return fadeTex;
  const c = document.createElement('canvas');
  c.width = 4; c.height = 64;
  const g = c.getContext('2d')!, grad = g.createLinearGradient(0, 64, 0, 0);
  grad.addColorStop(0, '#fff'); grad.addColorStop(1, '#000');
  g.fillStyle = grad; g.fillRect(0, 0, 4, 64);
  fadeTex = new THREE.CanvasTexture(c);
  return fadeTex;
}

/** One window, drawn as a window and not a bar: the wall stops at the sill, and a slim white frame holds the glass
 *  (two panes on a wide window), with a window board on the room side. Where the wall is cut away, the frame and
 *  glass carry on a little above the cut and fade out, so the window reads at a glance without hiding the room.
 *  On the near wall (the see-through door wall) it stops at the cut. A window set higher than the cut stands on
 *  the wall as a short strip of framed glass. */
function WindowIn({ room, win, H, t }: { room: Room; win: Room['windows'][number]; H: number; t: number }) {
  const [sx, sy] = wallStart(room, win.wall), [tx, ty] = WALL_T[win.wall], [nx, ny] = WALL_N[win.wall];
  const rot = Math.atan2(ty, tx);
  const F = 5, GHOST = 45; // frame profile; how far the window shows above the cut, cm
  /** A box along the wall: from `a` to `b` along it, `h0` to `h1` up, `d` deep, centred `inset` cm into the room. */
  const piece = (key: string, a: number, b: number, h0: number, h1: number, d: number, inset: number, mat: React.ReactNode) => {
    const mid = (a + b) / 2, x = sx + tx * mid + nx * inset, y = sy + ty * mid + ny * inset;
    return <mesh key={key} position={[x, (h0 + h1) / 2, -y]} rotation-y={rot} receiveShadow><boxGeometry args={[b - a, h1 - h0, d]} />{mat}</mesh>;
  };
  const near = win.wall === 0;
  const FRAME = '#f7f6f3', GLASS = '#bcdcf2';
  const frame = <meshStandardMaterial color={FRAME} roughness={0.45} transparent={near} opacity={near ? 0.6 : 1} />;
  const glass = <meshPhysicalMaterial color={GLASS} roughness={0.04} transparent opacity={near ? 0.3 : 0.45} clearcoat={1} clearcoatRoughness={0.05} depthWrite={false} />;
  const fadedFrame = <meshStandardMaterial color={FRAME} roughness={0.45} transparent alphaMap={fadeUp()} depthWrite={false} />;
  const fadedGlass = <meshPhysicalMaterial color={GLASS} roughness={0.04} transparent opacity={0.45} alphaMap={fadeUp()} clearcoat={1} clearcoatRoughness={0.05} depthWrite={false} />;
  // Kept inside the wall, as its gap in the wall is (a window typed past a corner is flagged in the editor).
  const len = win.wall % 2 === 0 ? room.width : room.depth;
  const a = Math.max(0, win.offset), b = Math.min(len, win.offset + win.width), sill = windowSill(win);
  if (b - a < 2 * F + 2) return null;
  const head = Math.max(sill + 30, WINDOW_HEAD);
  const low = sill < H - 12; // the wall is cut away down to its sill
  const parts: React.ReactNode[] = [];
  const mullion = win.width >= 90;
  if (low) {
    if (sill > 0) parts.push(piece('below', a, b, 0, sill, t, -t / 2, <meshStandardMaterial color="#fbfaf7" roughness={0.9} transparent={near} opacity={near ? 0.5 : 1} />));
    parts.push(piece('jamb-a', a, a + F, sill, H, t + 1, -t / 2, frame), piece('jamb-b', b - F, b, sill, H, t + 1, -t / 2, frame));
    parts.push(piece('rail', a, b, sill, sill + F, t + 1, -t / 2, frame));
    if (mullion) parts.push(piece('mullion', (a + b) / 2 - 2, (a + b) / 2 + 2, sill, H, t, -t / 2, frame));
    parts.push(piece('glass', a + F, b - F, sill + F, H, 0.8, -t / 2, glass));
    // The window board, a ledge on the room side at the sill.
    parts.push(piece('board', a - 3, b + 3, sill - 2, sill + 0.5, 6, 2, <meshStandardMaterial color="#ffffff" roughness={0.35} transparent={near} opacity={near ? 0.6 : 1} />));
    // Above the cut: the same frame and glass, fading out (not on the near wall, which would hide the room).
    if (!near) {
      const top = Math.min(head, H + GHOST);
      parts.push(piece('ghost-a', a, a + F, H, top, t + 1, -t / 2, fadedFrame), piece('ghost-b', b - F, b, H, top, t + 1, -t / 2, fadedFrame));
      if (mullion) parts.push(piece('ghost-m', (a + b) / 2 - 2, (a + b) / 2 + 2, H, top, t, -t / 2, fadedFrame));
      parts.push(piece('ghost-glass', a + F, b - F, H, top, 0.8, -t / 2, fadedGlass));
    }
  } else {
    // Set higher than the cut: a short strip of framed glass along the top of the wall.
    const h0 = H, h1 = H + 14;
    parts.push(piece('strip-frame', a, b, h0, h0 + 3, t + 1, -t / 2, frame), piece('strip-head', a, b, h1 - 3, h1, t + 1, -t / 2, frame));
    parts.push(piece('strip-a', a, a + 3, h0, h1, t + 1, -t / 2, frame), piece('strip-b', b - 3, b, h0, h1, t + 1, -t / 2, frame));
    parts.push(piece('strip-glass', a + 3, b - 3, h0 + 3, h1 - 3, 0.8, -t / 2, glass));
  }
  return <group>{parts}</group>;
}

/** Low cut-away walls with the door and window openings left open, on every wall. */
function Walls({ room }: { room: Room }) {
  const H = 110, t = 6, c = '#fbfaf7';
  const out: React.ReactNode[] = [];
  for (let w = 0; w < 4; w++) {
    const len = w % 2 === 0 ? room.width : room.depth;
    const [sx, sy] = wallStart(room, w), [tx, ty] = WALL_T[w], [nx, ny] = WALL_N[w];
    // Doors are open to the floor; a window below the cut leaves its own gap, filled by WindowIn.
    const gaps = [
      ...room.doors.filter((d) => d.wall === w).map((d) => [d.offset, d.offset + d.width]),
      ...room.windows.filter((x) => x.wall === w && windowSill(x) < H - 12).map((x) => [x.offset, x.offset + x.width]),
    ].map(([g0, g1]) => [Math.max(0, g0), Math.min(len, g1)]).sort((p, q) => p[0] - q[0]);
    let at = -t; // run past the corners so the walls meet
    for (const [g0, g1] of [...gaps, [len + t, len + t]]) {
      if (g0 > at) {
        const mid = (at + g0) / 2, l = g0 - at;
        const cx = sx + tx * mid - nx * t / 2, cy = sy + ty * mid - ny * t / 2;
        out.push(
          <mesh key={`${w}-${at}`} position={[cx, H / 2, -cy]} rotation-y={Math.atan2(ty, tx)} castShadow receiveShadow>
            <boxGeometry args={[l, H, t]} />
            <meshStandardMaterial color={c} roughness={0.9} transparent={w === 0} opacity={w === 0 ? 0.5 : 1} />
          </mesh>,
        );
        if (w !== 0) {
          // skirting board on the room side
          const kx = sx + tx * mid + nx * 0.6, ky = sy + ty * mid + ny * 0.6;
          out.push(
            <mesh key={`${w}-${at}-sk`} position={[kx, 4, -ky]} rotation-y={Math.atan2(ty, tx)} receiveShadow>
              <boxGeometry args={[l, 8, 1.2]} />
              <meshStandardMaterial color="#e9e3d9" roughness={0.6} />
            </mesh>,
          );
        }
      }
      at = Math.max(at, g1);
    }
  }
  return (
    <group>
      {out}
      {room.windows.map((win) => <WindowIn key={win.id} room={room} win={win} H={H} t={t} />)}
    </group>
  );
}

function WalkwayMark({ pinch, state, text, rects, room }: { pinch: { x: number; y: number; r: number }; state: string; text: string; rects: { x0: number; y0: number; x1: number; y1: number }[]; room: Room }) {
  // Draw the gap across the pinch: from the nearest obstacle through the pinch point.
  let best = { d: Infinity, x: pinch.x, y: pinch.y - pinch.r };
  const cands: [number, number][] = [[0, pinch.y], [room.width, pinch.y], [pinch.x, 0], [pinch.x, room.depth]];
  for (const r of rects) cands.push([Math.max(r.x0, Math.min(pinch.x, r.x1)), Math.max(r.y0, Math.min(pinch.y, r.y1))]);
  for (const [x, y] of cands) { const d = Math.hypot(x - pinch.x, y - pinch.y); if (d < best.d && d > 0.01) best = { d, x, y }; }
  const ux = (pinch.x - best.x) / (best.d || 1), uy = (pinch.y - best.y) / (best.d || 1);
  const a = V(best.x, best.y, 1.5), b = V(pinch.x + ux * pinch.r, pinch.y + uy * pinch.r, 1.5);
  const col = state === 'red' ? '#d70015' : state === 'amber' ? '#c77700' : '#1d7d3a';
  return (
    <group>
      <Line points={[a, b]} color={col} lineWidth={3} />
      <Label3D position={[(a.x + b.x) / 2, 14, (a.z + b.z) / 2]} className={`label3d ${state === 'red' ? 'red' : state === 'amber' ? 'amber' : 'green'}`}>{text}</Label3D>
    </group>
  );
}

/** The id the new listing item is selected by; room furniture uses its own id. */
export const NEW_ITEM = 'item';
const SELECT_BLUE = '#a0701f';
const FLOOR = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
/** A press turns into a drag only after this much travel, so a tap just selects (HIG: about 3 pt).
 *  A fingertip wobbles more than a mouse, so a touch needs a little more. */
const DRAG_START_PX = 4, DRAG_START_TOUCH_PX = 8;
/** While a piece is dragged it is drawn under the pointer every frame, and its spot goes to the checks
 *  (door swings, walkways, the verdict) at most this often, or less often when they take longer than
 *  that, so a slow phone keeps the piece under the finger instead of waiting for every check. */
const CHECK_EVERY_MS = 50;

/** A blue footprint on the floor under the selected piece (same blue as the plan's selection). */
function SelectRing({ l, w }: { l: number; w: number }) {
  const m = 4, x = l / 2 + m, z = w / 2 + m;
  const pts = useMemo(() => [[-x, 1, -z], [x, 1, -z], [x, 1, z], [-x, 1, z], [-x, 1, -z]] as [number, number, number][], [x, z]);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.7, 0]}>
        <planeGeometry args={[2 * x, 2 * z]} />
        <meshBasicMaterial color={SELECT_BLUE} transparent opacity={0.16} depthWrite={false} />
      </mesh>
      <Line points={pts} color={SELECT_BLUE} lineWidth={3} />
    </group>
  );
}

interface Drag { id: string; pointerId: number; from: [number, number]; touch: boolean; grab: [number, number]; at: [number, number]; moved: boolean; released: boolean }
/** Where the pointer wants the piece: drawn at `draw` (smooth), lands on `land` (the 5 cm grid). */
type Pull = { draw: [number, number]; land: [number, number] };

/** Follows the pointer that started a drag anywhere on the page, so it never slips off a piece. The piece
 *  is moved on its three.js group every frame, without a React render; the room and its checks hear of
 *  the spot it would land on as often as they can keep up, and always when it is let go. */
function DragRig({ drag, groups, pull, onLand, onEnd }: {
  drag: Drag | null;
  groups: React.RefObject<Map<string, THREE.Group>>;
  pull: (d: Drag, fx: number, fy: number) => Pull | null;
  onLand: (id: string, x: number, y: number) => void;
  onEnd: () => void;
}) {
  const { camera, gl } = useThree();
  const cb = useRef({ pull, onLand, onEnd });
  cb.current = { pull, onLand, onEnd };
  const live = useRef<{ id: string; draw: [number, number] } | null>(null);

  // Before anything else in the frame (labels read the piece's position), and after any render that
  // put the piece back on its last checked spot.
  useFrame(() => {
    const l = live.current;
    if (l) groups.current.get(l.id)?.position.set(l.draw[0], 0, -l.draw[1]);
  }, -1);

  useEffect(() => {
    if (!drag) return;
    // A quick tap can be over before this effect runs: the press is then just a selection.
    if (drag.released) { cb.current.onEnd(); return; }
    const rc = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
    // `sent` is the spot the room was last told of, starting where the piece stood. Moves are compared
    // with it, not with the room's props: a slow render can leave those a step behind what was sent.
    let pending: [number, number] | null = null, sent: [number, number] = drag.from;
    let sentAt = -Infinity, cost = 0, timer = 0;
    const send = () => {
      timer = 0;
      if (!pending) return;
      const [x, y] = pending;
      pending = null;
      sent = [x, y];
      const t0 = performance.now();
      sentAt = t0;
      cb.current.onLand(drag.id, x, y);
      // React applies the move in a microtask queued during onLand; this one runs after it.
      queueMicrotask(() => { cost = performance.now() - t0; });
    };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== drag.pointerId) return;
      if (ev.pointerType === 'mouse' && ev.buttons === 0) { end(ev); return; } // let go where no pointerup reached the page
      if (!drag.moved) {
        if (Math.hypot(ev.clientX - drag.at[0], ev.clientY - drag.at[1]) < (drag.touch ? DRAG_START_TOUCH_PX : DRAG_START_PX)) return;
        drag.moved = true;
        // Labels step aside at once while the piece moves (the render that sets the class may come later).
        gl.domElement.closest('.room-canvas')?.classList.add('dragging');
      }
      const r = gl.domElement.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      rc.setFromCamera(ndc, camera);
      if (!rc.ray.intersectPlane(FLOOR, hit)) return;
      const p = cb.current.pull(drag, hit.x, -hit.z);
      if (!p) return;
      live.current = { id: drag.id, draw: p.draw };
      if (p.land[0] === sent[0] && p.land[1] === sent[1]) { pending = null; return; }
      pending = p.land;
      const wait = Math.max(CHECK_EVERY_MS, 2 * cost) - (performance.now() - sentAt);
      if (wait <= 0) { window.clearTimeout(timer); send(); }
      else if (!timer) timer = window.setTimeout(send, wait);
    };
    // Land the piece: tell the room the last spot, and put the piece on it. If that spot is the one last
    // sent, the room's props don't change and nothing else would move the piece off where it was drawn.
    // Also runs when this drag is cut short (another finger presses another piece, the view closes).
    const settle = () => {
      window.clearTimeout(timer);
      send();
      const l = live.current;
      if (l) groups.current.get(l.id)?.position.set(sent[0], 0, -sent[1]);
      live.current = null;
    };
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== drag.pointerId) return;
      settle();
      gl.domElement.closest('.room-canvas')?.classList.remove('dragging');
      cb.current.onEnd();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      settle();
      gl.domElement.closest('.room-canvas')?.classList.remove('dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  }, [drag, camera, gl, groups]);
  return null;
}

export interface RoomSceneProps {
  room: Room;
  item: Placed | null;
  itemKind: string;
  itemColour?: string;
  itemGlb?: string;
  result: MuatResult;
  onMove?: (x: number, y: number) => void;
  /** Furniture already in the room can be dragged too when this is given. */
  onMoveFixed?: (id: string, x: number, y: number) => void;
  /** A drag ended with the piece moved (after its last spot was sent). */
  onDrop?: (id: string) => void;
  /** The selected piece: NEW_ITEM, a room furniture id, or null. */
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  onProportions?: (r: { l: number; w: number; h: number }) => void;
  /** Gets the new item's furniture (no labels), e.g. to export it for AR Quick Look. */
  itemRef?: React.Ref<THREE.Group>;
  /** What the switched-on layers draw on the floor (wheelchair, Feng Shui…). */
  marks?: Mark[];
}

/** Walkways squeezed at the same spot share one mark: the narrowest, naming them all. Those only as narrow
 *  as the doorway (see Walkway.byDoor) are one mark at the door. */
function pinchGroups(walkways: Walkway[]): { w: Walkway; text: string }[] {
  const groups = new Map<string, Walkway[]>();
  for (const w of walkways) {
    const k = w.byDoor ? 'door' : `${Math.round(w.pinch!.x / 20)}:${Math.round(w.pinch!.y / 20)}`;
    groups.set(k, [...(groups.get(k) ?? []), w]);
  }
  return [...groups.entries()].map(([k, g]) => {
    const w = g.reduce((a, b) => ((b.width ?? 0) < (a.width ?? 0) ? b : a));
    return { w, text: k === 'door' ? `Door ${w.width} cm` : `${w.width} cm` };
  });
}

export function RoomScene({ room, item, itemKind, itemColour, itemGlb, result, onMove, onMoveFixed, onDrop, selected = null, onSelect, onProportions, itemRef, marks }: RoomSceneProps) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const orbit = useRef<{ enabled: boolean } | null>(null);
  const swings = useMemo(() => [...roomDoorSwings(room), ...room.fixed.flatMap(itemDoorSwings)], [room]);
  const rects = useMemo(() => [...room.fixed.map(footprint), ...(item ? [footprint(item)] : [])], [room, item]);
  const bad = result.overlaps.length > 0;

  const pieceOf = (id: string): (Placed | FixedItem) | null => (id === NEW_ITEM ? item : room.fixed.find((f) => f.id === id) ?? null);
  const movable = (id: string) => (id === NEW_ITEM ? !!onMove : !!onMoveFixed);

  const onDown = (id: string) => (e: ThreeEvent<PointerEvent>) => {
    if (e.button > 0) return; // right button and middle button stay with the camera
    const it = pieceOf(id);
    if (!it || !movable(id)) return;
    e.stopPropagation();
    onSelect?.(id);
    const p = e.ray.intersectPlane(FLOOR, new THREE.Vector3());
    if (!p) return;
    if (orbit.current) orbit.current.enabled = false; // before the camera sees this press move
    const d: Drag = { id, pointerId: e.pointerId, from: [it.x, it.y], touch: e.pointerType === 'touch', grab: [p.x - it.x, -p.z - it.y], at: [e.clientX, e.clientY], moved: false, released: false };
    // The rig starts listening only after the next render; a tap on a slow phone can end before that.
    // Without this the piece would stay stuck to the next pointer and the camera stay locked.
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== d.pointerId) return;
      d.released = true;
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    setDrag(d);
  };
  const pull = (d: Drag, fx: number, fy: number): Pull | null => {
    const it = pieceOf(d.id);
    if (!it) return null;
    const x = fx - d.grab[0], y = fy - d.grab[1];
    return { draw: followOnFloor(room, it, x, y), land: placeOnFloor(room, it, x, y) };
  };
  const onLand = (id: string, x: number, y: number) => {
    const it = pieceOf(id);
    if (!it) return; // the rig only sends a spot that differs from the one it sent before
    if (id === NEW_ITEM) onMove?.(x, y);
    else onMoveFixed?.(id, x, y);
  };
  const groups = useRef(new Map<string, THREE.Group>());
  const groupRef = (id: string) => (g: THREE.Group | null) => { if (g) groups.current.set(id, g); else groups.current.delete(id); };
  const onDragEnd = () => {
    if (drag?.moved) onDrop?.(drag.id);
    setDrag(null);
    if (orbit.current) orbit.current.enabled = true;
  };
  const hoverProps = (id: string) => ({
    onPointerOver: (e: ThreeEvent<PointerEvent>) => { if (movable(id)) { e.stopPropagation(); setHover(id); } },
    onPointerOut: () => setHover((h) => (h === id ? null : h)),
    onClick: (e: ThreeEvent<MouseEvent>) => { if (movable(id)) e.stopPropagation(); }, // keeps the floor's tap-to-deselect off pieces
  });
  const cursor = drag?.moved ? 'grabbing' : hover ? 'grab' : undefined;

  // PCF shadows: three r187 removed PCFSoftShadowMap and swaps it for PCF at its first shadow pass,
  // which recompiled every shader the first time a piece was selected. Ask for PCF to begin with.
  return (
    <Canvas className="room-canvas" shadows="percentage" camera={{ position: [room.width * 0.5 + 60, 520, 300], fov: 40, near: 5, far: 5000 }} dpr={[1, 2]}
      style={{ cursor, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
      onPointerMissed={() => onSelect?.(null)}>
      <color attach="background" args={['#f3f3f5']} />
      <StudioLight span={Math.max(room.width, room.depth) * 0.75} centre={[room.width / 2, 0, -room.depth / 2]} />
      {/* floor: light oak planks, one texture tile per 120 cm. A tap on it (not a camera drag) deselects. */}
      <mesh rotation-x={-Math.PI / 2} position={[room.width / 2, 0, -room.depth / 2]} receiveShadow onClick={(e) => { if (e.delta < 6) onSelect?.(null); }}>
        <planeGeometry args={[room.width, room.depth]} />
        <meshStandardMaterial map={planks([room.width / 120, room.depth / 120])} roughness={0.55} />
      </mesh>
      <DragRig drag={drag} groups={groups} pull={pull} onLand={onLand} onEnd={onDragEnd} />
      <Walls room={room} />
      {room.fixed.map((f) => {
        const sel = selected === f.id;
        return (
          <group key={f.id} ref={groupRef(f.id)} position={[f.x, 0, -f.y]} rotation-y={rotY(f.rot)} onPointerDown={onDown(f.id)} {...hoverProps(f.id)}>
            <Furniture kind={f.kind} l={f.l} w={f.w} h={f.h} colour={f.colour} glb={f.glb} boxColour={sel ? SELECT_BLUE : '#86868b'} />
            {sel && <SelectRing l={f.l} w={f.w} />}
            {(sel || hover === f.id) && <Label3D position={[0, f.h + 16, 0]} className={`label3d ${sel ? 'sel' : ''}`}>{f.label}</Label3D>}
          </group>
        );
      })}
      {swings.map((s) => {
        // A wardrobe's doors are one problem: only the first of them that is blocked gets the label.
        const blocked = (x: typeof s) => (result.swings.find((r) => r.swing.id === x.id)?.maxAngle ?? 90) < 90;
        const label = !s.owner || swings.find((x) => x.owner === s.owner && blocked(x)) === s;
        return <SwingArc key={s.id} s={s} label={label} maxAngle={result.swings.find((r) => r.swing.id === s.id)?.maxAngle ?? 90} />;
      })}
      {result.prayer?.spot && (
        <group>
          <PrayerMat spot={result.prayer.spot} tight={result.prayer.state === 'close'} />
          <Label3D position={[result.prayer.spot.x, 14, -result.prayer.spot.y]} className={`label3d ${result.prayer.state === 'close' ? 'amber' : 'green'}`}>Prayer spot</Label3D>
        </group>
      )}
      {item && (
        <group ref={groupRef(NEW_ITEM)} position={[item.x, 0, -item.y]} rotation-y={rotY(item.rot)} onPointerDown={onDown(NEW_ITEM)} {...hoverProps(NEW_ITEM)}>
          <group ref={itemRef}>
            <Furniture kind={itemKind} l={item.l} w={item.w} h={item.h} colour={itemColour} glb={itemGlb} boxColour={bad ? '#d70015' : selected === NEW_ITEM ? SELECT_BLUE : '#1d1d1f'} onProportions={onProportions} />
          </group>
          {selected === NEW_ITEM && <SelectRing l={item.l} w={item.w} />}
          <Label3D position={[0, item.h + 22, 0]} className={`label3d ${bad ? 'red' : selected === NEW_ITEM ? 'sel' : ''}`}>{bad ? 'Overlaps' : selected === NEW_ITEM ? `${item.label} · ${Math.round(item.l)} × ${Math.round(item.w)} cm` : item.label}</Label3D>
        </group>
      )}
      {pinchGroups(result.walkways.filter((w) => w.pinch && w.width !== null && w.state !== 'green')).map(({ w, text }, i) => (
        <WalkwayMark key={`${i}:${w.target}`} pinch={w.pinch!} state={w.state} text={text} rects={rects} room={room} />
      ))}
      {marks && marks.length > 0 && <Marks marks={marks} />}
      <OrbitControls ref={orbit as never} makeDefault enabled={!drag} target={[room.width / 2, 0, -room.depth / 2]} maxPolarAngle={Math.PI / 2.2} minDistance={200} maxDistance={1400} />
      <FitCamera width={room.width} depth={room.depth} />
    </Canvas>
  );
}

/** Narrower than this (width over height), the default view no longer shows the whole room across. */
const FIT_ASPECT = 1.15;

/** The view each room opens with: from the door corner, looking down at the room's centre. On a narrow,
 *  portrait view (a phone) the camera steps back along the same line of sight until the room fits across
 *  as it does on a wide one. Set when the room changes or the view turns between narrow and wide (a phone
 *  rotated), not on every resize, so a browser bar sliding away never undoes the user's own orbiting. */
function FitCamera({ width, depth }: { width: number; depth: number }) {
  const get = useThree((s) => s.get);
  const narrow = useThree((s) => s.size.width < FIT_ASPECT * s.size.height);
  useEffect(() => {
    const { camera, size, controls } = get();
    const aspect = size.width / Math.max(1, size.height);
    const target = new THREE.Vector3(width / 2, 0, -depth / 2);
    camera.position.set(width * 0.5 + 60, 520, 300).sub(target).multiplyScalar(Math.max(1, FIT_ASPECT / aspect)).add(target);
    camera.lookAt(target);
    // On a phone the switches and the Turn / Find best spot bar float over the bottom of the view, where
    // the door is: draw the picture 8% of the view's height higher. In units of the whole view (1 × 1),
    // so it stays right when the view is resized; taps and labels go through the same projection.
    // Phones (under 576 px) have those controls in a bar under the view instead, and the example-room note
    // over its top: there the picture goes a little lower.
    if (narrow) camera.setViewOffset(1, 1, 0, size.width < 576 ? -0.05 : 0.08, 1, 1);
    else camera.clearViewOffset();
    (controls as { update?: () => void } | null)?.update?.();
  }, [get, width, depth, narrow]);
  return null;
}
