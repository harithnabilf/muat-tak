// What makes the stand-ins read as real furniture rather than coloured blocks: studio lighting from
// light panels (rendered on the device, nothing downloaded), and surface textures painted on a
// canvas at start-up (wood grain, woven fabric, floor planks, cardboard). Sizes stay true: textures
// change how a surface looks, never where it is.
import { Environment, Lightformer } from '@react-three/drei';
import { memo, useMemo } from 'react';
import * as THREE from 'three';

// A small seeded random so every load paints the same grain.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function canvas(size: number, paint: (g: CanvasRenderingContext2D, n: number) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d')!, size);
  return c;
}

const bases = new Map<string, THREE.CanvasTexture>();
const cache = new Map<string, THREE.Texture>();
/**
 * One painted canvas per kind, shared by every copy. `repeat` is tiles per unit of the geometry's
 * UVs: RoundedBox UVs run in centimetres, so 1/80 means one tile per 80 cm on every part.
 */
function tex(key: string, make: () => HTMLCanvasElement, repeat: [number, number], color: boolean): THREE.Texture {
  const k = `${key}|${repeat.join('x')}`;
  let t = cache.get(k);
  if (!t) {
    let base = bases.get(key);
    if (!base) {
      base = new THREE.CanvasTexture(make());
      base.wrapS = base.wrapT = THREE.RepeatWrapping;
      base.anisotropy = 8;
      if (color) base.colorSpace = THREE.SRGBColorSpace;
      bases.set(key, base);
    }
    t = base.clone();
    t.repeat.set(...repeat);
    t.needsUpdate = true;
    cache.set(k, t);
  }
  return t;
}

/** Light wood grain in greys, multiplied by the material colour. Grain runs along the texture's u. */
export function woodGrain(repeat: [number, number] = [1 / 80, 1 / 80]): THREE.Texture {
  return tex('wood', () => canvas(512, (g, n) => {
    const r = rng(7);
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 160; i++) {
      const y = r() * n, a = 0.04 + r() * 0.09, w = 0.6 + r() * 2.2, amp = 2 + r() * 6, f = 0.004 + r() * 0.01, ph = r() * 6;
      g.strokeStyle = `rgba(${r() < 0.5 ? '90,70,50' : '255,255,255'},${a})`;
      g.lineWidth = w;
      g.beginPath();
      for (let x = 0; x <= n; x += 8) { const yy = y + Math.sin(x * f + ph) * amp; if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy); }
      g.stroke();
    }
  }), repeat, true);
}

/** A fine woven fabric as a bump map. */
export function weave(repeat: [number, number] = [1 / 20, 1 / 20]): THREE.Texture {
  return tex('weave', () => canvas(256, (g, n) => {
    const r = rng(11);
    g.fillStyle = '#808080'; g.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += 4) for (let x = 0; x < n; x += 4) {
      const v = ((x / 4 + y / 4) % 2 ? 150 : 105) + (r() - 0.5) * 50;
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x, y, 4, 4);
    }
  }), repeat, false);
}

/** A quilted mattress top: diamonds stitched into a soft surface (bump map). */
export function quilt(repeat: [number, number] = [1 / 22, 1 / 22]): THREE.Texture {
  return tex('quilt', () => canvas(256, (g, n) => {
    g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, n, n);
    const grad = g.createRadialGradient(n / 2, n / 2, 4, n / 2, n / 2, n / 2);
    grad.addColorStop(0, '#c8c8c8'); grad.addColorStop(1, '#8a8a8a');
    g.fillStyle = grad; g.fillRect(0, 0, n, n);
    g.strokeStyle = '#3c3c3c'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, n / 2); g.lineTo(n / 2, 0); g.lineTo(n, n / 2); g.lineTo(n / 2, n); g.closePath(); g.stroke();
  }), repeat, false);
}

