import { useMemo, useRef, useState } from 'react';
import type * as THREE from 'three';
import { QuickLookButton } from '../ar/QuickLookButton';
import { computeCost } from '../berbaloi/cost';
import type { Listing, Room } from '../data/types';
import { evaluateRoom, findBestSpot, type Placed } from '../muat/roomChecks';
import { RoomScene } from '../three/RoomScene';
import { useApp, type Pos } from '../store';
import type { Options, VerdictState } from '../verdict';
import { StateBadge, fmtRM } from './bits';
import { CostCard, ListingCard, MuatList } from './Panels';

/** The listing as an item to place: assembled size, and whether it is stood up after building. */
export const KIND_LABEL: Record<Listing['kind'], string> = { sofa: 'Sofa', wardrobe: 'Wardrobe', bookcase: 'Bookcase', desk: 'Desk', bed: 'Bed', drawers: 'Drawers', chair: 'Chair', tv: 'TV cabinet', other: 'Item' };

export function itemOf(listing: Listing): Omit<Placed, 'x' | 'y' | 'rot'> | null {
  const a = listing.assembled;
  if (a.l.value === null || a.w.value === null) return null;
  return {
    id: 'new',
    label: KIND_LABEL[listing.kind],
    l: a.l.value, w: a.w.value,
    h: a.h.value ?? 80, heightUnknown: a.h.value === null,
    // Room to use it: sit at a desk or chair, open drawers and doors, walk past the rest.
    accessDepth: listing.kind === 'desk' || listing.kind === 'chair' ? 70 : listing.kind === 'tv' ? 40 : 55,
    tiltUp: listing.shipsAssembled.value === false && (listing.kind === 'wardrobe' || listing.kind === 'bookcase'),
  };
}

/** Everything the verdicts need for one listing, computed deterministically. */
export function useVerdicts(listing: Listing | undefined, room: Room, opt: Options) {
  const positions = useApp((s) => s.positions);
  const zone = useApp((s) => s.ikeaZone), asm = useApp((s) => s.includeAssembly);
  const base = listing ? itemOf(listing) : null;
  const auto = useMemo(() => (base ? findBestSpot(room, base) : null), [room, base?.l, base?.w, base?.h, base?.tiltUp]); // eslint-disable-line react-hooks/exhaustive-deps
  const saved: Pos | undefined = listing ? positions[listing.id] : undefined;
  const placed: Placed | null = base ? (saved ? { ...base, ...saved } : auto ? auto.placed : { ...base, x: room.width / 2, y: room.depth / 2, rot: 0 }) : null;
  const muat = useMemo(() => evaluateRoom(room, placed, opt.tolerance), [room, placed?.x, placed?.y, placed?.rot, placed?.l, placed?.w, placed?.h, opt.tolerance]); // eslint-disable-line react-hooks/exhaustive-deps
  const muatState: VerdictState = base ? muat.state : 'unknown';
  const cost = listing ? computeCost(listing, { floor: room.floor, hasLift: room.hasLift }, { includeAssembly: asm, ikeaZone: zone }) : null;
  return { placed, base, muat, muatState, cost };
}

function Tile({ word, gloss, state, text, sub, active, onClick }: { word: string; gloss: string; state: VerdictState | null; text?: string; sub?: string; active: boolean; onClick: () => void }) {
  return (
    <button className="tile" aria-pressed={active} onClick={onClick}>
      <div className="word">{word}</div>
      <div className="gloss">{gloss}</div>
      {state ? <StateBadge state={state} text={text} /> : <span className="small muted">Working…</span>}
      {sub && <div className="tile-sub">{sub}</div>}
    </button>
  );
}

export function RoomBanner({ room }: { room: Room }) {
  if (!room.placeholder) return null;
  return (
    <div className="placeholder-banner">
      EXAMPLE room: typical numbers, not measured. <a href="#/room">Create your own room</a> to check a real fit.
    </div>
  );
}

export function Workspace({ listing, room, opt }: { listing: Listing; room: Room; opt: Options }) {
  const view = useApp((s) => s.view), setView = useApp((s) => s.setView);
  const setPos = useApp((s) => s.setPos);
  const v = useVerdicts(listing, room, opt);
  const [proportions, setProportions] = useState<{ l: number; w: number; h: number } | null>(null);
  const itemRef = useRef<THREE.Group>(null);

  const costState: VerdictState | null = v.cost ? (v.cost.isSubtotal ? 'unknown' : 'yes') : null;
  const costText = v.cost ? (v.cost.isSubtotal ? 'Subtotal' : 'Total') : undefined;
  const costSub = v.cost ? `${fmtRM(v.cost.known)}${v.cost.isSubtotal ? ' +' : ''}` : undefined;
  const mismatch = proportions && (Math.abs(proportions.l - 1) > 0.12 || Math.abs(proportions.w - 1) > 0.12 || Math.abs(proportions.h - 1) > 0.12);

  return (
    <div className="main">
      <div className="stage">
        {v.placed ? (
          <>
            <RoomBanner room={room} />
            <RoomScene room={room} item={v.placed} itemKind={listing.kind} itemColour={listing.colour} itemGlb={listing.model?.glb} result={v.muat}
              onMove={(x, y) => setPos(listing.id, { x, y, rot: v.placed!.rot })} onProportions={setProportions} itemRef={itemRef} />
            <div className="stage-bar">
              <button className="btn" onClick={() => v.placed && setPos(listing.id, { x: v.placed.x, y: v.placed.y, rot: (((v.placed.rot + 90) % 360) as Pos['rot']) })}>Turn 90°</button>
              <button className="btn primary" onClick={() => { const b = v.base && findBestSpot(room, v.base); if (b) setPos(listing.id, { x: b.placed.x, y: b.placed.y, rot: b.placed.rot }); }}>Find best spot</button>
              {v.placed && <QuickLookButton target={itemRef} version={`${listing.id}:${v.placed.l}x${v.placed.w}x${v.placed.h}:${listing.colour ?? ''}:${listing.model?.glb ?? ''}`} />}
            </div>
          </>
        ) : (
          <div style={{ display: 'grid', placeItems: 'center', height: '100%' }} className="muted">This listing doesn't give the assembled width and depth, so room fit is unknown.</div>
        )}
      </div>
      <aside className="side">
        <div className="tiles two">
          <Tile word="Muat" gloss="fits" state={v.muatState} active={view === 'muat'} onClick={() => setView('muat')} />
          <Tile word="Berbaloi" gloss="worth it" state={costState} text={costText} sub={costSub} active={view === 'berbaloi'} onClick={() => setView('berbaloi')} />
        </div>
        <ListingCard l={listing} />
        {view === 'muat' && (
          <div className="panel">
            <h2>Muat · {v.muat.headline}</h2>
            {v.muat.reasons.length > 0 && <div style={{ marginBottom: 8 }}>{v.muat.reasons.map((r) => <div key={r} className="small">{r}</div>)}</div>}
            <MuatList r={v.muat} />
            {mismatch && proportions && <div className="small" style={{ marginTop: 8, color: 'var(--close)' }}>The 3D model's proportions disagree with the size chart (width {Math.round(proportions.l * 100)}%, depth {Math.round(proportions.w * 100)}%, height {Math.round(proportions.h * 100)}% of stated). Check the variant.</div>}
            <div className="small muted" style={{ marginTop: 8 }}>Drag the item. Room fit uses the assembled size the listing states and the room you measured.</div>
          </div>
        )}
        {view === 'berbaloi' && v.cost && <CostCard c={v.cost} listing={listing} />}
      </aside>
    </div>
  );
}
