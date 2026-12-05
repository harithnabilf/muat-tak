// The rented room in 3D at true scale (cm). Tap a piece to select it, drag it on the floor (5 cm grid,
// inside the walls, the same rules as the plan); door swings and the narrowest walkways are recomputed
// on every move by the deterministic checks in muat/roomChecks.
import { Line, OrbitControls } from '@react-three/drei';
import { Html } from './Html';
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { FixedItem, Room } from '../data/types';
import { placeOnFloor } from '../muat/place';
import { footprint, itemDoorSwings, roomDoorSwings, type MuatResult, type Placed, type Swing } from '../muat/roomChecks';
import { Furniture } from './Furniture';
import { PrayerMat } from './PrayerMat';
import { planks, StudioLight } from './look';

const V = (x: number, y: number, h = 0) => new THREE.Vector3(x, h, -y);
const rotY = (rot: number) => (rot * Math.PI) / 180 + Math.PI;

function SwingArc({ s, maxAngle }: { s: Swing; maxAngle: number }) {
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
      {blocked && (
        <Html center position={[leafEnd.x, 20, leafEnd.z]}><div className="label3d red">{s.owner ? 'Door' : 'Room door'} opens only {maxAngle}°</div></Html>
      )}
    </group>
  );
}

const WALL_T: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const WALL_N: [number, number][] = [[0, 1], [-1, 0], [0, -1], [1, 0]];
function wallStart(room: Room, wall: number): [number, number] {
  return wall === 0 ? [0, 0] : wall === 1 ? [room.width, 0] : wall === 2 ? [room.width, room.depth] : [0, room.depth];
}

/** Low cut-away walls with the door openings left open, on every wall. */
function Walls({ room }: { room: Room }) {
  const H = 110, t = 6, c = '#fbfaf7';
  const out: React.ReactNode[] = [];
  for (let w = 0; w < 4; w++) {
    const len = w % 2 === 0 ? room.width : room.depth;
    const [sx, sy] = wallStart(room, w), [tx, ty] = WALL_T[w], [nx, ny] = WALL_N[w];
    const gaps = room.doors.filter((d) => d.wall === w).map((d) => [Math.max(0, d.offset), Math.min(len, d.offset + d.width)]).sort((p, q) => p[0] - q[0]);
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
      {room.windows.map((win) => {
        const [sx, sy] = wallStart(room, win.wall), [tx, ty] = WALL_T[win.wall], [nx, ny] = WALL_N[win.wall];
        const mid = win.offset + win.width / 2;
        const cx = sx + tx * mid - nx * 3, cy = sy + ty * mid - ny * 3;
        return (
          <group key={win.id}>
            <mesh position={[cx, H + 4, -cy]} rotation-y={Math.atan2(ty, tx)}><boxGeometry args={[win.width, 8, 8]} /><meshStandardMaterial color="#9fd0ff" transparent opacity={0.8} /></mesh>
            <Html center position={[cx, H + 24, -cy]}><div className="label3d">Window</div></Html>
          </group>
        );
      })}
    </group>
  );
}

function WalkwayMark({ pinch, width, state, target, rects, room }: { pinch: { x: number; y: number; r: number }; width: number; state: string; target: string; rects: { x0: number; y0: number; x1: number; y1: number }[]; room: Room }) {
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
      <Html center position={[(a.x + b.x) / 2, 14, (a.z + b.z) / 2]}>
        <div className={`label3d ${state === 'red' ? 'red' : state === 'amber' ? 'amber' : 'green'}`}>{width} cm to {target.replace(/^the /, '')}</div>
      </Html>
    </group>
  );
}

/** The id the new listing item is selected by; room furniture uses its own id. */
export const NEW_ITEM = 'item';
const SELECT_BLUE = '#0071e3';
const FLOOR = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
/** A press turns into a drag only after this much travel, so a tap just selects (HIG: about 3 pt). */
const DRAG_START_PX = 4;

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

interface Drag { id: string; pointerId: number; grab: [number, number]; at: [number, number]; moved: boolean }

/** Follows the pointer that started a drag anywhere on the page, so it never slips off a piece. */
function DragRig({ drag, onMove, onEnd }: { drag: Drag | null; onMove: (d: Drag, x: number, y: number) => void; onEnd: () => void }) {
  const { camera, gl } = useThree();
  const cb = useRef({ onMove, onEnd });
  cb.current = { onMove, onEnd };
  useEffect(() => {
    if (!drag) return;
    const rc = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== drag.pointerId) return;
      if (!drag.moved) {
        if (Math.hypot(ev.clientX - drag.at[0], ev.clientY - drag.at[1]) < DRAG_START_PX) return;
        drag.moved = true;
      }
      const r = gl.domElement.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      rc.setFromCamera(ndc, camera);
      if (rc.ray.intersectPlane(FLOOR, hit)) cb.current.onMove(drag, hit.x, -hit.z);
    };
    const end = (ev: PointerEvent) => { if (ev.pointerId === drag.pointerId) cb.current.onEnd(); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  }, [drag, camera, gl]);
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
  /** The selected piece: NEW_ITEM, a room furniture id, or null. */
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  onProportions?: (r: { l: number; w: number; h: number }) => void;
  /** Gets the new item's furniture (no labels), e.g. to export it for AR Quick Look. */
  itemRef?: React.Ref<THREE.Group>;
}

