// Furniture drawn at true scale (cm). The true dimension box is always drawn; the model sits inside
// it as the visual. Until a Hi3D model arrives, a parametric stand-in is drawn from the dimensions.
import { Edges, useGLTF } from '@react-three/drei';
import { Suspense, useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';

export interface FurnitureProps {
  kind: string;
  l: number; // along local X
  w: number; // along local Z (front faces +Z)
  h: number;
  colour?: string;
  glb?: string;
  showBox?: boolean;
  boxColour?: string;
  ghost?: boolean;
  onProportions?: (ratio: { l: number; w: number; h: number }) => void;
}

function Part({ p, s, c, o = 1 }: { p: [number, number, number]; s: [number, number, number]; c: string; o?: number }) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={0.85} transparent={o < 1} opacity={o} />
    </mesh>
  );
}

function Parametric({ kind, l, w, h, colour = '#c8c3ba', ghost }: FurnitureProps) {
  const o = ghost ? 0.35 : 1;
  const c = colour;
  const dark = useMemo(() => new THREE.Color(c).multiplyScalar(0.82).getStyle(), [c]);
  if (kind === 'sofa') {
    const arm = Math.min(14, l * 0.09), seatH = h * 0.62, back = Math.min(22, w * 0.25);
    return (
      <group>
        <Part p={[0, seatH * 0.35, 0]} s={[l, seatH * 0.7, w]} c={dark} o={o} />
        <Part p={[0, seatH * 0.85, back / 2]} s={[l - 2 * arm, seatH * 0.3, w - back]} c={c} o={o} />
        <Part p={[0, h / 2 + 2, -w / 2 + back / 2]} s={[l - 2 * arm, h - 4, back]} c={c} o={o} />
        <Part p={[-l / 2 + arm / 2, h * 0.4, 0]} s={[arm, h * 0.8, w]} c={dark} o={o} />
        <Part p={[l / 2 - arm / 2, h * 0.4, 0]} s={[arm, h * 0.8, w]} c={dark} o={o} />
      </group>
    );
  }
  if (kind === 'wardrobe') {
    return (
      <group>
        <Part p={[0, h / 2, 0]} s={[l, h, w]} c={c} o={o} />
        <Part p={[0, h / 2, w / 2 + 0.3]} s={[0.6, h - 6, 0.6]} c={dark} o={o} />
        <Part p={[-3, h * 0.55, w / 2 + 1]} s={[1.2, 14, 1.5]} c="#8e8e93" o={o} />
        <Part p={[3, h * 0.55, w / 2 + 1]} s={[1.2, 14, 1.5]} c="#8e8e93" o={o} />
      </group>
    );
  }
  if (kind === 'bookcase') {
    const t = 1.6, shelves = Math.max(2, Math.round(h / 38));
    return (
      <group>
        <Part p={[-l / 2 + t / 2, h / 2, 0]} s={[t, h, w]} c={c} o={o} />
        <Part p={[l / 2 - t / 2, h / 2, 0]} s={[t, h, w]} c={c} o={o} />
        <Part p={[0, h / 2, -w / 2 + 0.5]} s={[l, h, 1]} c={dark} o={o} />
        {Array.from({ length: shelves + 1 }, (_, i) => (
          <Part key={i} p={[0, 4 + (i * (h - 6)) / shelves, 0]} s={[l - 2 * t, t, w]} c={c} o={o} />
        ))}
      </group>
    );
  }
  if (kind === 'desk') {
    const leg = 5;
    return (
      <group>
        <Part p={[0, h - 1.5, 0]} s={[l, 3, w]} c={c} o={o} />
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => (
          <Part key={i} p={[sx * (l / 2 - leg), (h - 3) / 2, sz * (w / 2 - leg)]} s={[leg, h - 3, leg]} c="#d6d6d6" o={o} />
        ))}
      </group>
    );
  }
  if (kind === 'bed' && h < 35) {
    // A mattress on its own: one quilted block with a darker band.
    return (
      <group>
        <Part p={[0, h * 0.15, 0]} s={[l, h * 0.3, w]} c="#8e8e93" o={o} />
        <Part p={[0, h * 0.65, 0]} s={[l, h * 0.7, w]} c="#f4f1ea" o={o} />
      </group>
    );
  }
  if (kind === 'bed') {
    return (
      <group>
        <Part p={[0, 12, 0]} s={[l, 24, w]} c={dark} o={o} />
        <Part p={[0, 24 + (h - 24) / 2, 0]} s={[l - 4, h - 24, w - 4]} c="#f4f1ea" o={o} />
        <Part p={[-l / 2 + 22, h + 4, 0]} s={[30, 8, w - 20]} c="#ffffff" o={o} />
      </group>
    );
  }
  if (kind === 'box') {
    return (
      <group>
        <Part p={[0, h / 2, 0]} s={[l, h, w]} c={c} o={o} />
        <Part p={[0, h + 0.2, 0]} s={[l + 0.2, 0.4, Math.min(8, w * 0.25)]} c="#9c7a45" o={o} />
      </group>
    );
  }
  return <Part p={[0, h / 2, 0]} s={[l, h, w]} c={c} o={o} />;
}

function Glb({ url, l, w, h, onProportions }: FurnitureProps & { url: string }) {
  // No Draco: its decoder loads from a CDN. Models are meshopt-compressed, decoded locally.
  const { scene } = useGLTF(url, false, true);
  const obj = useMemo(() => scene.clone(true), [scene]);
  useLayoutEffect(() => {
    obj.position.set(0, 0, 0);
    obj.scale.setScalar(1);
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3());
    // Uniform scale so the model sits inside the true box; then report how its proportions compare.
    const s = Math.min(l / size.x, h / size.y, w / size.z);
    obj.scale.setScalar(s);
    obj.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(obj);
    const c = b2.getCenter(new THREE.Vector3());
    obj.position.set(-c.x, -b2.min.y, -c.z);
    obj.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    onProportions?.({ l: (size.x * s) / l, w: (size.z * s) / w, h: (size.y * s) / h });
  }, [obj, l, w, h, onProportions]);
  return <primitive object={obj} />;
}

export function Furniture(props: FurnitureProps) {
  const { l, w, h, showBox = true, boxColour = '#1d1d1f', glb } = props;
  return (
    <group>
      {glb ? (
        <Suspense fallback={<Parametric {...props} ghost />}>
          <Glb {...props} url={glb} />
        </Suspense>
      ) : (
        <Parametric {...props} />
      )}
      {showBox && (
        <mesh position={[0, h / 2, 0]}>
          <boxGeometry args={[l, h, w]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          <Edges color={boxColour} threshold={15} transparent opacity={0.55} />
        </mesh>
      )}
    </group>
  );
}
