// The prayer mat on the floor of the 3D room, on the clear spot the prayer check found, its front (and
// the arrow on it) towards the qibla. Plan (x, y) is world (x, −y), as everywhere in the room scene.
import { useMemo } from 'react';
import * as THREE from 'three';
import type { PrayerSpot } from '../muat/prayer';

export function PrayerMat({ spot, tight }: { spot: PrayerSpot; tight?: boolean }) {
  const { x, y, angle, w, l } = spot;
  // Turning the group by −angle about the vertical points its −z axis along the qibla.
  const rot = (-angle * Math.PI) / 180;
  const arrow = useMemo(() => {
    const s = new THREE.Shape();
    const a = Math.min(w, l) * 0.22;
    s.moveTo(0, a); s.lineTo(a * 0.8, -a * 0.2); s.lineTo(a * 0.28, -a * 0.2); s.lineTo(a * 0.28, -a);
    s.lineTo(-a * 0.28, -a); s.lineTo(-a * 0.28, -a * 0.2); s.lineTo(-a * 0.8, -a * 0.2); s.closePath();
    return s;
  }, [w, l]);
  const inset = Math.min(8, w * 0.1);
  return (
    <group position={[x, 0, -y]} rotation-y={rot}>
      <mesh position={[0, 0.5, 0]} receiveShadow>
        <boxGeometry args={[w, 1, l]} />
        <meshStandardMaterial color={tight ? '#7a5a1e' : '#2e6b57'} roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.05, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[w - 2 * inset, l - 2 * inset]} />
        <meshStandardMaterial color={tight ? '#a07a32' : '#3f8a70'} roughness={0.95} />
      </mesh>
      {/* the arrow, near the front: shape +y is the mat's front (−z) once laid flat */}
      <mesh position={[0, 1.2, -l / 2 + inset + Math.min(w, l) * 0.3]} rotation-x={-Math.PI / 2}>
        <shapeGeometry args={[arrow]} />
        <meshBasicMaterial color="#f1e4b8" />
      </mesh>
    </group>
  );
}
