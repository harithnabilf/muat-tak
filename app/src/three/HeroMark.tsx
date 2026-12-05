// The stair-check mark in 3D for the landing hero: the tick that climbs three stairs, extruded in
// Ink, with the golden-brown box dropping onto the landing. Drag to turn it all the way round (it stays
// where you leave it), move the pointer to tilt it, tap the box to make it hop. With the keyboard:
// arrow keys turn it, Enter or Space makes the box hop. Scrolling the hero away turns and lifts the
// whole mark.
import { ContactShadows, Environment, Lightformer, PresentationControls, RoundedBox } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState, type KeyboardEvent, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { reducedMotion } from '../ui/scroll';

// The mark's centre line, from the logo's SVG path, re-centred and with y pointing up.
const PTS: [number, number][] = [[9.5, 39.25], [23.5, 53.25], [30.5, 53.25], [30.5, 43.25], [37.5, 43.25], [37.5, 33.25], [44.5, 33.25], [44.5, 23.25], [55.5, 23.25]]
  .map(([x, y]) => [x - 32.5, 31.9 - y]);
const HALF = 3.75; // half of the 7.5-unit stroke
const BOX: [number, number] = [50 - 32.5, 31.9 - 12.75]; // centre of the 12-unit box on the landing

/** The stroke's outline: mitred corners, round ends, as the logo draws it. */
function strokeShape(): THREE.Shape {
  const P = PTS.map(([x, y]) => new THREE.Vector2(x, y));
  const dir = P.slice(1).map((p, i) => p.clone().sub(P[i]).normalize());
  const nrm = dir.map((d) => new THREE.Vector2(-d.y, d.x));
  const left: THREE.Vector2[] = [], right: THREE.Vector2[] = [];
  P.forEach((p, i) => {
    let m: THREE.Vector2, len = HALF;
    if (i === 0) m = nrm[0].clone();
    else if (i === P.length - 1) m = nrm[nrm.length - 1].clone();
    else { m = nrm[i - 1].clone().add(nrm[i]).normalize(); len = HALF / m.dot(nrm[i]); }
    left.push(p.clone().addScaledVector(m, len));
    right.push(p.clone().addScaledVector(m, -len));
  });
  const s = new THREE.Shape();
  s.moveTo(left[0].x, left[0].y);
  left.slice(1).forEach((q) => s.lineTo(q.x, q.y));
  const end = P[P.length - 1], aEnd = Math.atan2(nrm[nrm.length - 1].y, nrm[nrm.length - 1].x);
  s.absarc(end.x, end.y, HALF, aEnd, aEnd - Math.PI, true);
  [...right].reverse().slice(1).forEach((q) => s.lineTo(q.x, q.y));
  const a0 = Math.atan2(nrm[0].y, nrm[0].x);
  s.absarc(P[0].x, P[0].y, HALF, a0 + Math.PI, a0, true);
  return s;
}

const easeOutBack = (t: number) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

/** Keyboard input for the mark: where to turn it (radians) and how many hops were asked for. */
type Keys = { yaw: number; pitch: number; hops: number };

