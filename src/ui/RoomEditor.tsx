// "Create your room": the user's own room, measured with the phone camera (Android Chrome), with Apple's
// Measure app (iPhone, typed in here), from a photo with an A4 sheet as the ruler (any phone), or typed
// from a tape. Every length says how it was measured. The plan updates as you type, so a wrong wall or
// corner is visible at once. A share link moves the room to another device.
import { useMemo, useState } from 'react';
import { measureWithCamera, useArSupport } from '../ar/measure';
import type { FixedItem, HeadingHow, MeasuredHow, Room, RoomDoor, RoomPrayer, RoomWindow } from '../data/types';
import { mayHaveCompass, readCompass } from '../ar/compass';
import { compassWords, newPrayer, norm360, PLACES, qiblaBearing, qiblaInRoom } from '../muat/prayer';
import { PhotoMeasure } from '../photo/PhotoMeasure';
import { PlanImport } from '../plan/PlanImport';
import type { ConfirmedPlan } from '../plan/PlanConfirm';
import { evaluateRoom, findBestSpot, footprint } from '../muat/roomChecks';
import { useApp } from '../store';
import { PlanSvg, wallStart } from './PlanSvg';
import { decodeRoom, encodeRoom, exampleKeys, measuredSummary, roomFacts } from '../data/roomShare';

export { roomFacts };

// ---------- the draft: a room whose two wall lengths may not be measured yet ----------
type Draft = Omit<Room, 'width' | 'depth'> & { width: number | null; depth: number | null };

const blank = (): Draft => ({
  id: 'my-room', name: 'Your room', source: '', placeholder: false,
  width: null, depth: null, ceiling: null, floor: null, hasLift: null, measured: {},
  doors: [], windows: [], fixed: [], schema: 2,
});

/** A room saved before example sizes were tracked: every length in it was typed, so say so. */
function upgrade(r: Room): Draft {
  if (r.schema === 2) return { ...r };
  const measured: Record<string, MeasuredHow> = { ...(r.measured ?? {}) };
  for (const k of exampleKeys(r)) measured[k] ??= 'typed';
  return { ...r, measured, schema: 2 };
}

const WALLS = ['Door wall', 'Right wall', 'Far wall', 'Left wall'];
const wallLen = (d: { width: number | null; depth: number | null }, w: number) => (w % 2 === 0 ? d.width : d.depth) ?? 0;

/** iPhone, or an iPad (which says it is a Mac but has a touch screen). */
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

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

const HOW_LABEL: Record<MeasuredHow, [string, string, string]> = {
  camera: ['camera', 'measured', 'Measured with the phone camera'],
  'measure-app': ['Measure app', 'app', "Measured with Apple's Measure app and typed in"],
  photo: ['photo', 'stated', 'Measured from a photo with an A4 sheet: approximate, check tight spots with a tape'],
  plan: ['plan', 'stated', 'From a floor plan: plan sizes are nominal (often to the middle of the walls), check tight spots with a tape'],
  typed: ['typed', 'stated', 'Typed in by you'],
};
const EXAMPLE_LABEL: [string, string, string] = ['example', 'placeholder', 'Our typical size, not measured. Replace it with what you measure.'];

