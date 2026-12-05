// The rented room in 3D at true scale (cm). Drag the new item on the floor; door swings and the
// narrowest walkways are recomputed on every move by the deterministic checks in muat/roomChecks.
import { Html, Line, OrbitControls } from '@react-three/drei';
import { Canvas, type ThreeEvent } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { Room } from '../data/types';
import { footprint, itemDoorSwings, roomDoorSwings, type MuatResult, type Placed, type Swing } from '../muat/roomChecks';
import { Furniture } from './Furniture';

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

function Walls({ room }: { room: Room }) {
  const H = 110, t = 6, c = '#ffffff';
  const doors = room.doors;
  // Wall 0 (y = 0) has the door gap; draw it in pieces. Other walls drawn whole.
  const pieces: [number, number][] = [];
  let x = 0;
  for (const d of doors.filter((d) => d.wall === 0).sort((a, b) => a.offset - b.offset)) { pieces.push([x, d.offset]); x = d.offset + d.width; }
  pieces.push([x, room.width]);
  return (
    <group>
      {pieces.filter(([a, b]) => b > a).map(([a, b], i) => (
        <mesh key={i} position={[(a + b) / 2, H / 2, t / 2]}><boxGeometry args={[b - a, H, t]} /><meshStandardMaterial color={c} transparent opacity={0.55} /></mesh>
      ))}
      <mesh position={[room.width + t / 2, H / 2, -room.depth / 2]}><boxGeometry args={[t, H, room.depth + 2 * t]} /><meshStandardMaterial color={c} /></mesh>
      <mesh position={[room.width / 2, H / 2, -room.depth - t / 2]}><boxGeometry args={[room.width + 2 * t, H, t]} /><meshStandardMaterial color={c} /></mesh>
      <mesh position={[-t / 2, H / 2, -room.depth / 2]}><boxGeometry args={[t, H, room.depth + 2 * t]} /><meshStandardMaterial color={c} /></mesh>
      {room.windows.map((w) => {
        const along = w.offset + w.width / 2;
        const p = w.wall === 2 ? V(room.width - along, room.depth + 1, w.sill / 2 + 40) : w.wall === 0 ? V(along, -1, w.sill / 2 + 40) : w.wall === 1 ? V(room.width + 1, along, w.sill / 2 + 40) : V(-1, room.depth - along, w.sill / 2 + 40);
        const across = w.wall === 0 || w.wall === 2;
        return (
          <group key={w.id}>
            <mesh position={[p.x, H + 4, p.z]}><boxGeometry args={[across ? w.width : 8, 8, across ? 8 : w.width]} /><meshStandardMaterial color="#9fd0ff" transparent opacity={0.8} /></mesh>
            <Html center position={[p.x, H + 24, p.z]}><div className="label3d">Window</div></Html>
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

export interface RoomSceneProps {
  room: Room;
  item: Placed | null;
  itemKind: string;
  itemColour?: string;
  itemGlb?: string;
  result: MuatResult;
  onMove?: (x: number, y: number) => void;
  onProportions?: (r: { l: number; w: number; h: number }) => void;
}

export function RoomScene({ room, item, itemKind, itemColour, itemGlb, result, onMove, onProportions }: RoomSceneProps) {
  const [dragging, setDragging] = useState(false);
  const grab = useRef<[number, number]>([0, 0]);
  const swings = useMemo(() => [...roomDoorSwings(room), ...room.fixed.flatMap(itemDoorSwings)], [room]);
  const rects = useMemo(() => [...room.fixed.map(footprint), ...(item ? [footprint(item)] : [])], [room, item]);
  const bad = result.overlaps.length > 0;

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    if (!item || !onMove) return;
    e.stopPropagation();
    grab.current = [e.point.x - item.x, -e.point.z - item.y];
    setDragging(true);
  };
  const onDrag = (e: ThreeEvent<PointerEvent>) => {
    if (!dragging || !item || !onMove) return;
    const f = footprint({ ...item, x: 0, y: 0 });
    const ex = f.x1, ey = f.y1;
    let x = e.point.x - grab.current[0], y = -e.point.z - grab.current[1];
    x = Math.min(room.width - ex, Math.max(ex, Math.round(x / 5) * 5));
    y = Math.min(room.depth - ey, Math.max(ey, Math.round(y / 5) * 5));
    // Snap to a wall when close.
    if (x - ex < 8) x = ex; if (room.width - ex - x < 8) x = room.width - ex;
    if (y - ey < 8) y = ey; if (room.depth - ey - y < 8) y = room.depth - ey;
    onMove(x, y);
  };

  return (
    <Canvas shadows camera={{ position: [room.width * 0.5 + 60, 520, 300], fov: 40, near: 5, far: 5000 }} dpr={[1, 2]} onPointerMissed={() => setDragging(false)}>
      <color attach="background" args={['#f3f3f5']} />
      <hemisphereLight args={['#ffffff', '#d9d4cc', 1.7]} />
      <directionalLight position={[200, 600, 300]} intensity={1.5} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-400} shadow-camera-right={400} shadow-camera-top={400} shadow-camera-bottom={-400} />
      {/* floor */}
      <mesh rotation-x={-Math.PI / 2} position={[room.width / 2, 0, -room.depth / 2]} receiveShadow>
        <planeGeometry args={[room.width, room.depth]} />
        <meshStandardMaterial color="#efe8dc" roughness={0.95} />
      </mesh>
      {/* drag surface */}
      <mesh rotation-x={-Math.PI / 2} position={[room.width / 2, 0.2, -room.depth / 2]} onPointerMove={onDrag} onPointerUp={() => setDragging(false)}>
        <planeGeometry args={[room.width * 4, room.depth * 4]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <Walls room={room} />
      {room.fixed.map((f) => (
        <group key={f.id} position={[f.x, 0, -f.y]} rotation-y={rotY(f.rot)}>
          <Furniture kind={f.kind} l={f.l} w={f.w} h={f.h} colour={f.colour} boxColour="#86868b" />
          <Html center position={[0, f.h + 16, 0]}><div className="label3d">{f.label}</div></Html>
        </group>
      ))}
      {swings.map((s) => <SwingArc key={s.id} s={s} maxAngle={result.swings.find((r) => r.swing.id === s.id)?.maxAngle ?? 90} />)}
      {item && (
        <group position={[item.x, 0, -item.y]} rotation-y={rotY(item.rot)} onPointerDown={onDown} onPointerUp={() => setDragging(false)}>
          <Furniture kind={itemKind} l={item.l} w={item.w} h={item.h} colour={itemColour} glb={itemGlb} boxColour={bad ? '#d70015' : '#1d1d1f'} onProportions={onProportions} />
          <Html center position={[0, item.h + 22, 0]}>
            <div className={`label3d ${bad ? 'red' : ''}`}>{item.label} · {Math.round(item.l)} × {Math.round(item.w)} cm</div>
          </Html>
        </group>
      )}
      {result.walkways.filter((w) => w.pinch && w.width !== null && (w === result.narrowest || w.state !== 'green')).map((w) => (
        <WalkwayMark key={w.target} pinch={w.pinch!} width={w.width!} state={w.state} target={w.target} rects={rects} room={room} />
      ))}
      <OrbitControls makeDefault enabled={!dragging} target={[room.width / 2, 0, -room.depth / 2]} maxPolarAngle={Math.PI / 2.2} minDistance={200} maxDistance={1400} />
    </Canvas>
  );
}