export function RoomScene({ room, item, itemKind, itemColour, itemGlb, result, onMove, onMoveFixed, selected = null, onSelect, onProportions, itemRef }: RoomSceneProps) {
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
    setDrag({ id, pointerId: e.pointerId, grab: [p.x - it.x, -p.z - it.y], at: [e.clientX, e.clientY], moved: false });
  };
  const onDragMove = (d: Drag, fx: number, fy: number) => {
    const it = pieceOf(d.id);
    if (!it) return;
    const [x, y] = placeOnFloor(room, it, fx - d.grab[0], fy - d.grab[1]);
    if (x === it.x && y === it.y) return;
    if (d.id === NEW_ITEM) onMove?.(x, y);
    else onMoveFixed?.(d.id, x, y);
  };
  const onDragEnd = () => {
    setDrag(null);
    if (orbit.current) orbit.current.enabled = true;
  };
  const hoverProps = (id: string) => ({
    onPointerOver: (e: ThreeEvent<PointerEvent>) => { if (movable(id)) { e.stopPropagation(); setHover(id); } },
    onPointerOut: () => setHover((h) => (h === id ? null : h)),
    onClick: (e: ThreeEvent<MouseEvent>) => { if (movable(id)) e.stopPropagation(); }, // keeps the floor's tap-to-deselect off pieces
  });
  const cursor = drag?.moved ? 'grabbing' : hover ? 'grab' : undefined;

  return (
    <Canvas shadows="soft" camera={{ position: [room.width * 0.5 + 60, 520, 300], fov: 40, near: 5, far: 5000 }} dpr={[1, 2]} style={{ cursor }}
      onPointerMissed={() => onSelect?.(null)}>
      <color attach="background" args={['#f3f3f5']} />
      <StudioLight span={Math.max(room.width, room.depth) * 0.75} centre={[room.width / 2, 0, -room.depth / 2]} />
      {/* floor: light oak planks, one texture tile per 120 cm. A tap on it (not a camera drag) deselects. */}
      <mesh rotation-x={-Math.PI / 2} position={[room.width / 2, 0, -room.depth / 2]} receiveShadow onClick={(e) => { if (e.delta < 6) onSelect?.(null); }}>
        <planeGeometry args={[room.width, room.depth]} />
        <meshStandardMaterial map={planks([room.width / 120, room.depth / 120])} roughness={0.55} />
      </mesh>
      <DragRig drag={drag} onMove={onDragMove} onEnd={onDragEnd} />
      <Walls room={room} />
      {room.fixed.map((f) => {
        const sel = selected === f.id;
        return (
          <group key={f.id} position={[f.x, 0, -f.y]} rotation-y={rotY(f.rot)} onPointerDown={onDown(f.id)} {...hoverProps(f.id)}>
            <Furniture kind={f.kind} l={f.l} w={f.w} h={f.h} colour={f.colour} boxColour={sel ? SELECT_BLUE : '#86868b'} />
            {sel && <SelectRing l={f.l} w={f.w} />}
            <Html center position={[0, f.h + 16, 0]}><div className={`label3d ${sel ? 'sel' : ''}`}>{f.label}</div></Html>
          </group>
        );
      })}
      {swings.map((s) => <SwingArc key={s.id} s={s} maxAngle={result.swings.find((r) => r.swing.id === s.id)?.maxAngle ?? 90} />)}
      {result.prayer?.spot && (
        <group>
          <PrayerMat spot={result.prayer.spot} tight={result.prayer.state === 'close'} />
          <Html center position={[result.prayer.spot.x, 14, -result.prayer.spot.y]}><div className={`label3d ${result.prayer.state === 'close' ? 'amber' : 'green'}`}>Prayer spot · faces the qibla you set</div></Html>
        </group>
      )}
      {item && (
        <group position={[item.x, 0, -item.y]} rotation-y={rotY(item.rot)} onPointerDown={onDown(NEW_ITEM)} {...hoverProps(NEW_ITEM)}>
          <group ref={itemRef}>
            <Furniture kind={itemKind} l={item.l} w={item.w} h={item.h} colour={itemColour} glb={itemGlb} boxColour={bad ? '#d70015' : selected === NEW_ITEM ? SELECT_BLUE : '#1d1d1f'} onProportions={onProportions} />
          </group>
          {selected === NEW_ITEM && <SelectRing l={item.l} w={item.w} />}
          <Html center position={[0, item.h + 22, 0]}>
            <div className={`label3d ${bad ? 'red' : selected === NEW_ITEM ? 'sel' : ''}`}>{item.label} · {Math.round(item.l)} × {Math.round(item.w)} cm</div>
          </Html>
        </group>
      )}
      {result.walkways.filter((w) => w.pinch && w.width !== null && (w === result.narrowest || w.state !== 'green')).map((w) => (
        <WalkwayMark key={w.target} pinch={w.pinch!} width={w.width!} state={w.state} target={w.target} rects={rects} room={room} />
      ))}
      <OrbitControls ref={orbit as never} makeDefault enabled={!drag} target={[room.width / 2, 0, -room.depth / 2]} maxPolarAngle={Math.PI / 2.2} minDistance={200} maxDistance={1400} />
    </Canvas>
  );
}
