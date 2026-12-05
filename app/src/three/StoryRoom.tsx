// The landing page's scroll story, in 3D and in centimetres: an example room builds itself as you
// scroll (walls rise, lengths appear), a 198 cm sofa drops in, then the walkway and the door swing
// are checked. Every label is the size the scene is drawn at. Example numbers, not measurements.
import { PresentationControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { Furniture } from './Furniture';
import { StudioLight, planks } from './look';
import { clamp01, reducedMotion } from '../ui/scroll';

const W = 320, D = 280, H = 250, T = 10; // room width (x), depth (z), wall height, wall thickness
const SOFA = { l: 198, w: 88, h: 84 };
const SOFA_Z = -D / 2 + SOFA.w / 2 + 4; // against the back wall
const SOFA_X = -W / 2 + SOFA.l / 2 + 6;
const DOOR = { x1: 60, x2: 140, h: 205 }; // an 80 cm door in the back wall, hinged at x2
const LOW = 40; // the side walls are cut away so nothing hides the room
const WALK = D / 2 - (SOFA_Z + SOFA.w / 2); // sofa front to the front edge of the room, in z

// Labels, projected from 3D each frame onto plain HTML (crisp text, no extra React roots).
type Tag = { at: [number, number, number]; text: string; from: number; tone?: string };
const TAGS: Tag[] = [
  { at: [0, 6, D / 2 + 46], text: `${W} cm`, from: 0 },
  { at: [-W / 2 - 52, 6, -20], text: `${D} cm`, from: 0 },
  { at: [SOFA_X, SOFA.h + 30, SOFA_Z], text: `${SOFA.l} × ${SOFA.w} × ${SOFA.h} cm`, from: 1, tone: 'sel' },
  { at: [SOFA_X, 4, SOFA_Z + SOFA.w / 2 + WALK / 2], text: `Walkway ${Math.round(WALK - 12)} cm`, from: 2, tone: 'green' },
  { at: [DOOR.x2 - 30, 4, -D / 2 + 70], text: 'Door swing clear', from: 2 },
];

const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeOutBack = (t: number) => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

/** A 1.5-unit Ink measure line with end ticks, drawn along x or z at floor level. */
function Measure({ from, to, show }: { from: [number, number, number]; to: [number, number, number]; show: MutableRefObject<number> }) {
  const ref = useRef<THREE.Group>(null);
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const len = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5);
  const along = Math.abs(b.x - a.x) > Math.abs(b.z - a.z) ? 'x' : 'z';
  useFrame(() => { if (ref.current) ref.current.scale.set(Math.max(0.0001, show.current), 1, 1); });
  const rot: [number, number, number] = along === 'x' ? [0, 0, 0] : [0, Math.PI / 2, 0];
  return (
    <group ref={ref} position={mid.toArray()} rotation={rot}>
      <mesh><boxGeometry args={[len, 1.2, 1.2]} /><meshBasicMaterial color="#0a0a0a" /></mesh>
      <mesh position={[-len / 2, 0, 0]}><boxGeometry args={[1.2, 1.2, 12]} /><meshBasicMaterial color="#0a0a0a" /></mesh>
      <mesh position={[len / 2, 0, 0]}><boxGeometry args={[1.2, 1.2, 12]} /><meshBasicMaterial color="#0a0a0a" /></mesh>
    </group>
  );
}

