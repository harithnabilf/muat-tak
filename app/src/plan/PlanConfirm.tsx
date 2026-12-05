// "Check the measurements": the room built from the plan, in 3D and as a plan, beside every length it
// was built from. Each length says where it came from (the plan's own label, scaled from the drawing,
// or a typical size because a plan shows no heights) and can be corrected. Nothing reaches the room
// editor until the person confirms here.
import { useMemo, useRef, useState } from 'react';
import type { FixedItem, MeasuredHow, Room, RoomDoor, RoomWindow } from '../data/types';
import { turnOnFloor } from '../muat/place';
import { evaluateRoom, faceIntoRoom, footprint } from '../muat/roomChecks';
import { useSheet } from '../photo/dots';
import { RoomScene } from '../three/RoomScene';
import { PlanSvg, wallStart } from '../ui/PlanSvg';


export interface ConfirmedPlan {
  room: Room;
  /** How each length got here: 'plan' as read, 'typed' where the person corrected it. Typical sizes have no entry. */
  measured: Record<string, MeasuredHow>;
}

type Src = 'label' | 'drawing' | 'typical';
const SRC: Record<Src | 'you', [string, string, string]> = {
  label: ['plan label', 'measured', "Read from the plan's own label"],
  drawing: ['from drawing', 'stated', "Scaled from the drawing, so only as exact as the drawing. Check it against the plan's numbers or with a tape."],
  typical: ['typical', 'placeholder', 'A plan shows no heights: this is a typical one. Measure it.'],
  you: ['corrected', 'stated', 'Corrected by you'],
};
const WALLS = ['Door wall', 'Right wall', 'Far wall', 'Left wall'];

/** A corrected wall length: pieces that stood against the far or right wall stay against it, and all stay inside. */
function refit(r: Room, p: { width?: number; depth?: number }): Room {
  const W = p.width ?? r.width, D = p.depth ?? r.depth;
  return {
    ...r, width: W, depth: D,
    fixed: r.fixed.map((f) => {
      const b = footprint(f), hx = (b.x1 - b.x0) / 2, hy = (b.y1 - b.y0) / 2;
      const x = b.x1 > r.width - 0.5 ? W - hx : f.x, y = b.y1 > r.depth - 0.5 ? D - hy : f.y;
      return { ...f, x: 2 * hx >= W ? W / 2 : Math.min(W - hx, Math.max(hx, x)), y: 2 * hy >= D ? D / 2 : Math.min(D - hy, Math.max(hy, y)) };
    }),
  };
}

