// Measure from a photo, on any phone (iPhone included): tape an A4 sheet flat on the wall, take one
// photo, drag four blue dots onto the sheet's corners and two orange dots onto the ends of the length.
// Dots move by how far the finger moves (they don't jump under it), and a loupe shows them magnified.
// Arrow keys nudge a focused dot, so it works without a touch screen too.
import { useEffect, useMemo, useRef, useState } from 'react';
import { DotPhoto, loadPhoto, useSheet } from './dots';
import { A4, measureOnPlane, type P } from './plane';

export function PhotoMeasure({ title, where, min, max, onUse, onClose }: {
  title: string; where: string; min: number; max: number;
  onUse: (cm: number) => void; onClose: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [corners, setCorners] = useState<P[]>([]);
  const [ends, setEnds] = useState<P[]>([]);
  const [turned, setTurned] = useState(false);
  const [loadErr, setLoadErr] = useState('');
  const cancelBtn = useRef<HTMLButtonElement>(null);
  useSheet(cancelBtn, onClose);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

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

  const onMove = (id: string, p: P) => {
    const i = Number(id.slice(1));
    if (id[0] === 'c') setCorners((c) => c.map((q, k) => (k === i ? p : q)));
    else setEnds((c) => c.map((q, k) => (k === i ? p : q)));
  };

  const reading = useMemo(() => (size && corners.length === 4 && ends.length === 2 ? measureOnPlane(corners, ends[0], ends[1], size, turned) : null), [size, corners, ends, turned]);
  const cm = reading?.cm ?? null;
  const outOfRange = cm !== null && (cm < min || cm > max);
  // Error grows with how far the ends are from the sheet, so warn on a small sheet or a long stretch.
  const small = reading && cm !== null && (reading.sheetShare < 0.06 || reading.reach > 6 * A4.long);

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
            <input type="file" accept="image/*" capture="environment" onChange={(e) => pick(e.target)} className="vh" />
          </label>
          {loadErr && <div className="small" style={{ color: 'var(--no)' }}>{loadErr}</div>}
          <div className="small muted" style={{ maxWidth: 420, textAlign: 'center' }}>The photo stays on this phone. Only points on the same wall as the sheet measure correctly.</div>
        </div>
      ) : (
        <>
          <DotPhoto url={url} size={size} onMove={onMove}
            dots={[
              ...corners.map((p, i) => ({ id: `c${i}`, p, colour: '#0a84ff', name: `Sheet corner ${i + 1}`, size: 0.9 })),
              ...ends.map((p, i) => ({ id: `e${i}`, p, colour: '#ff9f0a', name: `${i === 0 ? 'Start' : 'End'} of the length`, tag: i === 0 ? 'Start' : 'End', size: 1.1 })),
            ]}
            overlay={({ sw }) => (
              <>
                <polygon points={corners.map((p) => p.join(',')).join(' ')} fill="rgba(10,132,255,0.15)" stroke="#0a84ff" strokeWidth={sw} strokeLinejoin="round" />
                <line x1={ends[0][0]} y1={ends[0][1]} x2={ends[1][0]} y2={ends[1][1]} stroke="#ff9f0a" strokeWidth={sw * 1.4} />
              </>
            )}>
            {cm !== null && !outOfRange && <div className="pm-reading" aria-live="polite">{Math.round(cm)} cm</div>}
          </DotPhoto>
          <div className="pm-bottom">
            <div className="small"><span className="dot blue" /> Drag the four blue dots onto the corners of the A4 sheet. <span className="dot orange" /> Drag Start and End onto the ends of what you're measuring, where they touch the wall itself (not inside a door or window recess).</div>
            {reading?.problem && <div className="small" style={{ color: 'var(--no)' }}>{reading.problem}</div>}
            {outOfRange && <div className="small" style={{ color: 'var(--no)' }}>This reads {Math.round(cm!)} cm, outside {min}–{max} cm. Check the dots, or try "Flip long side".</div>}
            {small && <div className="small" style={{ color: 'var(--close)' }}>The sheet is small next to this length, so a small slip of a dot changes the reading a lot. Check it with a tape, or take a photo with the sheet nearer the ends.</div>}
            <div className="row wrap" style={{ gap: 8 }}>
              <button className="btn small-btn" onClick={() => setTurned((t) => !t)} aria-pressed={turned} title="Use if the reading is clearly wrong: the sheet’s long side is read the other way round">Flip long side</button>
              <label className="btn small-btn">Another photo<input type="file" accept="image/*" capture="environment" onChange={(e) => pick(e.target)} className="vh" /></label>
              <span className="small muted">Photo readings haven't been checked against a tape yet. Check tight spots by hand.</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
