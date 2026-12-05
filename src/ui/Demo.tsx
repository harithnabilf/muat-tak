// Guided demo for the table walkthrough: space or arrow keys, large captions, no network.
// Every caption is built from the computed verdicts and the user's room, so the demo shows what the data gives.
import { useEffect, useMemo, useState } from 'react';
import type { Listing, Room } from '../data/types';
import { RoomScene } from '../three/RoomScene';
import { ProductScene } from '../three/ProductScene';
import { useApp } from '../store';
import type { Options, VerdictState } from '../verdict';
import { CostBadge, StateBadge, fmtRM } from './bits';
import { CostCard, ListingCard, MuatList } from './Panels';
import { PlanSvg } from './PlanSvg';
import { RoomBanner, useVerdicts } from './Workspace';
import { roomFacts } from './RoomEditor';

type StepId = 'title' | 'room' | 'pick' | 'muat' | 'berbaloi' | 'pass';
const STEPS: StepId[] = ['title', 'room', 'pick', 'muat', 'berbaloi', 'pass'];
const AUTO_SECONDS: Record<StepId, number> = { title: 5, room: 11, pick: 11, muat: 14, berbaloi: 12, pass: 10 };

export function Demo({ listing, room, opt }: { listing: Listing; room: Room; opt: Options }) {
  const auto = window.location.hash.includes('auto');
  const [i, setI] = useState(() => parseInt(window.location.hash.match(/demo\/(\d+)/)?.[1] ?? '0', 10) || 0);
  const step = STEPS[Math.min(i, STEPS.length - 1)];

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); setI((x) => Math.min(x + 1, STEPS.length - 1)); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); }
      if (e.key === 'Escape') window.location.hash = '';
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => setI((x) => Math.min(x + 1, STEPS.length - 1)), AUTO_SECONDS[step] * 1000);
    return () => clearTimeout(t);
  }, [auto, step]);

  return <DemoStep key={step} step={step} n={i} total={STEPS.length} listing={listing} room={room} opt={opt} />;
}

