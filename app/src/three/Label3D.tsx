// A text label pinned to a point in a 3D scene, drawn as a plain DOM element over the canvas.
// It stands in for drei's <Html>, which mounts a separate React root per label: under React 19
// those roots unmount mid-render, and leaving a page that had any threw "removeChild" errors.
// This one owns a single <div>, sets its text directly, and moves it once per frame.
import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';

type Text = string | number | null | undefined | false;
const at = new THREE.Vector3();

export function Label3D({ position, className = 'label3d', children }: {
  position: [number, number, number];
  className?: string;
  children: Text | Text[];
}) {
  const group = useRef<THREE.Group>(null);
  const el = useRef<HTMLDivElement | null>(null);
  const last = useRef('');
  const gl = useThree((s) => s.gl);
  const text = (Array.isArray(children) ? children : [children]).filter((t) => t !== null && t !== undefined && t !== false).join('');

  // Mount first, so the text effect below always has the element.
  useLayoutEffect(() => {
    const div = document.createElement('div');
    div.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;visibility:hidden;will-change:transform;';
    div.setAttribute('aria-hidden', 'true');
    gl.domElement.parentNode?.appendChild(div);
    el.current = div;
    last.current = '';
    return () => { div.remove(); el.current = null; };
  }, [gl]);

  useLayoutEffect(() => {
    if (!el.current) return;
    el.current.className = className;
    el.current.textContent = text;
  }, [gl, className, text]);

  useFrame(({ camera, size }) => {
    const div = el.current;
    if (!group.current || !div) return;
    group.current.getWorldPosition(at).project(camera);
    const behind = at.z < -1 || at.z > 1;
    const t = behind ? 'hidden' : `translate3d(${((at.x + 1) / 2) * size.width}px,${((1 - at.y) / 2) * size.height}px,0) translate(-50%,-50%)`;
    if (t === last.current) return;
    last.current = t;
    div.style.visibility = behind ? 'hidden' : 'visible';
    if (!behind) div.style.transform = t;
  });

  return <group ref={group} position={position} />;
}
