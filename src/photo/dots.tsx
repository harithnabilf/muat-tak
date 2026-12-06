// Used by "Import a floor plan": a full-screen sheet, an image loaded
// upright and scaled down, and dots the user drags onto it. Dots move by how far the finger moves
// (they don't jump under it), a loupe shows what is under the dot being moved, and arrow keys nudge
// a focused dot (one screen pixel, ten with Shift).
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { P } from './plane';

/** Longest side images are scaled to: plenty for placing dots, and a 48 MP photo would strain Safari. */
const MAX_SIDE = 2560;

/** Decode an image once, upright (browsers apply its EXIF rotation when drawing), at most MAX_SIDE. */
export async function loadPhoto(f: File): Promise<{ url: string; w: number; h: number }> {
  const src = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((ok, bad) => { img.onload = () => ok(); img.onerror = () => bad(new Error('unreadable')); img.src = src; });
    const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; // transparent PNG plans would otherwise turn black as JPEG
    g.fillRect(0, 0, w, h);
    g.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
    if (!blob) throw new Error('unreadable');
    c.width = c.height = 0; // free the canvas memory at once (iOS keeps it otherwise)
    return { url: URL.createObjectURL(blob), w, h };
  } finally {
    URL.revokeObjectURL(src);
  }
}

/** Open sheets holding the page scroll lock. A count, not a saved "previous" value: sheets nest
 * (plan import → plan check) and close together, and React may run the outer sheet's cleanup first,
 * which used to leave the page locked for good after an import. */
let scrollLocks = 0;
function lockScroll() {
  if (scrollLocks++ === 0) document.body.style.overflow = 'hidden';
  let done = false;
  return () => {
    if (done) return;
    done = true;
    if (--scrollLocks === 0) document.body.style.overflow = '';
  };
}

/** A modal sheet: locks page scroll, focuses `first`, keeps Tab inside the sheet, closes on Escape,
 * gives focus back on close. */
export function useSheet(first: RefObject<HTMLElement | null>, onClose: () => void) {
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    const unlock = lockScroll();
    const back = document.activeElement as HTMLElement | null;
    first.current?.focus();
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { closeRef.current(); return; }
      if (e.key !== 'Tab') return;
      const sheet = first.current?.closest('[role="dialog"]');
      if (!sheet) return;
      const items = [...sheet.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), [tabindex="0"], a[href]')].filter((x) => x.offsetParent !== null || x.tagName === 'INPUT');
      if (!items.length) return;
      const [a, z] = [items[0], items[items.length - 1]];
      const at = document.activeElement as HTMLElement | null;
      if (!at || !sheet.contains(at)) { e.preventDefault(); a.focus(); }
      else if (e.shiftKey && at === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && at === z) { e.preventDefault(); a.focus(); }
    };
    window.addEventListener('keydown', esc);
    return () => { unlock(); window.removeEventListener('keydown', esc); back?.focus?.(); };
  }, [first]);
}

export interface Dot {
  id: string;
  p: P;
  colour: string;
  /** Spoken name, e.g. "Room corner 1". */
  name: string;
  /** Short text drawn above the dot. */
  tag?: string;
  /** Dot size relative to the default. */
  size?: number;
}

/** The image with draggable dots. `overlay` draws lines and shapes under the dots, in image pixels. */
export function DotPhoto({ url, size, dots, onMove, overlay, children }: {
  url: string;
  size: { w: number; h: number };
  dots: Dot[];
  onMove: (id: string, p: P) => void;
  overlay?: (u: { r: number; sw: number }) => ReactNode;
  /** Extra content over the image (e.g. a live reading). */
  children?: ReactNode;
}) {
  const [drag, setDrag] = useState<{ id: string; at: P; from: P; pointer: number } | null>(null);
  const [focusDot, setFocusDot] = useState<string | null>(null);
  const [scale, setScale] = useState(1); // screen px per image px
  const svg = useRef<SVGSVGElement>(null);

  // Keep the on-screen size of dots constant whatever the image's resolution.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const upd = () => { const m = el.getScreenCTM(); if (m && m.a > 0) setScale(m.a); };
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size]);

  const toImage = (e: React.PointerEvent): P => {
    const m = svg.current!.getScreenCTM()!.inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return [p.x, p.y];
  };
  const clampP = ([x, y]: P): P => [Math.min(size.w, Math.max(0, x)), Math.min(size.h, Math.max(0, y))];
  const byId = (id: string) => dots.find((d) => d.id === id)?.p ?? null;

  const down = (d: Dot) => (e: React.PointerEvent) => {
    e.stopPropagation();
    try { svg.current?.setPointerCapture(e.pointerId); } catch { /* capture is a nicety; moves still reach the svg */ }
    setDrag({ id: d.id, at: d.p, from: toImage(e), pointer: e.pointerId });
  };
  const move = (e: React.PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const p = toImage(e);
    onMove(drag.id, clampP([drag.at[0] + p[0] - drag.from[0], drag.at[1] + p[1] - drag.from[1]]));
  };
  const up = (e: React.PointerEvent) => { if (drag && e.pointerId === drag.pointer) setDrag(null); };
  const key = (d: Dot) => (e: React.KeyboardEvent) => {
    const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!v) return;
    e.preventDefault();
    const step = (e.shiftKey ? 10 : 1) / scale;
    onMove(d.id, clampP([d.p[0] + v[0] * step, d.p[1] + v[1] * step]));
  };

  const r = 13 / scale, sw = 2.5 / scale;
  const shownId = drag?.id ?? focusDot;
  const live = shownId ? byId(shownId) : null;
  const L = 132, Z = 3; // loupe size (px) and zoom over the image as shown
  const k = scale * Z;
  const loupeLeft = live && live[0] < size.w / 2;

  return (
    <div className="pm-stage">
      <svg ref={svg} viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="xMidYMid meet" onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <image href={url} width={size.w} height={size.h} />
        {overlay?.({ r, sw })}
        {dots.map((d) => (
          <g key={d.id} onPointerDown={down(d)} style={{ cursor: 'grab' }} tabIndex={0} role="button" aria-label={`${d.name}. Arrow keys move it.`}
            onKeyDown={key(d)} onFocus={() => setFocusDot(d.id)} onBlur={() => setFocusDot(null)}>
            <circle cx={d.p[0]} cy={d.p[1]} r={r * 2.2} fill="transparent" />
            <circle cx={d.p[0]} cy={d.p[1]} r={r * 0.6 * (d.size ?? 1)} fill={d.colour} stroke="#fff" strokeWidth={sw} />
            {d.tag && <text x={d.p[0]} y={d.p[1] - r * 1.4} textAnchor="middle" fontSize={r * 1.2} fontWeight={700} fill="#fff" stroke="rgba(0,0,0,0.6)" strokeWidth={sw * 0.8} paintOrder="stroke">{d.tag}</text>}
          </g>
        ))}
      </svg>
      {live && (
        <div className="pm-loupe" style={{ width: L, height: L, [loupeLeft ? 'right' : 'left']: 12, backgroundImage: `url(${url})`, backgroundSize: `${size.w * k}px ${size.h * k}px`, backgroundPosition: `${L / 2 - live[0] * k}px ${L / 2 - live[1] * k}px` }} aria-hidden="true" />
      )}
      {children}
    </div>
  );
}
