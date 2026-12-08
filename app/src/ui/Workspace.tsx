import { ChildCard, childPieces } from './HouseholdCheck';
import { FengShuiCard, LayerBar, NAMES, QiblaCard, SunCard, WheelchairCard, type LayerId } from './Layers';
import { ArrangeButton, InRoomCard, KeepButton, RoomToast, useArrange } from './RoomTools';
import { childFindings, childToDo } from '../muat/children';
import type { ArrangePiece } from '../muat/arrange';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type * as THREE from 'three';
import { QuickLookButton } from '../ar/QuickLookButton';
import { computeCost } from '../berbaloi/cost';
import type { Listing, Room } from '../data/types';
import { EXAMPLES } from '../data/fixtures';
import { itemOf } from '../muat/item';
import { fengShuiFindings } from '../muat/fengShui';
import { wheelchairMarks, type Mark } from '../muat/layers';
import { compassMarks, qiblaMarks, roomHeading } from '../muat/direction';
import { hotPieces, sunMarks, sunOn, sunOver } from '../muat/sun';
import { turnOnFloor } from '../muat/place';
import { evaluateRoom, faceIntoRoom, findBestSpot, type MuatResult, type Placed } from '../muat/roomChecks';
import { NEW_ITEM, RoomScene } from '../three/RoomScene';
import { allListings, keptId, roomFromState, roomKey, useApp, usePositions, useThresholds, type Pos } from '../store';
import type { Options, VerdictState } from '../verdict';
import { StateBadge, fmtRM } from './bits';
import { CostCard, ListingCard, MuatList, fitHeadline, tidyReasons } from './Panels';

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

const FIT_WORDS: Record<VerdictState, string> = { yes: 'Fits', handling: 'Fits', close: 'Tight', no: "Doesn't fit", unknown: "Can't tell yet" };

function Tile({ word, state, text, badge, active, onClick }: { word: string; state: VerdictState | null; text?: string; badge?: ReactNode; active: boolean; onClick: () => void }) {
  return (
    <button className="tile" aria-pressed={active} onClick={onClick}>
      <div className="word">{word}</div>
      {badge ?? (state ? <StateBadge state={state} text={text} /> : <span className="small muted">Working…</span>)}
    </button>
  );
}

const ROOM_WORDS: Record<VerdictState, string> = {
  yes: 'Every door opens and every way is clear',
  handling: 'Every door opens and every way is clear',
  close: 'The room is tight in places',
  no: 'Something in the room is in the way',
  unknown: "Can't tell yet: the room has no door",
};

/** With no listing picked: the room as it is, said as the fit is (only what is wrong is listed), with the way
 *  to put it right. */
function RoomAlone({ r, onArrange }: { r: MuatResult; onArrange?: () => void }) {
  const reasons = tidyReasons(r.reasons);
  return (
    <section className="panel verdict room-alone">
      <h2 className={`sec-h ${r.state}`}>{ROOM_WORDS[r.state]}</h2>
      {reasons.length > 0 && (
        <>
          <ul className="fit-problems existing">
            {reasons.map((t) => <li key={t} className="fit-problem close">{t.replace(/^Tight: /, '')}</li>)}
          </ul>
          {onArrange && r.state !== 'unknown' && <button className="btn fit-fix" onClick={onArrange}>Arrange the room</button>}
        </>
      )}
    </section>
  );
}

/** The room and the side panel. `listing` is the one being checked, or null when none is picked: then the room
 *  is shown on its own, with what the room itself is like and the needs. */