function Scene({ scroll, phase, tags }: { scroll: MutableRefObject<number>; phase: number; tags: MutableRefObject<(HTMLDivElement | null)[]> }) {
  const floorTex = useMemo(() => planks([W / 120, D / 120]), []);
  const walls = useRef<THREE.Group>(null);
  const sofa = useRef<THREE.Group>(null);
  const walk = useRef<THREE.MeshBasicMaterial>(null);
  const arc = useRef<THREE.MeshBasicMaterial>(null);
  const door = useRef<THREE.Group>(null);
  const measures = useRef(0);
  const { camera, size } = useThree();
  const anchor = useRef<THREE.Group>(null);
  const v = useMemo(() => new THREE.Vector3(), []);
  const smoothP = useRef(0);
  const still = reducedMotion();

  useFrame((_, dt) => {
    const target = scroll.current;
    smoothP.current = still ? target : THREE.MathUtils.damp(smoothP.current, target, 6, dt);
    const p = smoothP.current;
    // 1. The walls rise and the lengths appear.
    const w = smooth(seg(p, 0.02, 0.26));
    if (walls.current) walls.current.scale.y = Math.max(0.001, w);
    measures.current = smooth(seg(p, 0.12, 0.3));
    // 2. The sofa drops in and settles with a small bounce.
    const s = seg(p, 0.36, 0.62);
    if (sofa.current) {
      sofa.current.position.y = (1 - easeOutBack(s)) * 300;
      sofa.current.rotation.y = (1 - smooth(s)) * 0.9;
      sofa.current.visible = s > 0;
    }
    // 3. The walkway and the door swing are checked.
    const c = smooth(seg(p, 0.66, 0.86));
    if (walk.current) walk.current.opacity = c * 0.32;
    if (arc.current) arc.current.opacity = c * 0.9;
    if (door.current) door.current.rotation.y = c * (Math.PI / 2) * 0.92;
    // The camera orbits slowly across the whole story.
    const ang = THREE.MathUtils.degToRad(26 - p * 52);
    const fit = Math.max(1, 0.95 / Math.max(0.5, size.width / Math.max(1, size.height))); // pull back on portrait screens
    const r = (860 - p * 70) * fit, y = (610 - p * 110) * fit;
    camera.position.set(Math.sin(ang) * r, y, Math.cos(ang) * r);
    camera.lookAt(0, 30, 0);
    camera.updateMatrixWorld();
    // Place the HTML labels where their 3D points land on screen.
    const m = anchor.current?.matrixWorld;
    TAGS.forEach((t, i) => {
      const el = tags.current[i];
      if (!el || !m) return;
      v.set(...t.at).applyMatrix4(m).project(camera);
      el.style.transform = `translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px) translate(-50%, -50%)`;
    });
  });

  return (
    <>
      <group ref={anchor} />
      <StudioLight span={420} />
      {/* Floor */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial map={floorTex} roughness={0.55} color="#f1e7d8" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.6, 0]} receiveShadow>
        <circleGeometry args={[520, 64]} />
        <meshStandardMaterial color="#ecebe7" roughness={1} />
      </mesh>

      {/* Walls: the back wall full height with the window and the door, side walls cut away */}
      <group ref={walls}>
        {(() => {
          const left = DOOR.x1 + W / 2 + T, right = W / 2 + T - DOOR.x2;
          const wall = <meshStandardMaterial color="#fbfaf7" roughness={0.9} />;
          return (
            <>
              <mesh position={[-W / 2 - T + left / 2, H / 2, -D / 2 - T / 2]} castShadow receiveShadow><boxGeometry args={[left, H, T]} />{wall}</mesh>
              <mesh position={[DOOR.x2 + right / 2, H / 2, -D / 2 - T / 2]} castShadow receiveShadow><boxGeometry args={[right, H, T]} />{wall}</mesh>
              <mesh position={[(DOOR.x1 + DOOR.x2) / 2, (H + DOOR.h) / 2, -D / 2 - T / 2]}><boxGeometry args={[DOOR.x2 - DOOR.x1, H - DOOR.h, T]} />{wall}</mesh>
              <mesh position={[-W / 2 - T / 2, LOW / 2, 0]} castShadow receiveShadow><boxGeometry args={[T, LOW, D]} /><meshStandardMaterial color="#f1eee8" roughness={0.9} /></mesh>
              <mesh position={[W / 2 + T / 2, LOW / 2, 0]} castShadow receiveShadow><boxGeometry args={[T, LOW, D]} /><meshStandardMaterial color="#f1eee8" roughness={0.9} /></mesh>
            </>
          );
        })()}
        {/* Window above the sofa */}
        <mesh position={[SOFA_X, 168, -D / 2 + 0.6]}>
          <planeGeometry args={[120, 72]} />
          <meshStandardMaterial color="#cfe0ef" emissive="#dfeaf5" emissiveIntensity={0.6} roughness={0.2} />
        </mesh>
        {/* The door leaf, hinged at x2, swinging into the room */}
        <group ref={door} position={[DOOR.x2, 0, -D / 2]}>
          <mesh position={[-(DOOR.x2 - DOOR.x1) / 2, DOOR.h / 2, 2]} castShadow><boxGeometry args={[DOOR.x2 - DOOR.x1, DOOR.h - 1, 4]} /><meshStandardMaterial color="#d8c3a0" roughness={0.6} /></mesh>
        </group>
      </group>

      {/* Door swing, on the floor */}
      <mesh rotation-x={-Math.PI / 2} position={[DOOR.x2, 0.8, -D / 2]}>
        <ringGeometry args={[DOOR.x2 - DOOR.x1 - 2, DOOR.x2 - DOOR.x1, 48, 1, Math.PI, Math.PI / 2]} />
        <meshBasicMaterial ref={arc} color="#a0701f" transparent opacity={0} />
      </mesh>

      {/* Walkway in front of the sofa */}
      <mesh rotation-x={-Math.PI / 2} position={[SOFA_X, 0.7, SOFA_Z + SOFA.w / 2 + WALK / 2 - 4]}>
        <planeGeometry args={[SOFA.l + 30, WALK - 12]} />
        <meshBasicMaterial ref={walk} color="#2fa866" transparent opacity={0} />
      </mesh>

      {/* A plant, for scale and warmth */}
      <group position={[W / 2 - 34, 0, D / 2 - 44]}>
        <mesh position={[0, 18, 0]} castShadow><cylinderGeometry args={[14, 11, 36, 24]} /><meshStandardMaterial color="#c79c6d" roughness={0.7} /></mesh>
        <mesh position={[0, 62, 0]} castShadow><sphereGeometry args={[28, 24, 18]} /><meshStandardMaterial color="#6f9a63" roughness={0.9} /></mesh>
        <mesh position={[10, 86, 6]} castShadow><sphereGeometry args={[18, 20, 14]} /><meshStandardMaterial color="#86ad78" roughness={0.9} /></mesh>
      </group>

      {/* The listing: a 198 × 88 × 84 cm sofa */}
      <group ref={sofa} position={[SOFA_X, 300, SOFA_Z]}>
        <Furniture kind="sofa" l={SOFA.l} w={SOFA.w} h={SOFA.h} colour="#9aa3ad" boxColour={phase >= 2 ? '#2fa866' : '#a0701f'} />
      </group>

      <Measure from={[-W / 2, 1, D / 2 + 26]} to={[W / 2, 1, D / 2 + 26]} show={measures} />
    </>
  );
}

