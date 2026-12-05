// A text label pinned to a point in a 3D scene, drawn as a plain DOM element over the canvas.
// It stands in for drei's <Html>, which mounts a separate React root per label: under React 19
// those roots unmount mid-render, and leaving a page that had any threw "removeChild" errors.
// This one owns a single <div>, sets its text directly, and moves it once per frame.
// Labels on one canvas keep out of each other's way: once every label has found its point for the frame,
// they are laid out in order of importance (red, amber, selected, the rest), and one that would cover
// another already placed moves up or down a line.
import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';

type Text = string | number | null | undefined | false;
const at = new THREE.Vector3();

interface Entry { div: HTMLDivElement; x: number; y: number; w: number; h: number; show: boolean; rank: number; last: string }
interface Board { entries: Set<Entry>; queued: boolean }
const boards = new WeakMap<object, Board>();
const rankOf = (className: string) => (/\bred\b/.test(className) ? 0 : /\bamber\b/.test(className) ? 1 : /\bsel\b/.test(className) ? 2 : 3);
const GAP = 3;
const STEPS = [0, -1, 1, -2, 2, -3, 3];

function layout(board: Board) {
  board.queued = false;
  const placed: [number, number, number, number][] = [];
  const free = (x0: number, y0: number, x1: number, y1: number) => !placed.some((p) => p[0] < x1 && x0 < p[2] && p[1] < y1 && y0 < p[3]);
  const shown = [...board.entries].filter((e) => e.show).sort((a, b) => a.rank - b.rank);
  for (const e of shown) {
    const x0 = e.x - e.w / 2, x1 = e.x + e.w / 2;
    let y = e.y;
    for (const k of STEPS) {
      const c = e.y + k * (e.h + GAP);
      if (free(x0, c - e.h / 2, x1, c + e.h / 2)) { y = c; break; }
    }
    placed.push([x0, y - e.h / 2, x1, y + e.h / 2]);
    const t = `translate3d(${Math.round(e.x)}px,${Math.round(y)}px,0) translate(-50%,-50%)`;
    if (t !== e.last) { e.last = t; e.div.style.transform = t; }
  }
}

export function Label3D({ position, className = 'label3d', children }: {
  position: [number, number, number];
  className?: string;
  children: Text | Text[];
}) {
  const group = useRef<THREE.Group>(null);
  const entry = useRef<Entry | null>(null);
  const gl = useThree((s) => s.gl);
  const text = (Array.isArray(children) ? children : [children]).filter((t) => t !== null && t !== undefined && t !== false).join('');

  // Mount first, so the text effect below always has the element.
  useLayoutEffect(() => {
    const div = document.createElement('div');
    div.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;visibility:hidden;will-change:transform;';
    div.setAttribute('aria-hidden', 'true');
    gl.domElement.parentNode?.appendChild(div);
    let board = boards.get(gl);
    if (!board) { board = { entries: new Set(), queued: false }; boards.set(gl, board); }
    const e: Entry = { div, x: 0, y: 0, w: 0, h: 0, show: false, rank: 3, last: '' };
    board.entries.add(e);
    entry.current = e;
    return () => { div.remove(); board.entries.delete(e); entry.current = null; };
  }, [gl]);

  useLayoutEffect(() => {
    const e = entry.current;
    if (!e) return;
    e.div.className = className;
    e.div.textContent = text;
    e.rank = rankOf(className);
    e.w = e.div.offsetWidth;
    e.h = e.div.offsetHeight;
  }, [gl, className, text]);

  useFrame(({ camera, size }) => {
    const e = entry.current;
    if (!group.current || !e) return;
    group.current.getWorldPosition(at).project(camera);
    const show = at.z >= -1 && at.z <= 1;
    if (show !== e.show) { e.show = show; e.div.style.visibility = show ? 'visible' : 'hidden'; }
    e.x = ((at.x + 1) / 2) * size.width;
    e.y = ((1 - at.y) / 2) * size.height;
    // Lay them all out once every label has its point: after this frame's callbacks, before it is painted.
    const board = boards.get(gl);
    if (board && !board.queued) { board.queued = true; queueMicrotask(() => layout(board)); }
  });

  return <group ref={group} position={position} />;
}
