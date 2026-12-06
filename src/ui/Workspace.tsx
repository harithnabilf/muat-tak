import { PaletteCheck } from './PaletteCheck';
import { ChildCheck } from './HouseholdCheck';
import { FengShuiCard, LayerBar, QiblaCard, SunCard, WheelchairCard } from './Layers';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type * as THREE from 'three';
import { QuickLookButton } from '../ar/QuickLookButton';
import { computeCost } from '../berbaloi/cost';
import type { Listing, Room } from '../data/types';
import { itemOf } from '../muat/item';
import { fengShuiFindings } from '../muat/fengShui';
import { wheelchairMarks, type Mark } from '../muat/layers';
import { compassMarks, qiblaMarks } from '../muat/direction';
import { hotPieces, sunMarks, sunOn, sunOver } from '../muat/sun';
import { turnOnFloor } from '../muat/place';
import { evaluateRoom, faceIntoRoom, findBestSpot, type Placed } from '../muat/roomChecks';
import { NEW_ITEM, RoomScene } from '../three/RoomScene';
import { activeRoom, roomKey, useApp, usePositions, useThresholds, withMoves, type Pos } from '../store';
import { EXAMPLE_ROOM } from '../data/fixtures';
import type { Options, VerdictState } from '../verdict';
import { StateBadge, fmtRM } from './bits';
import { CostCard, ListingCard, MuatList } from './Panels';

/** Where a listing was placed in the room being looked at, read when it is needed (not on every render). */
const savedPos = (id: string) => { const s = useApp.getState(); return s.positions[roomKey(s)]?.[id]; };

/** Everything the verdicts need for one listing, computed deterministically. */
export function useVerdicts(listing: Listing | undefined, room: Room, opt: Options) {
  const positions = usePositions();
  const zone = useApp((s) => s.ikeaZone), asm = useApp((s) => s.includeAssembly);
  const thresholds = useThresholds();
  const base = useMemo(() => (listing ? itemOf(listing) : null), [listing]);
  const saved: Pos | undefined = listing ? positions?.[listing.id] : undefined;
  // The best-spot search tries ~100 spots (a third of a second, more on a phone): only run it when the
  // item has no spot of its own, or every step of dragging the room's furniture would wait for it.
  const needAuto = !saved;
  const auto = useMemo(() => (base && needAuto ? findBestSpot(room, base, 10, thresholds) : null), [room, base, needAuto, thresholds]);
  const placed: Placed | null = useMemo(() => (base ? (saved ? { ...base, ...saved } : auto ? auto.placed : { ...base, x: room.width / 2, y: room.depth / 2, rot: 0 }) : null), [base, saved, auto, room.width, room.depth]);
  const muat = useMemo(() => evaluateRoom(room, placed, opt.tolerance, thresholds), [room, placed, opt.tolerance, thresholds]);
  const muatState: VerdictState = base ? muat.state : 'unknown';
  const cost = listing ? computeCost(listing, { floor: room.floor, hasLift: room.hasLift }, { includeAssembly: asm, ikeaZone: zone }) : null;
  return { placed, base, muat, muatState, cost, thresholds };
}

function Tile({ word, gloss, state, text, badge, sub, active, onClick }: { word: string; gloss: string; state: VerdictState | null; text?: string; badge?: ReactNode; sub?: string; active: boolean; onClick: () => void }) {
  return (
    <button className="tile" aria-pressed={active} onClick={onClick}>
      <div className="word">{word} <span className="gloss">{gloss}</span></div>
      {badge ?? (state ? <StateBadge state={state} text={text} /> : <span className="small muted">Working…</span>)}
      {sub && <div className="tile-sub">{sub}</div>}
    </button>
  );
}

export function RoomBanner({ room }: { room: Room }) {
  if (!room.placeholder) return null;
  return (
    <div className="placeholder-banner">
      Example room. Pick a listing to see if it fits, or <a href="#/room">create your room</a>.
    </div>
  );
}

