// A label in the 3D view: HTML drawn over the canvas at a point in the scene. Stands in for drei's
// <Html>, which reuses one container for every React root it makes and unmounts the root inside React's
// commit. When a label is set up twice (its target arrives after the first render, or StrictMode), the
// late unmount removes a node the new root already moved, and leaving the page throws
// "Failed to execute 'removeChild' on 'Node'". Here each set-up gets its own container, and the old
// root is unmounted after the commit. Only what the app uses: a position, centring, the label itself.
import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import * as THREE from 'three';

const pos = new THREE.Vector3(), cam = new THREE.Vector3(), dir = new THREE.Vector3(), rel = new THREE.Vector3();
// Nearer labels sit on top, as drei orders them.
const Z_FAR = 0, Z_NEAR = 16777271;

export function Html({ position, center, children }: { position?: [number, number, number]; center?: boolean; children: ReactNode }) {
  const gl = useThree((s) => s.gl);
  const connected = useThree((s) => s.events.connected) as HTMLElement | undefined;
  const target = connected ?? (gl.domElement.parentNode as HTMLElement | null);
  const group = useRef<THREE.Group>(null);
  const mount = useRef<{ el: HTMLDivElement; root: Root; last: string } | null>(null);

  useLayoutEffect(() => {
    if (!target) return;
    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;top:0;left:0;';
    target.appendChild(el);
    const m = { el, root: createRoot(el), last: '' };
    mount.current = m;
    return () => {
      if (mount.current === m) mount.current = null;
      el.remove();
      setTimeout(() => m.root.unmount(), 0);
    };
  }, [target]);

  // Runs after the set-up above on every render, so a new root gets the label straight away.
  useLayoutEffect(() => {
    mount.current?.root.render(
      <div style={{ position: 'absolute', transform: center ? 'translate3d(-50%,-50%,0)' : 'none' }}>{children}</div>,
    );
  });

  useFrame(({ camera, size }) => {
    const m = mount.current, g = group.current;
    if (!m || !g) return;
    g.updateWorldMatrix(true, false);
    pos.setFromMatrixPosition(g.matrixWorld);
    cam.setFromMatrixPosition(camera.matrixWorld);
    const behind = rel.copy(pos).sub(cam).angleTo(camera.getWorldDirection(dir)) > Math.PI / 2;
    const { near, far } = camera as THREE.PerspectiveCamera;
    const a = (Z_FAR - Z_NEAR) / (far - near);
    const z = Math.round(a * pos.distanceTo(cam) + Z_FAR - a * far);
    pos.project(camera);
    const x = (pos.x + 1) * size.width / 2, y = (1 - pos.y) * size.height / 2;
    const key = `${behind}|${z}|${x.toFixed(1)}|${y.toFixed(1)}`;
    if (key === m.last) return;
    m.last = key;
    m.el.style.display = behind ? 'none' : 'block';
    m.el.style.zIndex = String(z);
    m.el.style.transform = `translate3d(${x}px,${y}px,0)`;
  });

  return <group ref={group} position={position} />;
}