function Mark({ scroll, keys }: { scroll: MutableRefObject<number>; keys: MutableRefObject<Keys> }) {
  const geo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(strokeShape(), { depth: 7.5, bevelEnabled: true, bevelThickness: 0.9, bevelSize: 0.7, bevelSegments: 4, curveSegments: 24 });
    g.translate(0, 0, -3.75);
    return g;
  }, []);
  const root = useRef<THREE.Group>(null);
  const tilt = useRef<THREE.Group>(null);
  const turn = useRef<THREE.Group>(null);
  const box = useRef<THREE.Group>(null);
  const t0 = useRef<number | null>(null);
  const hop = useRef(-10);
  const tapped = useRef(false);
  const hopsSeen = useRef(0);
  const [hover, setHover] = useState(false);
  const still = reducedMotion();

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    if (t0.current === null) t0.current = t;
    const age = still ? 10 : t - t0.current;
    const p = scroll.current;
    // Keep the whole mark in frame on narrow (portrait) canvases.
    const aspect = state.size.width / Math.max(1, state.size.height);
    state.camera.position.z = aspect < 1.05 ? 124 / Math.max(0.55, aspect) : 118;
    if (keys.current.hops !== hopsSeen.current) { hopsSeen.current = keys.current.hops; tapped.current = true; }
    if (tapped.current) { tapped.current = false; hop.current = t; }
    // Arrow-key turns ease in, like a drag.
    if (turn.current) {
      turn.current.rotation.y = still ? keys.current.yaw : THREE.MathUtils.damp(turn.current.rotation.y, keys.current.yaw, 8, dt);
      turn.current.rotation.x = still ? keys.current.pitch : THREE.MathUtils.damp(turn.current.rotation.x, keys.current.pitch, 8, dt);
    }
    // Intro: the mark swings in (0.9 s), then the box drops onto the landing with one bounce.
    const k = Math.min(1, age / 0.9);
    if (root.current) {
      root.current.rotation.y = (1 - easeOutBack(k)) * -0.9 + p * 1.1;
      root.current.rotation.x = p * 0.35;
      root.current.position.y = p * 22;
      const s = 0.82 + 0.18 * easeOutBack(k);
      root.current.scale.setScalar(s * (1 - p * 0.25));
    }
    // Follow the pointer a little.
    if (tilt.current && !still) {
      tilt.current.rotation.y = THREE.MathUtils.damp(tilt.current.rotation.y, state.pointer.x * 0.35, 4, dt);
      tilt.current.rotation.x = THREE.MathUtils.damp(tilt.current.rotation.x, -state.pointer.y * 0.22, 4, dt);
    }
    if (box.current) {
      const d = Math.min(1, Math.max(0, (age - 0.75) / 0.55));
      const drop = (1 - easeOutBack(d)) * 34;
      // A tap makes it hop and spin once.
      const h = t - hop.current, hk = Math.min(1, h / 0.7);
      const jump = h < 0.7 ? Math.sin(hk * Math.PI) * 16 : 0;
      const bob = still ? 0 : Math.sin(t * 1.6) * 0.6;
      box.current.position.set(BOX[0], BOX[1] + drop + jump + bob, 0);
      box.current.rotation.y = h < 0.7 ? hk * Math.PI * 2 : Math.sin(t * 0.8) * 0.12;
      box.current.visible = age > 0.7;
      const target = hover ? 1.08 : 1;
      box.current.scale.setScalar(THREE.MathUtils.damp(box.current.scale.x, target, 10, dt));
    }
  });

  return (
    <group ref={tilt}>
      <group ref={turn}>
      <group ref={root}>
        <mesh geometry={geo} castShadow receiveShadow>
          <meshPhysicalMaterial color="#141414" roughness={0.32} metalness={0.1} clearcoat={1} clearcoatRoughness={0.2} />
        </mesh>
        <group
          ref={box}
          onClick={(e) => { e.stopPropagation(); if (e.delta < 8) tapped.current = true; /* a drag that ends on the box is not a tap */ }}
          onPointerOver={() => { setHover(true); document.body.style.cursor = 'pointer'; }}
          onPointerOut={() => { setHover(false); document.body.style.cursor = ''; }}
        >
          <RoundedBox args={[12, 12, 12]} radius={1.8} smoothness={5} castShadow>
            <meshPhysicalMaterial color="#a0701f" roughness={0.28} metalness={0.35} clearcoat={0.6} clearcoatRoughness={0.25} />
          </RoundedBox>
        </group>
      </group>
      </group>
    </group>
  );
}

export function HeroMark({ scroll, active = true }: { scroll: MutableRefObject<number>; active?: boolean }) {
  const keys = useRef<Keys>({ yaw: 0, pitch: 0, hops: 0 });
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const k = keys.current, step = Math.PI / 8;
    if (e.key === 'ArrowLeft') k.yaw -= step;
    else if (e.key === 'ArrowRight') k.yaw += step;
    else if (e.key === 'ArrowUp') k.pitch = Math.max(-0.35, k.pitch - step / 2);
    else if (e.key === 'ArrowDown') k.pitch = Math.min(0.5, k.pitch + step / 2);
    else if (e.key === 'Enter' || e.key === ' ') k.hops += 1;
    else return;
    e.preventDefault();
  };
  return (
    <Canvas
      className="hero-canvas"
      frameloop={active ? 'always' : 'never'}
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 6, 118], fov: 32 }}
      gl={{ alpha: true, antialias: true }}
      tabIndex={0}
      role="application"
      aria-roledescription="3D logo"
      aria-label="The Muat Tak? stair-check mark in 3D. Drag or use the arrow keys to turn it; press Enter or tap the box to make it hop."
      onKeyDown={onKey}
    >
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 80, 40]} rotation-x={Math.PI / 2} scale={[160, 160, 1]} />
        <Lightformer form="rect" intensity={2.6} color="#fff3e0" position={[-90, 20, 40]} rotation-y={Math.PI / 2} scale={[80, 60, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#dce8f5" position={[90, 10, 20]} rotation-y={-Math.PI / 2} scale={[80, 60, 1]} />
        <Lightformer form="ring" intensity={1.2} position={[0, 0, 100]} scale={30} />
      </Environment>
      <ambientLight intensity={0.25} />
      <directionalLight position={[-30, 60, 50]} intensity={1.4} castShadow shadow-mapSize={[1024, 1024]} />
      {/* No azimuth limit and no snap: it turns all the way round and stays where it is left. */}
      <PresentationControls global={false} cursor speed={1.6} polar={[-0.35, 0.5]}>
        <Mark scroll={scroll} keys={keys} />
      </PresentationControls>
      <ContactShadows position={[0, -30, 0]} opacity={0.32} scale={130} blur={2.6} far={60} color="#1e2a38" />
    </Canvas>
  );
}
