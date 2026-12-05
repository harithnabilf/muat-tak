// Draws the layers' marks (muat/layers) on the 3D room's floor: lines, strips, circles, a tinted floor
// and their labels. Every mark carries words as well as colour.
import { Line } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { Mark, Pt, Tone } from '../muat/layers';
import { CELL } from '../muat/roomChecks';
import { Label3D } from './Label3D';
import { PrayerMat } from './PrayerMat';

const V = (x: number, y: number, h = 0) => new THREE.Vector3(x, h, -y);
const COLOUR: Record<Tone, string> = { good: '#1f7a4a', warn: '#c77700', bad: '#d70015', info: '#3a3a3c' };
const LABEL: Record<Tone, string> = { good: 'label3d green', warn: 'label3d amber', bad: 'label3d red', info: 'label3d' };
/** Floor tint, RGBA: clear (green), tight (amber), morning sun (yellow), afternoon sun (orange). */
const TINT: Record<number, [number, number, number, number]> = { 1: [52, 199, 89, 88], 2: [255, 159, 10, 96], 3: [255, 214, 10, 80], 4: [255, 105, 0, 120] };
const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

function FloorTint({ nx, ny, tones }: { nx: number; ny: number; tones: Uint8Array }) {
  const tex = useMemo(() => {
    const data = new Uint8Array(nx * ny * 4);
    for (let i = 0; i < tones.length; i++) {
      const c = TINT[tones[i]];
      if (c) data.set(c, i * 4);
    }
    const t = new THREE.DataTexture(data, nx, ny, THREE.RGBAFormat);
    t.magFilter = THREE.LinearFilter;
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  }, [nx, ny, tones]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[(nx * CELL) / 2, 0.35, -(ny * CELL) / 2]} renderOrder={1}>
      <planeGeometry args={[nx * CELL, ny * CELL]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </mesh>
  );
}

function Arrowhead({ from, to, colour }: { from: Pt; to: Pt; colour: string }) {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(-16, 8); s.lineTo(-16, -8); s.closePath();
    return s;
  }, []);
  // The shape lies in the floor plane once turned flat; then point it along the line (room y is -z).
  return (
    <mesh position={V(to[0], to[1], 1.4)} rotation={[-Math.PI / 2, 0, a]} renderOrder={2}>
      <shapeGeometry args={[shape]} />
      <meshBasicMaterial color={colour} depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  );
}

function OneMark({ m }: { m: Mark }) {
  if (m.kind === 'floor') return <FloorTint nx={m.nx} ny={m.ny} tones={m.tones} />;
  if (m.kind === 'mat') {
    return (
      <group>
        <PrayerMat spot={m.spot} tight={m.tight} />
        {m.label && <Label3D position={[m.spot.x, 14, -m.spot.y]} className={m.tight ? LABEL.warn : LABEL.good}>{m.label}</Label3D>}
      </group>
    );
  }
  if (m.kind === 'note') return <Label3D position={[m.at[0], 12, -m.at[1]]} className={LABEL[m.tone]}>{m.label}</Label3D>;
  const colour = COLOUR[m.tone];
  if (m.kind === 'line') {
    const at = mid(m.from, m.to);
    return (
      <group>
        <Line points={[V(m.from[0], m.from[1], 1.2), V(m.to[0], m.to[1], 1.2)]} color={colour} lineWidth={3} dashed={m.dashed} dashSize={8} gapSize={6} />
        {m.arrow && <Arrowhead from={m.from} to={m.to} colour={colour} />}
        {m.label && <Label3D position={[at[0], 12, -at[1]]} className={LABEL[m.tone]}>{m.label}</Label3D>}
      </group>
    );
  }
  if (m.kind === 'band') {
    const at = mid(m.from, m.to), len = Math.hypot(m.to[0] - m.from[0], m.to[1] - m.from[1]);
    return (
      <group>
        <mesh position={V(at[0], at[1], (m.h ?? 0) + 0.9)} rotation={[-Math.PI / 2, 0, Math.atan2(m.to[1] - m.from[1], m.to[0] - m.from[0])]} renderOrder={2}>
          <planeGeometry args={[len, m.width]} />
          <meshBasicMaterial color={colour} transparent opacity={0.75} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
        {m.label && <Label3D position={[at[0], (m.h ?? 0) + 12, -at[1]]} className={LABEL[m.tone]}>{m.label}</Label3D>}
      </group>
    );
  }
  // ring
  return (
    <group position={V(m.at[0], m.at[1], 0)}>
      <mesh rotation-x={-Math.PI / 2} position-y={1} renderOrder={2}>
        <ringGeometry args={[Math.max(0, m.r - 2.5), m.r, 72]} />
        <meshBasicMaterial color={colour} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.8} renderOrder={2}>
        <circleGeometry args={[m.r, 72]} />
        <meshBasicMaterial color={colour} transparent opacity={0.08} depthWrite={false} />
      </mesh>
      {m.label && <Label3D position={[0, 12, 0]} className={LABEL[m.tone]}>{m.label}</Label3D>}
    </group>
  );
}

export function Marks({ marks }: { marks: Mark[] }) {
  return <group>{marks.map((m, i) => <OneMark key={`${m.kind}-${i}`} m={m} />)}</group>;
}
