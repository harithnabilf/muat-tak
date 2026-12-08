// "Create your room": the user's own room, typed in from a tape measure or filled in from a floor plan.
// Every length says where it came from. The plan updates as you type, so a wrong wall or corner is
// visible at once. A share link moves the room to another device.
import { useEffect, useMemo, useState } from 'react';
import type { FixedItem, MeasuredHow, Room, RoomDoor, RoomPrayer, RoomWindow } from '../data/types';
import { compassWords, newPrayer, norm360, PLACES, qiblaBearing } from '../muat/prayer';
import { PlanImport } from '../plan/PlanImport';
import { useReaderHealth } from '../reader/api';
import { DirectionPicker } from './DirectionPicker';
import { mayHaveCompass } from '../ar/compass';
import type { ConfirmedPlan } from '../plan/PlanConfirm';
import { roomNameFromPlan } from '../plan/planRead';
import { evaluateRoom, faceIntoRoom, findBestSpot, footprint } from '../muat/roomChecks';
import { activeRoom, newRoomId, nextRoomName, useApp } from '../store';
import { CenteredPage } from './bits';
import { PlanSvg, wallStart } from './PlanSvg';
import { currentMarks, decodeRoom, encodeRoom, exampleKeys, measuredSummary, roomFacts } from '../data/roomShare';


// ---------- the draft: a room whose two wall lengths may not be measured yet ----------
type Draft = Omit<Room, 'width' | 'depth'> & { width: number | null; depth: number | null };

const blank = (): Draft => ({
  id: 'my-room', name: 'Your room', source: '', placeholder: false,
  width: null, depth: null, ceiling: null, floor: null, hasLift: null, measured: {},
  doors: [], windows: [], fixed: [], schema: 2,
});

/** A saved room, brought up to date: lengths from the removed camera measuring count as typed, and in a
 * room saved before example sizes were tracked every length was typed, so say so. */
function upgrade(r: Room): Draft {
  const measured = currentMarks(r.measured);
  if (r.schema === 2) return { ...r, measured };
  for (const k of exampleKeys(r)) measured[k] ??= 'typed';
  return { ...r, measured, schema: 2 };
}

const WALLS = ['Door wall', 'Right wall', 'Far wall', 'Left wall'];
const wallLen = (d: { width: number | null; depth: number | null }, w: number) => (w % 2 === 0 ? d.width : d.depth) ?? 0;

function toRoom(d: Draft): Room | null {
  if (!d.width || !d.depth) return null;
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  // Forget how a removed door, window or piece was measured.
  const ids = new Set([...d.doors, ...d.windows, ...d.fixed].map((x) => x.id));
  const measured = Object.fromEntries(Object.entries(d.measured ?? {}).filter(([k]) => !k.includes(':') || ids.has(k.split(':')[1])));
  const how = measuredSummary(measured);
  const ex = exampleKeys(d).filter((k) => !measured[k]).length;
  return { ...d, measured, width: d.width, depth: d.depth, placeholder: false, source: `Measured by you, ${date}${how ? `; ${how}` : ''}${ex ? `; ${ex} example size${ex > 1 ? 's' : ''} not measured` : ''}` };
}

const EXAMPLE_TIP = 'A typical size, not measured. Replace it with yours.';