export function Workspace({ listing, room, opt }: { listing: Listing | null; room: Room; opt: Options }) {
  const view = useApp((s) => s.view), setView = useApp((s) => s.setView);
  const setPos = useApp((s) => s.setPos), moveFixed = useApp((s) => s.moveFixed);
  const v = useVerdicts(listing ?? undefined, room, opt);
  // Remove on the listing being looked at takes it out of the 3D room; Put it back (or picking another listing) shows it again.
  const [hiddenId, setHiddenId] = useState<string | null>(null);
  const hidden = !!listing && hiddenId === listing.id;
  const none = !listing;
  const roomOnly = useMemo(() => (hidden || none ? evaluateRoom(room, null, opt.tolerance, v.thresholds) : null), [hidden, none, room, opt.tolerance, v.thresholds]);
  const pl = hidden ? null : v.placed, mu = roomOnly ?? v.muat;
  // Sun and Qibla need the room's direction: without it they stay off, even if they were switched on before.
  const faces = roomHeading(room) !== null;
  const mobility = useApp((s) => s.household.mobility), fengShui = useApp((s) => s.layers.fengShui), qibla = useApp((s) => s.layers.qibla) && faces;
  const sunOnLayer = useApp((s) => s.layers.sun) && faces, children = useApp((s) => s.household.youngChildren);
  // An example room looked at for its own household: Arrange puts its furniture where it was worked out to go.
  const example = useApp((s) => (s.roomId === null ? EXAMPLES.find((e) => e.id === s.exampleId) ?? EXAMPLES[0] : null));
  const extra = useApp((s) => s.extraListings);
  const removeFixed = useApp((s) => s.removeFixed), setListing = useApp((s) => s.setListing), clearUndo = useApp((s) => s.clearUndo);
  // Today's sun: sunOver keeps its last answer while the walls, windows and direction stay the same, so
  // dragging the new item or the room's furniture doesn't work it out again.
  const [today] = useState(() => new Date());
  const sun = useMemo(() => (sunOnLayer ? sunOver(room, today) : null), [sunOnLayer, room, today]);
  const hot = useMemo(() => (sun ? hotPieces(room, sun, pl) : []), [sun, room, pl]);
  // Feng Shui reads the item's true-size box, so it applies whether or not the listing has a Hi3D model.
  const findings = useMemo(() => {
    if (!fengShui) return [];
    const p = pl;
    const beds = [...room.fixed.filter((f) => f.kind === 'bed'), ...(listing?.kind === 'bed' && p && p.h >= 35 ? [p] : [])];
    const desks = [...room.fixed.filter((f) => f.kind === 'desk'), ...(listing?.kind === 'desk' && p ? [p] : [])];
    return fengShuiFindings(room, beds, desks);
  }, [fengShui, room, pl, listing?.kind]);
  // Young children: worked out from the room and the listings' own words, nothing to fill in.
  const childFind = useMemo(() => (children ? childFindings(room, childPieces(room, pl, listing, extra), mu) : []), [children, room, pl, listing, extra, mu]);
  const marks = useMemo<Mark[]>(() => [
    ...(mobility ? wheelchairMarks(room, mu) : []),
    ...childFind.flatMap((f) => f.marks),
    ...findings.flatMap((f) => f.marks),
    ...(sun ? sunMarks(room, sun) : []),
    // One letter is enough to read the compass by: north.
    ...(qibla || sunOnLayer ? compassMarks(room).filter((m) => m.kind === 'note' && m.label === 'N') : []),
    ...(qibla ? qiblaMarks(room, mu, pl) : []),
  ], [mobility, room, mu, pl, findings, qibla, sun, sunOnLayer, childFind]);
  // Out of the afternoon sun: the best spot, with every bit of sun on the item counted against it.
  const cool = listing && sun && v.placed && v.base && sunOn(sun, v.placed) > 0 ? () => {
    const b = findBestSpot(room, v.base!, 10, v.thresholds, (p) => 200 * sunOn(sun, p));
    if (b) setPos(listing.id, { x: b.placed.x, y: b.placed.y, rot: b.placed.rot });
  } : undefined;
  const [proportions, setProportions] = useState<{ l: number; w: number; h: number } | null>(null);
  const itemRef = useRef<THREE.Group>(null);
  // The piece selected in 3D: the new item or furniture already in the room.
  const [picked, setPicked] = useState<string | null>(null);
  const fixedSel = room.fixed.find((f) => f.id === picked) ?? null;
  const selected = picked === NEW_ITEM && pl ? NEW_ITEM : fixedSel ? fixedSel.id : null;
  useEffect(() => setPicked(null), [listing?.id]);
  // A tip over the room until the first piece is picked or moved, then never again (as TipKit does).
  const [touched, setTouched] = useState(() => { try { return localStorage.getItem('mt-touched') === '1'; } catch { return false; } });
  const touch = () => { if (touched) return; setTouched(true); try { localStorage.setItem('mt-touched', '1'); } catch { /* private mode */ } };

  // Moving the room's furniture must not move the new item: if it sits on the automatic best spot,
  // pin it there first (that spot is worked out from the room and would change as the room does).
  const pin = () => {
    if (listing && v.placed && !savedPos(listing.id)) setPos(listing.id, { x: v.placed.x, y: v.placed.y, rot: v.placed.rot });
  };
  const onMoveFixed = (id: string, x: number, y: number) => {
    const f = room.fixed.find((g) => g.id === id);
    if (!f) return;
    pin();
    if (useApp.getState().undo) clearUndo(); // a move after an arrange or a remove: its undo would lose this move
    moveFixed(id, { x, y, rot: f.rot });
  };
  /** Take the selected piece out: the room's own furniture, or a listing kept in it. Undo is offered. */
  const remove = () => {
    if (!fixedSel) { if (selected === NEW_ITEM && listing) { setHiddenId(listing.id); setPicked(null); } return; }
    pin();
    removeFixed(fixedSel.id, fixedSel.label);
    setPicked(null);
  };
  // A listing kept in the room that has no spot of its own here yet (the room's walls changed) is pinned
  // where it was put, so it doesn't move about as other pieces do.
  useEffect(() => {
    const s = useApp.getState(), pos = s.positions[roomKey(s)];
    for (const f of room.fixed) if (f.listingId && !pos?.[f.listingId]) setPos(f.listingId, { x: f.x, y: f.y, rot: f.rot });
  }, [room, setPos]);

  // Arrange: every piece (the room's furniture, the kept listings and this one) for the needs switched on.
  const arrange = useArrange();
  const needsOn = (['wheelchair', 'children', 'fengShui', 'sun', 'qibla'] as LayerId[]).filter((id) => (id === 'wheelchair' ? mobility : id === 'children' ? children : id === 'fengShui' ? fengShui : id === 'sun' ? sunOnLayer : qibla));
  const runArrange = () => {
    const all = allListings(extra), words = (id?: string) => { const l = all.find((x) => x.id === id); return l ? `${l.titleEn} ${l.titleOriginal}` : undefined; };
    const pieces: ArrangePiece[] = [
      ...room.fixed.map((f) => ({ ...f, text: words(f.listingId) })),
      ...(listing && pl && v.placed ? [{ id: keptId(listing.id), label: v.placed.label, kind: listing.kind, l: v.placed.l, w: v.placed.w, h: v.placed.h, accessDepth: v.placed.accessDepth, x: v.placed.x, y: v.placed.y, rot: v.placed.rot, text: words(listing.id) }] : []),
    ];
    const names = needsOn.map((id) => NAMES[id]);
    const label = names.length ? `Arranged for ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}` : 'Arranged for clear walkways';
    const notes: string[] = [];
    if (!names.length) notes.push('Switch on Wheelchair, Children, Feng Shui, Sun or Qibla to arrange for them too.');
    setPicked(null);
    const preset = example && !fengShui && !sunOnLayer && !qibla && mobility === example.household.mobility && children === example.household.youngChildren ? example.arranged : undefined;
    arrange.run(room, pieces, { wheelchair: mobility, fengShui, sun, children, qibla }, label, notes, preset);
  };
  /** Let go of a dragged piece: one pushed front-first against a wall turns round to face the room
   *  (beds stay as they are). Read from the store: the room passed in may be a render behind the drop. */
  const onDrop = (id: string) => {
    const s = useApp.getState();
    const r = roomFromState(s);
    if (id === NEW_ITEM) {
      if (!listing) return;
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
  /** Move the new item to the spot where it fits best. */
  const bestSpot = () => { const b = listing && v.base && findBestSpot(room, v.base, 10, v.thresholds); if (listing && b) setPos(listing.id, { x: b.placed.x, y: b.placed.y, rot: b.placed.rot }); };
  /** Turn the selected piece (the new item when nothing is selected) 90°, kept inside the walls. */
  const turn = () => {
    if (fixedSel) { pin(); moveFixed(fixedSel.id, turnOnFloor(room, fixedSel)); }
    else if (pl && listing) setPos(listing.id, turnOnFloor(room, pl));
  };
  const turnRef = useRef(turn), removeRef = useRef(remove);
  turnRef.current = turn;
  removeRef.current = remove;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[aria-modal="true"]')) return; // a sheet is open over the room
      if (e.key === 'Escape') setPicked(null);
      else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); turnRef.current(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeRef.current(); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const mismatch = proportions && (Math.abs(proportions.l - 1) > 0.12 || Math.abs(proportions.w - 1) > 0.12 || Math.abs(proportions.h - 1) > 0.12);

  return (
    // 12-column grid: stage and panel stacked on phones and tablets, 7 + 5 on laptops, 8 + 4 from 1200 px.
    <div className="main grid-row g-0">
      <div className="stage col-12 col-lg-7 col-xl-8">
        {v.placed || none ? (
          <>
            <RoomScene room={room} item={pl} itemKind={listing?.kind ?? 'other'} itemColour={listing?.colour} itemGlb={listing?.model?.glb} result={mu}
              onMove={(x, y) => { if (!listing || !v.placed) return; touch(); if (useApp.getState().undo) clearUndo(); setPos(listing.id, { x, y, rot: v.placed.rot }); }} onMoveFixed={(id, x, y) => { touch(); onMoveFixed(id, x, y); }} onDrop={onDrop} selected={selected} onSelect={(id) => { if (id) touch(); setPicked(id); }}
              onProportions={setProportions} itemRef={itemRef} marks={marks} />
            <LayerBar faces={faces} counts={{ children: childToDo(childFind), fengShui: findings.filter((f) => f.tone === 'warn').length }} />
            <RoomToast />
            <div className={`stage-bar${selected ? ' picked' : ''}`}>
              {fixedSel ? (
                <>
                  <span className="sel-name" title={fixedSel.label}>{fixedSel.label}</span>
                  <button className="btn" onClick={turn} aria-label={`Turn the ${fixedSel.label.toLowerCase()} 90 degrees`} title="Turn 90° (R)">Turn</button>
                  {fixedSel.listingId && <button className="btn" onClick={() => setListing(fixedSel.listingId!)}>Check it</button>}
                  <button className="btn danger" onClick={remove} title="Take it out of the room (Delete)">{fixedSel.listingId ? 'Take out' : 'Remove'}</button>
                  <button className="icon-btn" onClick={() => setPicked(null)} aria-label="Done">×</button>
                </>
              ) : selected === NEW_ITEM ? (
                <>
                  <span className="sel-name" title={v.placed!.label}>{v.placed!.label}</span>
                  <button className="btn" onClick={turn} aria-label={`Turn the ${v.placed!.label.toLowerCase()} 90 degrees`} title="Turn 90° (R)">Turn</button>
                  <button className="btn" onClick={bestSpot}>Best spot</button>
                  <button className="btn danger" onClick={remove} title="Take it out of the room (Delete)">Remove</button>
                  <button className="icon-btn" onClick={() => setPicked(null)} aria-label="Done">×</button>
                </>
              ) : hidden ? (
                <>
                  <span className="sel-name" title={v.placed!.label}>{v.placed!.label} taken out</span>
                  <button className="btn" onClick={() => setHiddenId(null)}>Put it back</button>
                  <ArrangeButton busy={arrange.busy} anyNeed={needsOn.length > 0} onClick={runArrange} />
                </>
              ) : (
                <>
                  {!touched && <span className="stage-hint">Drag to move · Tap a piece to turn or remove it</span>}
                  {/* When it doesn't fit where it stands, the way out is one tap away. */}
                  {(v.muatState === 'no' || v.muatState === 'close') && <button className="btn" onClick={bestSpot}>Best spot</button>}
                  <ArrangeButton busy={arrange.busy} anyNeed={needsOn.length > 0} onClick={runArrange} />
                  {pl && listing && <QuickLookButton target={itemRef} version={`${listing.id}:${pl.l}x${pl.w}x${pl.h}:${listing.colour ?? ''}:${listing.model?.glb ?? ''}`} />}
                </>
              )}
            </div>
          </>
        ) : (
          <div style={{ display: 'grid', placeItems: 'center', height: '100%' }} className="muted">The seller doesn't give its width and depth, so it can't be placed.</div>
        )}
      </div>
      <aside className="side col-12 col-lg-5 col-xl-4">
        {listing ? <>
          <ListingCard l={listing} />
          {!hidden && <KeepButton listing={listing} at={v.placed ? { x: v.placed.x, y: v.placed.y, rot: v.placed.rot } : null} />}
          <div className="tiles two" role="group" aria-label="Verdicts">
            <Tile word="Room fit" state={v.muatState} text={FIT_WORDS[v.muatState]} active={view === 'muat'} onClick={() => setView('muat')} />
            {/* A total with a fee still unknown is said in words ("so far"), not with a bare "+". */}
            <Tile word="Cost" state={null} badge={v.cost ? <><div className="tile-sub">{fmtRM(v.cost.known)}</div><div className="tile-note">{v.cost.isSubtotal ? 'so far' : 'to your floor'}</div></> : undefined} active={view === 'berbaloi'} onClick={() => setView('berbaloi')} />
          </div>
        </> : <p className="pick-hint" role="status">Pick a listing to see it in your room.</p>}
        {(view === 'muat' || none) && (
          <>
            {none ? (
              <RoomAlone r={mu} onArrange={arrange.busy ? undefined : runArrange} />
            ) : hidden ? (
              <section className="panel verdict">
                <h2 className="sec-h unknown">Taken out of the room</h2>
                <p className="small muted">The room is shown without it. Put it back to check where it fits.</p>
                <button className="btn" onClick={() => setHiddenId(null)}>Put it back</button>
              </section>
            ) : <section className="panel verdict">
              <h2 className={`sec-h ${v.muatState}`}>{fitHeadline(v.muat)}</h2>
              <MuatList r={v.muat} onArrange={arrange.busy ? undefined : runArrange} />
              {mismatch && proportions && <p className="small warn">The 3D model's shape doesn't match the listed size. Check you picked the right variant.</p>}
            </section>}
            {mobility && <WheelchairCard room={room} result={mu} />}
            {children && <ChildCard findings={childFind} />}
            {fengShui && <FengShuiCard findings={findings} />}
            {sunOnLayer && <SunCard room={room} sun={sun} hot={hot} day={today} onCool={cool} />}
            {qibla && <QiblaCard room={room} result={mu} placed={pl} />}
            <InRoomCard activeId={listing?.id ?? null} />
          </>
        )}
        {view === 'berbaloi' && listing && v.cost && <CostCard c={v.cost} listing={listing} />}
      </aside>
    </div>
  );
}
