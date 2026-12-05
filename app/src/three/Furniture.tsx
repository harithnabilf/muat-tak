// Furniture drawn at true scale (cm). The true dimension box is always drawn; the model sits inside
// it as the visual. Until a Hi3D model arrives, a stand-in is built from real parts (legs, cushions,
// doors, a quilted top) at the listing's dimensions, with wood, fabric and metal surfaces.
import { Edges, RoundedBox, useGLTF } from '@react-three/drei';
import { Component, memo, Suspense, useEffect, useLayoutEffect, useMemo, type ReactNode } from 'react';
import * as THREE from 'three';
import { hi3dFinish } from '../data/models';
import { cardboard, quilt, weave, woodGrain } from './look';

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

type Finish = 'fabric' | 'wood' | 'metal' | 'plain' | 'card' | 'quilt';

function Surface({ c, m, o }: { c: string; m: Finish; o: number }) {
  const t = { transparent: o < 1, opacity: o };
  if (m === 'fabric') return <meshPhysicalMaterial color={c} roughness={0.95} sheen={0.6} sheenRoughness={0.7} sheenColor="#ffffff" bumpMap={weave()} bumpScale={0.4} {...t} />;
  if (m === 'quilt') return <meshPhysicalMaterial color={c} roughness={0.95} sheen={0.4} sheenRoughness={0.8} sheenColor="#ffffff" bumpMap={quilt()} bumpScale={1.2} {...t} />;
  if (m === 'wood') return <meshStandardMaterial color={c} map={woodGrain()} roughness={0.5} {...t} />;
  if (m === 'metal') return <meshStandardMaterial color={c} metalness={0.85} roughness={0.32} {...t} />;
  if (m === 'card') return <meshStandardMaterial color="#ffffff" map={cardboard()} roughness={0.95} {...t} />;
  return <meshStandardMaterial color={c} roughness={0.6} {...t} />;
}