export function Workspace({ listing, room, opt }: { listing: Listing; room: Room; opt: Options }) {
  const view = useApp((s) => s.view), setView = useApp((s) => s.setView);
  const setPos = useApp((s) => s.setPos), moveFixed = useApp((s) => s.moveFixed);
  const v = useVerdicts(listing, room, opt);
  const mobility = useApp((s) => s.household.mobility), fengShui = useApp((s) => s.layers.fengShui), qibla = useApp((s) => s.layers.qibla);
  const sunOnLayer = useApp((s) => s.layers.sun);
  // Today's sun: sunOver keeps its last answer while the walls, windows and direction stay the same, so
  // dragging the new item or the room's furniture doesn't work it out again.
  const [today] = useState(() => new Date());
  const sun = useMemo(() => (sunOnLayer ? sunOver(room, today) : null), [sunOnLayer, room, today]);
  const hot = useMemo(() => (sun ? hotPieces(room, sun, v.placed) : []), [sun, room, v.placed]);
  // Feng Shui reads the item's true-size box, so it applies whether or not the listing has a Hi3D model.
  const findings = useMemo(() => {
    if (!fengShui) return [];
    const p = v.placed;
    const beds = [...room.fixed.filter((f) => f.kind === 'bed'), ...(listing.kind === 'bed' && p && p.h >= 35 ? [p] : [])];
    const desks = [...room.fixed.filter((f) => f.kind === 'desk'), ...(listing.kind === 'desk' && p ? [p] : [])];
    return fengShuiFindings(room, beds, desks);
  }, [fengShui, room, v.placed, listing.kind]);
  const marks = useMemo<Mark[]>(() => [
    ...(mobility ? wheelchairMarks(room, v.muat) : []),
    ...findings.flatMap((f) => f.marks),
    ...(sun ? sunMarks(room, sun) : []),
    ...(qibla || sunOnLayer ? compassMarks(room) : []),
    ...(qibla ? qiblaMarks(room, v.muat, v.placed) : []),
  ], [mobility, room, v.muat, v.placed, findings, qibla, sun, sunOnLayer]);
  // Out of the afternoon sun: the best spot, with every bit of sun on the item counted against it.
  const cool = sun && v.placed && v.base && sunOn(sun, v.placed) > 0 ? () => {
    const b = findBestSpot(room, v.base!, 10, v.thresholds, (p) => 200 * sunOn(sun, p));
    if (b) setPos(listing.id, { x: b.placed.x, y: b.placed.y, rot: b.placed.rot });
  } : undefined;
  const [proportions, setProportions] = useState<{ l: number; w: number; h: number } | null>(null);
  const itemRef = useRef<THREE.Group>(null);
  // The piece selected in 3D: the new item or furniture already in the room.
  const [picked, setPicked] = useState<string | null>(null);
  const fixedSel = room.fixed.find((f) => f.id === picked) ?? null;
  const selected = picked === NEW_ITEM && v.placed ? NEW_ITEM : fixedSel ? fixedSel.id : null;
  useEffect(() => setPicked(null), [listing.id]);

  // Moving the room's furniture must not move the new item: if it sits on the automatic best spot,
  // pin it there first (that spot is worked out from the room and would change as the room does).
  const pin = () => {
    if (v.placed && !savedPos(listing.id)) setPos(listing.id, { x: v.placed.x, y: v.placed.y, rot: v.placed.rot });
  };
  const onMoveFixed = (id: string, x: number, y: number) => {
    const f = room.fixed.find((g) => g.id === id);
    if (!f) return;
    pin();
    moveFixed(id, { x, y, rot: f.rot });
  };
  /** Let go of a dragged piece: one pushed front-first against a wall turns round to face the room
   *  (beds stay as they are). Read from the store: the room passed in may be a render behind the drop. */
  const onDrop = (id: string) => {
    const s = useApp.getState();
    const r = activeRoom(s) ?? withMoves(EXAMPLE_ROOM, s.exampleMoves);
    if (id === NEW_ITEM) {
      const p = savedPos(listing.id);
      if (!p || !v.base || v.base.bothSides) return;
      const rot = faceIntoRoom(r, { ...v.base, ...p, kind: listing.kind });
      if (rot !== p.rot) setPos(listing.id, { ...p, rot });
    } else {
      const f = r.fixed.find((g) => g.id === id);
      const rot = f ? faceIntoRoom(r, f) : null;
      if (f && rot !== null && rot !== f.rot) moveFixed(id, { x: f.x, y: f.y, rot });
    }
  };
  /** Turn the selected piece (the new item when nothing is selected) 90°, kept inside the walls. */
  const turn = () => {
    if (fixedSel) { pin(); moveFixed(fixedSel.id, turnOnFloor(room, fixedSel)); }
    else if (v.placed) setPos(listing.id, turnOnFloor(room, v.placed));
  };
  const turnRef = useRef(turn);
  turnRef.current = turn;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[aria-modal="true"]')) return; // a sheet is open over the room
      if (e.key === 'Escape') setPicked(null);
      else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); turnRef.current(); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const costText = v.cost ? (v.cost.isSubtotal ? 'So far: some fees unknown' : 'Delivered to your floor') : undefined;
  const costSub = v.cost ? `${fmtRM(v.cost.known)}${v.cost.isSubtotal ? ' +' : ''}` : undefined;
  const mismatch = proportions && (Math.abs(proportions.l - 1) > 0.12 || Math.abs(proportions.w - 1) > 0.12 || Math.abs(proportions.h - 1) > 0.12);

  return (
    // 12-column grid: stage and panel stacked on phones and tablets, 7 + 5 on laptops, 8 + 4 from 1200 px.
    <div className="main grid-row g-0">
      <div className="stage col-12 col-lg-7 col-xl-8">
        {v.placed ? (
          <>
            <RoomBanner room={room} />
            <RoomScene room={room} item={v.placed} itemKind={listing.kind} itemColour={listing.colour} itemGlb={listing.model?.glb} result={v.muat}
              onMove={(x, y) => setPos(listing.id, { x, y, rot: v.placed!.rot })} onMoveFixed={onMoveFixed} onDrop={onDrop} selected={selected} onSelect={setPicked}
              onProportions={setProportions} itemRef={itemRef} marks={marks} />
            <LayerBar />
            <div className="stage-bar">
              <button className="btn" onClick={turn} aria-label={`Turn the ${(fixedSel?.label ?? v.placed?.label ?? 'item').toLowerCase()} 90 degrees`} title="Turn the selected piece 90° (R)">Turn 90°</button>
              <button className="btn primary" onClick={() => { const b = v.base && findBestSpot(room, v.base, 10, v.thresholds); if (b) setPos(listing.id, { x: b.placed.x, y: b.placed.y, rot: b.placed.rot }); }}>Find best spot</button>
              {v.placed && <QuickLookButton target={itemRef} version={`${listing.id}:${v.placed.l}x${v.placed.w}x${v.placed.h}:${listing.colour ?? ''}:${listing.model?.glb ?? ''}`} />}
            </div>
          </>
        ) : (
          <div style={{ display: 'grid', placeItems: 'center', height: '100%' }} className="muted">This listing doesn't give the assembled width and depth, so room fit is unknown.</div>
        )}
      </div>
      <aside className="side col-12 col-lg-5 col-xl-4">
        <ListingCard l={listing} />
        <div className="tiles two" role="group" aria-label="Verdicts">
          <Tile word="Muat" gloss="fits" state={v.muatState} active={view === 'muat'} onClick={() => setView('muat')} />
          <Tile word="Berbaloi" gloss="worth it" state={null} badge={v.cost ? <><div className="tile-sub">{costSub}</div><div className="tile-note">{costText}</div></> : undefined} active={view === 'berbaloi'} onClick={() => setView('berbaloi')} />
        </div>
        {view === 'muat' && (
          <>
            <section className="panel verdict">
              <h2 className={`sec-h ${v.muatState}`}><strong>Muat.</strong> {v.muat.headline}</h2>
              {v.muat.reasons.length > 0 && <div className="reasons">{v.muat.reasons.map((r) => <p key={r}>{r}</p>)}</div>}
              <MuatList r={v.muat} thresholds={v.thresholds} />
              {mismatch && proportions && <p className="small warn">The 3D model's shape doesn't match the listed size. Check you picked the right variant.</p>}
            </section>
            {mobility && <WheelchairCard room={room} result={v.muat} />}
            {fengShui && <FengShuiCard findings={findings} />}
            {sunOnLayer && <SunCard room={room} sun={sun} hot={hot} day={today} onCool={cool} />}
            {qibla && <QiblaCard room={room} result={v.muat} placed={v.placed} />}
            <details className="panel more">
              <summary>More checks<span className="more-sub">Colour match · young children</span></summary>
              {v.placed && <PaletteCheck key={room.id} room={room} listing={listing} />}
              <ChildCheck listing={listing} placed={Boolean(v.placed)} />
            </details>
            <p className="footnote">Drag any piece in the room to move it.</p>
          </>
        )}
        {view === 'berbaloi' && v.cost && <CostCard c={v.cost} listing={listing} />}
      </aside>
    </div>
  );
}