function DemoStep({ step, n, total, listing, room, opt }: { step: StepId; n: number; total: number; listing: Listing; room: Room; opt: Options }) {
  const v = useVerdicts(listing, room, opt);
  const setPos = useApp((s) => s.setPos);
  const a = listing.assembled;
  const facts = roomFacts(room);

  const caption = useMemo((): { text: string; sub: string } => {
    switch (step) {
      case 'title': return { text: 'Muat Tak? Will it fit?', sub: 'Measure your room with your phone, then see any listing in it at true size: will it fit, and what will it really cost delivered to your floor.' };
      case 'room': return {
        text: room.placeholder ? 'An example room (not measured)' : `Your room: ${Math.round(room.width)} × ${Math.round(room.depth)} cm`,
        sub: room.placeholder ? 'Typical numbers chosen by us. Create your own room to check a real fit.' : facts.join(' '),
      };
      case 'pick': {
        const miss = listing.missing.length ? ` Not stated by the seller: ${listing.missing.map((m) => m.field.toLowerCase()).join(', ')}.` : '';
        return { text: `${listing.titleEn}, ${listing.price.value !== null ? (listing.currency === 'CNY' ? `¥${listing.price.value}` : fmtRM(listing.price.value)) : 'price unknown'}`, sub: `A real ${listing.platform === 'ikea' ? 'IKEA Malaysia' : listing.platform[0].toUpperCase() + listing.platform.slice(1)} listing. Assembled ${[a.l.value, a.w.value, a.h.value].map((x) => (x === null ? '?' : Math.round(x))).join(' × ')} cm.${miss}` };
      }
      case 'muat': {
        const nw = v.muat.narrowest;
        return { text: `Muat: ${v.muat.headline.toLowerCase()}`, sub: `${nw && nw.width !== null ? `Narrowest walkway ${nw.width} cm, to ${nw.target}. ` : ''}${v.muat.reasons[0] ? `${v.muat.reasons[0]}. ` : ''}Drag it: walkways and door swings update as it moves.` };
      }
      case 'berbaloi': {
        const c = v.cost!;
        return { text: `Berbaloi: ${c.isSubtotal ? 'subtotal' : 'total'} ${fmtRM(c.known)}${c.isSubtotal ? '+' : ''}`, sub: c.isSubtotal ? `Not yet known: ${c.unknownLabels.join(', ').toLowerCase()}. So it's a subtotal, not a total.` : 'Every line has a source: listing, official rate or our estimate.' };
      }
      case 'pass': return { text: 'Your Muat Pass', sub: 'The layout, both answers and a delivery-day checklist on one page. The verdicts are worked out by fixed rules, not guessed by AI. Sizes an AI read from a listing are marked so you can check them.' };
    }
  }, [step, listing, v.muat, v.cost, room, a, facts]);

  return (
    <div className="demo">
      <div className="demo-body" style={{ gridTemplateColumns: step === 'title' ? '1fr' : '1fr 460px' }}>
        {step === 'title' && (
          <div style={{ display: 'grid', placeItems: 'center', textAlign: 'center' }}>
            <div>
              <div style={{ fontSize: 96, fontWeight: 800, letterSpacing: '-0.045em', lineHeight: 1 }}>Muat Tak?</div>
              <div style={{ fontSize: 30, color: 'var(--ink-2)', marginTop: 14, fontWeight: 500 }}>Muat · Berbaloi</div>
              <div style={{ fontSize: 18, color: 'var(--ink-3)', marginTop: 8 }}>fits · worth it</div>
            </div>
          </div>
        )}
        {step !== 'title' && (
          <div className="stage">
            {step === 'pick' ? (
              <ProductScene l={listing} />
            ) : step === 'room' ? (
              <div style={{ padding: 28, overflow: 'auto' }}><PlanSvg room={room} item={null} result={null} width={620} /></div>
            ) : step === 'pass' ? (
              <div style={{ padding: 28, overflow: 'auto' }}><PlanSvg room={room} item={v.placed} result={v.muat} width={620} /></div>
            ) : v.placed ? (
              <>
                <RoomScene room={room} item={v.placed} itemKind={listing.kind} itemColour={listing.colour} itemGlb={listing.model?.glb} result={v.muat}
                  onMove={(x, y) => setPos(listing.id, { x, y, rot: v.placed!.rot })} />
                <RoomBanner room={room} />
              </>
            ) : null}
          </div>
        )}
        {step !== 'title' && (
          <aside className="side" style={{ fontSize: 15 }}>
            <div className="tiles two">
              {(['muat', 'berbaloi'] as const).map((k) => {
                const st: VerdictState | null = k === 'muat' ? v.muatState : v.cost ? (v.cost.isSubtotal ? 'unknown' : 'yes') : null;
                const txt = k === 'berbaloi' && v.cost ? `${v.cost.isSubtotal ? 'Sub ' : ''}${fmtRM(v.cost.known)}` : undefined;
                return (
                  <div key={k} className="tile" aria-pressed={step === k}>
                    <div className="word">{k === 'muat' ? 'Muat' : 'Berbaloi'}</div>
                    <div className="gloss">{k === 'muat' ? 'fits' : 'worth it'}</div>
                    {k === 'berbaloi' && v.cost && txt ? <CostBadge subtotal={v.cost.isSubtotal} text={txt} /> : st ? <StateBadge state={st} text={txt} /> : <span className="small muted">…</span>}
                  </div>
                );
              })}
            </div>
            {step === 'room' && <div className="panel"><h2>{room.placeholder ? 'Example room' : 'Your room'}</h2>{facts.map((f) => <div key={f} className="small" style={{ padding: '2px 0' }}>{f}</div>)}</div>}
            {step === 'pick' && <ListingCard l={listing} />}
            {step === 'muat' && <div className="panel"><h2>Muat · {v.muat.headline}</h2><MuatList r={v.muat} /></div>}
            {step === 'berbaloi' && v.cost && <CostCard c={v.cost} listing={listing} />}
            {step === 'pass' && <PassSummary listing={listing} v={v} />}
          </aside>
        )}
      </div>
      <div className="caption">
        <div className="step">{n + 1} / {total}</div>
        <div>
          <div className="text">{caption.text}</div>
          {caption.sub && <div className="sub">{caption.sub}</div>}
        </div>
        <div className="keys"><span className="kbd">Space</span> next · <span className="kbd">←</span> back<br /><span className="kbd">Esc</span> exit</div>
      </div>
    </div>
  );
}

export function PassSummary({ listing, v }: { listing: Listing; v: ReturnType<typeof useVerdicts> }) {
  const checklist = [
    ...v.muat.reasons,
    ...(v.cost?.sellerQuestions.map((q) => `Ask the seller: ${q.en}`) ?? []),
    'Clear the way from the entrance to the room before the delivery.',
  ];
  return (
    <div className="panel">
      <h2>Muat Pass</h2>
      <h3>{listing.titleEn}</h3>
      <div className="row wrap" style={{ margin: '10px 0' }}>
        <StateBadge state={v.muatState} text={`Muat: ${v.muat.headline.toLowerCase()}`} />
        {v.cost && <CostBadge subtotal={v.cost.isSubtotal} text={`${v.cost.isSubtotal ? 'Subtotal' : 'Total'} ${fmtRM(v.cost.known)}`} />}
      </div>
      <div className="small muted">Delivery-day checklist</div>
      <ol style={{ paddingLeft: 18, margin: '6px 0 0', fontSize: 14, lineHeight: 1.45 }}>{checklist.map((c) => <li key={c}>{c}</li>)}</ol>
      <button className="btn" style={{ marginTop: 12 }} onClick={() => window.print()}>Print</button>
    </div>
  );
}