/** One part: a box with softened edges. p is its centre, s its size, r the edge radius (cm). */
function Block({ p, s, c, m = 'plain', r = 0.4, o = 1, rx = 0 }: { p: [number, number, number]; s: [number, number, number]; c: string; m?: Finish; r?: number; o?: number; rx?: number }) {
  const radius = Math.max(0.05, Math.min(r, ...s.map((v) => v / 2 - 0.05)));
  return (
    <RoundedBox args={s} radius={radius} smoothness={radius > 1.5 ? 5 : 2} position={p} rotation-x={rx} castShadow receiveShadow>
      <Surface c={c} m={m} o={o} />
    </RoundedBox>
  );
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function Parametric({ kind, l, w, h, colour = '#c8c3ba', ghost }: FurnitureProps) {
  const o = ghost ? 0.35 : 1;
  const c = colour;
  const dark = useMemo(() => new THREE.Color(c).multiplyScalar(0.8).getStyle(), [c]);
  // Every part stays inside l × w × h: the drawing never looks bigger or smaller than the listing.
  if (kind === 'sofa') {
    const legH = clamp(h * 0.12, 4, 12);
    const seatH = h * 0.62;
    const cushT = clamp((seatH - legH) * 0.45, 8, 16);
    const baseTop = seatH - cushT;
    const arm = Math.min(16, l * 0.09), armTop = Math.min(h - 2, seatH + 20);
    const back = Math.min(20, w * 0.22);
    const inner = l - 2 * arm;
    const n = inner > 160 ? 3 : inner > 90 ? 2 : 1, cw = inner / n;
    const bh = (h - seatH) * 0.85, bd = Math.min(16, (w - back) * 0.3);
    return (
      <group>
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => (
          <Block key={`leg${i}`} p={[sx * (l / 2 - 7), legH / 2, sz * (w / 2 - 7)]} s={[4, legH, 4]} c="#3a2e24" m="wood" r={1} o={o} />
        ))}
        <Block p={[0, (legH + baseTop) / 2, 0]} s={[l, baseTop - legH, w]} c={dark} m="fabric" r={2} o={o} />
        <Block p={[-l / 2 + arm / 2, (legH + armTop) / 2, 0]} s={[arm, armTop - legH, w]} c={c} m="fabric" r={Math.min(6, arm / 2.2)} o={o} />
        <Block p={[l / 2 - arm / 2, (legH + armTop) / 2, 0]} s={[arm, armTop - legH, w]} c={c} m="fabric" r={Math.min(6, arm / 2.2)} o={o} />
        <Block p={[0, (legH + h) / 2, -w / 2 + back / 2]} s={[inner + 0.2, h - legH, back]} c={c} m="fabric" r={Math.min(5, back / 2.2)} o={o} />
        {Array.from({ length: n }, (_, i) => (
          <group key={`seat${i}`}>
            <Block p={[-inner / 2 + cw * (i + 0.5), baseTop + cushT / 2, back / 2]} s={[cw - 0.8, cushT, w - back - 0.5]} c={c} m="fabric" r={Math.min(5, cushT / 2.2)} o={o} />
            <Block p={[-inner / 2 + cw * (i + 0.5), seatH + bh / 2, -w / 2 + back + bd / 2 + 1]} s={[cw - 1.2, bh, bd]} c={c} m="fabric" r={Math.min(6, bd / 2.2)} o={o} rx={-0.1} />
          </group>
        ))}
      </group>
    );
  }
  if (kind === 'wardrobe') {
    const plH = Math.min(8, h * 0.05), hd = 1.6, dd = 1.8;
    const bodyD = w - hd - dd;
    const nd = l < 55 ? 1 : l < 130 ? 2 : 3, dw = (l - 1) / nd;
    return (
      <group>
        <Block p={[0, plH / 2, -w / 2 + (bodyD - 2) / 2]} s={[l - 2, plH, bodyD - 2]} c={dark} m="wood" r={0.2} o={o} />
        <Block p={[0, plH + (h - plH) / 2, -w / 2 + bodyD / 2]} s={[l, h - plH, bodyD]} c={dark} m="wood" r={0.3} o={o} />
        {Array.from({ length: nd }, (_, i) => {
          const x = -l / 2 + 0.5 + dw * (i + 0.5);
          const hx = x + (i % 2 === 0 && i < nd - 1 ? 1 : -1) * (dw / 2 - 4);
          return (
            <group key={i}>
              <Block p={[x, plH + (h - plH) / 2, w / 2 - hd - dd / 2]} s={[dw - 0.5, h - plH - 1.2, dd]} c={c} m="wood" r={0.3} o={o} />
              <Block p={[hx, plH + (h - plH) * 0.55, w / 2 - hd / 2]} s={[1.2, Math.min(22, h * 0.12), hd]} c="#a1a1a6" m="metal" r={0.5} o={o} />
            </group>
          );
        })}
      </group>
    );
  }
  if (kind === 'bookcase') {
    const t = 1.8, shelves = Math.max(2, Math.round(h / 38));
    return (
      <group>
        <Block p={[-l / 2 + t / 2, h / 2, 0]} s={[t, h, w]} c={c} m="wood" r={0.2} o={o} />
        <Block p={[l / 2 - t / 2, h / 2, 0]} s={[t, h, w]} c={c} m="wood" r={0.2} o={o} />
        <Block p={[0, h / 2, -w / 2 + 0.5]} s={[l - 2 * t, h, 1]} c={dark} m="wood" r={0.1} o={o} />
        {Array.from({ length: shelves + 1 }, (_, i) => (
          <Block key={i} p={[0, t / 2 + (i * (h - t)) / shelves, 0.5]} s={[l - 2 * t, t, w - 1]} c={c} m="wood" r={0.2} o={o} />
        ))}
      </group>
    );
  }
  if (kind === 'desk') {
    // Taller than a desk: the stated height includes a shelf unit at the back.
    const top = 2.5, leg = 4, metal = '#3a3a3c', deskH = h > 95 ? 74 : h;
    const hutchD = Math.min(26, w * 0.45);
    return (
      <group>
        <Block p={[0, deskH - top / 2, 0]} s={[l, top, w]} c={c} m="wood" r={0.4} o={o} />
        {[-1, 1].map((sx) => (
          <group key={sx}>
            {[-1, 1].map((sz) => <Block key={sz} p={[sx * (l / 2 - leg / 2 - 3), (deskH - top) / 2, sz * (w / 2 - leg / 2 - 3)]} s={[leg, deskH - top, leg]} c={metal} m="metal" r={0.4} o={o} />)}
            <Block p={[sx * (l / 2 - leg / 2 - 3), deskH - top - 2, 0]} s={[leg, 4, w - 6]} c={metal} m="metal" r={0.4} o={o} />
          </group>
        ))}
        <Block p={[0, deskH - top - 4, -w / 2 + 5]} s={[l - 10, 6, 1.5]} c={metal} m="metal" r={0.3} o={o} />
        {deskH < h && (
          <group>
            {[-1, 0, 1].map((k) => <Block key={k} p={[k * (l / 2 - 0.9), (deskH + h) / 2, -w / 2 + hutchD / 2]} s={[1.8, h - deskH, hutchD]} c={c} m="wood" r={0.2} o={o} />)}
            {[0.5, 1].map((f) => <Block key={f} p={[0, deskH + (h - deskH) * f - 0.9, -w / 2 + hutchD / 2]} s={[l, 1.8, hutchD]} c={c} m="wood" r={0.2} o={o} />)}
          </group>
        )}
      </group>
    );
  }
  if (kind === 'drawers' || kind === 'tv') {
    // A cabinet of drawers on a plinth (chest), or a low console on short legs (TV cabinet).
    const tv = kind === 'tv', base = tv ? Math.min(10, h * 0.2) : Math.min(6, h * 0.06), front = 1.6, grip = 1.4;
    const bodyH = h - base, rows = tv ? 1 : Math.max(2, Math.round(bodyH / 22)), cols = tv ? Math.max(2, Math.round(l / 50)) : l > 100 ? 2 : 1;
    const fw = (l - 1) / cols, fh = (bodyH - 1) / rows;
    return (
      <group>
        {tv
          ? [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => <Block key={i} p={[sx * (l / 2 - 5), base / 2, sz * (w / 2 - grip - front - 4)]} s={[3, base, 3]} c="#3a2e24" m="wood" r={0.8} o={o} />)
          : <Block p={[0, base / 2, -(front + grip) / 2 - 1]} s={[l - 2, base, w - front - grip - 2]} c={dark} m="wood" r={0.2} o={o} />}
        <Block p={[0, base + bodyH / 2, -(front + grip) / 2]} s={[l, bodyH, w - front - grip]} c={dark} m="wood" r={0.3} o={o} />
        {Array.from({ length: rows * cols }, (_, i) => {
          const cx = -l / 2 + 0.5 + fw * ((i % cols) + 0.5), cy = base + 0.5 + fh * (Math.floor(i / cols) + 0.5);
          return (
            <group key={i}>
              <Block p={[cx, cy, w / 2 - grip - front / 2]} s={[fw - 0.5, fh - 0.5, front]} c={c} m="wood" r={0.3} o={o} />
              <Block p={[cx, tv ? cy : cy + fh * 0.25, w / 2 - grip / 2]} s={[Math.min(14, fw * 0.3), 1.2, grip]} c="#a1a1a6" m="metal" r={0.4} o={o} />
            </group>
          );
        })}
      </group>
    );
  }
  if (kind === 'chair') {
    // Office chair: five-star base on castors, gas column, seat, backrest.
    const seatY = Math.min(48, h * 0.5), seatT = 8, base = Math.min(l, w) / 2 - 2, black = '#2c2c2e';
    return (
      <group>
        {Array.from({ length: 5 }, (_, i) => {
          const a = (i * 2 * Math.PI) / 5;
          return (
            <group key={i} rotation-y={a}>
              <Block p={[0, 6, base / 2]} s={[4, 3, base]} c={black} m="metal" r={1} o={o} />
              <Block p={[0, 2.5, base - 2]} s={[4, 5, 4]} c={black} r={1.8} o={o} />
            </group>
          );
        })}
        <Block p={[0, (7 + seatY - seatT) / 2, 0]} s={[5, seatY - seatT - 7, 5]} c="#a1a1a6" m="metal" r={2.4} o={o} />
        <Block p={[0, seatY - seatT / 2, 2]} s={[Math.min(l, 50) - 2, seatT, Math.min(w, 50) - 6]} c={c} m="fabric" r={3.5} o={o} />
        <Block p={[0, (seatY + 4 + h) / 2, -w / 2 + 4]} s={[Math.min(l, 48) - 4, h - seatY - 4, 6]} c={c} m="fabric" r={2.8} o={o} />
      </group>
    );
  }
  if (kind === 'bed' && h < 35) {
    // A mattress on its own: a quilted top over a plain band.
    const band = h * 0.4;
    return (
      <group>
        <Block p={[0, band / 2, 0]} s={[l, band, w]} c="#9a9a9f" m="fabric" r={Math.min(3, band / 2.2)} o={o} />
        <Block p={[0, band + (h - band) / 2 - 0.5, 0]} s={[l - 0.6, h - band + 1, w - 0.6]} c="#f7f5f0" m="quilt" r={Math.min(5, (h - band) / 2.2)} o={o} />
      </group>
    );
  }
  if (kind === 'bed' && h >= 70) {
    // A bed frame sold on its own: the stated height is the headboard. No mattress is included.
    const pH = 32, hb = 7;
    return (
      <group>
        <Block p={[-l / 2 + hb / 2, h / 2, 0]} s={[hb, h, w]} c={c} m="fabric" r={2.5} o={o} />
        <Block p={[hb / 2, pH / 2, 0]} s={[l - hb, pH, w]} c={c} m="fabric" r={2} o={o} />
        <Block p={[hb / 2, pH - 0.6, 0]} s={[l - hb - 6, 1.4, w - 6]} c={dark} m="wood" r={0.3} o={o} />
      </group>
    );
  }
  if (kind === 'bed') {
    const fH = Math.min(30, h * 0.5), mTop = h - 8;
    return (
      <group>
        <Block p={[0, fH / 2, 0]} s={[l, fH, w]} c={dark} m="wood" r={1} o={o} />
        <Block p={[0, (fH + mTop) / 2, 0]} s={[l - 4, mTop - fH, w - 4]} c="#f7f5f0" m="quilt" r={Math.min(5, (mTop - fH) / 2.2)} o={o} />
        <Block p={[25, mTop + 1.5, 0]} s={[l - 54, 5, w - 1]} c="#dfe3e8" m="fabric" r={2.4} o={o} />
        {(w > 120 ? [-1, 1] : [0]).map((k) => (
          <Block key={k} p={[-l / 2 + 26, mTop + 3.5, k * w * 0.24]} s={[36, 9, w > 120 ? w * 0.42 : w - 20]} c="#ffffff" m="fabric" r={4} o={o} />
        ))}
      </group>
    );
  }
  if (kind === 'box') {
    return (
      <group>
        <Block p={[0, h / 2, 0]} s={[l, h, w]} c={c} m="card" r={0.5} o={o} />
        <Block p={[0, h - 0.05, 0]} s={[l - 0.4, 0.2, Math.min(5, w * 0.25)]} c="#9c7a45" r={0.05} o={o} />
      </group>
    );
  }
  return <Block p={[0, h / 2, 0]} s={[l, h, w]} c={c} r={1.5} o={o} />;
}