// ---------- a length field with optional camera and photo buttons ----------
function Len({ label, value, onChange, how, ar, prompt, hint, photo, typedAs = 'typed', example, required, min = 1, max = 2000 }: {
  label: string; value: number | null; onChange: (v: number | null, how: MeasuredHow) => void;
  how?: MeasuredHow; ar: boolean | null; prompt?: string; hint?: string;
  /** Where to tape the A4 sheet for this length (it must lie on that surface); no photo button without it. */
  photo?: string;
  /** What a typed value counts as: 'measure-app' when the user said they are reading Apple's Measure app. */
  typedAs?: MeasuredHow;
  /** The value starts at our example size: with no `how`, it is shown as "example", not "typed". */
  example?: boolean;
  /** Can't be emptied (a door always has a width): clearing it keeps the value and asks for one. */
  required?: boolean;
  min?: number; max?: number;
}) {
  const [text, setText] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [photoOpen, setPhotoOpen] = useState(false);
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
    onChange(n, typedAs);
  };
  const camera = async () => {
    setErr('');
    try {
      const cm = await measureWithCamera(prompt ?? `Measure: ${label.toLowerCase()}`);
      if (cm !== null) {
        if (cm < min || cm > max) setErr(`The camera read ${Math.round(cm)} cm, outside ${min}–${max} cm. Try again.`);
        else onChange(cm, 'camera');
      }
    } catch (e) {
      setErr(`Couldn't start the camera: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  return (
    <div className="field len">
      <label>
        <span className="lbl">{label}</span>
        <span className="inrow">
          <input inputMode="decimal" value={shown} aria-label={`${label}, in cm`} onFocus={() => setErr('')} onChange={(e) => setText(e.target.value)} onBlur={(e) => commit(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && commit((e.target as HTMLInputElement).value)} />
          <span className="unit">cm</span>
          {value !== null && (() => {
            const [t, cls, tip] = how ? HOW_LABEL[how] : example ? EXAMPLE_LABEL : HOW_LABEL.typed;
            return <span className={`src ${cls}`} title={tip}>{t}</span>;
          })()}
        </span>
      </label>
      {(ar || photo) && (
        <span className="row wrap" style={{ gap: 6 }}>
          {ar && <button type="button" className="btn cam" onClick={camera}>Measure with camera</button>}
          {photo && <button type="button" className="btn cam" onClick={() => { setErr(''); setPhotoOpen(true); }}>Measure from a photo</button>}
        </span>
      )}
      {hint && <div className="small muted">{hint}</div>}
      {err && <div className="small" style={{ color: 'var(--no)' }}>{err}</div>}
      {photoOpen && photo && (
        <PhotoMeasure title={label} where={photo} min={min} max={max} onClose={() => setPhotoOpen(false)}
          onUse={(cm) => { setPhotoOpen(false); setText(null); onChange(cm, 'photo'); }} />
      )}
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

/** "40° to the right of straight ahead", as seen with your back to the door wall, facing the far wall. */
function fromDoorWall(a: number): string {
  const r = Math.round(a);
  if (r === 0 || r === 360) return 'straight ahead';
  if (r === 180) return 'straight behind you';
  return r < 180 ? `${r}° to the right of straight ahead` : `${360 - r}° to the left of straight ahead`;
}

/** Where you stand to take the room's direction: wall 0, the bottom of the plan, wherever the door is. */
const STAND = 'Stand with your back to the door wall (the bottom of the plan), facing straight across to the far wall';

function PrayerPlace({ p, update, onRemove, how, mark, ar, typedAs }: {
  /** Changes the place to pray as it is when the change lands (a location or compass reading arrives late),
   * and not at all once it has been removed. */
  p: RoomPrayer; update: (f: (p: RoomPrayer) => RoomPrayer) => void; onRemove: () => void;
  how: (k: string) => MeasuredHow | undefined; mark: (k: string, h: MeasuredHow) => void; ar: boolean | null; typedAs: MeasuredHow;
}) {
  const [mode, setMode] = useState<HeadingHow>(() => p.headingHow ?? (mayHaveCompass() ? 'compass' : 'typed'));
  const [busy, setBusy] = useState<'' | 'compass' | 'location'>('');
  const [err, setErr] = useState('');
  const [typed, setTyped] = useState<string | null>(null);
  const ang = qiblaInRoom(p);
  const setQibla = (b: number, from: string) => update((q) => {
    const qibla = round1(norm360(b)), was = qiblaInRoom(q);
    // A direction matched to a sign in the room stays where the sign points; a compass heading stays the room's.
    const heading = q.headingHow === 'sign' && was !== null ? round1(norm360(qibla - was)) : q.heading;
    return { ...q, qibla, qiblaFrom: from, heading };
  });
  const locate = () => {
    setErr('');
    if (!navigator.geolocation) { setErr("This browser can't share your location. Pick the nearest city."); return; }
    setBusy('location');
    navigator.geolocation.getCurrentPosition(
      (pos) => { setBusy(''); setQibla(qiblaBearing(pos.coords.latitude, pos.coords.longitude), 'your location'); },
      () => { setBusy(''); setErr("Couldn't get your location. Pick the nearest city instead."); },
      { timeout: 10000, maximumAge: 600000 },
    );
  };
  const compass = async () => {
    setErr(''); setBusy('compass');
    try { const h = await readCompass(); update((q) => ({ ...q, heading: h, headingHow: 'compass' })); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(''); }
  };
  const commitTyped = (t: string) => {
    setTyped(null);
    const v = t.trim().replace(',', '.');
    if (v === '') return;
    const n = /^\d+(\.\d+)?$/.test(v) ? Number(v) : NaN;
    if (!Number.isFinite(n) || n < 0 || n >= 360) { setErr('Enter the compass reading, 0–359°.'); return; }
    setErr('');
    update((q) => ({ ...q, heading: round1(n) % 360, headingHow: 'typed' }));
  };
  const place = PLACES.some((x) => x.name === p.qiblaFrom) ? p.qiblaFrom : 'here';
  return (
    <>
      <div className="small muted" style={{ marginBottom: 8 }}>For Muslims who pray in this room. The plan keeps a clear spot for your prayer mat facing the qibla, and the checks say if new furniture would take it. <button className="link small" onClick={onRemove}>Remove</button></div>

      <div className="field len">
        <label><span className="lbl">Where the room is (for the qibla bearing)</span>
          <span className="inrow">
            <select value={place} onChange={(e) => { const x = PLACES.find((q) => q.name === e.target.value); if (x) setQibla(qiblaBearing(x.lat, x.lon), x.name); }}>
              {PLACES.map((x) => <option key={x.name} value={x.name}>{x.name}</option>)}
              {place === 'here' && <option value="here">Your location</option>}
            </select>
            <button type="button" className="btn small-btn" disabled={busy === 'location'} onClick={locate}>{busy === 'location' ? 'Finding…' : 'Use my location'}</button>
          </span>
        </label>
        <div className="small muted">Qibla bearing {p.qibla}° ({compassWords(p.qibla)}) from {p.qiblaFrom === 'your location' ? 'your location' : p.qiblaFrom}, on the great circle to the Kaaba. Your location is used on this device to work it out and isn't kept.</div>
      </div>

      <div className="small muted" style={{ margin: '10px 0 4px' }}>Which way the room faces</div>
      <Seg value={mode} options={[['compass', 'Phone compass'], ['typed', 'Compass app'], ['sign', 'Qibla sign']]} onChange={(m) => { setErr(''); setMode(m); }} />
      {mode === 'compass' && (
        <div className="small" style={{ marginTop: 6 }}>
          {STAND}. Hold the phone flat, screen up, its top pointing at the far wall, away from metal and electronics. Then:
          <div className="row wrap" style={{ gap: 8, marginTop: 6 }}>
            <button type="button" className="btn cam" disabled={busy === 'compass'} onClick={compass}>{busy === 'compass' ? 'Hold still…' : 'Read the compass'}</button>
            {p.headingHow === 'compass' && p.heading !== null && <span className="muted">Read {Math.round(p.heading) % 360}° ({compassWords(p.heading)})</span>}
          </div>
        </div>
      )}
      {mode === 'typed' && (
        <div className="field len">
          <label><span className="lbl">{STAND}. The compass reads</span>
            <span className="inrow">
              <input inputMode="decimal" aria-label="Compass reading facing the far wall, in degrees" value={typed ?? (p.headingHow === 'typed' && p.heading !== null ? String(p.heading) : '')}
                onChange={(e) => setTyped(e.target.value)} onBlur={(e) => commitTyped(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && commitTyped((e.target as HTMLInputElement).value)} />
              <span className="unit">°</span>
            </span>
          </label>
          <div className="small muted">From the Compass app on iPhone or the compass in Google Maps, held flat and pointing at the far wall.</div>
        </div>
      )}
      {mode === 'sign' && (
        <div className="field len">
          <label><span className="lbl">Many hotel rooms, hostels and surau mark the qibla with an arrow on the ceiling. Turn the arrow on the plan (door wall at the bottom) to point the same way.</span>
            <input type="range" min={0} max={359} step={1} value={ang === null ? 0 : Math.round(ang)} aria-label="Qibla direction in the room, degrees clockwise from facing the far wall" style={{ width: '100%' }}
              onChange={(e) => { const a = Number(e.target.value); update((q) => ({ ...q, heading: round1(norm360(q.qibla - a)), headingHow: 'sign' })); }} />
          </label>
        </div>
      )}
      {err && <div className="small" style={{ color: 'var(--no)', marginTop: 6 }}>{err}</div>}
      <div className="small" style={{ marginTop: 8, fontWeight: 600 }}>{ang === null ? 'The qibla direction is not set yet.' : `Facing the far wall, the qibla is ${fromDoorWall(ang)}.`}</div>

      <Len label="Prayer mat width" value={p.mat.w} how={how('matW')} ar={ar} typedAs={typedAs} example required min={40} max={200}
        onChange={(v, h) => { if (v !== null) { update((q) => ({ ...q, mat: { ...q.mat, w: v } })); mark('matW', h); } }} />
      <Len label="Prayer mat length" value={p.mat.l} how={how('matL')} ar={ar} typedAs={typedAs} example required min={60} max={300} hint="70 × 120 cm is our typical sejadah, not a standard. Use your own mat's size."
        onChange={(v, h) => { if (v !== null) { update((q) => ({ ...q, mat: { ...q.mat, l: v } })); mark('matL', h); } }} />
      <div className="small muted">Phone compasses are easily thrown off by metal, wiring and electronics (the Federal Territories Mufti's office says the same of qibla apps). They also point to magnetic north while the bearing above is from true north: in Kuala Lumpur the two differ by less than a tenth of a degree (World Magnetic Model 2025), but far from Malaysia it can be several degrees. Check the arrow against a qibla sign, a nearby surau or a compass used away from metal. The app only finds floor space facing the direction you set; it doesn't rule on the qibla.</div>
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
  const saved = useApp((s) => s.room), setRoom = useApp((s) => s.setRoom);
  const [d, setD] = useState<Draft>(() => (saved ? upgrade(saved) : blank()));
  const [sel, setSel] = useState<string | null>(null);
  const [focusWall, setFocusWall] = useState<number | null>(null);
  const [shared, setShared] = useState('');
  // "#/room?plan" (the welcome page's "Start from a floor plan") opens the plan sheet at once.
  const [planOpen, setPlanOpen] = useState(() => window.location.hash.includes('?plan'));
  const closePlan = () => { setPlanOpen(false); if (window.location.hash.includes('?plan')) history.replaceState(null, '', '#/room'); };
  const [note, setNote] = useState('');
  const ar = useArSupport();
  const ios = isIOS();
  // On iPhone the user says whether typed lengths come from Apple's Measure app or a tape. Until they
  // say, typed lengths are just "typed". Changing the answer relabels the lengths already typed.
  const [typedFrom, setTypedFromState] = useState<'measure-app' | 'typed' | null>(() => {
    const v = Object.values(saved?.measured ?? {});
    return v.includes('measure-app') ? 'measure-app' : null;
  });
  const typedAs: MeasuredHow = typedFrom ?? 'typed';
  const setTypedFrom = (t: 'measure-app' | 'typed') => {
    setTypedFromState(t);
    setD((x) => ({ ...x, measured: Object.fromEntries(Object.entries(x.measured ?? {}).map(([k, v]) => [k, v === 'typed' || v === 'measure-app' ? t : v])) }));
  };

  const set = (patch: Partial<Draft>) => { setNote(''); setD((x) => ({ ...x, ...patch })); };
  const mark = (key: string, how: MeasuredHow) => setD((x) => ({ ...x, measured: { ...(x.measured ?? {}), [key]: how } }));
  const how = (key: string) => d.measured?.[key];
  const room = toRoom(d);
  // Door swings only: walkways are judged once an item is placed, not while drawing the room.
  const preview = useMemo(() => (room ? { ...evaluateRoom(room, null), walkways: [] } : null), [room]);
  const issues = useMemo(() => {
    const out: string[] = [];
    if (!d.width || !d.depth) out.push('Measure the two wall lengths first.');
    for (const door of d.doors) if (door.offset + door.width > wallLen(d, door.wall) + 0.5) out.push(`${door.label} runs past the end of the ${WALLS[door.wall].toLowerCase()}.`);
    for (const w of d.windows) if (w.offset + w.width > wallLen(d, w.wall) + 0.5) out.push(`A window runs past the end of the ${WALLS[w.wall].toLowerCase()}.`);
    if (room) for (const f of room.fixed) { const r = footprint(f); if (r.x0 < -0.5 || r.y0 < -0.5 || r.x1 > room.width + 0.5 || r.y1 > room.depth + 0.5) out.push(`The ${f.label.toLowerCase()} sticks out of the room. Drag it inside or check its size.`); }
    if (d.width && d.depth && !d.doors.length) out.push('Add the room door: without it, walkways cannot be checked.');
    const ex = exampleKeys(d).filter((k) => !d.measured?.[k]).length;
    if (d.prayer && d.prayer.heading === null) out.push('Set which way the qibla is (6 · A place to pray) to keep a clear spot facing it.');
    if (ex) out.push(`${ex} size${ex > 1 ? 's are' : ' is'} still our example (marked “example”). Measure ${ex > 1 ? 'them' : 'it'}: until then the checks use typical sizes.`);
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
  const importPlan = ({ room: made, measured: marks }: ConfirmedPlan) => {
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
    setD((x) => ({ ...x, width: made.width, depth: made.depth, doors: made.doors, windows: made.windows, fixed, measured, schema: 2 }));
    closePlan();
    setFocusWall(null);
    const n = (k: number, one: string) => `${k} ${one}${k > 1 ? 's' : ''}`;
    setNote(`Room filled in from the plan: ${Math.round(made.width)} × ${Math.round(made.depth)} cm, ${n(made.doors.length, 'door')}${made.windows.length ? `, ${n(made.windows.length, 'window')}` : ''}${brings ? `, ${made.fixed.length} piece${made.fixed.length > 1 ? 's' : ''} of furniture` : ''}.${moved ? ` ${moved} piece${moved > 1 ? 's' : ''} of furniture didn't fit where ${moved > 1 ? 'they were' : 'it was'} and moved: check ${moved > 1 ? 'them' : 'it'} on the plan.` : ''} A plan shows no heights: add the ceiling${made.windows.length ? ', the window sills' : ''}${brings ? ' and each piece\'s height' : ''} when you can measure them.`);
  };

  const save = () => { if (room) { setRoom(room); window.location.hash = '#/muat'; } };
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

  return (
    <div className="editor">
      <header className="topbar">
        <a className="btn" href="#/">← Back</a>
        <div className="center" style={{ fontWeight: 600 }}>Your room</div>
        <div className="right"><button className="btn primary" disabled={!room} onClick={save}>Save room</button></div>
      </header>
      <div className="editor-body">
        <div className="editor-plan">
          {room ? (
            <PlanSvg room={room} item={null} result={preview} width={400} selected={sel} onSelect={setSel} marker={marker}
              onMoveFixed={(id, x, y) => updFixed(id, { x, y })} />
          ) : (
            <div className="plan-empty">
              <div style={{ fontSize: 17, fontWeight: 600 }}>Your plan appears here</div>
              <div className="muted small">Start with the length of the wall the door is in, then the wall beside it.</div>
            </div>
          )}
          {room && <div className="small muted" style={{ textAlign: 'center' }}>The door wall is at the bottom. {marker ? 'Distances along a wall start at the blue corner.' : 'Drag furniture to where it stands.'}</div>}
          {issues.map((t) => <div key={t} className="small" style={{ color: 'var(--close)', textAlign: 'center' }}>{t}</div>)}
        </div>

        <div className="editor-steps">
          <button className="btn plan-btn" onClick={() => setPlanOpen(true)}>Start from a floor plan <span className="muted small">AI reads it, you check it</span></button>
          {note && <div className="panel small" role="status" style={{ background: 'var(--yes-bg)' }}>{note}</div>}
          {planOpen && <PlanImport onImport={importPlan} onClose={closePlan} />}
          <div className="panel how">
            {ar === null ? <div className="small muted">Checking whether this phone can measure with its camera…</div>
              : ar ? <div className="small"><strong>This phone can measure with its camera.</strong> Tap "Measure with camera", point at the floor, then tap where the length starts and where it ends. Phone measurements can be off by a few centimetres, so check a tight spot with a tape. Heights can be measured from a photo.</div>
              : ios ? (
                <div className="small">
                  <strong>On iPhone, measure with Apple's Measure app.</strong> It's built into iPhone and uses the camera the same way. Safari doesn't let a web page do this itself, so you read the length there and type it here.
                  <ol className="how-steps">
                    <li>Open <strong>Measure</strong> (swipe down on the Home Screen and search "Measure").</li>
                    <li>Move the iPhone slowly until it finds the floor or wall.</li>
                    <li>Aim the dot at where the length starts and tap <strong>+</strong>. Aim at where it ends and tap <strong>+</strong> again.</li>
                    <li>Type the length it shows into the field here.</li>
                  </ol>
                  <div className="row wrap" style={{ gap: 8, marginTop: 6 }}>
                    <span className="muted">I'm typing lengths from:</span>
                    <Seg value={typedFrom} options={[['measure-app', 'Measure app'], ['typed', 'A tape']]} onChange={setTypedFrom} />
                  </div>
                  <div style={{ marginTop: 6 }}>No Measure app, or a wall too long for it? Use <strong>Measure from a photo</strong>: tape an A4 sheet on the wall and take one photo.</div>
                </div>
              )
              : <div className="small"><strong>Type the measurements in, or measure from a photo.</strong> This browser cannot measure with the camera (that works in Chrome on Android phones with ARCore). Use a tape, or tap "Measure from a photo" and use a sheet of A4 paper on the wall as the ruler.</div>}
          </div>

          <section className="panel">
            <h2>1 · The walls</h2>
            <div className="small muted" style={{ marginBottom: 8 }}>Stand in the doorway, facing into the room. Measure along the floor, corner to corner.</div>
            <Len label="Door wall, corner to corner" value={d.width} how={how('width')} ar={ar} typedAs={typedAs} photo="the door wall, low down, about halfway along" prompt="Door wall: tap the floor in one corner, then in the other corner." onChange={(v, h) => { set({ width: v }); mark('width', h); }} min={100} max={1500} />
            <Len label="Side wall, corner to corner" value={d.depth} how={how('depth')} ar={ar} typedAs={typedAs} photo="the side wall, low down, about halfway along" prompt="Side wall: tap the floor at the corner by the door wall, then at the far corner." onChange={(v, h) => { set({ depth: v }); mark('depth', h); }} min={100} max={1500} />
            <Len label="Ceiling height" value={d.ceiling} how={how('ceiling')} ar={false} typedAs={typedAs} photo="any wall, about halfway up, so the photo shows the floor and the ceiling" hint={ar ? 'The camera only measures along the floor. Use a photo or a tape, or leave it empty.' : 'Optional. Leave it empty if you can’t measure it.'} onChange={(v, h) => { set({ ceiling: v }); mark('ceiling', h); }} min={180} max={600} />
          </section>

          <section className="panel">
            <h2>2 · Doors</h2>
            {d.doors.map((door) => (
              <div key={door.id} className="sub-card" onFocus={() => setFocusWall(door.wall)} onPointerDown={() => setFocusWall(door.wall)}>
                <div className="row between"><strong>{door.label}</strong><button className="link small" onClick={() => set({ doors: d.doors.filter((x) => x.id !== door.id) })}>Remove</button></div>
                <div className="small muted">Which wall</div>
                <Seg value={door.wall} options={WALLS.map((w, i) => [i as RoomDoor['wall'], w.replace(' wall', '')])} onChange={(w) => { updDoor(door.id, { wall: w }); setFocusWall(w); }} />
                <Len label="From the blue corner to the door opening" value={door.offset} how={how(`door:${door.id}:offset`)} ar={ar} typedAs={typedAs} photo={`the ${WALLS[door.wall].toLowerCase()}, between the corner and the door`} prompt="Tap the floor in the corner, then at the edge of the door opening." example required onChange={(v, h) => { if (v !== null) { updDoor(door.id, { offset: v }); mark(`door:${door.id}:offset`, h); } }} min={0} max={1500} />
                <Len label="Door opening, frame to frame" value={door.width} how={how(`door:${door.id}:width`)} ar={ar} typedAs={typedAs} photo={`the ${WALLS[door.wall].toLowerCase()}, beside the door`} prompt="Tap the floor at one side of the door frame, then at the other side." example required onChange={(v, h) => { if (v !== null) { updDoor(door.id, { width: v }); mark(`door:${door.id}:width`, h); } }} min={40} max={300} />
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
                <Len label="From the blue corner to the window" value={w.offset} how={how(`win:${w.id}:offset`)} ar={ar} typedAs={typedAs} photo={`the ${WALLS[w.wall].toLowerCase()}, between the corner and the window`} prompt="Tap the floor in the corner, then on the floor under the window's edge." example required onChange={(v, h) => { if (v !== null) { updWin(w.id, { offset: v }); mark(`win:${w.id}:offset`, h); } }} min={0} max={1500} />
                <Len label="Window width" value={w.width} how={how(`win:${w.id}:width`)} ar={ar} typedAs={typedAs} photo={`the ${WALLS[w.wall].toLowerCase()}, just below the window`} prompt="Tap the floor under one edge of the window, then under the other." example required onChange={(v, h) => { if (v !== null) { updWin(w.id, { width: v }); mark(`win:${w.id}:width`, h); } }} min={20} max={800} />
                <Len label="Sill height above the floor" value={w.sill} how={how(`win:${w.id}:sill`)} ar={false} typedAs={typedAs} photo={`the ${WALLS[w.wall].toLowerCase()}, just below the window`} onChange={(v, h) => { updWin(w.id, { sill: v }); mark(`win:${w.id}:sill`, h); }} min={0} max={300} />
              </div>
            ))}
            <button className="btn" onClick={() => { const id = `win-${Date.now().toString(36)}`; set({ windows: [...d.windows, { id, wall: 2, offset: 50, width: 100, sill: null, bearing: null }] }); setFocusWall(2); }}>+ Add a window</button>
          </section>

          <section className="panel">
            <h2>4 · Furniture already there</h2>
            <div className="small muted" style={{ marginBottom: 8 }}>Add each piece, enter its size, then drag it on the plan to where it stands.</div>
            {d.fixed.map((f) => (
              <div key={f.id} className={`sub-card${sel === f.id ? ' selected' : ''}`} onPointerDown={() => { setSel(f.id); setFocusWall(null); }}>
                <div className="row between">
                  <input className="name-in" value={f.label} onChange={(e) => updFixed(f.id, { label: e.target.value })} aria-label="Name" />
                  <span className="row" style={{ gap: 10 }}>
                    <button className="link small" onClick={() => updFixed(f.id, { rot: (((f.rot + 90) % 360) as FixedItem['rot']) })}>Turn 90°</button>
                    <button className="link small" onClick={() => set({ fixed: d.fixed.filter((x) => x.id !== f.id) })}>Remove</button>
                  </span>
                </div>
                <Len label="Width (along its front)" value={f.l} how={how(`fixed:${f.id}:l`)} ar={ar} typedAs={typedAs} prompt={`${f.label}: tap the floor at one end of its front, then at the other end.`} example required onChange={(v, h) => { if (v !== null) { updFixed(f.id, { l: v }); mark(`fixed:${f.id}:l`, h); } }} min={10} max={400} />
                <Len label="Depth (front to back)" value={f.w} how={how(`fixed:${f.id}:w`)} ar={ar} typedAs={typedAs} prompt={`${f.label}: tap the floor at its front, then at its back.`} example required onChange={(v, h) => { if (v !== null) { updFixed(f.id, { w: v }); mark(`fixed:${f.id}:w`, h); } }} min={10} max={400} />
                <Len label="Height" value={f.h} how={how(`fixed:${f.id}:h`)} ar={false} typedAs={typedAs} example required onChange={(v, h) => { if (v !== null) { updFixed(f.id, { h: v }); mark(`fixed:${f.id}:h`, h); } }} min={5} max={400} />
                {f.kind === 'wardrobe' && (
                  <Seg value={!!f.frontDoors} options={[[true, 'Swing doors'], [false, 'Sliding doors']]} onChange={(v) => updFixed(f.id, { frontDoors: v ? { count: 2, width: f.l / 2 } : undefined })} />
                )}
              </div>
            ))}
            <div className="row wrap" style={{ gap: 8 }}>{KINDS.map((k) => <button key={k.kind} className="btn" disabled={!room} onClick={() => addFixed(k)}>+ {k.label}</button>)}</div>
            {d.fixed.length > 0 && <div className="small muted" style={{ marginTop: 6 }}>New pieces start at our typical size. Replace it with what you measure.</div>}
          </section>

          <section className="panel">
            <h2>5 · Floor and lift</h2>
            <div className="small muted" style={{ marginBottom: 8 }}>Used for the delivery cost: carrying a big item upstairs often costs extra.</div>
            <div className="field len">
              <label><span className="lbl">Floor (0 = ground)</span>
                <span className="inrow"><input inputMode="numeric" value={d.floor ?? ''} onChange={(e) => { const n = parseInt(e.target.value, 10); set({ floor: Number.isFinite(n) && n >= 0 && n < 100 ? n : null }); }} /></span>
              </label>
            </div>
            <Seg value={d.hasLift} options={[[true, 'There is a lift'], [false, 'No lift']]} onChange={(v) => set({ hasLift: v })} />
          </section>

          <section className="panel">
            <h2>6 · A place to pray <span className="muted small">(optional)</span></h2>
            {d.prayer ? (
              <PrayerPlace p={d.prayer} update={(f) => { setNote(''); setD((x) => (x.prayer ? { ...x, prayer: f(x.prayer) } : x)); }} how={how} mark={mark} ar={ar} typedAs={typedAs}
                onRemove={() => { const { matW: _w, matL: _l, ...rest } = d.measured ?? {}; set({ prayer: undefined, measured: rest }); }} />
            ) : (
              <>
                <div className="small muted" style={{ marginBottom: 8 }}>For Muslims who pray in this room: find which way the qibla is with the phone's compass, and keep a clear spot for the prayer mat facing it.</div>
                <button className="btn" disabled={!room} onClick={() => set({ prayer: newPrayer() })}>+ Add a place to pray</button>
              </>
            )}
          </section>

          <section className="panel">
            <h2>Done</h2>
            <div className="row wrap" style={{ gap: 8 }}>
              <button className="btn primary" disabled={!room} onClick={save}>Save room</button>
              <button className="btn" disabled={!room} onClick={share}>Send to another device</button>
              {saved && <button className="btn" onClick={() => { if (confirm('Delete your room from this device?')) { setRoom(null); setD(blank()); } }}>Delete room</button>}
            </div>
            {shared && <div className="small" style={{ marginTop: 8, wordBreak: 'break-all' }}>{shared}</div>}
            <div className="small muted" style={{ marginTop: 8 }}>Your room stays on this device. The link carries the measurements, nothing else.</div>
          </section>
        </div>
      </div>
    </div>
  );
}

export function SharedRoom({ code }: { code: string }) {
  const setRoom = useApp((s) => s.setRoom), saved = useApp((s) => s.room);
  const room = useMemo(() => decodeRoom(code), [code]);
  if (!room) return <div className="welcome"><div className="welcome-card"><h1>This room link is broken</h1><p className="muted">Send it again from the phone that measured it.</p><a className="btn" href="#/">Back</a></div></div>;
  return (
    <div className="welcome">
      <div className="welcome-card">
        <h1>A room was sent to you</h1>
        <div style={{ maxWidth: 420, margin: '12px auto' }}><PlanSvg room={room} item={null} result={null} width={420} /></div>
        {roomFacts(room).map((f) => <div key={f} className="small">{f}</div>)}
        <div className="row" style={{ gap: 8, justifyContent: 'center', marginTop: 16 }}>
          <button className="btn primary large" onClick={() => { if (saved && !confirm('Replace the room saved on this device with this one?')) return; setRoom(room); window.location.hash = '#/muat'; }}>Use this room</button>
          <a className="btn large" href="#/">Not now</a>
        </div>
      </div>
    </div>
  );
}

export function Welcome() {
  return (
    <div className="welcome">
      <div className="welcome-card">
        <div className="eyebrow">Muat Tak?</div>
        <h1>Will it fit your room?</h1>
        <p className="lead">Measure your room once. Then see any furniture listing in it at its true size, with the delivery cost to your floor, before you pay.</p>
        <ol className="steps">
          <li><strong>Measure your room.</strong> With the phone camera on Android, the Measure app on iPhone, a photo with an A4 sheet as the ruler, or a tape. Or upload a floor plan: AI reads it, you check every measurement.</li>
          <li><strong>Pick a listing.</strong> Real IKEA and Lazada items, or add your own from a screenshot.</li>
          <li><strong>See it in your room.</strong> Walkways, door swings and the ceiling are checked in centimetres.</li>
        </ol>
        <div className="row wrap" style={{ gap: 10, justifyContent: 'center', marginTop: 20 }}>
          <a className="btn primary large" href="#/room">Create your room</a>
          <a className="btn large" href="#/room?plan">Start from a floor plan</a>
          <a className="btn large" href="#/example">Look around with an example room</a>
        </div>
        <div className="small muted" style={{ marginTop: 12 }}>The example room uses typical numbers, not measurements.</div>
      </div>
    </div>
  );
}

