// Measure from a photo, on any phone (iPhone included): tape an A4 sheet flat on the wall, take one
// photo, drag four blue dots onto the sheet's corners and two orange dots onto the ends of the length.
// Dots move by how far the finger moves (they don't jump under it), and a loupe shows them magnified.
// Arrow keys nudge a focused dot, so it works without a touch screen too.
import { useEffect, useMemo, useRef, useState } from 'react';
import { A4, measureOnPlane, type P } from './plane';

type Handle = { kind: 'corner' | 'end'; i: number };

/** Longest side photos are scaled to: plenty for placing dots, and a 48 MP photo would strain Safari. */
const MAX_SIDE = 2560;

/** Decode the photo once, upright (browsers apply its EXIF rotation when drawing), at most MAX_SIDE. */
async function loadPhoto(f: File): Promise<{ url: string; w: number; h: number }> {
  const src = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((ok, bad) => { img.onload = () => ok(); img.onerror = () => bad(new Error('unreadable')); img.src = src; });
    const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d')!.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
    if (!blob) throw new Error('unreadable');
    c.width = c.height = 0; // free the canvas memory at once (iOS keeps it otherwise)
    return { url: URL.createObjectURL(blob), w, h };
  } finally {
    URL.revokeObjectURL(src);
  }
}