/**
 * Woven cloth, keeping Hi3D's colour map (the photo's colour, with seams and piping): not metal,
 * matte, and with the soft sheen fibres catch at grazing angles. Hi3D's own roughness map is dropped
 * because three.js multiplies roughness by it, so it could only make the cloth shinier.
 */
function asFabric(src: THREE.Material): THREE.Material {
  const s = src as THREE.MeshStandardMaterial;
  return new THREE.MeshPhysicalMaterial({
    name: `${s.name} (fabric)`,
    map: s.map,
    color: s.color,
    metalness: 0,
    roughness: 0.9,
    sheen: 1,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#6b7178'),
  });
}

function Glb({ url, l, w, h, onProportions }: FurnitureProps & { url: string }) {
  // No Draco: its decoder loads from a CDN. Models are meshopt-compressed, decoded locally.
  const { scene } = useGLTF(url, false, true);
  const finish = hi3dFinish(url);
  // Measure the model once, before it is placed in the room, so its box is in its own space
  // (measuring after it is attached would fold in where the item stands in the room).
  const { obj, size, centre, minY, made } = useMemo(() => {
    const o = scene.clone(true);
    o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1);
    o.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(o);
    const refinished = new Map<THREE.Material, THREE.Material>();
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true; m.receiveShadow = true;
      // Hi3D's GLB has no normals, so it would render faceted; smooth normals are computed once here.
      if (!m.geometry.attributes.normal) {
        m.geometry.computeVertexNormals();
        for (const mat of ([] as THREE.Material[]).concat(m.material)) { (mat as THREE.MeshStandardMaterial).flatShading = false; mat.needsUpdate = true; }
      }
      // The clone shares materials with the cached file, so the cached ones stay as Hi3D made them.
      if (finish === 'fabric') {
        const swap = (mat: THREE.Material) => {
          let f = refinished.get(mat);
          if (!f) refinished.set(mat, (f = asFabric(mat)));
          return f;
        };
        m.material = Array.isArray(m.material) ? m.material.map(swap) : swap(m.material);
      }
    });
    return { obj: o, size: box.getSize(new THREE.Vector3()), centre: box.getCenter(new THREE.Vector3()), minY: box.min.y, made: [...refinished.values()] };
  }, [scene, finish]);
  useEffect(() => () => { for (const mat of made) mat.dispose(); }, [made]);
  useLayoutEffect(() => {
    // Uniform scale so the model sits inside the true box, centred on it and standing on the floor.
    const s = Math.min(l / size.x, h / size.y, w / size.z);
    obj.scale.setScalar(s);
    obj.position.set(-centre.x * s, -minY * s, -centre.z * s);
    onProportions?.({ l: (size.x * s) / l, w: (size.z * s) / w, h: (size.y * s) / h });
  }, [obj, size, centre, minY, l, w, h, onProportions]);
  return <primitive object={obj} />;
}

/** If a model file fails to load, show the stand-in instead of breaking the whole 3D view. */
class ModelFallback extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

/** A piece of furniture. Memoised: dragging one piece re-renders the room, and the others needn't follow. */
export const Furniture = memo(FurnitureImpl);

function FurnitureImpl(props: FurnitureProps) {
  const { l, w, h, showBox = true, boxColour = '#1d1d1f', glb } = props;
  return (
    <group>
      {glb ? (
        <ModelFallback fallback={<Parametric {...props} />}>
          <Suspense fallback={<Parametric {...props} ghost />}>
            <Glb {...props} url={glb} />
          </Suspense>
        </ModelFallback>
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
