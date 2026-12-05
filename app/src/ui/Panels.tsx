import { useState } from 'react';
import type { CostResult } from '../berbaloi/cost';
import { LISTINGS } from '../data/listings';
import type { Listing } from '../data/types';
import type { MuatResult } from '../muat/roomChecks';
import { WALKWAY_DEFAULTS } from '../muat/roomChecks';
import type { BoxResult, Meas, Route, Segment, SegmentResult } from '../solver/types';
import { useApp } from '../store';
import { Src, StateBadge, fmtCm, fmtRM } from './bits';

const PLATFORM: Record<string, string> = { ikea: 'IKEA Malaysia', taobao: 'Taobao', shopee: 'Shopee', lazada: 'Lazada', other: 'Other' };

const LISTING_IDS = new Set(LISTINGS.map((x) => x.id));

export function ListingCard({ l }: { l: Listing }) {
  const remove = useApp((s) => s.removeListing);
  const dims = l.assembled;
  return (
    <div className="panel">
      <div className="row between">
        <h2 style={{ margin: 0 }}>{PLATFORM[l.platform]} listing</h2>
        <span className="row" style={{ gap: 12 }}>
          {!LISTING_IDS.has(l.id) && <button className="link small" onClick={() => remove(l.id)}>Remove</button>}
          {l.url && <a className="small" href={l.url} target="_blank" rel="noreferrer">Open listing ↗</a>}
        </span>
      </div>
      <h3 style={{ marginTop: 8 }}>{l.titleEn}</h3>
      {l.titleOriginal !== l.titleEn && <div className="muted small" lang={l.platform === 'taobao' ? 'zh' : undefined}>{l.titleOriginal}</div>}
      <div className="row wrap" style={{ marginTop: 10, gap: 14 }}>
        <div>
          <div className="small muted">Price</div>
          <div style={{ fontWeight: 600 }}>{l.price.value === null ? '—' : l.currency === 'CNY' ? `¥${l.price.value}` : fmtRM(l.price.value)} <Src status={l.price.status} source={l.price.source} /></div>
        </div>
        <div>
          <div className="small muted">Assembled (w × d × h)</div>
          <div style={{ fontWeight: 600 }}>
            {fmtCm(dims.l.value)} × {fmtCm(dims.w.value)} × {dims.h.value === null ? <span style={{ color: 'var(--close)' }}>not stated</span> : fmtCm(dims.h.value)}
          </div>
        </div>
      </div>
      <div className="small muted" style={{ marginTop: 10 }}>Shipping boxes</div>
      {l.boxes.map((b, i) => (
        <div key={i} className="row between small" style={{ padding: '4px 0', borderTop: i ? '1px solid var(--line-2)' : undefined }}>
          <span>{b.count > 1 ? `${b.count} × ` : ''}{b.label}</span>
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>
            {[b.l.value, b.w.value, b.h.value].map((v) => (v === null ? '?' : Math.round(v))).join(' × ')} cm · {b.kg.value ?? '?'} kg <Src status={b.l.status} source={b.l.source} />
          </span>
        </div>
      ))}
      {l.missing.map((m) => (
        <div key={m.field} className="row small" style={{ marginTop: 8, color: 'var(--close)' }}>
          <StateBadge state="unknown" text="Seller didn't state this" /> {m.field}
        </div>
      ))}
      <div className="small muted" style={{ marginTop: 8 }}>{l.provenance}{l.placeholder ? ' · PLACEHOLDER' : ''}</div>
    </div>
  );
}

const FIELD_LABELS: Record<string, string> = {
  width: 'width', height: 'height', ceiling: 'ceiling', widthIn: 'width in', widthOut: 'width out', riser: 'riser', tread: 'tread',
  headroom: 'headroom', depth: 'depth', totalWidth: 'total width', gap: 'gap', railHeight: 'rail', doorWidth: 'door w', doorHeight: 'door h',
  carWidth: 'car w', carDepth: 'car d', carHeight: 'car h',
};

function MeasField({ seg, field, m }: { seg: Segment; field: string; m: Meas }) {
  const edit = useApp((s) => s.editRoute);
  const [v, setV] = useState<string>(m.value === null ? '' : String(m.value));
  const commit = () => {
    const n = parseFloat(v);
    if (v.trim() === '') edit(seg.id, field, null);
    else if (Number.isFinite(n) && n > 0 && n < 2000) edit(seg.id, field, n);
  };
  return (
    <label className="meas" title={m.status === 'placeholder' ? 'Placeholder, not measured' : m.note ?? m.status}>
      {FIELD_LABELS[field] ?? field}
      <input inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} aria-label={`${seg.label} ${FIELD_LABELS[field] ?? field} in cm`} />
      <span className={`src ${m.status}`} style={{ padding: '0 3px' }}>{m.status === 'placeholder' ? 'P' : m.status === 'measured' ? 'M' : m.status === 'unknown' ? '?' : 'E'}</span>
    </label>
  );
}