export function PhotoMeasure({ title, where, min, max, onUse, onClose }: {
  title: string; where: string; min: number; max: number;
  onUse: (cm: number) => void; onClose: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [corners, setCorners] = useState<P[]>([]);
  const [ends, setEnds] = useState<P[]>([]);
  const [turned, setTurned] = useState(false);
  const [drag, setDrag] = useState<{ h: Handle; at: P; from: P; pointer: number } | null>(null);
  const [scale, setScale] = useState(1); // screen px per photo px
  const [loadErr, setLoadErr] = useState('');
  const [focusDot, setFocusDot] = useState<Handle | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const cancelBtn = useRef<HTMLButtonElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const back = document.activeElement as HTMLElement | null;
    cancelBtn.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', esc);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', esc); back?.focus?.(); };
  }, []);

  const pick = async (input: HTMLInputElement) => {
    const f = input.files?.[0];
    input.value = ''; // so choosing the same photo again still counts
    if (!f) return;
    setLoadErr('');
    try {
      const { url: u, w, h } = await loadPhoto(f);
      // Start with the sheet in the middle and the ends either side; the user drags them into place.
      const s = Math.min(w, h) * 0.09;
      setCorners([[w / 2 - s * 1.41, h / 2 - s], [w / 2 + s * 1.41, h / 2 - s], [w / 2 + s * 1.41, h / 2 + s], [w / 2 - s * 1.41, h / 2 + s]]);
      setEnds([[w * 0.15, h * 0.75], [w * 0.85, h * 0.75]]);
      setTurned(false);
      setSize({ w, h });
      setUrl(u);
    } catch {
      setLoadErr("This photo can't be opened. Try another one.");
    }
  };

  // Keep the on-screen size of dots constant whatever the photo's resolution.
  useEffect(() => {
    const el = svg.current;
    if (!el || !size) return;
    const upd = () => { const m = el.getScreenCTM(); if (m && m.a > 0) setScale(m.a); };
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size]);

  const toPhoto = (e: React.PointerEvent): P => {
    const m = svg.current!.getScreenCTM()!.inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return [p.x, p.y];
  };
  const clampP = ([x, y]: P): P => [Math.min(size!.w, Math.max(0, x)), Math.min(size!.h, Math.max(0, y))];
  const getP = (h: Handle) => (h.kind === 'corner' ? corners[h.i] : ends[h.i]);
  const setP = (h: Handle, p: P) => {
    if (h.kind === 'corner') setCorners((c) => c.map((q, k) => (k === h.i ? p : q)));
    else setEnds((c) => c.map((q, k) => (k === h.i ? p : q)));
  };

  const down = (h: Handle) => (e: React.PointerEvent) => {
    e.stopPropagation();
    try { svg.current?.setPointerCapture(e.pointerId); } catch { /* capture is a nicety; moves still reach the svg */ }
    setDrag({ h, at: getP(h), from: toPhoto(e), pointer: e.pointerId });
  };
  const move = (e: React.PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const p = toPhoto(e);
    const np = clampP([drag.at[0] + p[0] - drag.from[0], drag.at[1] + p[1] - drag.from[1]]);
    setP(drag.h, np);
  };
  const up = (e: React.PointerEvent) => { if (drag && e.pointerId === drag.pointer) setDrag(null); };
  // Arrow keys move a focused dot by one screen pixel (ten with Shift).
  const key = (h: Handle) => (e: React.KeyboardEvent) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const step = (e.shiftKey ? 10 : 1) / scale;
    const p = getP(h);
    setP(h, clampP([p[0] + d[0] * step, p[1] + d[1] * step]));
  };

  const reading = useMemo(() => (size && corners.length === 4 && ends.length === 2 ? measureOnPlane(corners, ends[0], ends[1], size, turned) : null), [size, corners, ends, turned]);
  const cm = reading?.cm ?? null;
  const outOfRange = cm !== null && (cm < min || cm > max);
  // Error grows with how far the ends are from the sheet, so warn on a small sheet or a long stretch.
  const small = reading && cm !== null && (reading.sheetShare < 0.06 || reading.reach > 6 * A4.long);

  const r = 13 / scale, sw = 2.5 / scale;
  const shown = drag?.h ?? focusDot;
  const live = shown ? getP(shown) : null;
  const L = 132, Z = 3; // loupe size (px) and zoom over the photo as shown
  const k = scale * Z;
  const loupeLeft = live && size && live[0] < size.w / 2;

  return (
    <div className="pm" role="dialog" aria-modal="true" aria-label={title}>
      <header className="pm-top">
        <button ref={cancelBtn} className="btn" onClick={onClose}>Cancel</button>
        <div className="pm-title">{title}</div>
        <button className="btn primary" disabled={cm === null || outOfRange} onClick={() => cm !== null && onUse(cm)}>{cm === null ? 'Use' : `Use ${Math.round(cm)} cm`}</button>
      </header>

      {!url || !size ? (
        <div className="pm-start">
          <div className="pm-sheet" aria-hidden="true"><span>A4</span></div>
          <h2>Measure from a photo</h2>
          <ol className="pm-steps">
            <li>Tape a sheet of <strong>A4 paper</strong> flat on {where}. A plain, unfolded sheet works best.</li>
            <li>Stand back and hold the phone <strong>square to the wall</strong>, so the sheet and both ends of what you're measuring are in the photo. Use the normal 1× lens (the 0.5× lens bends straight lines), and turn the phone sideways for a long wall.</li>
            <li>Take the photo, then drag the dots onto the sheet's corners and the two ends.</li>
          </ol>
          <label className="btn primary large pm-pick">
            Take or choose a photo
            <input type="file" accept="image/*" capture="environment" onChange={(e) => pick(e.target)} hidden />
          </label>
          {loadErr && <div className="small" style={{ color: 'var(--no)' }}>{loadErr}</div>}
          <div className="small muted" style={{ maxWidth: 420, textAlign: 'center' }}>The photo stays on this phone. Only points on the same wall as the sheet measure correctly.</div>
        </div>
      ) : (
        <>
          <div className="pm-stage">
            <svg ref={svg} viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="xMidYMid meet" onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
              <image href={url} width={size.w} height={size.h} />
              <polygon points={corners.map((p) => p.join(',')).join(' ')} fill="rgba(10,132,255,0.15)" stroke="#0a84ff" strokeWidth={sw} strokeLinejoin="round" />
              <line x1={ends[0][0]} y1={ends[0][1]} x2={ends[1][0]} y2={ends[1][1]} stroke="#ff9f0a" strokeWidth={sw * 1.4} />
              {corners.map((p, i) => (
                <g key={`c${i}`} onPointerDown={down({ kind: 'corner', i })} style={{ cursor: 'grab' }} tabIndex={0} role="button" aria-label={`Sheet corner ${i + 1}. Arrow keys move it.`}
                  onKeyDown={key({ kind: 'corner', i })} onFocus={() => setFocusDot({ kind: 'corner', i })} onBlur={() => setFocusDot(null)}>
                  <circle cx={p[0]} cy={p[1]} r={r * 2.2} fill="transparent" />
                  <circle cx={p[0]} cy={p[1]} r={r * 0.55} fill="#0a84ff" stroke="#fff" strokeWidth={sw} />
                </g>
              ))}
              {ends.map((p, i) => (
                <g key={`e${i}`} onPointerDown={down({ kind: 'end', i })} style={{ cursor: 'grab' }} tabIndex={0} role="button" aria-label={`${i === 0 ? 'Start' : 'End'} of the length. Arrow keys move it.`}
                  onKeyDown={key({ kind: 'end', i })} onFocus={() => setFocusDot({ kind: 'end', i })} onBlur={() => setFocusDot(null)}>
                  <circle cx={p[0]} cy={p[1]} r={r * 2.2} fill="transparent" />
                  <circle cx={p[0]} cy={p[1]} r={r * 0.65} fill="#ff9f0a" stroke="#fff" strokeWidth={sw} />
                  <text x={p[0]} y={p[1] - r * 1.4} textAnchor="middle" fontSize={r * 1.3} fontWeight={700} fill="#fff" stroke="rgba(0,0,0,0.55)" strokeWidth={sw * 0.8} paintOrder="stroke">{i === 0 ? 'Start' : 'End'}</text>
                </g>
              ))}
            </svg>
            {live && (
              <div className="pm-loupe" style={{ width: L, height: L, [loupeLeft ? 'right' : 'left']: 12, backgroundImage: `url(${url})`, backgroundSize: `${size.w * k}px ${size.h * k}px`, backgroundPosition: `${L / 2 - live[0] * k}px ${L / 2 - live[1] * k}px` }} aria-hidden="true" />
            )}
            {cm !== null && !outOfRange && <div className="pm-reading" aria-live="polite">{Math.round(cm)} cm</div>}
          </div>
          <div className="pm-bottom">
            <div className="small"><span className="dot blue" /> Drag the four blue dots onto the corners of the A4 sheet. <span className="dot orange" /> Drag Start and End onto the ends of what you're measuring, where they touch the wall itself (not inside a door or window recess).</div>
            {reading?.problem && <div className="small" style={{ color: 'var(--no)' }}>{reading.problem}</div>}
            {outOfRange && <div className="small" style={{ color: 'var(--no)' }}>This reads {Math.round(cm!)} cm, outside {min}–{max} cm. Check the dots, or try "Flip long side".</div>}
            {small && <div className="small" style={{ color: 'var(--close)' }}>The sheet is small next to this length, so a small slip of a dot changes the reading a lot. Check it with a tape, or take a photo with the sheet nearer the ends.</div>}
            <div className="row wrap" style={{ gap: 8 }}>
              <button className="btn small-btn" onClick={() => setTurned((t) => !t)} aria-pressed={turned} title="Use if the reading is clearly wrong: the sheet’s long side is read the other way round">Flip long side</button>
              <label className="btn small-btn">Another photo<input type="file" accept="image/*" capture="environment" onChange={(e) => pick(e.target)} hidden /></label>
              <span className="small muted">Photo readings haven't been checked against a tape yet. Check tight spots by hand.</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
