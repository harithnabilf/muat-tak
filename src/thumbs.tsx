// One rail thumbnail, drawn by the app's own furniture code, for scripts/render-thumbs.mjs to save.
// thumbs.html?id=<listing id> draws that listing's Hi3D model, or for a catalogue listing (no model) its
// stand-in at its own size and colour; thumbs.html?kind=<kind> draws the stand-in a listing someone added gets.
// The item is seen from the front right, a little above, on a clear background with a soft shadow,
// filling the square like the product shots in Apple's store. Dev server only: never in the build.
import { ContactShadows } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { CATALOG } from './data/catalog';
import { LISTINGS } from './data/listings';
import type { Listing } from './data/types';
import { Furniture } from './three/Furniture';
import { StudioLight } from './three/look';

declare global {
  interface Window {
    thumbReady?: boolean;
    thumbCapture?: (px: number) => string;
    thumbTargets?: string[];
    thumbProportions?: { l: number; w: number; h: number };
  }
}

const RENDER_PX = 512; // drawn at 512 and scaled down when saved, so edges stay smooth

// A typical size for each kind's stand-in (length, depth, height in cm).
const KIND_SIZE: Record<Listing['kind'], [number, number, number]> = {
  sofa: [200, 88, 80], wardrobe: [100, 55, 190], bookcase: [80, 30, 180], desk: [120, 60, 75],
  bed: [200, 160, 40], drawers: [80, 45, 100], chair: [50, 52, 82], tv: [150, 40, 50], other: [80, 50, 60],
};

// Everything there is to draw: each listing that has a model, each catalogue listing, then each kind's stand-in.
window.thumbTargets = [
  ...LISTINGS.filter((l) => l.model).map((l) => `id=${l.id}`),
  ...CATALOG.map((l) => `id=${l.id}`),
  ...Object.keys(KIND_SIZE).map((k) => `kind=${k}`),
];

const q = new URLSearchParams(location.search);
const listing: Listing | undefined = [...LISTINGS, ...CATALOG].find((x) => x.id === q.get('id'));
const kind = (listing?.kind ?? q.get('kind') ?? 'other') as Listing['kind'];
// A size the listing doesn't state is drawn at the kind's typical size.
const typical = KIND_SIZE[kind] ?? KIND_SIZE.other;
const [L, W, H] = listing
  ? [listing.assembled.l.value ?? typical[0], listing.assembled.w.value ?? typical[1], listing.assembled.h.value ?? typical[2]]
  : typical;

/** Places the camera so the item's box fills `fill` of the square, centred. */
function fitCamera(cam: THREE.PerspectiveCamera, box: THREE.Box3, fill = 0.9) {
  const dir = new THREE.Vector3(0.62, 0.42, 1).normalize();
  const pts = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(
    i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
  const target = box.getCenter(new THREE.Vector3());
  let dist = box.getSize(new THREE.Vector3()).length() * 3;
  const p = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  const place = () => { cam.position.copy(target).addScaledVector(dir, dist); cam.lookAt(target); cam.updateMatrixWorld(); };
  for (let i = 0; i < 10; i++) {
    place();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const c of pts) { p.copy(c).project(cam); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const halfH = dist * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), halfW = halfH * cam.aspect;
    right.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1);
    target.addScaledVector(right, ((x0 + x1) / 2) * halfW).addScaledVector(up, ((y0 + y1) / 2) * halfH);
    dist *= Math.max(x1 - x0, y1 - y0) / 2 / fill;
  }
  place();
}

function Shot() {
  const { camera, gl } = useThree();
  const item = useRef<THREE.Group>(null);
  const [loaded, setLoaded] = useState(!listing?.model); // a stand-in is there at once
  const [floor, setFloor] = useState<[number, number] | null>(null);
  const frames = useRef(0);
  useFrame(() => {
    if (!loaded || !item.current || window.thumbReady) return;
    frames.current += 1;
    if (frames.current === 2) {
      const box = new THREE.Box3().setFromObject(item.current);
      fitCamera(camera as THREE.PerspectiveCamera, box);
      const s = box.getSize(new THREE.Vector3());
      setFloor([s.x, s.z]);
    }
    if (frames.current === 8) {
      window.thumbCapture = (px) => {
        const out = document.createElement('canvas');
        out.width = out.height = px;
        const ctx = out.getContext('2d')!;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(gl.domElement, 0, 0, px, px);
        return out.toDataURL('image/webp', 0.9);
      };
      window.thumbReady = true;
    }
  });
  return (
    <>
      <StudioLight span={Math.max(L, W, H)} />
      <group ref={item}>
        {/* The Hi3D model only counts as loaded once it has measured itself; until then (or if it
            fails) Furniture shows the stand-in, which must never be saved as the listing's picture. */}
        <Furniture kind={kind} l={L} w={W} h={H} colour={listing?.colour} glb={listing?.model?.glb} showBox={false}
          onProportions={listing?.model ? (r) => { window.thumbProportions = r; setLoaded(true); } : undefined} />
      </group>
      {floor && <ContactShadows position={[0, -0.2, 0]} scale={[floor[0] * 1.25, floor[1] * 1.6]} far={Math.max(40, H * 0.6)} blur={2.6} opacity={0.42} resolution={512} />}
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <div style={{ width: RENDER_PX, height: RENDER_PX }}>
    <Canvas dpr={1} camera={{ fov: 20, near: 1, far: 20000 }} gl={{ preserveDrawingBuffer: true, alpha: true, antialias: true }}>
      <Shot />
    </Canvas>
  </div>,
);