// ---------- a length field that says where its number came from ----------
function Len({ label, value, onChange, how, hint, example, required, min = 1, max = 2000 }: {
  label: string; value: number | null; onChange: (v: number | null, how: MeasuredHow) => void;
  how?: MeasuredHow; hint?: string;
  /** The value starts at our example size: with no `how`, it is shown as "example", not "typed". */
  example?: boolean;
  /** Can't be emptied (a door always has a width): clearing it keeps the value and asks for one. */
  required?: boolean;
  min?: number; max?: number;
}) {
  const [text, setText] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const shown = text ?? (value === null ? '' : String(Math.round(value * 10) / 10));
  const commit = (s: string) => {
    // Leaving the field without editing it changes nothing (an example stays an example).
    if (text === null) return;
    setText(null);
    if (s.trim() === '') {
      if (required) { setErr("This length can't be left empty. Type a new one to replace it."); return; }
      onChange(null, 'typed'); setErr(''); return;
    }
    const n = parseFloat(s);
    if (!Number.isFinite(n) || n < min || n > max) { setErr(`Enter ${min}–${max} cm`); return; }
    setErr('');
    // Retyped the same number: keep how it was measured, unless it was our example (now it's theirs).
    if (value !== null && how && s.trim() === String(Math.round(value * 10) / 10)) return;
    onChange(n, 'typed');
  };
  return (
    <div className="field len">
      <label>
        <span className="lbl">{label}</span>
        <span className="inrow">
          <input inputMode="decimal" value={shown} aria-label={`${label}, in cm`} onFocus={() => setErr('')} onChange={(e) => setText(e.target.value)} onBlur={(e) => commit(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && commit((e.target as HTMLInputElement).value)} />
          <span className="unit">cm</span>
          {value !== null && !how && example && <span className="src placeholder" title={EXAMPLE_TIP}>example</span>}
        </span>
      </label>
      {hint && <div className="small muted">{hint}</div>}
      {err && <div className="small" role="alert" style={{ color: 'var(--no)' }}>{err}</div>}
    </div>
  );
}

function Seg<T extends string | number | boolean>({ value, options, onChange }: { value: T | null; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="segmented small-seg">
      {options.map(([v, l]) => <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  );
}

// ---------- a place to pray: which way the qibla is, and the mat ----------
const round1 = (v: number) => Math.round(v * 10) / 10;


function PrayerPlace({ p, update, onRemove, how, mark }: {
  /** Changes the place to pray as it is when the change lands (a location arrives late), and not at all once it
   * has been removed. */
  p: RoomPrayer; update: (f: (p: RoomPrayer) => RoomPrayer) => void; onRemove: () => void;
  how: (k: string) => MeasuredHow | undefined; mark: (k: string, h: MeasuredHow) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const setQibla = (b: number, from: string) => update((q) => ({ ...q, qibla: round1(norm360(b)), qiblaFrom: from }));
  const locate = () => {
    setErr('');
    if (!navigator.geolocation) { setErr("This browser can't share your location. Pick the nearest city."); return; }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setBusy(false); setQibla(qiblaBearing(pos.coords.latitude, pos.coords.longitude), 'your location'); },
      () => { setBusy(false); setErr("Couldn't get your location. Pick the nearest city instead."); },
      { timeout: 10000, maximumAge: 600000 },
    );
  };
  const place = PLACES.some((x) => x.name === p.qiblaFrom) ? p.qiblaFrom : 'here';
  return (
    <>
      <div className="field len">
        <label><span className="lbl">City</span>
          <span className="inrow">
            <select value={place} onChange={(e) => { const x = PLACES.find((q) => q.name === e.target.value); if (x) setQibla(qiblaBearing(x.lat, x.lon), x.name); }}>
              {PLACES.map((x) => <option key={x.name} value={x.name}>{x.name}</option>)}
              {place === 'here' && <option value="here">Your location</option>}
            </select>
            <button type="button" className="btn small-btn" disabled={busy} onClick={locate}>{busy ? 'Finding…' : 'Use my location'}</button>
          </span>
        </label>
      </div>
      {err && <div className="small" role="alert" style={{ color: 'var(--no)' }}>{err}</div>}
      <p className="small muted">The qibla is {p.qibla}° ({compassWords(p.qibla)}). The plan keeps a clear spot for the mat facing it. Check against a qibla sign: phone compasses drift near metal.</p>
      <details className="disclose">
        <summary>Prayer mat size</summary>
        <Len label="Width" value={p.mat.w} how={how('matW')} example required min={40} max={200}
          onChange={(v, h) => { if (v !== null) { update((q) => ({ ...q, mat: { ...q.mat, w: v } })); mark('matW', h); } }} />
        <Len label="Length" value={p.mat.l} how={how('matL')} example required min={60} max={300}
          onChange={(v, h) => { if (v !== null) { update((q) => ({ ...q, mat: { ...q.mat, l: v } })); mark('matL', h); } }} />
      </details>
      <button className="link small" onClick={onRemove}>Remove the place to pray</button>
    </>
  );
}

const KINDS: { kind: FixedItem['kind']; label: string; l: number; w: number; h: number; access: number }[] = [
  { kind: 'bed', label: 'Bed', l: 190, w: 90, h: 45, access: 55 },
  { kind: 'wardrobe', label: 'Wardrobe', l: 90, w: 55, h: 180, access: 60 },
  { kind: 'desk', label: 'Desk', l: 100, w: 50, h: 75, access: 70 },
  { kind: 'other', label: 'Other', l: 60, w: 40, h: 80, access: 40 },
];

export function RoomEditor() {
  // "#/room?new" adds a room; "#/room" edits the room being looked at (or starts the first one).
  const isNew = window.location.hash.includes('?new');
  const rooms = useApp((s) => s.rooms), active = useApp(activeRoom);
  const saved = isNew ? null : active;
  const saveRoom = useApp((s) => s.saveRoom), deleteRoom = useApp((s) => s.deleteRoom);
  const [d, setD] = useState<Draft>(() => (saved ? upgrade(saved) : { ...blank(), id: newRoomId(rooms), name: nextRoomName(rooms) }));
  const [sel, setSel] = useState<string | null>(null);
  const [focusWall, setFocusWall] = useState<number | null>(null);
  const [shared, setShared] = useState('');
  // "#/room?plan" (a floor plan shared from the phone) opens the plan sheet at once.
  const [planOpen, setPlanOpen] = useState(() => window.location.hash.includes('?plan'));
  const [first, setFirst] = useState<Blob | 'sample' | undefined>(undefined);
  const closePlan = () => { setPlanOpen(false); setFirst(undefined); if (window.location.hash.includes('?plan')) history.replaceState(null, '', '#/room'); };
  /** Open the plan sheet on a picture chosen here (or the sample), so it starts reading at once. */
  const startPlan = (f: Blob | 'sample') => { setFirst(f); setPlanOpen(true); };
  // Reading your own plan image needs the AI reader (here when run locally with a key). Without it, a new
  // room starts from our sample plan or from typed measurements.
  const health = useReaderHealth();
  const readsPlans = health !== 'checking' && health !== null;
  // "#/room?facing" (a Sun or Qibla switch tapped before the direction is set) opens More at the direction,
  // once: the address goes back to #/room so typing afterwards doesn't jump back there.
  const [toFacing] = useState(() => window.location.hash.includes('?facing'));
  useEffect(() => {
    if (!toFacing) return;
    document.getElementById('facing')?.scrollIntoView({ block: 'center' });
    history.replaceState(null, '', '#/room');
  }, [toFacing]);
  // A new room starts from its floor plan; typing the measurements is there for when there is none.
  const [manual, setManual] = useState(false);
  // A new room read from its plan, waiting for which way it faces (on a phone, from its compass).
  const [facing, setFacing] = useState<Room | null>(null);
  const setLayer = useApp((s) => s.setLayer);
  /** Save the room from the plan, facing `h` (or not set), and open it; with a direction, the Sun shows
   *  where the afternoon sun falls straight away. */
  const finishFacing = (h: number | null) => {
    if (!facing) return;
    saveRoom(h === null ? facing : { ...facing, heading: h });
    if (h !== null) setLayer('sun', true);
    window.location.hash = '#/muat';
  };
  const [note, setNote] = useState('');

  const set = (patch: Partial<Draft>) => { setNote(''); setD((x) => ({ ...x, ...patch })); };
  const mark = (key: string, how: MeasuredHow) => setD((x) => ({ ...x, measured: { ...(x.measured ?? {}), [key]: how } }));
  const how = (key: string) => d.measured?.[key];
  const room = toRoom(d);
  // Door swings only: walkways are judged once an item is placed, not while drawing the room.
  const preview = useMemo(() => (room ? { ...evaluateRoom(room, null), walkways: [] } : null), [room]);
  const issues = useMemo(() => {
    const out: string[] = [];
    if ((d.width || d.depth) && (!d.width || !d.depth)) out.push('Now the other wall.');
    for (const door of d.doors) if (door.offset + door.width > wallLen(d, door.wall) + 0.5) out.push(`${door.label} runs past the end of the ${WALLS[door.wall].toLowerCase()}.`);
    for (const w of d.windows) if (w.offset + w.width > wallLen(d, w.wall) + 0.5) out.push(`A window runs past the end of the ${WALLS[w.wall].toLowerCase()}.`);
    if (room) for (const f of room.fixed) { const r = footprint(f); if (r.x0 < -0.5 || r.y0 < -0.5 || r.x1 > room.width + 0.5 || r.y1 > room.depth + 0.5) out.push(`The ${f.label.toLowerCase()} sticks out of the room. Drag it inside or check its size.`); }
    if (d.width && d.depth && !d.doors.length) out.push('Add the room door: without it, walkways cannot be checked.');
    const ex = exampleKeys(d).filter((k) => !d.measured?.[k]).length;
    if (d.prayer && d.prayer.heading === null) out.push('Set which way the room faces (under More) for the place to pray.');
    if (ex) out.push(`${ex} size${ex > 1 ? 's are' : ' is'} still an example: measure ${ex > 1 ? 'them' : 'it'} when you can.`);
    return out;
  }, [d, room]);

  const updDoor = (id: string, p: Partial<RoomDoor>) => set({ doors: d.doors.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  const updWin = (id: string, p: Partial<RoomWindow>) => set({ windows: d.windows.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  const updFixed = (id: string, p: Partial<FixedItem>) => set({ fixed: d.fixed.map((x) => (x.id === id ? { ...x, ...p, ...(x.kind === 'wardrobe' && x.frontDoors && p.l ? { frontDoors: { count: x.frontDoors.count, width: p.l / x.frontDoors.count } } : {}) } : x)) });

  const addFixed = (k: (typeof KINDS)[number]) => {
    const id = `${k.kind}-${Date.now().toString(36)}`;
    const base = { id, label: k.label, l: k.l, w: k.w, h: k.h, accessDepth: k.access };
    const spot = room ? findBestSpot(room, base) : null;
    const item: FixedItem = {
      ...base, kind: k.kind, rot: spot?.placed.rot ?? 0,
      x: spot?.placed.x ?? (d.width ?? 200) / 2, y: spot?.placed.y ?? (d.depth ?? 200) / 2,
      ...(k.kind === 'wardrobe' ? { frontDoors: { width: k.l / 2, count: 2 } } : {}),
      colour: k.kind === 'bed' ? '#d9d4ca' : k.kind === 'wardrobe' ? '#c8b9a2' : '#cfc8bb',
    };
    set({ fixed: [...d.fixed, item] });
    setSel(id);
  };

  /** The room the person confirmed on the plan screens: walls, doors, windows and, when the plan showed any, furniture. */
  const importPlan = ({ room: made, measured: marks, name: planName, heading: madeUp }: ConfirmedPlan) => {
    const brings = made.fixed.length > 0;
    const had = d.width || d.depth || d.doors.length || d.windows.length || (brings && d.fixed.length);
    if (had && !confirm(brings
      ? 'Replace the walls, doors, windows and furniture you entered with the ones from the plan? Ceiling, floor and lift stay as they are.'
      : 'Replace the walls, doors and windows you entered with the ones from the plan? Furniture, ceiling, floor and lift stay as they are.')) return;
    // Forget how the old walls, doors and windows (and replaced furniture) were measured.
    const keep = Object.fromEntries(Object.entries(d.measured ?? {}).filter(([k]) => k !== 'width' && k !== 'depth' && !k.startsWith('door:') && !k.startsWith('win:') && !(brings && k.startsWith('fixed:'))));
    const measured: Record<string, MeasuredHow> = { ...keep, ...marks };
    // Furniture already entered stays when the plan shows none, but anything now outside the new room
    // is moved to the best free spot, as when it was first added.
    const next: Room = { ...d, ...made, id: d.id, name: d.name, source: d.source, ceiling: d.ceiling, floor: d.floor, hasLift: d.hasLift, measured, fixed: [], schema: 2 };
    let moved = 0;
    const fixed: FixedItem[] = [];
    for (const f of brings ? [] : d.fixed) {
      const r = footprint(f);
      const inside = r.x0 >= -0.5 && r.y0 >= -0.5 && r.x1 <= made.width + 0.5 && r.y1 <= made.depth + 0.5;
      const spot = inside ? null : findBestSpot({ ...next, fixed }, { id: f.id, label: f.label, l: f.l, w: f.w, h: f.h, accessDepth: f.accessDepth });
      if (spot) { moved++; fixed.push({ ...f, x: spot.placed.x, y: spot.placed.y, rot: spot.placed.rot }); } else fixed.push(f);
    }
    if (brings) fixed.push(...made.fixed);
    const built: Draft = { ...d, width: made.width, depth: made.depth, doors: made.doors, windows: made.windows, fixed, measured, schema: 2 };
    // A new room that had nothing in it yet: the plan is the room, so it is saved and opened straight away.
    const ready = !saved && !had ? toRoom(built) : null;
    // A new room from its plan: one more question, which way it faces, then into the room.
    // It takes the name the plan writes on it ("MASTER BEDROOM" becomes "Master bedroom"), unless the
    // person typed one or a room of theirs already has it.
    if (ready) {
      const fromPlan = roomNameFromPlan(planName);
      const name = ready.name.trim() === nextRoomName(rooms) && fromPlan && !rooms.some((r) => r.name === fromPlan) ? fromPlan : ready.name.trim() || nextRoomName(rooms);
      // Our sample drawing faces nowhere real: it comes with the example rooms' made-up direction, said as such,
      // instead of asking someone to stand at a door that isn't theirs.
      if (madeUp !== undefined) { closePlan(); saveRoom({ ...ready, name, heading: madeUp, headingMadeUp: true }); window.location.hash = '#/muat'; return; }
      closePlan(); setFacing({ ...ready, name }); return;
    }
    setD(built);
    closePlan();
    setFocusWall(null);
    const n = (k: number, one: string) => `${k} ${one}${k > 1 ? 's' : ''}`;
    setNote(`Room from the plan: ${Math.round(made.width)} × ${Math.round(made.depth)} cm.${moved ? ` ${n(moved, 'piece')} of furniture moved to fit.` : ''}`);
  };

  const save = () => { if (room) { saveRoom({ ...room, name: room.name.trim() || nextRoomName(rooms.filter((r) => r.id !== room.id)) }); window.location.hash = '#/muat'; } };
  const share = async () => {
    if (!room) return;
    const url = `${window.location.origin}${window.location.pathname}#/room/${encodeRoom(room)}`;
    try {
      if (navigator.share) { await navigator.share({ title: 'My room for Muat Tak?', url }); setShared('Shared.'); return; }
    } catch { /* fall back to copying */ }
    try { await navigator.clipboard.writeText(url); setShared('Link copied. Open it on the other device.'); } catch { setShared(url); }
  };

  const markerWall = focusWall;
  const marker = room && markerWall !== null ? wallStart(room, markerWall) : null;

  if (facing) return (
    <div className="editor">
      <header className="topbar">
        <a className="btn" href="#/">← Back</a>
        <div className="center" style={{ fontWeight: 600 }}>New room</div>
        <div className="right" />
      </header>
      <div className="plan-start facing">
        <h1>Which way does your room face?</h1>
        <p className="muted">{mayHaveCompass()
          ? 'Stand at the door and face the far wall. Hold your phone flat, its top edge pointing at the wall.'
          : 'Stand at the door and face the far wall. Which way are you facing?'}</p>
        <DirectionPicker big heading={null} onChange={(h) => finishFacing(h)} />
        <button className="link small manual-link" onClick={() => finishFacing(null)}>Skip for now</button>
      </div>
    </div>
  );

  if (!saved && !room && !manual) return (
    <div className="editor">
      <header className="topbar">
        <a className="btn" href="#/">← Back</a>
        <div className="center" style={{ fontWeight: 600 }}>New room</div>
        <div className="right" />
      </header>
      <div className="plan-start">
        <div className="pm-sheet plan-icon" aria-hidden="true"><span>PLAN</span></div>
        {health === 'checking' ? null : readsPlans ? (
          <>
            <h1>Upload your floor plan</h1>
            <p className="muted">A screenshot or a photo of it. Your room is built in 3D from the plan.</p>
            <label className="btn primary large">
              Choose a plan image
              <input type="file" accept="image/*" className="vh" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) startPlan(f); }} />
            </label>
            <button className="link" onClick={() => startPlan('sample')}>Try our sample plan</button>
            <button className="link small manual-link" onClick={() => setManual(true)}>No plan? Type the measurements</button>
          </>
        ) : (
          <>
            <h1>Start your room</h1>
            <p className="muted">Muat Tak? can build your room from a picture of its floor plan. {import.meta.env.PROD ? 'On this public site' : 'Here'} that is switched off, because each plan it reads costs us an AI fee. Try it with our sample plan, or type your room's measurements.</p>
            <button className="btn primary large" onClick={() => startPlan('sample')}>Try our sample plan</button>
            <button className="link" onClick={() => setManual(true)}>Type the measurements</button>
          </>
        )}
      </div>
      {planOpen && <PlanImport first={first} onImport={importPlan} onClose={closePlan} />}
    </div>
  );

  return (
    <div className="editor">
      <header className="topbar">
        <a className="btn" href="#/">← Back</a>
        <div className="center" style={{ fontWeight: 600 }}>{saved ? 'Edit room' : 'New room'}</div>
        <div className="right"><button className="btn primary" disabled={!room} onClick={save}>Save room</button></div>
      </header>
      {/* 12-column grid: plan above the steps on phones, 5 + 7 on tablets, 7 + 5 on laptops, 8 + 4 from 1200 px */}
      <div className="editor-body grid-row g-0">
        <div className="editor-plan col-12 col-md-5 col-lg-7 col-xl-8">
          {room ? (
            <PlanSvg room={room} item={null} result={preview} width={400} selected={sel} onSelect={setSel} marker={marker}
              onMoveFixed={(id, x, y) => { const f = room.fixed.find((g) => g.id === id); updFixed(id, f ? { x, y, rot: faceIntoRoom(room, { ...f, x, y }) } : { x, y }); }} />
          ) : (
            <div className="plan-empty">
              <div style={{ fontSize: 17, fontWeight: 600 }}>Your plan appears here</div>
              <div className="muted small">Type the two wall lengths.</div>
            </div>
          )}
          {room && <div className="small muted" style={{ textAlign: 'center' }}>The door wall is at the bottom. {marker ? 'Distances along a wall start at the gold corner.' : 'Drag furniture to move it.'}</div>}
          {issues.map((t) => <div key={t} className="small" style={{ color: 'var(--close)', textAlign: 'center' }}>{t}</div>)}
        </div>

        <div className="editor-steps col-12 col-md-7 col-lg-5 col-xl-4">
          {readsPlans && <button className="btn plan-btn" onClick={() => setPlanOpen(true)}>{room ? 'Replace from a floor plan' : 'Upload a floor plan instead'}</button>}
          {note && <div className="panel small" role="status" style={{ background: 'var(--yes-bg)' }}>{note}</div>}
          {planOpen && <PlanImport first={first} onImport={importPlan} onClose={closePlan} />}

          <label className="field room-name">
            <span className="lbl">Room name</span>
            <input value={d.name} maxLength={40} placeholder="Bedroom" onChange={(e) => set({ name: e.target.value })} />
          </label>

          <section className="panel">
            <h2>1 · The walls</h2>
            <Len label="Door wall, corner to corner" value={d.width} how={how('width')} onChange={(v, h) => { set({ width: v }); mark('width', h); }} min={100} max={1500} />
            <Len label="Side wall, corner to corner" value={d.depth} how={how('depth')} onChange={(v, h) => { set({ depth: v }); mark('depth', h); }} min={100} max={1500} />
            <Len label="Ceiling height" value={d.ceiling} how={how('ceiling')} hint="Optional" onChange={(v, h) => { set({ ceiling: v }); mark('ceiling', h); }} min={180} max={600} />
          </section>

          <section className="panel">
            <h2>2 · Doors</h2>
            {d.doors.map((door) => (
              <div key={door.id} className="sub-card" onFocus={() => setFocusWall(door.wall)} onPointerDown={() => setFocusWall(door.wall)}>
                <div className="row between"><strong>{door.label}</strong><button className="link small" onClick={() => set({ doors: d.doors.filter((x) => x.id !== door.id) })}>Remove</button></div>
                <div className="small muted">Which wall</div>
                <Seg value={door.wall} options={WALLS.map((w, i) => [i as RoomDoor['wall'], w.replace(' wall', '')])} onChange={(w) => { updDoor(door.id, { wall: w }); setFocusWall(w); }} />
                <Len label="From the blue corner to the door opening" value={door.offset} how={how(`door:${door.id}:offset`)} example required onChange={(v, h) => { if (v !== null) { updDoor(door.id, { offset: v }); mark(`door:${door.id}:offset`, h); } }} min={0} max={1500} />
                <Len label="Door opening, frame to frame" value={door.width} how={how(`door:${door.id}:width`)} example required onChange={(v, h) => { if (v !== null) { updDoor(door.id, { width: v }); mark(`door:${door.id}:width`, h); } }} min={40} max={300} />
                <div className="row wrap" style={{ gap: 8, marginTop: 6 }}>
                  <Seg value={door.swingsIn} options={[[true, 'Opens into the room'], [false, 'Opens out']]} onChange={(v) => updDoor(door.id, { swingsIn: v })} />
                  <button type="button" className="btn small-btn" onClick={() => updDoor(door.id, { hinge: door.hinge === 'start' ? 'end' : 'start' })}>Flip hinge side</button>
                </div>
              </div>
            ))}
            <button className="btn" onClick={() => { const id = `door-${Date.now().toString(36)}`; set({ doors: [...d.doors, { id, label: d.doors.length ? `Door ${d.doors.length + 1}` : 'Room door', wall: 0, offset: 10, width: 80, hinge: 'end', swingsIn: true }] }); setFocusWall(0); }}>+ Add a door</button>
          </section>

          <section className="panel">
            <h2>3 · Windows <span className="muted small">(optional)</span></h2>
            {d.windows.map((w, i) => (
              <div key={w.id} className="sub-card" onPointerDown={() => setFocusWall(w.wall)}>
                <div className="row between"><strong>Window {i + 1}</strong><button className="link small" onClick={() => set({ windows: d.windows.filter((x) => x.id !== w.id) })}>Remove</button></div>
                <Seg value={w.wall} options={WALLS.map((x, k) => [k as RoomWindow['wall'], x.replace(' wall', '')])} onChange={(v) => { updWin(w.id, { wall: v }); setFocusWall(v); }} />
                <Len label="From the blue corner to the window" value={w.offset} how={how(`win:${w.id}:offset`)} example required onChange={(v, h) => { if (v !== null) { updWin(w.id, { offset: v }); mark(`win:${w.id}:offset`, h); } }} min={0} max={1500} />
                <Len label="Window width" value={w.width} how={how(`win:${w.id}:width`)} example required onChange={(v, h) => { if (v !== null) { updWin(w.id, { width: v }); mark(`win:${w.id}:width`, h); } }} min={20} max={800} />
                <Len label="Sill height above the floor" value={w.sill} how={how(`win:${w.id}:sill`)} onChange={(v, h) => { updWin(w.id, { sill: v }); mark(`win:${w.id}:sill`, h); }} min={0} max={300} />
              </div>
            ))}
            <button className="btn" onClick={() => { const id = `win-${Date.now().toString(36)}`; set({ windows: [...d.windows, { id, wall: 2, offset: 50, width: 100, sill: null, bearing: null }] }); setFocusWall(2); }}>+ Add a window</button>
          </section>

          <section className="panel">
            <h2>4 · Furniture already there</h2>
            {d.fixed.map((f) => (
              <div key={f.id} className={`sub-card${sel === f.id ? ' selected' : ''}`} onPointerDown={() => { setSel(f.id); setFocusWall(null); }}>
                <div className="row between">
                  <input className="name-in" value={f.label} onChange={(e) => updFixed(f.id, { label: e.target.value })} aria-label="Name" />
                  <span className="row" style={{ gap: 10 }}>
                    <button className="link small" onClick={() => updFixed(f.id, { rot: (((f.rot + 90) % 360) as FixedItem['rot']) })}>Turn 90°</button>
                    <button className="link small" onClick={() => set({ fixed: d.fixed.filter((x) => x.id !== f.id) })}>Remove</button>
                  </span>
                </div>
                <Len label="Width (along its front)" value={f.l} how={how(`fixed:${f.id}:l`)} example required onChange={(v, h) => { if (v !== null) { updFixed(f.id, { l: v }); mark(`fixed:${f.id}:l`, h); } }} min={10} max={400} />
                <Len label="Depth (front to back)" value={f.w} how={how(`fixed:${f.id}:w`)} example required onChange={(v, h) => { if (v !== null) { updFixed(f.id, { w: v }); mark(`fixed:${f.id}:w`, h); } }} min={10} max={400} />
                <Len label="Height" value={f.h} how={how(`fixed:${f.id}:h`)} example required onChange={(v, h) => { if (v !== null) { updFixed(f.id, { h: v }); mark(`fixed:${f.id}:h`, h); } }} min={5} max={400} />
                {f.kind === 'wardrobe' && (
                  <Seg value={!!f.frontDoors} options={[[true, 'Swing doors'], [false, 'Sliding doors']]} onChange={(v) => updFixed(f.id, { frontDoors: v ? { count: 2, width: f.l / 2 } : undefined })} />
                )}
              </div>
            ))}
            <div className="row wrap" style={{ gap: 8 }}>{KINDS.map((k) => <button key={k.kind} className="btn" disabled={!room} onClick={() => addFixed(k)}>+ {k.label}</button>)}</div>
          </section>

          <details className="panel more" open={toFacing || undefined}>
            <summary>More<span className="more-sub">Floor, direction, a place to pray</span></summary>
            <h3>Floor and lift</h3>
            <div className="field len">
              <label><span className="lbl">Floor (0 = ground)</span>
                <span className="inrow"><input inputMode="numeric" value={d.floor ?? ''} onChange={(e) => { const n = parseInt(e.target.value, 10); set({ floor: Number.isFinite(n) && n >= 0 && n < 100 ? n : null }); }} /></span>
              </label>
            </div>
            <Seg value={d.hasLift} options={[[true, 'Lift'], [false, 'No lift']]} onChange={(v) => set({ hasLift: v })} />
            <h3 id="facing">Which way the room faces</h3>
            <DirectionPicker heading={d.prayer ? d.prayer.heading : d.heading ?? null}
              onChange={(h, hw) => { setNote(''); setD((x) => ({ ...x, heading: h, headingMadeUp: undefined, ...(x.prayer ? { prayer: { ...x.prayer, heading: h, headingHow: hw } } : {}) })); }} />
            {d.headingMadeUp && <p className="small muted">Made up for our sample plan, as the example rooms' directions are. Set your own room's here.</p>}
            <h3>A place to pray</h3>
            {d.prayer ? (
              <PrayerPlace p={d.prayer} update={(f) => { setNote(''); setD((x) => (x.prayer ? { ...x, prayer: f(x.prayer) } : x)); }} how={how} mark={mark}
                onRemove={() => { const { matW: _w, matL: _l, ...rest } = d.measured ?? {}; set({ prayer: undefined, measured: rest, heading: d.prayer?.heading ?? d.heading ?? null }); }} />
            ) : (
              <button className="btn" disabled={!room} onClick={() => set({ prayer: { ...newPrayer(), heading: d.heading ?? null, headingHow: d.heading != null && !d.headingMadeUp ? 'typed' : null } })}>+ Add a place to pray</button>
            )}
          </details>

          <section className="panel">
            <button className="btn primary large save-btn" disabled={!room} onClick={save}>Save room</button>
            <div className="row wrap" style={{ gap: 16, marginTop: 10 }}>
              <button className="link small" disabled={!room} onClick={share}>Send to another device</button>
              {saved && <button className="link small" onClick={() => { if (confirm(`Delete ${saved.name} from this device?`)) { deleteRoom(saved.id); window.location.hash = '#/'; } }}>Delete room</button>}
            </div>
            {shared && <div className="small" style={{ marginTop: 8, wordBreak: 'break-all' }}>{shared}</div>}
          </section>
        </div>
      </div>
    </div>
  );
}

export function SharedRoom({ code }: { code: string }) {
  const saveRoom = useApp((s) => s.saveRoom), selectRoom = useApp((s) => s.selectRoom), rooms = useApp((s) => s.rooms);
  const room = useMemo(() => decodeRoom(code), [code]);
  // A room sent from another device is added beside yours. When you already have it (the same room sent
  // again, perhaps changed on either device since), you choose: keep both, or replace your copy.
  const copy = room ? rooms.find((r) => r.id === room.id) ?? null : null;
  // Compared as the link would carry each (the same checks and defaults), not by key order.
  const canon = (r: Room) => { const d = decodeRoom(encodeRoom(r)); return d ? encodeRoom(d) : ''; };
  const same = !!room && !!copy && canon(copy) === canon(room);
  const go = () => { window.location.hash = '#/muat'; };
  const add = () => {
    if (!room) return;
    const id = copy ? newRoomId(rooms) : room.id;
    const name = room.name === 'Your room' ? nextRoomName(rooms) : copy && copy.name === room.name ? `${room.name} (sent)` : room.name;
    saveRoom({ ...room, id, name });
    go();
  };
  const replace = () => { if (room && copy) { saveRoom({ ...room, name: room.name === 'Your room' ? copy.name : room.name }); go(); } };
  const open = () => { if (copy) selectRoom(copy.id); go(); };
  if (!room) return <CenteredPage><h1>This room link is broken</h1><p className="muted">Send it again from the device the room was made on.</p><a className="btn" href="#/">Back</a></CenteredPage>;
  return (
    <CenteredPage>
        <h1>A room was sent to you</h1>
        <div style={{ maxWidth: 420, margin: '12px auto' }}><PlanSvg room={room} item={null} result={null} width={420} /></div>
        {roomFacts(room).map((f) => <div key={f} className="small">{f}</div>)}
        {copy && <p className="small" style={{ marginTop: 12 }}>{same ? `You already have this room, as “${copy.name}”.` : `You already have this room as “${copy.name}”, and it differs from the one sent. Replacing it can't be undone.`}</p>}
        <div className="row" style={{ gap: 8, justifyContent: 'center', marginTop: 16, flexWrap: 'wrap' }}>
          {same ? <button className="btn primary large" onClick={open}>Open “{copy!.name}”</button> : <button className="btn primary large" onClick={add}>{copy ? 'Add as a new room' : 'Add this room'}</button>}
          {copy && !same && <button className="btn large" onClick={replace}>Replace “{copy.name}”</button>}
          <a className="btn large" href="#/">Not now</a>
        </div>
    </CenteredPage>
  );
}
