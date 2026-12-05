// "Start from a floor plan": open a plan image (a listing's floor plan, a screenshot of a PDF page, a
// photo of a paper plan or a hand-drawn sketch). The AI reader finds the room's corners, doors, windows
// and furniture and copies the lengths the plan labels; it only places the same dots a person would,
// and the person can drag any of them. Then the room is built in 3D and every measurement is shown for
// checking (PlanConfirm) before anything reaches the room editor. With the reader off, or by choice,
// the dots are placed by hand and the image never leaves the device.
// Rectangular rooms only: for an L-shaped room the main rectangle is traced. Plan sizes are nominal
// (often to the middle of the walls), so imported lengths are marked "plan".
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FixedKind } from '../data/types';
import { DotPhoto, loadPhoto, useSheet } from '../photo/dots';
import { orderCorners, type P } from '../photo/plane';
import { readPlan, urlToDataUrl, useReaderHealth } from '../reader/api';
import { PlanSvg } from '../ui/PlanSvg';
import { PlanConfirm, type ConfirmedPlan } from './PlanConfirm';
import { parseLength, planToRoom, previewRoom, type LengthUnit, type PlanDoor, type PlanRoom } from './planGeom';
import { normalisePlan, seedFromReading, type PlanReading } from './planRead';
import { snapToDrawing, type Gray } from './planSnap';
import { SAMPLE_PLAN } from './samplePlan';
import { takePlan } from '../share/inbox';

type Extra = PlanDoor & { id: string; kind: 'door' | 'window' };
/** A piece of furniture on the plan: two opposite corners of its outline. */
interface Furn { id: string; kind: FixedKind; label: string; a: P; b: P }
type Ai =
  | { state: 'idle' }
  | { state: 'reading' }
  | { state: 'done'; reading: PlanReading; room: number; by: string; lined: number[] }
  | { state: 'failed'; why: string };

const UNITS: [LengthUnit, string][] = [['mm', 'mm'], ['cm', 'cm'], ['m', 'm'], ['ft', 'ft & in']];
const ORANGE = '#ff9f0a', TEAL = '#30b0c7', BLUE = '#0a84ff', PURPLE = '#bf5af2';

/** The image on screen as brightness, for lining the reading up with the drawing's own lines. */
async function grayOf(url: string, w: number, h: number): Promise<Gray | null> {
  try {
    const img = new Image();
    await new Promise<void>((ok, bad) => { img.onload = () => ok(); img.onerror = () => bad(new Error('unreadable')); img.src = url; });
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, w, h);
    const rgba = g.getImageData(0, 0, w, h).data;
    c.width = c.height = 0;
    const data = new Uint8Array(w * h);
    for (let i = 0; i < data.length; i++) data[i] = (rgba[i * 4] * 77 + rgba[i * 4 + 1] * 150 + rgba[i * 4 + 2] * 29) >> 8;
    return { w, h, data };
  } catch {
    return null; // the reading is still used as the reader gave it
  }
}

let nextId = 0;
const newId = () => `${Date.now().toString(36)}${(nextId++).toString(36)}`;

