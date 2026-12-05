// The stairwell in 3D at true scale (cm): flight 1 up to a U-turn half landing, flight 2 back.
// The box follows the path the solver found, turn by turn; on failure it stops at the furthest
// configuration reached and the contact is marked in red.
import { Edges, Html, Line, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { FlightSeg, LandingSeg, PlanPath, PlanPose, Route } from '../solver/types';

interface Geo {
  T: number; D: number; G: number; f1: number; f2: number;
  riser: number; tread: number; steps: number; HL: number; Lf: number; slope: number;
  divider: 'wall' | 'rail'; rail: number; ceil: number;
}

export function stairGeometry(route: Route): Geo | null {
  const landing = route.segments.find((s) => s.kind === 'landing') as LandingSeg | undefined;
  const flight = route.segments.find((s) => s.kind === 'flight') as FlightSeg | undefined;
  if (!landing || !flight) return null;
  const T = landing.totalWidth.value, D = landing.depth.value, G = landing.gap.value;
  const riser = flight.riser.value ?? 17, tread = flight.tread.value ?? 25;
  if (T === null || D === null || G === null) return null;
  const steps = flight.steps?.value ?? 9;
  const f1 = (T - G) / 2;
  return {
    T, D, G, f1, f2: T - G - f1, riser, tread, steps, HL: riser * steps, Lf: tread * steps, slope: Math.atan2(riser, tread),
    divider: landing.divider, rail: landing.railHeight.value ?? 90, ceil: landing.ceiling.value ?? 260,
  };
}

const toV = (x: number, y: number, h: number) => new THREE.Vector3(x, h, -y);

function Block({ x0, x1, y0, y1, h0, h1, color, opacity = 1, edges }: { x0: number; x1: number; y0: number; y1: number; h0: number; h1: number; color: string; opacity?: number; edges?: boolean }) {
  return (
    <mesh position={[(x0 + x1) / 2, (h0 + h1) / 2, -(y0 + y1) / 2]} castShadow receiveShadow>
      <boxGeometry args={[x1 - x0, h1 - h0, y1 - y0]} />
      <meshStandardMaterial color={color} roughness={0.9} transparent={opacity < 1} opacity={opacity} depthWrite={opacity === 1} />
      {edges && <Edges color="#a39c90" threshold={20} />}
    </mesh>
  );
}

function Stairwell({ g }: { g: Geo }) {
  const stepsArr = Array.from({ length: g.steps }, (_, i) => i);
  const top = 2 * g.HL + 60;
  const concrete = '#d9d4cb', edge = '#c4bdb1';
  return (
    <group>
      {/* ground in front of flight 1 */}
      <Block x0={-40} x1={g.T + 40} y0={-g.Lf - 160} y1={-g.Lf} h0={-6} h1={0} color="#ecebe8" />
      {stepsArr.map((i) => (
        <Block key={`a${i}`} x0={0} x1={g.f1} y0={-g.Lf + i * g.tread} y1={-g.Lf + (i + 1) * g.tread} h0={Math.max(0, i * g.riser - 14)} h1={(i + 1) * g.riser} color={i % 2 ? concrete : edge} edges />
      ))}
      <Block x0={0} x1={g.T} y0={0} y1={g.D} h0={g.HL - 14} h1={g.HL} color={concrete} edges />
      {stepsArr.map((i) => (
        <Block key={`b${i}`} x0={g.f1 + g.G} x1={g.T} y0={-(i + 1) * g.tread} y1={-i * g.tread} h0={g.HL + i * g.riser - 14} h1={g.HL + (i + 1) * g.riser} color={i % 2 ? concrete : edge} edges />
      ))}
      {/* the divider between the flights */}
      {g.divider === 'wall' ? (
        <Block x0={g.f1} x1={g.f1 + Math.max(g.G, 4)} y0={-g.Lf} y1={0} h0={0} h1={g.HL + 110} color="#b3ab9e" edges />
      ) : (
        <>
          <Line points={[toV(g.f1 + g.G / 2, -g.Lf, g.rail), toV(g.f1 + g.G / 2, 0, g.HL + g.rail)]} color="#6e6e73" lineWidth={3} />
          <Line points={[toV(g.f1 + g.G / 2, 0, g.HL + g.rail), toV(g.f1 + g.G / 2, -g.Lf, 2 * g.HL + g.rail)]} color="#6e6e73" lineWidth={3} />
        </>
      )}
      {/* outer walls, see-through */}
      <Block x0={-6} x1={0} y0={-g.Lf - 20} y1={g.D + 6} h0={0} h1={top} color="#f4f3f0" />
      <Block x0={-6} x1={g.T + 6} y0={g.D} y1={g.D + 6} h0={0} h1={top} color="#f7f6f3" />
      {/* the near side wall, cut down so the turn stays visible */}
      <Block x0={g.T} x1={g.T + 6} y0={-g.Lf - 20} y1={g.D + 6} h0={0} h1={g.HL - 14} color="#f4f3f0" />
    </group>
  );
}

/** Height of the walking surface under plan point (x, y). */
function surface(g: Geo, x: number, y: number): number {
  if (y >= 0) return g.HL;
  if (x <= g.f1 + g.G / 2) return Math.max(0, g.HL + y * Math.tan(g.slope));
  return Math.min(2 * g.HL, g.HL - y * Math.tan(g.slope));
}

interface Waypoint extends PlanPose { t: number }

function buildTimeline(g: Geo, path: PlanPath): Waypoint[] {
  const halfL = path.footprint[0] / 2;
  const poses = [...path.poses];
  if (!poses.length) return [];
  const first = poses[0];
  poses.unshift({ x: first.x, y: -g.Lf - halfL * 0.2, theta: first.theta });
  if (path.reachedGoal) {
    const last = poses[poses.length - 1];
    poses.push({ x: last.x, y: -g.Lf + halfL * 0.6, theta: last.theta });
  }
  const r = Math.hypot(path.footprint[0], path.footprint[1]) / 2;
  const speed = 75; // cm per second
  const out: Waypoint[] = [];
  let t = 0;
  for (let i = 0; i < poses.length; i++) {
    if (i > 0) {
      const a = poses[i - 1], b = poses[i];
      t += Math.max(Math.hypot(b.x - a.x, b.y - a.y), Math.abs(b.theta - a.theta) * r) / speed;
    }
    out.push({ ...poses[i], t });
  }
  return out;
}

function poseAt(tl: Waypoint[], t: number): PlanPose {
  if (t <= tl[0].t) return tl[0];
  for (let i = 1; i < tl.length; i++) {
    if (t <= tl[i].t) {
      const a = tl[i - 1], b = tl[i];
      const k = (t - a.t) / (b.t - a.t || 1);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; // ease each leg a little
      const m = 0.6 * k + 0.4 * e;
      return { x: a.x + (b.x - a.x) * m, y: a.y + (b.y - a.y) * m, theta: a.theta + (b.theta - a.theta) * m };
    }
  }
  return tl[tl.length - 1];
}

// Freeze frame for stills (deck, cover, video poster): "#/lepas/<id>?still=0.55&stillphase=attempt".
// still is the fraction of the carry, 1 = the end (with the contact point if it jams).
function readStill(): { t: number; phase: 'attempt' | 'main' | null } | null {
  const m = /[?&]still=([0-9.]+)/.exec(typeof location === 'undefined' ? '' : location.hash);
  if (!m) return null;
  const ph = /[?&]stillphase=(attempt|main)/.exec(location.hash);
  return { t: Math.max(0, Math.min(1, Number(m[1]))), phase: ph ? (ph[1] as 'attempt' | 'main') : null };
}

function MovingBox({ g, path, dims, playKey, onEnd, label }: { g: Geo; path: PlanPath; dims: [number, number, number]; playKey: number; onEnd: (done: boolean) => void; label: string }) {
  const group = useRef<THREE.Group>(null);
  const tilt = useRef<THREE.Group>(null);
  const tl = useMemo(() => buildTimeline(g, path), [g, path]);
  const start = useRef<number | null>(null);
  const ended = useRef(false);
  const [L, W] = path.footprint;
  const V = path.vertical;
  useEffect(() => { start.current = null; ended.current = false; onEnd(false); }, [playKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((state) => {
    if (!group.current || !tilt.current || !tl.length) return;
    if (start.current === null) start.current = state.clock.elapsedTime;
    const total = tl[tl.length - 1].t;
    const still = readStill();
    const t = still ? (still.t >= 1 ? total + 2 : still.t * total) : Math.min(state.clock.elapsedTime - start.current, total + 2);
    let p = poseAt(tl, t);
    if (t >= total) {
      if (!path.reachedGoal) {
        const since = t - total; // a small bump against the wall
        const s = since < 0.8 ? Math.sin(since * 22) * (0.8 - since) * 0.02 : 0;
        p = { ...p, theta: p.theta + s };
      }
      if (!ended.current) { ended.current = true; onEnd(true); }
    }
    const blendY = Math.min(1, Math.max(0, -p.y / (L * 0.4)));
    const heading = Math.sin(p.theta);
    const inFlight1 = p.x <= g.f1 + g.G / 2;
    const pitch = path.carry === 'end' ? 0 : (inFlight1 ? 1 : -1) * g.slope * blendY * heading;
    const lift = path.overRail ? Math.max(0, g.rail + 5 - (p.y < 0 ? 0 : 0)) : 18;
    const base = surface(g, p.x, p.y);
    group.current.position.set(p.x, base + lift + (V / 2) * Math.cos(pitch) + Math.abs(Math.sin(pitch)) * (L / 2) * 0.15, -p.y);
    group.current.rotation.set(0, p.theta, 0);
    tilt.current.rotation.set(0, 0, pitch);
  });

  return (
    <group ref={group}>
      <group ref={tilt}>
        <mesh castShadow>
          <boxGeometry args={[L, V, W]} />
          <meshStandardMaterial color="#c9a46c" roughness={0.8} />
        </mesh>
        <mesh position={[0, V / 2 + 0.3, 0]}>
          <boxGeometry args={[L + 0.4, 0.6, Math.min(8, W * 0.3)]} />
          <meshStandardMaterial color="#a8834b" />
        </mesh>
        <Html center position={[0, V / 2 + 22, 0]} zIndexRange={[10, 0]}>
          <div className="label3d">{label}</div>
        </Html>
      </group>
      {/* keep the sorted dims referenced for re-render when the box changes */}
      <group userData={{ dims }} />
    </group>
  );
}

function Contact({ g, path, show, text }: { g: Geo; path: PlanPath; show: boolean; text: string }) {
  const ring = useRef<THREE.Mesh>(null);
  useFrame((s) => {
    if (ring.current) { const k = 1 + 0.25 * Math.sin(s.clock.elapsedTime * 5); ring.current.scale.set(k, k, k); }
  });
  if (!path.contact || !show) return null;
  const h = g.HL + 18 + path.vertical / 2;
  return (
    <group position={[path.contact.x, h, -path.contact.y]}>
      <mesh><sphereGeometry args={[4.5, 24, 24]} /><meshBasicMaterial color="#d70015" /></mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2}><ringGeometry args={[9, 12, 40]} /><meshBasicMaterial color="#d70015" transparent opacity={0.6} side={THREE.DoubleSide} /></mesh>
      <Html center position={[0, 34, 0]} zIndexRange={[20, 0]}>
        <div className="label3d red big">{text}</div>
      </Html>
    </group>
  );
}

function Dimensions({ g }: { g: Geo }) {
  const y = g.HL + 2;
  return (
    <group>
      <Line points={[toV(0, g.D + 8, y), toV(g.T, g.D + 8, y)]} color="#6e6e73" lineWidth={1.5} />
      <Html center position={toV(g.T / 2, g.D + 8, y + 10)}><div className="label3d">{Math.round(g.T)} cm</div></Html>
      <Line points={[toV(g.T + 8, 0, y), toV(g.T + 8, g.D, y)]} color="#6e6e73" lineWidth={1.5} />
      <Html center position={toV(g.T + 8, g.D / 2, y + 10)}><div className="label3d">landing {Math.round(g.D)} cm</div></Html>
    </group>
  );
}

export interface StairSceneProps {
  route: Route;
  path: PlanPath | null;
  /** A failed plain level attempt to show first, when the pass needs handling. */
  attempt?: PlanPath | null;
  dims: [number, number, number] | null;
  playKey: number;
  boxLabel: string;
  contactText: (p: PlanPath) => string;
  onPhase?: (phase: 'attempt' | 'main', done: boolean) => void;
}

export function StairScene({ route, path, attempt, dims, playKey, boxLabel, contactText, onPhase }: StairSceneProps) {
  const g = useMemo(() => stairGeometry(route), [route]);
  const still = readStill();
  const first = still?.phase === 'main' || !attempt ? 'main' : 'attempt';
  const [phase, setPhase] = useState<'attempt' | 'main'>(first);
  const [ended, setEnded] = useState(false);
  useEffect(() => { setPhase(first); setEnded(false); }, [playKey, attempt]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (phase === 'attempt' && ended && !still) {
      const t = setTimeout(() => { setPhase('main'); setEnded(false); }, 2200);
      return () => clearTimeout(t);
    }
  }, [phase, ended]);
  useEffect(() => { onPhase?.(phase, ended); }, [phase, ended]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!g) return null;
  const shown = phase === 'attempt' && attempt ? attempt : path;
  const target = new THREE.Vector3(g.T / 2, g.HL - 30, -g.D / 2 + 60);
  // Camera override for stills: "&cam=dx,dy,dz" places the camera at target + (dx, dy, dz) in cm.
  const cm = /[?&]cam=(-?[0-9.]+),(-?[0-9.]+),(-?[0-9.]+)/.exec(typeof location === 'undefined' ? '' : location.hash);
  const camPos: [number, number, number] = cm ? [target.x + Number(cm[1]), target.y + Number(cm[2]), target.z + Number(cm[3])] : [g.T / 2 - 70, g.HL + 560, g.Lf + 170];
  return (
    <Canvas shadows camera={{ position: camPos, fov: 40, near: 5, far: 8000 }} dpr={[1, 2]}>
      <color attach="background" args={['#f3f3f5']} />
      <hemisphereLight args={['#ffffff', '#d9d4cc', 1.6]} />
      <directionalLight position={[300, 900, 500]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-600} shadow-camera-right={600} shadow-camera-top={600} shadow-camera-bottom={-600} />
      <Stairwell g={g} />
      <Dimensions g={g} />
      {shown && dims && (
        <>
          <MovingBox key={`${phase}-${playKey}`} g={g} path={shown} dims={dims} playKey={playKey} label={boxLabel} onEnd={setEnded} />
          <Contact g={g} path={shown} show={ended && !shown.reachedGoal} text={contactText(shown)} />
          <Line points={shown.poses.map((p) => toV(p.x, p.y, surface(g, p.x, p.y) + 2))} color="#6e6e73" lineWidth={1.5} dashed dashSize={6} gapSize={5} transparent opacity={0.5} />
        </>
      )}
      <OrbitControls makeDefault target={target} enableDamping maxPolarAngle={Math.PI / 2.05} minDistance={150} maxDistance={1800} />
    </Canvas>
  );
}
