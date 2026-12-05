// "Start from a floor plan": open a plan image (a listing's floor plan, a screenshot of a PDF page, or
// a photo of a paper plan), drag dots onto the room's corners and its doors and windows, type the
// lengths the plan labels, and the room editor is filled in. Rectangular rooms only: for an L-shaped
// room the user traces the main rectangle. Plan sizes are nominal (often to the middle of the walls),
// so imported lengths are marked "plan" and the user is told to check tight spots with a tape.
import { useEffect, useMemo, useRef, useState } from 'react';
import { DotPhoto, loadPhoto, useSheet } from '../photo/dots';
import { orderCorners, type P } from '../photo/plane';
import { PlanSvg } from '../ui/PlanSvg';
import { parseLength, planToRoom, previewRoom, type LengthUnit, type Opening, type PlanRoom } from './planGeom';

type Extra = Opening & { id: string; kind: 'door' | 'window' };

const UNITS: [LengthUnit, string][] = [['mm', 'mm'], ['cm', 'cm'], ['m', 'm'], ['ft', 'ft & in']];
const ORANGE = '#ff9f0a', TEAL = '#30b0c7', BLUE = '#0a84ff';

export function PlanImport({ onImport, onClose }: { onImport: (p: PlanRoom, sideFromDrawing: boolean) => void; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [corners, setCorners] = useState<P[]>([]);
  const [door, setDoor] = useState<Opening | null>(null);
  const [extras, setExtras] = useState<Extra[]>([]);
  const [unit, setUnit] = useState<LengthUnit>('m');
  const [doorText, setDoorText] = useState('');
  const [sideText, setSideText] = useState('');
  const [toScale, setToScale] = useState(false);
  const [loadErr, setLoadErr] = useState('');
  const cancelBtn = useRef<HTMLButtonElement>(null);
  useSheet(cancelBtn, onClose);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const pick = async (input: HTMLInputElement) => {
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    if (url && !confirm('Start again with this image? The dots you placed will be lost; the lengths you typed stay.')) return;
    setLoadErr('');
    try {
      const { url: u, w, h } = await loadPhoto(f);
      // A rectangle in the middle, the room door on its bottom edge; the user drags them into place.
      setCorners([[w * 0.25, h * 0.2], [w * 0.75, h * 0.2], [w * 0.75, h * 0.8], [w * 0.25, h * 0.8]]);
      setDoor({ a: [w * 0.4, h * 0.8], b: [w * 0.52, h * 0.8] });
      setExtras([]);
      setSize({ w, h });
      setUrl(u);
    } catch {
      setLoadErr("This image can't be opened. For a PDF, take a screenshot of the page with the plan.");
    }
  };

  const onMove = (id: string, p: P) => {
    const [kind, rest] = [id[0], id.slice(1)];
    if (kind === 'c') { const i = Number(rest); setCorners((c) => c.map((q, k) => (k === i ? p : q))); return; }
    const end = rest.endsWith('a') ? 'a' : 'b';
    const key = rest.slice(0, -1);
    if (kind === 'r') setDoor((d) => (d ? { ...d, [end]: p } : d));
    else setExtras((xs) => xs.map((x) => (x.id === key ? { ...x, [end]: p } : x)));
  };

  const add = (kind: 'door' | 'window') => {
    if (!size || corners.length !== 4) return;
    // Start it on the edge opposite the room door (windows) or beside it (doors), near its middle.
    const q = orderCorners(corners);
    const e = kind === 'window' ? 0 : 1;
    const a = q[e], b = q[(e + 1) % 4];
    const at = (t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const n = extras.filter((x) => x.kind === kind).length;
    setExtras((xs) => [...xs, { id: `${kind}${Date.now().toString(36)}`, kind, a: at(0.35 + n * 0.08), b: at(0.55 + n * 0.08) }]);
  };

  const doorCm = parseLength(doorText, unit), sideCm = parseLength(sideText, unit);
  const badDoor = doorText.trim() !== '' && (doorCm === null || doorCm < 100 || doorCm > 1500);
  const badSide = sideText.trim() !== '' && (sideCm === null || sideCm < 100 || sideCm > 1500);
  const res = useMemo(() => {
    if (!door || corners.length !== 4) return null;
    if (badDoor) return { ok: false as const, problem: 'The door wall should read 1–15 m. Check the number and the unit.', doorEdge: null };
    if (badSide) return { ok: false as const, problem: 'The side wall should read 1–15 m. Check the number and the unit.', doorEdge: null };
    return planToRoom(corners, door, doorCm, sideCm, {
      doors: extras.filter((x) => x.kind === 'door'), windows: extras.filter((x) => x.kind === 'window'),
    }, toScale);
  }, [corners, door, extras, doorCm, sideCm, badDoor, badSide, toScale]);
  const plan = res?.ok ? res.room : null;
  const sideFromDrawing = plan && sideCm === null;
  const q = corners.length === 4 ? orderCorners(corners) : null;
  const k = res?.doorEdge ?? null;

  const dots = !door ? [] : [
    ...corners.map((p, i) => ({ id: `c${i}`, p, colour: BLUE, name: `Room corner ${i + 1}`, size: 0.9 })),
    { id: 'rda', p: door.a, colour: ORANGE, name: 'Room door, one side', tag: 'Door', size: 1.1 },
    { id: 'rdb', p: door.b, colour: ORANGE, name: 'Room door, other side', size: 1.1 },
    ...extras.flatMap((x) => [
      { id: `x${x.id}a`, p: x.a, colour: x.kind === 'door' ? ORANGE : TEAL, name: `${nameOf(x)}, one side`, tag: nameOf(x), size: 0.85 },
      { id: `x${x.id}b`, p: x.b, colour: x.kind === 'door' ? ORANGE : TEAL, name: `${nameOf(x)}, other side`, size: 0.85 },
    ]),
  ];
  // Named as the room editor will name them: the room door, then Door 2, 3…; Window 1, 2…
  function nameOf(x: Extra) {
    const same = extras.filter((y) => y.kind === x.kind);
    return x.kind === 'door' ? `Door ${same.indexOf(x) + 2}` : `Window ${same.indexOf(x) + 1}`;
  }
  const problem = res && !res.ok ? res.problem : null;

  return (
    <div className="pm" role="dialog" aria-modal="true" aria-label="Import a floor plan">
      <header className="pm-top">
        <button ref={cancelBtn} className="btn" onClick={onClose}>Cancel</button>
        <div className="pm-title">Import a floor plan</div>
        <button className="btn primary" disabled={!plan} onClick={() => plan && onImport(plan, sideCm === null)}>Use plan</button>
      </header>

      {!url || !size || !door ? (
        <div className="pm-start">
          <div className="pm-sheet plan-icon" aria-hidden="true"><span>PLAN</span></div>
          <h2>Start from a floor plan</h2>
          <ol className="pm-steps">
            <li>Choose an image of the plan: a screenshot of the listing's floor plan, a <strong>screenshot of a PDF</strong> page, or a photo of a paper plan taken from straight above.</li>
            <li>Drag the blue dots onto your room's four corners, and the orange dots onto the two sides of the room door. Add any other doors and windows.</li>
            <li>Type the lengths the plan shows (mm, m, or feet and inches). For an L-shaped room, trace the main rectangle.</li>
          </ol>
          <label className="btn primary large pm-pick">
            Choose a plan image
            <input type="file" accept="image/*" onChange={(e) => pick(e.target)} className="vh" />
          </label>
          {loadErr && <div className="small" style={{ color: 'var(--no)' }}>{loadErr}</div>}
          <div className="small muted" style={{ maxWidth: 440, textAlign: 'center' }}>The plan stays on this device. You check and finish the room in the next step.</div>
        </div>
      ) : (
        <>
          <DotPhoto url={url} size={size} dots={dots} onMove={onMove}
            overlay={({ sw, r }) => (
              <>
                <polygon points={corners.map((p) => p.join(',')).join(' ')} fill="rgba(10,132,255,0.12)" stroke={BLUE} strokeWidth={sw} strokeLinejoin="round" />
                {q && k !== null && (() => {
                  // The door wall drawn thick, and the side wall (the next edge round) labelled.
                  const a = q[k], b = q[(k + 1) % 4], c = q[(k + 2) % 4];
                  const label = (p1: P, p2: P, t: string) => (
                    <text x={(p1[0] + p2[0]) / 2} y={(p1[1] + p2[1]) / 2} textAnchor="middle" dominantBaseline="middle" fontSize={r * 1.15} fontWeight={700} fill="#fff" stroke="rgba(10,80,180,0.95)" strokeWidth={sw * 1.6} paintOrder="stroke">{t}</text>
                  );
                  return (
                    <>
                      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={BLUE} strokeWidth={sw * 3} strokeLinecap="round" />
                      {label(a, b, 'Door wall')}
                      {label(b, c, 'Side wall')}
                    </>
                  );
                })()}
                <line x1={door.a[0]} y1={door.a[1]} x2={door.b[0]} y2={door.b[1]} stroke={ORANGE} strokeWidth={sw * 2.2} />
                {extras.map((x) => <line key={x.id} x1={x.a[0]} y1={x.a[1]} x2={x.b[0]} y2={x.b[1]} stroke={x.kind === 'door' ? ORANGE : TEAL} strokeWidth={sw * 1.8} />)}
              </>
            )}>
            <div className={`pm-status${problem && !problem.startsWith('Type') ? ' bad' : ''}`} role="status" aria-live="polite">
              {problem ?? (plan ? `Ready: ${Math.round(plan.width)} × ${Math.round(plan.depth)} cm. Tap “Use plan”.` : '')}
            </div>
          </DotPhoto>
          <div className="pm-bottom plan-panel">
            <div className="small"><span className="dot blue" /> Drag onto the room's four corners (inside faces of the walls). <span className="dot orange" /> Drag onto the two sides of the room door's opening.</div>
            <div className="plan-grid">
              <div className="plan-fields">
                <label className="plan-field">
                  <span>Door wall length</span>
                  <input inputMode="decimal" value={doorText} onChange={(e) => setDoorText(e.target.value)} placeholder={unit === 'ft' ? `e.g. 11'2"` : unit === 'mm' ? 'e.g. 3400' : unit === 'm' ? 'e.g. 3.4' : 'e.g. 340'} aria-invalid={badDoor} />
                </label>
                <label className="plan-field">
                  <span>Side wall length {sideFromDrawing ? <em>(estimated from the drawing: {Math.round(plan!.depth)} cm)</em> : null}</span>
                  <input inputMode="decimal" value={sideText} onChange={(e) => setSideText(e.target.value)} placeholder={toScale ? 'optional' : 'needed unless drawn to scale'} aria-invalid={badSide} />
                </label>
                <label className="plan-check">
                  <input type="checkbox" checked={toScale} onChange={(e) => setToScale(e.target.checked)} />
                  <span>The plan is drawn to scale and seen square on (a screenshot, not a photo at an angle), so its proportions can give the side wall. Many listing plans say “not to scale”: then type the side wall.</span>
                </label>
                <div className="segmented small-seg" role="group" aria-label="Units the plan uses">
                  {UNITS.map(([u, l]) => <button key={u} type="button" aria-pressed={unit === u} onClick={() => setUnit(u)}>{l}</button>)}
                </div>
                <div className="row wrap" style={{ gap: 8 }}>
                  <button className="btn small-btn" onClick={() => add('door')}>+ Another door</button>
                  <button className="btn small-btn" onClick={() => add('window')}>+ Window</button>
                  <label className="btn small-btn">Another image<input type="file" accept="image/*" onChange={(e) => pick(e.target)} className="vh" /></label>
                </div>
                {extras.length > 0 && (
                  <div className="row wrap small" style={{ gap: 10 }}>
                    {extras.map((x) => <button key={x.id} className="link small" onClick={() => setExtras((xs) => xs.filter((y) => y.id !== x.id))}>Remove {nameOf(x).toLowerCase()}</button>)}
                  </div>
                )}
              </div>
              {plan && (
                <div className="plan-preview">
                  <PlanSvg room={previewRoom(plan)} item={null} result={null} width={220} />
                  <div className="small">{Math.round(plan.width)} × {Math.round(plan.depth)} cm, {plan.doors.length} door{plan.doors.length > 1 ? 's' : ''}{plan.windows.length ? `, ${plan.windows.length} window${plan.windows.length > 1 ? 's' : ''}` : ''}. Door wall at the bottom: check the doors sit where the plan shows them.</div>
                </div>
              )}
            </div>
            <div className="small muted">Plan sizes are often rounded or measured to the middle of the walls, so the room can be a few cm smaller. You'll set which way each door opens next. Check tight spots with a tape.</div>
          </div>
        </>
      )}
    </div>
  );
}