export function PlanImport({ onImport, onClose }: { onImport: (c: ConfirmedPlan) => void; onClose: () => void }) {
  const health = useReaderHealth();
  const live = health !== 'checking' && health !== null;
  const [useAi, setUseAi] = useState(true);
  const [ai, setAi] = useState<Ai>({ state: 'idle' });
  const [url, setUrl] = useState<string | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [corners, setCorners] = useState<P[]>([]);
  const [door, setDoor] = useState<PlanDoor | null>(null);
  const [extras, setExtras] = useState<Extra[]>([]);
  const [furn, setFurn] = useState<Furn[]>([]);
  const [unit, setUnit] = useState<LengthUnit>('m');
  const [doorText, setDoorText] = useState('');
  const [sideText, setSideText] = useState('');
  /** The two lengths as the reader filled them in, to tell "the plan's label" from "typed by you". */
  const [seedText, setSeedText] = useState({ door: '', side: '' });
  const [seedNotes, setSeedNotes] = useState<string[]>([]);
  const [toScale, setToScale] = useState(false);
  const [loadErr, setLoadErr] = useState('');
  const [checking, setChecking] = useState<{ plan: PlanRoom; prefix: string } | null>(null);
  const cancelBtn = useRef<HTMLButtonElement>(null);
  const job = useRef(0); // the latest image chosen: an answer for an earlier one is dropped
  // While the check screen is up it owns Escape (back to the dots); this sheet must not close under it.
  useSheet(cancelBtn, checking ? () => {} : onClose);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  /** Dots where a person starts: a rectangle in the middle, the room door on its bottom edge. */
  const byHand = (w: number, h: number) => {
    setCorners([[w * 0.25, h * 0.2], [w * 0.75, h * 0.2], [w * 0.75, h * 0.8], [w * 0.25, h * 0.8]]);
    setDoor({ a: [w * 0.4, h * 0.8], b: [w * 0.52, h * 0.8] });
    setExtras([]); setFurn([]); setSeedNotes([]); setSeedText({ door: '', side: '' });
  };

  /** Put the dots where the reader found one room's corners, doors, windows and furniture. */
  const showRoom = (reading: PlanReading, i: number) => {
    const s = seedFromReading(reading.rooms[i]);
    setCorners(s.corners);
    // No door found: start it on the lower edge for the person to place.
    const q = s.corners;
    const low = [0, 1, 2, 3].reduce((b, k) => (q[k][1] + q[(k + 1) % 4][1] > q[b][1] + q[(b + 1) % 4][1] ? k : b), 0);
    const at = (t: number): P => [q[low][0] + (q[(low + 1) % 4][0] - q[low][0]) * t, q[low][1] + (q[(low + 1) % 4][1] - q[low][1]) * t];
    setDoor(s.door ?? { a: at(0.4), b: at(0.6) });
    setExtras([
      ...s.doors.map((d) => ({ ...d, id: `door${newId()}`, kind: 'door' as const })),
      ...s.windows.map((w) => ({ ...w, id: `window${newId()}`, kind: 'window' as const })),
    ]);
    setFurn(s.furniture.map((f) => {
      const xs = f.quad.map((p) => p[0]), ys = f.quad.map((p) => p[1]);
      return { id: newId(), kind: f.kind, label: f.label, a: [Math.min(...xs), Math.min(...ys)] as P, b: [Math.max(...xs), Math.max(...ys)] as P };
    }));
    setDoorText(s.doorText); setSideText(s.sideText); setUnit(s.unit);
    setSeedText({ door: s.doorText, side: s.sideText });
    setSeedNotes(s.notes);
  };

  const open = async (f: Blob, saved?: { raw: unknown; by: string }) => {
    setLoadErr('');
    let photo: { url: string; w: number; h: number };
    try {
      photo = await loadPhoto(f as File);
    } catch {
      setLoadErr("This image can't be opened. For a PDF, take a screenshot of the page with the plan.");
      return;
    }
    const mine = ++job.current; // only an image that opened replaces the one on screen
    byHand(photo.w, photo.h);
    setSize({ w: photo.w, h: photo.h });
    setUrl(photo.url);
    setChecking(null);
    if (!saved && !(useAi && live)) { setAi({ state: 'idle' }); return; }
    setAi({ state: 'reading' });
    try {
      let got = saved;
      if (!got) {
        const r = await readPlan(await urlToDataUrl(photo.url));
        got = { raw: r.raw, by: `${r.provider} ${r.model}${r.cached ? ', from cache' : ''}` };
      }
      if (mine !== job.current) return;
      const read = normalisePlan(got.raw, { w: photo.w, h: photo.h });
      if (read.problem) { setAi({ state: 'failed', why: read.problem }); return; }
      // The reader finds things; the drawing's own lines say exactly where they are (planSnap, no AI).
      const gray = await grayOf(photo.url, photo.w, photo.h);
      if (mine !== job.current) return;
      const snapped = read.rooms.map((r) => (gray ? snapToDrawing(r, gray) : { room: r, walls: 0, openings: 0, furniture: 0 }));
      const reading = { ...read, rooms: snapped.map((x) => x.room) };
      showRoom(reading, 0);
      setAi({ state: 'done', reading, room: 0, by: got.by, lined: snapped.map((x) => x.walls + x.openings + x.furniture) });
    } catch (e) {
      if (mine === job.current) setAi({ state: 'failed', why: `${(e as Error).message} Place the dots yourself: drag them onto the room's corners and door.` });
    }
  };

  const pick = (input: HTMLInputElement) => {
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    if (url && !confirm('Start again with this image? The dots placed on the current one will be lost.')) return;
    void open(f);
  };
  const sample = async () => {
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}${SAMPLE_PLAN.image}`);
      if (!r.ok) throw new Error();
      await open(await r.blob(), { raw: SAMPLE_PLAN.raw, by: SAMPLE_PLAN.readBy });
    } catch {
      setLoadErr("The sample plan couldn't be loaded.");
    }
  };
  const skipAi = () => { job.current++; setAi({ state: 'idle' }); };
  // A plan shared from the phone (share/SharedIn.tsx) opens once we know whether the reader is up.
  useEffect(() => {
    if (health === 'checking') return;
    const shared = takePlan();
    if (shared) void open(shared.image);
  }, [health]); // eslint-disable-line react-hooks/exhaustive-deps

  const onMove = (id: string, p: P) => {
    const [kind, rest] = [id[0], id.slice(1)];
    if (kind === 'c') { const i = Number(rest); setCorners((c) => c.map((q, k) => (k === i ? p : q))); return; }
    const end = rest.endsWith('a') ? 'a' : 'b';
    const key = rest.slice(0, -1);
    if (kind === 'r') setDoor((d) => (d ? { ...d, [end]: p } : d));
    else if (kind === 'f') setFurn((fs) => fs.map((x) => (x.id === key ? { ...x, [end]: p } : x)));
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
    setExtras((xs) => [...xs, { id: `${kind}${newId()}`, kind, a: at(0.35 + n * 0.08), b: at(0.55 + n * 0.08) }]);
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
      furniture: furn.map((f) => ({ kind: f.kind, label: f.label, quad: [f.a, [f.b[0], f.a[1]], f.b, [f.a[0], f.b[1]]] })),
    }, toScale);
  }, [corners, door, extras, furn, doorCm, sideCm, badDoor, badSide, toScale]);
  const plan = res?.ok ? res.room : null;
  const sideFromDrawing = plan && sideCm === null;
  const q = corners.length === 4 ? orderCorners(corners) : null;
  const k = res?.doorEdge ?? null;
  const reading = ai.state === 'reading';

  const dots = !door || reading ? [] : [
    ...corners.map((p, i) => ({ id: `c${i}`, p, colour: BLUE, name: `Room corner ${i + 1}`, size: 0.9 })),
    { id: 'rda', p: door.a, colour: ORANGE, name: 'Room door, one side', tag: 'Door', size: 1.1 },
    { id: 'rdb', p: door.b, colour: ORANGE, name: 'Room door, other side', size: 1.1 },
    ...extras.flatMap((x) => [
      { id: `x${x.id}a`, p: x.a, colour: x.kind === 'door' ? ORANGE : TEAL, name: `${nameOf(x)}, one side`, tag: nameOf(x), size: 0.85 },
      { id: `x${x.id}b`, p: x.b, colour: x.kind === 'door' ? ORANGE : TEAL, name: `${nameOf(x)}, other side`, size: 0.85 },
    ]),
    ...furn.flatMap((f) => [
      { id: `f${f.id}a`, p: f.a, colour: PURPLE, name: `${f.label}, one corner`, size: 0.7 },
      { id: `f${f.id}b`, p: f.b, colour: PURPLE, name: `${f.label}, opposite corner`, size: 0.7 },
    ]),
  ];
  // Named as the room editor will name them: the room door, then Door 2, 3…; Window 1, 2…
  function nameOf(x: Extra) {
    const same = extras.filter((y) => y.kind === x.kind);
    return x.kind === 'door' ? `Door ${same.indexOf(x) + 2}` : `Window ${same.indexOf(x) + 1}`;
  }
  const problem = res && !res.ok ? res.problem : null;
  const skipped = plan?.skipped ?? [];

  if (checking) {
    const start = previewRoom(checking.plan, checking.prefix);
    const asRead = (text: string, seed: string) => (ai.state === 'done' && seed !== '' && text.trim() === seed ? seed : undefined);
    return (
      <PlanConfirm start={start}
        source={{ width: 'label', depth: sideCm === null ? 'drawing' : 'label', typed: ai.state !== 'done', widthQuote: asRead(doorText, seedText.door), depthQuote: asRead(sideText, seedText.side) }}
        notes={[...seedNotes.filter((n) => !n.includes('Type the')).map((n) => (n.startsWith('No door') ? 'No door was found on the plan: the room door is where the orange dots were placed, not something the plan showed.' : n)), ...(skipped.length ? [`Not placed (drawn outside the traced room, or not furniture-sized): ${skipped.join(', ')}.`] : [])]}
        onBack={() => setChecking(null)} onConfirm={onImport} />
    );
  }

  return (
    <div className="pm" role="dialog" aria-modal="true" aria-label="Import a floor plan">
      <header className="pm-top">
        <button ref={cancelBtn} className="btn" onClick={onClose}>Cancel</button>
        <div className="pm-title">Import a floor plan</div>
        <button className="btn primary" disabled={!plan || reading} onClick={() => plan && setChecking({ plan, prefix: `plan-${Date.now().toString(36)}-` })}>Next</button>
      </header>

      {!url || !size || !door ? (
        <div className="pm-start">
          <div className="pm-sheet plan-icon" aria-hidden="true"><span>PLAN</span></div>
          <h2>Start from a floor plan</h2>
          <ol className="pm-steps">
            <li><strong>Choose an image of the plan:</strong> a screenshot of the listing's floor plan, a screenshot of a PDF page, a photo of a paper plan from straight above, or your own sketch with the lengths written on it.</li>
            <li><strong>{live && useAi ? 'AI finds the room,' : 'You mark the room,'}</strong> its doors, windows and furniture, and the lengths the plan labels. {live && useAi ? 'You can drag anything it got wrong.' : 'Drag the dots onto the corners and the door, and type the lengths.'}</li>
            <li><strong>See it in 3D and check every measurement</strong> before it becomes your room.</li>
          </ol>
          <label className="btn primary large pm-pick">
            Choose a plan image
            <input type="file" accept="image/*" onChange={(e) => pick(e.target)} className="vh" />
          </label>
          <button className="link" onClick={sample}>Try our sample plan</button>
          {loadErr && <div className="small" style={{ color: 'var(--no)' }}>{loadErr}</div>}
          {health === 'checking' ? <div className="small muted">Checking for the AI plan reader…</div>
            : live ? (
              <label className="plan-ai-opt small">
                <input type="checkbox" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} />
                <span><strong>Read the plan with AI.</strong> The image is sent through our reader to an AI service to be read: Google's Gemini, or Mistral or an OpenRouter model if Gemini is busy. We don't store it; that service's terms apply to what it receives. Untick to place the dots yourself: then the image stays on this device.</span>
              </label>
            ) : <div className="small muted" style={{ maxWidth: 440, textAlign: 'center' }}>The AI plan reader isn't answering right now, so you place the dots yourself. The plan stays on this device.</div>}
        </div>
      ) : (
        <>
          <DotPhoto url={url} size={size} dots={dots} onMove={onMove}
            overlay={({ sw, r }) => reading ? null : (
              <>
                <polygon points={corners.map((p) => p.join(',')).join(' ')} fill="rgba(10,132,255,0.12)" stroke={BLUE} strokeWidth={sw} strokeLinejoin="round" />
                {furn.map((f) => (
                  <g key={f.id}>
                    <rect x={Math.min(f.a[0], f.b[0])} y={Math.min(f.a[1], f.b[1])} width={Math.abs(f.b[0] - f.a[0])} height={Math.abs(f.b[1] - f.a[1])} fill="rgba(191,90,242,0.16)" stroke={PURPLE} strokeWidth={sw} />
                    <text x={(f.a[0] + f.b[0]) / 2} y={(f.a[1] + f.b[1]) / 2} textAnchor="middle" dominantBaseline="middle" fontSize={r * 0.95} fontWeight={700} fill="#fff" stroke="rgba(90,30,140,0.95)" strokeWidth={sw * 1.4} paintOrder="stroke">{f.label}</text>
                  </g>
                ))}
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
            {reading ? (
              <div className="pm-reading-plan" role="status" aria-live="polite">
                <div className="pm-spinner" aria-hidden="true" />
                <div><strong>Reading your plan…</strong><div className="small">Finding the room, its doors, windows and furniture. About 10 seconds.</div></div>
                <button className="btn small-btn" onClick={skipAi}>Place the dots myself</button>
              </div>
            ) : (
              <div className={`pm-status${problem && !problem.startsWith('Type') ? ' bad' : ''}`} role="status" aria-live="polite">
                {problem ?? (plan ? `Ready: ${Math.round(plan.width)} × ${Math.round(plan.depth)} cm. Check the dots, then tap “Next”.` : '')}
              </div>
            )}
          </DotPhoto>
          <div className="pm-bottom plan-panel">
            {ai.state === 'done' && (
              <div className="plan-ai small">
                <div><span className="src ai">read by AI, check</span> <strong>{ai.reading.rooms.length > 1 ? `${ai.reading.rooms.length} rooms found. Which one is yours?` : `Found “${ai.reading.rooms[0].name}”.`}</strong> The dots are where the AI read things: drag any that is off.</div>
                {ai.reading.rooms.length > 1 && (
                  <div className="segmented small-seg" role="group" aria-label="Room">
                    {ai.reading.rooms.map((rm, i) => <button key={i} aria-pressed={ai.room === i} onClick={() => { showRoom(ai.reading, i); setAi({ ...ai, room: i }); }}>{rm.name}</button>)}
                  </div>
                )}
                {[...new Set([...seedNotes, ...ai.reading.notes])].map((t) => <div key={t} className="plan-note">{t}</div>)}
                <div className="muted">Read by {ai.by}.{ai.lined[ai.room] > 0 && ' Walls, openings and furniture were then lined up with the lines of the drawing itself (by code, not AI).'}</div>
              </div>
            )}
            {ai.state === 'failed' && <div className="plan-ai small"><div className="plan-note">{ai.why}</div></div>}
            {loadErr && <div className="plan-ai small" role="alert"><div className="plan-note">{loadErr}</div></div>}
            <div className="small"><span className="dot blue" /> The room's four corners (inside faces of the walls). <span className="dot orange" /> The two sides of each door's opening.{furn.length > 0 && <> <span className="dot purple" /> Two opposite corners of each piece of furniture.</>}</div>
            <div className="plan-grid">
              <div className="plan-fields">
                <div className="plan-lengths">
                  <label className="plan-field">
                    <span>Door wall</span>
                    <input inputMode="decimal" value={doorText} onChange={(e) => setDoorText(e.target.value)} placeholder={unit === 'ft' ? `e.g. 11'2"` : unit === 'mm' ? 'e.g. 3400' : unit === 'm' ? 'e.g. 3.4' : 'e.g. 340'} aria-invalid={badDoor} />
                  </label>
                  <label className="plan-field">
                    <span>Side wall</span>
                    <input inputMode="decimal" value={sideText} onChange={(e) => setSideText(e.target.value)} placeholder={sideFromDrawing ? `≈ ${Math.round(plan!.depth)} cm` : toScale ? 'optional' : 'needed'} aria-invalid={badSide} />
                  </label>
                  <label className="plan-field plan-unit">
                    <span>Units</span>
                    <select value={unit} onChange={(e) => setUnit(e.target.value as LengthUnit)}>
                      {UNITS.map(([u, l]) => <option key={u} value={u}>{l}</option>)}
                    </select>
                  </label>
                </div>
                <label className="plan-check">
                  <input type="checkbox" checked={toScale} onChange={(e) => setToScale(e.target.checked)} />
                  <span>Drawn to scale and seen square on (a screenshot), so the drawing can give the side wall. Not for plans marked “not to scale”.</span>
                </label>
                <div className="row wrap" style={{ gap: 8 }}>
                  <button className="btn small-btn" onClick={() => add('door')}>+ Another door</button>
                  <button className="btn small-btn" onClick={() => add('window')}>+ Window</button>
                  <label className="btn small-btn">Another image<input type="file" accept="image/*" onChange={(e) => pick(e.target)} className="vh" /></label>
                </div>
                {(extras.length > 0 || furn.length > 0) && (
                  <div className="row wrap small" style={{ gap: 10 }}>
                    {extras.map((x) => <button key={x.id} className="link small" onClick={() => setExtras((xs) => xs.filter((y) => y.id !== x.id))}>Remove {nameOf(x).toLowerCase()}</button>)}
                    {furn.map((f) => <button key={f.id} className="link small" onClick={() => setFurn((fs) => fs.filter((y) => y.id !== f.id))}>Remove {f.label.toLowerCase()}</button>)}
                  </div>
                )}
              </div>
              {plan && (
                <div className="plan-preview">
                  <PlanSvg room={previewRoom(plan)} item={null} result={null} width={220} />
                  <div className="small">{Math.round(plan.width)} × {Math.round(plan.depth)} cm, {plan.doors.length} door{plan.doors.length > 1 ? 's' : ''}{plan.windows.length ? `, ${plan.windows.length} window${plan.windows.length > 1 ? 's' : ''}` : ''}{plan.fixed?.length ? `, ${plan.fixed.length} piece${plan.fixed.length > 1 ? 's' : ''} of furniture` : ''}. Door wall at the bottom.</div>
                </div>
              )}
            </div>
            <div className="small muted">Next you see the room in 3D and check each measurement. Plan sizes are often rounded or to the middle of the walls, so check tight spots with a tape.</div>
          </div>
        </>
      )}
    </div>
  );
}