function Num({ label, value, src, edited, onChange, min, max, note }: {
  label: string; value: number; src: Src; edited: boolean; onChange: (v: number) => void; min: number; max: number; note?: string;
}) {
  const [text, setText] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const shown = text ?? String(Math.round(value * 10) / 10);
  // Reads the field itself, so a value typed and left at once (or filled in by the browser) is not missed.
  const commit = (typed: string) => {
    if (typed.trim() === shown && text === null) return;
    const n = parseFloat(typed.replace(',', '.'));
    setText(null);
    if (!Number.isFinite(n) || n < min || n > max) { setErr(`Enter ${min}–${max} cm`); return; }
    setErr('');
    if (Math.abs(n - value) >= 0.05) onChange(Math.round(n * 10) / 10);
  };
  const [t, cls, tip] = SRC[edited ? 'you' : src];
  return (
    <div className="pc-row">
      <label>
        <span className="pc-lbl">{label}</span>
        <span className="pc-in">
          <input inputMode="decimal" value={shown} aria-label={`${label}, in cm`} aria-invalid={!!err}
            onFocus={() => setErr('')} onChange={(e) => setText(e.target.value)} onBlur={(e) => commit(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && commit((e.target as HTMLInputElement).value)} />
          <span className="unit">cm</span>
          <span className={`src ${cls}`} title={tip}>{t}<span className="vh">: {tip}</span></span>
        </span>
      </label>
      {note && !edited && <div className="small muted">{note}</div>}
      {err && <div className="small" style={{ color: 'var(--no)' }}>{err}</div>}
    </div>
  );
}

export function PlanConfirm({ start, source, notes, onBack, onConfirm }: {
  /** The room as built from the plan. */
  start: Room;
  /** Where the two wall lengths came from, and the plan's own words for them. */
  source: { width: Src; depth: Src; widthQuote?: string; depthQuote?: string; typed?: boolean };
  /** Things the reader flagged for checking. */
  notes: string[];
  onBack: () => void;
  onConfirm: (c: ConfirmedPlan) => void;
}) {
  const [r, setR] = useState<Room>(start);
  const [edited, setEdited] = useState<Set<string>>(new Set());
  const [view, setView] = useState<'3d' | 'plan'>('3d');
  const [sel, setSel] = useState<string | null>(null);
  const [wall, setWall] = useState<number | null>(null);
  const backBtn = useRef<HTMLButtonElement>(null);
  useSheet(backBtn, onBack);

  const mark = (key: string) => setEdited((s) => new Set(s).add(key));
  const preview = useMemo(() => ({ ...evaluateRoom(r, null), walkways: [] }), [r]);
  const wallLen = (w: number) => (w % 2 === 0 ? r.width : r.depth);

  const updDoor = (id: string, p: Partial<RoomDoor>) => setR((x) => ({ ...x, doors: x.doors.map((d) => (d.id === id ? { ...d, ...p } : d)) }));
  const updWin = (id: string, p: Partial<RoomWindow>) => setR((x) => ({ ...x, windows: x.windows.map((w) => (w.id === id ? { ...w, ...p } : w)) }));
  /** Dragged: a piece pushed front-first against a wall turns round to face the room. */
  const moveFixed = (id: string, x: number, y: number) => {
    const f = r.fixed.find((g) => g.id === id);
    updFixed(id, f ? { x, y, rot: faceIntoRoom(r, { ...f, x, y }) } : { x, y });
  };
  /** Change a piece and keep it inside the walls (a wider piece against a wall grows into the room). */
  const updFixed = (id: string, p: Partial<FixedItem>) => setR((x) => ({
    ...x,
    fixed: x.fixed.map((f) => {
      if (f.id !== id) return f;
      const n = { ...f, ...p };
      if (n.frontDoors && p.l) n.frontDoors = { count: n.frontDoors.count, width: n.l / n.frontDoors.count };
      const b = footprint(n), hx = (b.x1 - b.x0) / 2, hy = (b.y1 - b.y0) / 2;
      // A piece that stood against a wall stays against it.
      const o = footprint(f);
      if (p.l !== undefined || p.w !== undefined) {
        if (o.x0 < 0.5) n.x = hx; else if (o.x1 > x.width - 0.5) n.x = x.width - hx;
        if (o.y0 < 0.5) n.y = hy; else if (o.y1 > x.depth - 0.5) n.y = x.depth - hy;
      }
      n.x = Math.max(Math.min(hx, x.width / 2), Math.min(Math.max(x.width - hx, x.width / 2), n.x));
      n.y = Math.max(Math.min(hy, x.depth / 2), Math.min(Math.max(x.depth - hy, x.depth / 2), n.y));
      return n;
    }),
  }));

  const issues = useMemo(() => {
    const out: string[] = [];
    for (const d of r.doors) if (d.offset + d.width > wallLen(d.wall) + 0.5) out.push(`${d.label} runs past the end of the ${WALLS[d.wall].toLowerCase()}.`);
    for (const [i, w] of r.windows.entries()) if (w.offset + w.width > wallLen(w.wall) + 0.5) out.push(`Window ${i + 1} runs past the end of the ${WALLS[w.wall].toLowerCase()}.`);
    for (const f of r.fixed) { const b = footprint(f); if (b.x0 < -0.5 || b.y0 < -0.5 || b.x1 > r.width + 0.5 || b.y1 > r.depth + 0.5) out.push(`The ${f.label.toLowerCase()} doesn't fit inside the walls. Check its size and the wall lengths.`); }
    return out;
  }, [r]); // eslint-disable-line react-hooks/exhaustive-deps

  // What the person is being asked to stand behind, counted by where it came from.
  const counts = useMemo(() => {
    const keys: [string, Src][] = [['width', source.width], ['depth', source.depth]];
    for (const d of r.doors) keys.push([`door:${d.id}:offset`, 'drawing'], [`door:${d.id}:width`, 'drawing']);
    for (const w of r.windows) keys.push([`win:${w.id}:offset`, 'drawing'], [`win:${w.id}:width`, 'drawing']);
    for (const f of r.fixed) keys.push([`fixed:${f.id}:l`, 'drawing'], [`fixed:${f.id}:w`, 'drawing'], [`fixed:${f.id}:h`, 'typical']);
    const n = { label: 0, drawing: 0, typical: 0, you: 0 };
    for (const [k, s] of keys) n[edited.has(k) ? 'you' : s]++;
    return { keys, n, total: keys.length };
  }, [r, edited, source]);

  const confirm = () => {
    const measured: Record<string, MeasuredHow> = {};
    for (const [k, s] of counts.keys) {
      if (edited.has(k)) measured[k] = 'typed';
      else if (s !== 'typical') measured[k] = 'plan';
    }
    onConfirm({ room: r, measured });
  };

  const marker = wall !== null ? wallStart(r, wall) : null;
  const parts = [
    counts.n.label && `${counts.n.label} from the plan's labels`,
    counts.n.drawing && `${counts.n.drawing} scaled from the drawing`,
    counts.n.typical && `${counts.n.typical} typical height${counts.n.typical > 1 ? 's' : ''}`,
    counts.n.you && `${counts.n.you} corrected by you`,
  ].filter(Boolean).join(', ');

  return (
    <div className="pm pc" role="dialog" aria-modal="true" aria-label="Check the measurements">
      <header className="pm-top">
        <button ref={backBtn} className="btn" onClick={onBack}>Back</button>
        <div className="pm-title">Check the measurements</div>
        <button className="btn primary" disabled={issues.length > 0} onClick={confirm}>Confirm</button>
      </header>
      <div className="pc-body">
        <div className="pc-view">
          <div className="pc-canvas">
            {view === '3d' ? (
              <RoomScene key={`${r.width}x${r.depth}`} room={r} item={null} itemKind="other" result={preview} selected={sel} onSelect={setSel}
                onMoveFixed={moveFixed} />
            ) : (
              <div className="pc-plan"><PlanSvg room={r} item={null} result={preview} width={440} selected={sel} onSelect={setSel} marker={marker} onMoveFixed={moveFixed} /></div>
            )}
            <div className="segmented pc-toggle" role="group" aria-label="View">
              <button aria-pressed={view === '3d'} onClick={() => setView('3d')}>3D</button>
              <button aria-pressed={view === 'plan'} onClick={() => setView('plan')}>Plan</button>
            </div>
          </div>
          <div className="small muted pc-hint">Built from your plan at true scale. Drag a piece to where it really stands. {view === 'plan' ? 'Distances along a wall start at the blue corner.' : 'Drag the floor to look around.'}</div>
        </div>

        <div className="pc-list">
          <div className="panel pc-sum">
            <strong>{counts.total} measurements to check</strong>
            <div className="small">{parts}. Change any that is wrong; lengths scaled from the drawing are only as exact as the drawing.</div>
            {notes.map((t) => <div key={t} className="small pc-note">{t}</div>)}
            {issues.map((t) => <div key={t} className="small" style={{ color: 'var(--no)' }}>{t}</div>)}
          </div>

          <section className="panel">
            <h2>Walls</h2>
            <Num label="Door wall, corner to corner" value={r.width} src={source.width} edited={edited.has('width')} min={100} max={1500}
              note={source.widthQuote ? `The AI read “${source.widthQuote}” on the plan.` : source.width === 'label' ? 'As you typed it from the plan.' : undefined}
              onChange={(v) => { setR((x) => refit(x, { width: v })); mark('width'); }} />
            <Num label="Side wall, corner to corner" value={r.depth} src={source.depth} edited={edited.has('depth')} min={100} max={1500}
              note={source.depthQuote ? `The AI read “${source.depthQuote}” on the plan.` : source.depth === 'label' ? 'As you typed it from the plan.' : "Worked out from the drawing's proportions."}
              onChange={(v) => { setR((x) => refit(x, { depth: v })); mark('depth'); }} />
            <div className="small muted">Plan sizes are often rounded or to the middle of the walls, so the real room can be a few cm smaller. The ceiling height isn't on a plan: add it afterwards.</div>
          </section>

          <section className="panel">
            <h2>Doors</h2>
            {r.doors.map((d) => (
              <div key={d.id} className="sub-card" onFocus={() => setWall(d.wall)} onPointerDown={() => setWall(d.wall)}>
                <div className="row between"><strong>{d.label}</strong><span className="small muted">{WALLS[d.wall]}</span></div>
                <Num label="From the wall's start corner to the opening" value={d.offset} src="drawing" edited={edited.has(`door:${d.id}:offset`)} min={0} max={1500}
                  onChange={(v) => { updDoor(d.id, { offset: v }); mark(`door:${d.id}:offset`); }} />
                <Num label="Door opening, frame to frame" value={d.width} src="drawing" edited={edited.has(`door:${d.id}:width`)} min={40} max={300}
                  onChange={(v) => { updDoor(d.id, { width: v }); mark(`door:${d.id}:width`); }} />
                <div className="row wrap" style={{ gap: 8, marginTop: 6 }}>
                  <div className="segmented small-seg">
                    <button type="button" aria-pressed={d.swingsIn} onClick={() => updDoor(d.id, { swingsIn: true })}>Opens into the room</button>
                    <button type="button" aria-pressed={!d.swingsIn} onClick={() => updDoor(d.id, { swingsIn: false })}>Opens out or slides</button>
                  </div>
                  {d.swingsIn && <button type="button" className="btn small-btn" onClick={() => updDoor(d.id, { hinge: d.hinge === 'start' ? 'end' : 'start' })}>Flip hinge side</button>}
                </div>
                <div className="small muted">Check the swing in the picture: plans often leave it out, and readers get it wrong.</div>
              </div>
            ))}
          </section>

          {r.windows.length > 0 && (
            <section className="panel">
              <h2>Windows</h2>
              {r.windows.map((w, i) => (
                <div key={w.id} className="sub-card" onFocus={() => setWall(w.wall)} onPointerDown={() => setWall(w.wall)}>
                  <div className="row between"><strong>Window {i + 1}</strong>
                    <span className="row" style={{ gap: 10 }}><span className="small muted">{WALLS[w.wall]}</span><button className="link small" onClick={() => setR((x) => ({ ...x, windows: x.windows.filter((y) => y.id !== w.id) }))}>Remove</button></span>
                  </div>
                  <Num label="From the wall's start corner to the window" value={w.offset} src="drawing" edited={edited.has(`win:${w.id}:offset`)} min={0} max={1500}
                    onChange={(v) => { updWin(w.id, { offset: v }); mark(`win:${w.id}:offset`); }} />
                  <Num label="Window width" value={w.width} src="drawing" edited={edited.has(`win:${w.id}:width`)} min={20} max={800}
                    onChange={(v) => { updWin(w.id, { width: v }); mark(`win:${w.id}:width`); }} />
                </div>
              ))}
            </section>
          )}

          {r.fixed.length > 0 && (
            <section className="panel">
              <h2>Furniture on the plan</h2>
              {r.fixed.map((f) => (
                <div key={f.id} className={`sub-card${sel === f.id ? ' selected' : ''}`} onPointerDown={() => { setSel(f.id); setWall(null); }} onFocus={() => setSel(f.id)}>
                  <div className="row between">
                    <input className="name-in" value={f.label} onChange={(e) => updFixed(f.id, { label: e.target.value.slice(0, 40) })} aria-label="Name" />
                    <span className="row" style={{ gap: 10 }}>
                      <button className="link small" onClick={() => setR((x) => ({ ...x, fixed: x.fixed.map((y) => (y.id === f.id ? { ...y, ...turnOnFloor(x, y) } : y)) }))} aria-label={`Turn the ${f.label} 90°`}>Turn 90°</button>
                      <button className="link small" onClick={() => setR((x) => ({ ...x, fixed: x.fixed.filter((y) => y.id !== f.id) }))} aria-label={`Remove the ${f.label}`}>Remove</button>
                    </span>
                  </div>
                  <Num label="Width (along its front)" value={f.l} src="drawing" edited={edited.has(`fixed:${f.id}:l`)} min={10} max={400}
                    onChange={(v) => { updFixed(f.id, { l: v }); mark(`fixed:${f.id}:l`); }} />
                  <Num label="Depth (front to back)" value={f.w} src="drawing" edited={edited.has(`fixed:${f.id}:w`)} min={10} max={400}
                    onChange={(v) => { updFixed(f.id, { w: v }); mark(`fixed:${f.id}:w`); }} />
                  <Num label="Height" value={f.h} src="typical" edited={edited.has(`fixed:${f.id}:h`)} min={5} max={400}
                    onChange={(v) => { updFixed(f.id, { h: v }); mark(`fixed:${f.id}:h`); }} />
                </div>
              ))}
            </section>
          )}

          <section className="panel">
            <button className="btn primary large pc-go" disabled={issues.length > 0} onClick={confirm}>Confirm and use these measurements</button>
            <div className="small muted" style={{ marginTop: 8 }}>You can still change everything in the room editor. Lengths you haven't corrected stay marked “plan”, typical heights stay marked “example”.</div>
          </section>
        </div>
      </div>
    </div>
  );
}