/** Light oak floor planks, 20 cm wide, in colour. One texture tile covers 120 × 120 cm. */
export function planks(repeat: [number, number] = [1, 1]): THREE.Texture {
  return tex('planks', () => canvas(1024, (g, n) => {
    const r = rng(3), rows = 6, ph = n / rows;
    for (let i = 0; i < rows; i++) {
      let x = -r() * n * 0.6;
      while (x < n) {
        const len = n * (0.45 + r() * 0.5);
        const l = 200 + r() * 22;
        g.fillStyle = `rgb(${l},${l * 0.86},${l * 0.7})`;
        g.fillRect(x, i * ph, len, ph);
        for (let k = 0; k < 14; k++) {
          const y = i * ph + r() * ph;
          g.strokeStyle = `rgba(110,80,50,${0.04 + r() * 0.07})`;
          g.lineWidth = 0.5 + r() * 1.5;
          g.beginPath(); g.moveTo(x, y);
          for (let s = 0; s <= len; s += 16) g.lineTo(x + s, y + Math.sin((s + k * 40) * 0.01) * 2);
          g.stroke();
        }
        g.fillStyle = 'rgba(80,60,40,0.35)';
        g.fillRect(x, i * ph, 1.5, ph);
        x += len;
      }
      g.fillStyle = 'rgba(80,60,40,0.4)';
      g.fillRect(0, i * ph, n, 1.5);
    }
  }), repeat, true);
}

/** Corrugated cardboard with a strip of brown tape, in colour. */
export function cardboard(repeat: [number, number] = [1 / 60, 1 / 60]): THREE.Texture {
  return tex('cardboard', () => canvas(256, (g, n) => {
    const r = rng(5);
    g.fillStyle = '#c9a46c'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '120,85,40' : '230,200,150'},${r() * 0.12})`;
      g.fillRect(r() * n, r() * n, 1 + r() * 3, 1 + r() * 3);
    }
  }), repeat, true);
}

/**
 * Studio light for every 3D view: a large soft panel overhead, a window-like panel to one side and a
 * dim fill, rendered into an environment map on the device. One key light casts the shadows.
 * Units are centimetres. `span` is the size of what is shown, so shadows cover it.
 */
type StudioProps = { span?: number; centre?: [number, number, number] };
const sameCentre = (a?: [number, number, number], b?: [number, number, number]) => a === b || (!!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]);
/** The studio lights. Memoised on its numbers: drei's Environment redraws its light map (six renders and a
 *  PMREM pass) whenever it re-renders, and the room view re-renders on every step of a drag. */
export const StudioLight = memo(StudioLightImpl, (a, b) => a.span === b.span && sameCentre(a.centre, b.centre));

function StudioLightImpl({ span = 400, centre = [0, 0, 0] as [number, number, number] }: StudioProps) {
  const s = Math.max(300, span);
  const [cx, , cz] = centre;
  // The key light aims at the middle of the scene; its target has to be in the scene to move.
  const target = useMemo(() => new THREE.Object3D(), []);
  return (
    <>
      <primitive object={target} position={[cx, 0, cz]} />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={1.6} position={[0, 600, 0]} rotation-x={Math.PI / 2} scale={[900, 900, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#fff6ea" position={[-700, 250, 200]} rotation-y={Math.PI / 2} scale={[500, 300, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#eaf0ff" position={[700, 200, -200]} rotation-y={-Math.PI / 2} scale={[500, 300, 1]} />
        <Lightformer form="rect" intensity={0.5} position={[0, 150, 800]} scale={[800, 300, 1]} />
      </Environment>
      <hemisphereLight args={['#ffffff', '#cfc6b8', 0.35]} />
      <directionalLight
        position={[cx - s * 0.6, s * 1.4, cz + s * 0.8]}
        target={target}
        intensity={1.6}
        color="#fff4e6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.6}
        shadow-radius={6}
        shadow-camera-left={-s}
        shadow-camera-right={s}
        shadow-camera-top={s}
        shadow-camera-bottom={-s}
        shadow-camera-near={10}
        shadow-camera-far={s * 5}
      />
    </>
  );
}
