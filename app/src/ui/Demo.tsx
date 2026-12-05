// Guided demo for the table walkthrough: space or arrow keys, large captions, no network.
// Every caption is built from the computed verdicts, so the demo shows what the data gives.
import { useEffect, useMemo, useState } from 'react';
import type { Listing, Room } from '../data/types';
import { boxesOf, routeLimitAsync, solveBoxAsync, useAsync } from '../solver/client';
import { worstState, type Route, type SolveOptions, type VerdictState } from '../solver/types';
import { StairScene } from '../three/StairScene';
import { RoomScene } from '../three/RoomScene';
import { ProductScene } from '../three/ProductScene';
import { useApp, type Pos } from '../store';
import { StateBadge, fmtRM } from './bits';
import { CostCard, ListingCard, MuatList, RouteList } from './Panels';
import { PlanSvg } from './PlanSvg';
import { useVerdicts } from './Workspace';

const RANK: Record<VerdictState, number> = { no: 4, close: 3, handling: 2, unknown: 1, yes: 0 };

/** Pick the hero (worst stairs verdict among sofas) and the alternative (a sofa that gets in) from real results. */
function usePair(listings: Listing[], route: Route, opt: SolveOptions) {
  return useAsync(async () => {
    const scored = await Promise.all(listings.map(async (l) => {
      const rs = await Promise.all(boxesOf(l).map((b) => solveBoxAsync(route, b, opt)));
      const st = worstState(rs.map((r) => r.state));
      const longest = Math.max(...rs.map((r) => r.dims?.[2] ?? 0));
      return { l, st, longest };
    }));
    const sofas = scored.filter((s) => s.l.kind === 'sofa');
    const pool = sofas.length >= 2 ? sofas : scored;
    const hero = [...pool].sort((a, b) => RANK[b.st] - RANK[a.st] || b.longest - a.longest)[0];
    const alt = [...pool].filter((s) => s.l.id !== hero.l.id && (s.st === 'yes' || s.st === 'handling')).sort((a, b) => RANK[a.st] - RANK[b.st] || a.longest - b.longest)[0];
    return { hero: hero.l, alt: alt?.l ?? null };
  }, [listings.map((l) => l.id), route, opt]);
}

type StepId = 'title' | 'pick' | 'muat' | 'lepas' | 'alt' | 'berbaloi' | 'pass';
const AUTO_SECONDS: Record<StepId, number> = { title: 5, pick: 11, muat: 13, lepas: 17, alt: 13, berbaloi: 12, pass: 10 };

export function Demo({ listings, route, room, opt }: { listings: Listing[]; route: Route; room: Room; opt: SolveOptions }) {
  const pair = usePair(listings, route, opt);
  const auto = window.location.hash.includes('auto');
  const steps: StepId[] = pair?.alt ? ['title', 'pick', 'muat', 'lepas', 'alt', 'berbaloi', 'pass'] : ['title', 'pick', 'muat', 'lepas', 'berbaloi', 'pass'];
  const [i, setI] = useState(() => parseInt(window.location.hash.match(/demo\/(\d+)/)?.[1] ?? '0', 10) || 0);
  const step = steps[Math.min(i, steps.length - 1)];
  const sendItUp = useApp((s) => s.sendItUp);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); setI((x) => Math.min(x + 1, steps.length - 1)); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); }
      if (e.key === 'Escape') window.location.hash = '';
      if (e.key.toLowerCase() === 'r') sendItUp();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [steps.length, sendItUp]);
  useEffect(() => {
    if (!auto || !pair) return;
    const t = setTimeout(() => setI((x) => Math.min(x + 1, steps.length - 1)), AUTO_SECONDS[step] * 1000);
    return () => clearTimeout(t);
  }, [auto, step, pair, steps.length]);
  useEffect(() => { if (step === 'lepas' || step === 'alt') sendItUp(); }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!pair) return <div className="demo" style={{ placeItems: 'center' }}><div className="muted">Preparing the demo…</div></div>;
  const shown = step === 'alt' && pair.alt ? pair.alt : pair.hero;
  return <DemoStep key={`${step}-${shown.id}`} step={step} n={i} total={steps.length} listing={shown} hero={pair.hero} alt={pair.alt} route={route} room={room} opt={opt} />;
}

