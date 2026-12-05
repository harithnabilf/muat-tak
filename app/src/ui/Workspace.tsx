import { useEffect, useMemo, useState } from 'react';
import { computeCost } from '../berbaloi/cost';
import type { Listing, Room } from '../data/types';
import { evaluateRoom, findBestSpot, type Placed } from '../muat/roomChecks';
import { routeLimitAsync, useAsync, useLepas } from '../solver/client';
import { worstState, type BoxResult, type Route, type SolveOptions, type VerdictState } from '../solver/types';
import { StairScene } from '../three/StairScene';
import { RoomScene } from '../three/RoomScene';
import { useApp, type Pos } from '../store';
import { StateBadge, fmtRM } from './bits';
import { CostCard, ListingCard, MuatList, RouteList } from './Panels';

/** Everything the three verdicts need for one listing, computed deterministically. */
export function useVerdicts(listing: Listing | undefined, route: Route, room: Room, opt: SolveOptions) {
  const { results } = useLepas(listing, route, opt);
  const positions = useApp((s) => s.positions);
  const zone = useApp((s) => s.ikeaZone), asm = useApp((s) => s.includeAssembly);

  const deciding: BoxResult | null = useMemo(() => {
    if (!results?.length) return null;
    const w = worstState(results.map((r) => r.state));
    return results.find((r) => r.state === w) ?? results[0];
  }, [results]);
  const lepasState: VerdictState | null = results ? worstState(results.map((r) => r.state)) : null;

  const base = listing && listing.assembled.l.value !== null && listing.assembled.w.value !== null
    ? { id: 'new', label: listing.kind === 'other' ? 'Item' : listing.kind[0].toUpperCase() + listing.kind.slice(1), l: listing.assembled.l.value, w: listing.assembled.w.value, h: listing.assembled.h.value ?? 80, accessDepth: listing.kind === 'desk' ? 70 : 55 }
    : null;
  const auto = useMemo(() => (base ? findBestSpot(room, base) : null), [room, base?.l, base?.w, base?.h]); // eslint-disable-line react-hooks/exhaustive-deps
  const saved: Pos | undefined = listing ? positions[listing.id] : undefined;
  const placed: Placed | null = base ? (saved ? { ...base, ...saved } : auto ? auto.placed : { ...base, x: room.width / 2, y: room.depth / 2, rot: 0 }) : null;
  const muat = useMemo(() => evaluateRoom(room, placed, opt.tolerance), [room, placed?.x, placed?.y, placed?.rot, placed?.l, placed?.w, opt.tolerance]); // eslint-disable-line react-hooks/exhaustive-deps
  const muatState: VerdictState = base ? muat.state : 'unknown';

  const cost = listing ? computeCost(listing, route, { includeAssembly: asm, ikeaZone: zone, lepas: lepasState }) : null;
  return { results, deciding, lepasState, placed, base, muat, muatState, cost };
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

export function Workspace({ listing, route, room, opt }: { listing: Listing; route: Route; room: Room; opt: SolveOptions }) {
  const view = useApp((s) => s.view), setView = useApp((s) => s.setView);
  const sendCount = useApp((s) => s.sendCount), sendItUp = useApp((s) => s.sendItUp);
  const setPos = useApp((s) => s.setPos);
  const v = useVerdicts(listing, route, room, opt);
  const [proportions, setProportions] = useState<{ l: number; w: number; h: number } | null>(null);
  const [anim, setAnim] = useState<{ phase: 'attempt' | 'main'; done: boolean }>({ phase: 'main', done: false });

  const d = v.deciding;
  const landingRes = d?.segments.find((s) => s.kind === 'landing');
  const end: [number, number] | null = d?.dims ? [d.dims[0], d.dims[1]] : null;
  const limit = useAsync(() => (end ? routeLimitAsync(route, end, false, opt) : Promise.resolve(null)), [route, end, opt]);

  useEffect(() => { if (view === 'lepas') sendItUp(); }, [view, listing.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const costState: VerdictState | null = v.cost ? (v.cost.isSubtotal ? 'unknown' : 'yes') : null;
  const costText = v.cost ? (v.cost.isSubtotal ? 'Subtotal' : 'Total') : undefined;
  const costSub = v.cost ? `${fmtRM(v.cost.known)}${v.cost.isSubtotal ? ' +' : ''}` : undefined;
  const lepasText = v.lepasState === 'no' && d?.segments.find((s) => s.state === 'no')?.searched ? 'No path found' : undefined;

  const contactText = (p: { contact?: { against: string } }) => (p.contact ? `Jams against the ${p.contact.against}` : 'Jams here');
  const boxLabel = d?.dims ? `${d.label}: ${d.dims.map(Math.round).slice().reverse().join(' × ')} cm` : '';

  const mismatch = proportions && (Math.abs(proportions.l - 1) > 0.12 || Math.abs(proportions.w - 1) > 0.12 || Math.abs(proportions.h - 1) > 0.12);

  return (
    <div className="main">
      <div className="stage">
        {view === 'lepas' && (
          <>
            {route.placeholder && <div className="placeholder-banner">PLACEHOLDER route: typical numbers, not measured yet. Edit any measurement on the right to use your own.</div>}
            <StairScene route={route} path={landingRes?.path ?? null} attempt={landingRes?.levelAttempt ?? null} dims={d?.dims ?? null} playKey={sendCount} boxLabel={boxLabel} contactText={contactText} onPhase={(phase, done) => setAnim({ phase, done })} />
            {d && (
              <div className="stage-result" aria-live="polite">
                <StateBadge state={d.state} big text={lepasText} />
                <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em', marginTop: 8 }}>
                  {anim.phase === 'attempt' ? (anim.done ? 'Carried flat, it jams.' : 'Carrying it up flat…') : anim.done || d.state === 'yes' || !d.dims || d.state === 'unknown' ? d.headline : 'Carrying it up…'}
                </div>
                {anim.phase === 'attempt' && anim.done && <div className="small" style={{ marginTop: 4 }}>Now trying it {landingRes?.handling?.toLowerCase().replace(' to turn', '') ?? 'another way'}…</div>}
                {landingRes && <div className="small muted" style={{ marginTop: 4 }}>{landingRes.headline}</div>}
                {limit?.length && end && (
                  <div style={{ marginTop: 10 }}>
                    <div className="small muted">Your stairs take boxes up to</div>
                    <div className="bignum">{limit.length >= 400 ? '400+' : limit.length} <small>cm long</small></div>
                    <div className="small muted">for a {Math.round(end[1])} × {Math.round(end[0])} cm end, carried level, with {opt.tolerance} cm to spare{limit.limitedBy ? `; limited by the ${limit.limitedBy.toLowerCase()}` : ''}.</div>
                  </div>
                )}
              </div>
            )}
            <div className="stage-bar">
              <button className="btn primary large" onClick={() => sendItUp()}>Send it up</button>
            </div>
          </>
        )}
        {view !== 'lepas' && v.placed && (
          <>
            {room.placeholder && <div className="placeholder-banner">PLACEHOLDER room: typical numbers, not measured yet.</div>}
            <RoomScene room={room} item={v.placed} itemKind={listing.kind} itemColour={listing.colour} itemGlb={listing.model?.glb} result={v.muat}
              onMove={(x, y) => setPos(listing.id, { x, y, rot: v.placed!.rot })} onProportions={setProportions} />
            <div className="stage-bar">
              <button className="btn" onClick={() => v.placed && setPos(listing.id, { x: v.placed.x, y: v.placed.y, rot: (((v.placed.rot + 90) % 360) as Pos['rot']) })}>Turn 90°</button>
              <button className="btn primary" onClick={() => { const b = v.base && findBestSpot(room, v.base); if (b) setPos(listing.id, { x: b.placed.x, y: b.placed.y, rot: b.placed.rot }); }}>Find best spot</button>
            </div>
          </>
        )}
        {view !== 'lepas' && !v.placed && <div style={{ display: 'grid', placeItems: 'center', height: '100%' }} className="muted">This listing doesn't give the assembled width and depth, so room fit is unknown.</div>}
      </div>
      <aside className="side">
        <div className="tiles">
          <Tile word="Lepas" gloss="gets in" state={v.lepasState} text={lepasText} active={view === 'lepas'} onClick={() => setView('lepas')} />
          <Tile word="Muat" gloss="fits" state={v.muatState} active={view === 'muat'} onClick={() => setView('muat')} />
          <Tile word="Berbaloi" gloss="worth it" state={costState} text={costText} sub={costSub} active={view === 'berbaloi'} onClick={() => setView('berbaloi')} />
        </div>
        <ListingCard l={listing} />
        {view === 'lepas' && (
          <div className="panel">
            <div className="row between"><h2 style={{ margin: 0 }}>Lepas · the way in</h2><span className="small muted">{route.name}</span></div>
            {v.results && v.results.length > 1 && (
              <div className="small" style={{ margin: '8px 0' }}>
                {v.results.map((r) => <div key={r.boxId} className="row between" style={{ padding: '2px 0' }}><span>{r.label}</span><StateBadge state={r.state} /></div>)}
              </div>
            )}
            <RouteList route={route} result={d} activeId={d?.decidingSegmentId} editable />
            <div className="small muted" style={{ marginTop: 10 }}>
              A pass is a real path, within the measurements and a {opt.tolerance} cm tolerance. A fail is a warning: the landing is searched in plan at 2.5 cm and 1.5° steps for a rigid box carried level or on end, and tilting it along the stairs is not modelled.
            </div>
          </div>
        )}
        {view === 'muat' && (
          <div className="panel">
            <h2>Muat · {v.muat.headline}</h2>
            {v.muat.reasons.length > 0 && <div style={{ marginBottom: 8 }}>{v.muat.reasons.map((r) => <div key={r} className="small">{r}</div>)}</div>}
            <MuatList r={v.muat} />
            {mismatch && proportions && <div className="small" style={{ marginTop: 8, color: 'var(--close)' }}>The 3D model's proportions disagree with the size chart (width {Math.round(proportions.l * 100)}%, depth {Math.round(proportions.w * 100)}%, height {Math.round(proportions.h * 100)}% of stated). Check the variant.</div>}
            <div className="small muted" style={{ marginTop: 8 }}>Drag the item. Room fit uses the assembled size; the stairs use each shipping box.</div>
          </div>
        )}
        {view === 'berbaloi' && v.cost && <CostCard c={v.cost} listing={listing} />}
      </aside>
    </div>
  );
}
