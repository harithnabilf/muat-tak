// The listing at true scale: the assembled item next to the boxes it ships in.
import { Html, OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import type { Listing } from '../data/types';
import { Furniture } from './Furniture';

export function ProductScene({ l }: { l: Listing }) {
  const L = l.assembled.l.value ?? 100, W = l.assembled.w.value ?? 60, H = l.assembled.h.value ?? 80;
  const boxes = l.boxes.flatMap((b) => Array.from({ length: Math.min(b.count, 2) }, () => b))
    .map((b) => [b.l.value ?? 50, b.w.value ?? 50, b.h.value ?? 50].sort((x, y) => y - x) as [number, number, number]);
  // Boxes lie flat beside the item: longest side along x, smallest vertical.
  let x = L / 2 + 50;
  const placed = boxes.map(([c, b, a]) => { const px = x + c / 2; x += c + 30; return { c, b, a, px }; });
  const span = x + L / 2;
  const cx = (x - L / 2 - 30) / 2;
  return (
    <Canvas shadows camera={{ position: [cx + 40, span * 0.42, span * 0.62], fov: 34, near: 5, far: 6000 }} dpr={[1, 2]}>
      <color attach="background" args={['#f3f3f5']} />
      <hemisphereLight args={['#ffffff', '#d9d4cc', 1.7]} />
      <directionalLight position={[200, 500, 300]} intensity={1.4} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-600} shadow-camera-right={600} shadow-camera-top={600} shadow-camera-bottom={-600} />
      <mesh rotation-x={-Math.PI / 2} position={[cx, 0, 0]} receiveShadow><planeGeometry args={[span * 2, 600]} /><meshStandardMaterial color="#ebe8e2" /></mesh>
      <group>
        <Furniture kind={l.kind} l={L} w={W} h={H} colour={l.colour} glb={l.model?.glb} />
        <Html center position={[0, H + 22, 0]}><div className="label3d big">Assembled {Math.round(L)} × {Math.round(W)} × {l.assembled.h.value === null ? '?' : Math.round(H)} cm</div></Html>
      </group>
      {placed.map((p, i) => (
        <group key={i} position={[p.px, 0, 0]}>
          <Furniture kind="box" l={p.c} w={p.b} h={p.a} colour="#c9a46c" boxColour="#7a5a2a" />
          <Html center position={[0, p.a + 20, 0]}><div className="label3d">Box {Math.round(p.c)} × {Math.round(p.b)} × {Math.round(p.a)} cm</div></Html>
        </group>
      ))}
      <OrbitControls makeDefault target={[cx, 40, 0]} enableDamping />
    </Canvas>
  );
}