function DemoStep({ step, n, total, listing, hero, alt, route, room, opt }: { step: StepId; n: number; total: number; listing: Listing; hero: Listing; alt: Listing | null; route: Route; room: Room; opt: SolveOptions }) {
  const v = useVerdicts(listing, route, room, opt);
  const sendCount = useApp((s) => s.sendCount);
  const setPos = useApp((s) => s.setPos);
  const [anim, setAnim] = useState<{ phase: 'attempt' | 'main'; done: boolean }>({ phase: 'main', done: false });
  const d = v.deciding;
  const landing = d?.segments.find((s) => s.kind === 'landing');
  const end: [number, number] | null = d?.dims ? [d.dims[0], d.dims[1]] : null;
  const limit = useAsync(() => (end ? routeLimitAsync(route, end, false, opt) : Promise.resolve(null)), [route, end, opt]);
  const dimsTxt = (x: number[] | null | undefined) => (x ? x.map(Math.round).slice().reverse().join(' × ') : '?');
  const a = listing.assembled;

  const caption = useMemo((): { text: string; sub: string } => {
    switch (step) {
      case 'title': return { text: 'Muat Tak? Will it fit?', sub: 'Three answers before you pay: will the box get up your stairs, will it fit your room, and what will it really cost delivered to your floor.' };
      case 'pick': {
        const boxes = listing.boxes.map((b) => `${b.count > 1 ? `${b.count} × ` : ''}${[b.l.value, b.w.value, b.h.value].map((x) => (x === null ? '?' : Math.round(x))).join(' × ')} cm`).join(', ');
        const miss = listing.missing.length ? ` Not stated by the seller: ${listing.missing.map((m) => m.field.toLowerCase()).join(', ')}.` : '';
        return { text: `${listing.titleEn}, ${listing.price.value !== null ? (listing.currency === 'CNY' ? `¥${listing.price.value}` : fmtRM(listing.price.value)) : 'price unknown'}`, sub: `A real ${listing.platform === 'ikea' ? 'IKEA Malaysia' : listing.platform} listing. Assembled ${[a.l.value, a.w.value, a.h.value].map((x) => (x === null ? '?' : Math.round(x))).join(' × ')} cm; ships as ${boxes}.${miss}` };
      }
      case 'muat': {
        const nw = v.muat.narrowest;
        return { text: `Muat: ${v.muat.headline.toLowerCase()}`, sub: `${nw && nw.width !== null ? `Narrowest walkway ${nw.width} cm, to ${nw.target}. ` : ''}Drag it: walkways and door swings update as it moves.` };
      }
      case 'lepas':
      case 'alt': {
        if (!d) return { text: 'Lepas: checking the stairs…', sub: '' };
        const lim = limit?.length ? ` Your stairs take boxes up to ${limit.length >= 400 ? '400+' : limit.length} cm with this end, carried level.` : '';
        const prefix = step === 'alt' ? `${listing.titleEn}: ` : 'Lepas: ';
        if (anim.phase === 'attempt') return { text: `${prefix}${anim.done ? 'carried flat, it jams' : 'carrying it up flat…'}`, sub: landing?.path?.contact ? `${dimsTxt(d.dims)} cm box. Then: ${landing.handling?.toLowerCase() ?? ''}.` : `${dimsTxt(d.dims)} cm box.` };
        return { text: `${prefix}${d.headline.charAt(0).toLowerCase()}${d.headline.slice(1)}`, sub: `${dimsTxt(d.dims)} cm box. ${landing?.headline ?? ''}.${lim}` };
      }
      case 'berbaloi': {
        const c = v.cost!;
        return { text: `Berbaloi: ${c.isSubtotal ? 'subtotal' : 'total'} ${fmtRM(c.known)}${c.isSubtotal ? '+' : ''}`, sub: c.isSubtotal ? `Not yet known: ${c.unknownLabels.join(', ').toLowerCase()}. So it's a subtotal, not a total.` : 'Every line has a source: listing, official rate or our estimate.' };
      }
      case 'pass': return { text: 'Your Muat Pass', sub: 'The layout, the three answers and a delivery-day checklist on one page. Every number comes from deterministic code, not from an AI guess.' };
    }
  }, [step, listing, v.muat, v.cost, d, limit, anim, landing, a]); // eslint-disable-line react-hooks/exhaustive-deps

  const stairs = step === 'lepas' || step === 'alt';
  return (
    <div className="demo">
      <div className="demo-body" style={{ gridTemplateColumns: step === 'title' ? '1fr' : '1fr 460px' }}>
        {step === 'title' && (
          <div style={{ display: 'grid', placeItems: 'center', textAlign: 'center' }}>
            <div>
              <div style={{ fontSize: 96, fontWeight: 800, letterSpacing: '-0.045em', lineHeight: 1 }}>Muat Tak?</div>
              <div style={{ fontSize: 30, color: 'var(--ink-2)', marginTop: 14, fontWeight: 500 }}>Lepas · Muat · Berbaloi</div>
              <div style={{ fontSize: 18, color: 'var(--ink-3)', marginTop: 8 }}>gets in · fits · worth it</div>
            </div>
          </div>
        )}
        {step !== 'title' && (
          <div className="stage">
            {stairs ? (
              <>
                <StairScene route={route} path={landing?.path ?? null} attempt={landing?.levelAttempt ?? null} dims={d?.dims ?? null} playKey={sendCount}
                  boxLabel={d?.dims ? `${dimsTxt(d.dims)} cm` : ''} contactText={(p) => (p.contact ? `Jams against the ${p.contact.against}` : 'Jams here')} onPhase={(phase, done) => setAnim({ phase, done })} />
                {route.placeholder && <div className="placeholder-banner">PLACEHOLDER stairwell: typical numbers, not measured.</div>}
              </>
            ) : step === 'pick' ? (
              <ProductScene l={listing} />
            ) : step === 'pass' ? (
              <div style={{ padding: 28, overflow: 'auto' }}><PlanSvg room={room} item={v.placed} result={v.muat} width={620} /></div>
            ) : v.placed ? (
              <>
                <RoomScene room={room} item={v.placed} itemKind={listing.kind} itemColour={listing.colour} itemGlb={listing.model?.glb} result={v.muat}
                  onMove={(x, y) => setPos(listing.id, { x, y, rot: v.placed!.rot })} />
                {room.placeholder && <div className="placeholder-banner">PLACEHOLDER room: typical numbers, not measured.</div>}
              </>
            ) : null}
          </div>
        )}
        {step !== 'title' && (
          <aside className="side" style={{ fontSize: 15 }}>
            <div className="tiles">
              {(['lepas', 'muat', 'berbaloi'] as const).map((k) => {
                const st: VerdictState | null = k === 'lepas' ? v.lepasState : k === 'muat' ? v.muatState : v.cost ? (v.cost.isSubtotal ? 'unknown' : 'yes') : null;
                const txt = k === 'berbaloi' && v.cost ? `${v.cost.isSubtotal ? 'Sub ' : ''}${fmtRM(v.cost.known)}` : undefined;
                return (
                  <div key={k} className="tile" aria-pressed={(k === 'lepas' && stairs) || step === k}>
                    <div className="word">{k === 'lepas' ? 'Lepas' : k === 'muat' ? 'Muat' : 'Berbaloi'}</div>
                    <div className="gloss">{k === 'lepas' ? 'gets in' : k === 'muat' ? 'fits' : 'worth it'}</div>
                    {st ? <StateBadge state={st} text={txt ?? (k === 'lepas' && st === 'no' ? 'No path found' : undefined)} /> : <span className="small muted">…</span>}
                  </div>
                );
              })}
            </div>
            {step === 'pick' && <ListingCard l={listing} />}
            {step === 'muat' && <div className="panel"><h2>Muat · {v.muat.headline}</h2><MuatList r={v.muat} /></div>}
            {stairs && <div className="panel"><h2>Lepas · the way in</h2><RouteList route={route} result={d} activeId={d?.decidingSegmentId} editable={false} /></div>}
            {step === 'berbaloi' && v.cost && <CostCard c={v.cost} listing={listing} />}
            {step === 'pass' && <PassSummary listing={listing} v={v} hero={hero} alt={alt} route={route} />}
          </aside>
        )}
      </div>
      <div className="caption">
        <div className="step">{n + 1} / {total}</div>
        <div>
          <div className="text">{caption.text}</div>
          {caption.sub && <div className="sub">{caption.sub}</div>}
        </div>
        <div className="keys"><span className="kbd">Space</span> next · <span className="kbd">←</span> back<br /><span className="kbd">R</span> replay · <span className="kbd">Esc</span> exit</div>
      </div>
    </div>
  );
}