export function RouteList({ route, result, activeId, editable }: { route: Route; result: BoxResult | null; activeId?: string; editable: boolean }) {
  return (
    <ul className="seglist">
      {route.segments.map((seg) => {
        const r: SegmentResult | undefined = result?.segments.find((s) => s.segmentId === seg.id);
        const fields = Object.entries(seg).filter(([, v]) => v && typeof v === 'object' && 'status' in (v as object)) as [string, Meas][];
        return (
          <li key={seg.id} className={`seg${activeId === seg.id ? ' active' : ''}`}>
            <div className="row between">
              <span className="name">{seg.label}{seg.kind === 'landing' && seg.repeat ? ` ×${seg.repeat}` : ''}</span>
              {r ? <StateBadge state={r.state} text={r.state === 'no' && r.searched ? 'No path found' : undefined} /> : <span className="small muted">…</span>}
            </div>
            {r && <div className="head">{r.headline}</div>}
            {r && activeId === seg.id && <div className="detail">{r.detail}</div>}
            {editable && <div>{fields.map(([k, m]) => <MeasField key={`${k}-${m.value}`} seg={seg} field={k} m={m} />)}</div>}
          </li>
        );
      })}
    </ul>
  );
}

export function MuatList({ r, thresholds = WALKWAY_DEFAULTS }: { r: MuatResult; thresholds?: typeof WALKWAY_DEFAULTS }) {
  return (
    <>
      <ul className="seglist">
        {r.walkways.map((w) => (
          <li key={w.target} className="seg row between">
            <span>Walkway to {w.target.replace(/^the /, 'the ')}</span>
            <StateBadge state={w.state === 'green' ? 'yes' : w.state === 'amber' ? 'close' : 'no'} text={w.width === null ? 'Blocked' : `${w.width} cm`} />
          </li>
        ))}
        {r.swings.map((s) => (
          <li key={s.swing.id} className="seg row between">
            <span>{s.swing.label} swing</span>
            <StateBadge state={s.maxAngle >= 90 ? 'yes' : 'no'} text={s.maxAngle >= 90 ? 'Opens fully' : `Opens ${s.maxAngle}°`} />
          </li>
        ))}
      </ul>
      <div className="small muted" style={{ marginTop: 8 }}>
        Walkway colours are our defaults, not a standard: {thresholds.green} cm or more is clear, {thresholds.amber}–{thresholds.green} cm is tight, under {thresholds.amber} cm blocks the way. Widths are measured on a 5 cm grid.
      </div>
    </>
  );
}

export function CostCard({ c, listing }: { c: CostResult; listing: Listing }) {
  const zone = useApp((s) => s.ikeaZone), setZone = useApp((s) => s.setZone);
  const asm = useApp((s) => s.includeAssembly), setAsm = useApp((s) => s.setAssembly);
  const [copied, setCopied] = useState<number | null>(null);
  return (
    <div className="panel">
      <h2>Berbaloi · landed cost</h2>
      <table className="cost">
        <tbody>
          {c.lines.map((x) => (
            <tr key={x.id}>
              <td>
                <div>{x.label}</div>
                <div style={{ marginTop: 3 }}><Src status={x.status} title={x.source} />{x.note && <span className="small muted"> {x.note}</span>}</div>
              </td>
              <td className="v">{x.value === null ? <span style={{ color: 'var(--unk)' }}>unknown</span> : fmtRM(x.value)}</td>
            </tr>
          ))}
          <tr className="total">
            <td>{c.isSubtotal ? 'Subtotal (not the total)' : 'Total, delivered to your floor'}</td>
            <td className="v">{fmtRM(c.known)}{c.isSubtotal ? '+' : ''}</td>
          </tr>
        </tbody>
      </table>
      {c.isSubtotal && <div className="small" style={{ marginTop: 8, color: 'var(--close)' }}>Not yet known: {c.unknownLabels.join(', ')}. The real total is higher than this subtotal.</div>}
      {c.warnings.map((w) => <div key={w} className="small" style={{ marginTop: 8, color: 'var(--no)' }}>{w}</div>)}
      {listing.platform === 'ikea' && (
        <div className="row wrap" style={{ marginTop: 12 }}>
          <span className="small muted">Your IKEA delivery zone:</span>
          <div className="segmented">
            {(['A', 'B', 'C'] as const).map((z) => <button key={z} aria-pressed={zone === z} onClick={() => setZone(zone === z ? null : z)}>{z}</button>)}
          </div>
          <label className="small row"><input type="checkbox" checked={asm} onChange={(e) => setAsm(e.target.checked)} /> Add assembly</label>
        </div>
      )}
      {c.sellerQuestions.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div className="small muted">Ask the seller</div>
          {c.sellerQuestions.map((q, i) => (
            <div key={i} className="question">
              <div className="orig" lang={/[一-鿿]/.test(q.original) ? 'zh' : undefined}>{q.original}</div>
              {q.en !== q.original && <div className="en">{q.en}</div>}
              <button className="btn" style={{ marginTop: 6, padding: '4px 10px', fontSize: 12 }} onClick={() => { navigator.clipboard?.writeText(q.original); setCopied(i); }}>{copied === i ? 'Copied' : 'Copy'}</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