export function StoryRoom({ scroll, phase, active = true }: { scroll: MutableRefObject<number>; phase: number; active?: boolean }) {
  const tags = useRef<(HTMLDivElement | null)[]>([]);
  return (
    <>
      <Canvas
        className="story-canvas"
        frameloop={active ? 'always' : 'never'}
        shadows="soft"
        dpr={[1, 2]}
        camera={{ position: [380, 610, 770], fov: 30, near: 5, far: 5000 }}
        gl={{ alpha: true, antialias: true }}
        role="img"
        aria-label="An example room in 3D: the walls rise, a sofa drops in, and the walkway and door are checked as you scroll."
      >
        <PresentationControls global={false} cursor snap speed={1.2} polar={[-0.15, 0.2]} azimuth={[-0.5, 0.5]}>
          <Scene scroll={scroll} phase={phase} tags={tags} />
        </PresentationControls>
      </Canvas>
      <div className="story-tags" aria-hidden="true">
        {TAGS.map((t, i) => (
          <div key={t.text} ref={(el) => { tags.current[i] = el; }} className="story-tag">
            <div className={`label3d story-label ${t.tone ?? ''}${phase >= t.from ? ' on' : ''}`}>{t.text}</div>
          </div>
        ))}
      </div>
    </>
  );
}