function PassSummary({ listing, v, route, alt }: { listing: Listing; v: ReturnType<typeof useVerdicts>; hero: Listing; alt: Listing | null; route: Route }) {
  const d = v.deciding;
  const handling = d?.segments.filter((s) => s.handling).map((s) => `${s.label}: ${s.handling?.toLowerCase()}`) ?? [];
  const checklist = [
    ...(d?.dims ? [`Box ${d.dims.map(Math.round).slice().reverse().join(' × ')} cm, ${listing.boxes[0]?.kg.value ?? '?'} kg: two people.`] : []),
    ...handling,
    ...(v.cost?.sellerQuestions.map((q) => `Ask the seller: ${q.en}`) ?? []),
    ...(d?.missing.map((m) => `Measure: ${m}`) ?? []),
    `Clear the way from the ${route.segments[0]?.label.toLowerCase() ?? 'entrance'} to the room before the delivery.`,
    ...(d?.state === 'no' && alt ? [`If it can't get in: ${alt.titleEn} passes the same stairs.`] : []),
  ];
  return (
    <div className="panel">
      <h2>Muat Pass</h2>
      <h3>{listing.titleEn}</h3>
      <div className="row wrap" style={{ margin: '10px 0' }}>
        {v.lepasState && <StateBadge state={v.lepasState} text={`Lepas: ${v.lepasState === 'no' ? 'no path found' : v.lepasState === 'handling' ? 'with handling' : v.lepasState}`} />}
        <StateBadge state={v.muatState} text={`Muat: ${v.muat.headline.toLowerCase()}`} />
        {v.cost && <StateBadge state={v.cost.isSubtotal ? 'unknown' : 'yes'} text={`${v.cost.isSubtotal ? 'Subtotal' : 'Total'} ${fmtRM(v.cost.known)}`} />}
      </div>
      <div className="small muted">Delivery-day checklist</div>
      <ol style={{ paddingLeft: 18, margin: '6px 0 0', fontSize: 14, lineHeight: 1.45 }}>{checklist.map((c) => <li key={c}>{c}</li>)}</ol>
      <button className="btn" style={{ marginTop: 12 }} onClick={() => window.print()}>Print</button>
    </div>
  );
}

export type { Pos };
