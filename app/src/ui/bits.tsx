import type { SourceStatus } from '../data/types';
import type { VerdictState } from '../verdict';

const ICONS: Record<VerdictState, React.ReactNode> = {
  yes: <path d="M4 10.5l3.5 3.5L16 5.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />,
  handling: (
    <>
      <path d="M3 10.5l3 3 6.5-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="14" r="2.6" fill="currentColor" />
    </>
  ),
  close: <path d="M4 8c2-2 4 2 6 0s4-2 6 0M4 13c2-2 4 2 6 0s4-2 6 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />,
  no: <path d="M5.5 5.5l9 9m0-9l-9 9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />,
  unknown: <path d="M7.2 7.4a2.9 2.9 0 1 1 3.9 2.7c-.8.3-1.1.9-1.1 1.7v.6M10 15.2v.1" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />,
};

export const STATE_WORDS: Record<VerdictState, string> = {
  yes: 'Yes',
  handling: 'Yes, with handling',
  close: 'Tight',
  no: 'No',
  unknown: 'Unknown',
};

export function StateBadge({ state, text, big }: { state: VerdictState; text?: string; big?: boolean }) {
  return (
    <span className={`badge ${state}${big ? ' big' : ''}`} role="status">
      <svg viewBox="0 0 20 20" aria-hidden="true">{ICONS[state]}</svg>
      {text ?? STATE_WORDS[state]}
    </span>
  );
}

/** A price is not a verdict: a full total is shown plainly, a subtotal in the unknown style. */
export function CostBadge({ subtotal, text }: { subtotal: boolean; text: string }) {
  return subtotal ? <StateBadge state="unknown" text={text} /> : <span className="badge plain" role="status">{text}</span>;
}

const SRC_WORDS: Record<SourceStatus, string> = {
  stated: 'from listing',
  official: 'official',
  estimated: 'estimate',
  unknown: 'unknown, ask',
  placeholder: 'example',
  measured: 'measured',
};

/** A source as people see it: "Read by AI (model) from the listing's text: …" shows as "From the listing's text: …". */
const plainSource = (s: string | undefined) => s?.replace(/^Read by .*?\) from /, 'From ');

export function Src({ status, title, text, source }: { status: SourceStatus; title?: string; text?: string; source?: string }) {
  return <span className={`src ${status}`} title={plainSource(title ?? source)}>{text ?? SRC_WORDS[status]}</span>;
}

export const fmtRM = (n: number) => `RM ${n.toLocaleString('en-MY', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
export const fmtCm = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${Math.round(n)} cm`);

export function KindIcon({ kind, size = 28 }: { kind: string; size?: number }) {
  const s = { width: size, height: size };
  const common = { fill: 'none', stroke: '#0a0a0a', strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  if (kind === 'sofa') return <svg viewBox="0 0 32 32" style={s}><path {...common} d="M6 14v-3a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v3M4 15a2 2 0 0 1 4 0v3h16v-3a2 2 0 0 1 4 0v8H4zM7 23v2M25 23v2" /></svg>;
  if (kind === 'wardrobe') return <svg viewBox="0 0 32 32" style={s}><path {...common} d="M8 4h16v22H8zM16 4v22M14 14v3M18 14v3M9 26v2M23 26v2" /></svg>;
  if (kind === 'bookcase') return <svg viewBox="0 0 32 32" style={s}><path {...common} d="M9 3h14v26H9zM9 10h14M9 16h14M9 22h14" /></svg>;
  if (kind === 'bed') return <svg viewBox="0 0 32 32" style={s}><path {...common} d="M4 22V9M4 17h24v5M28 22v-5M8 17v-3h7v3" /></svg>;
  if (kind === 'desk') return <svg viewBox="0 0 32 32" style={s}><path {...common} d="M3 11h26M5 11v14M27 11v14M19 11v8h8" /></svg>;
  if (kind === 'drawers') return <svg viewBox="0 0 32 32" style={s}><path {...common} d="M6 5h20v21H6zM6 10.5h20M6 15.5h20M6 20.5h20M14 8h4M14 13h4M14 18h4M14 23h4" /></svg>;
  if (kind === 'chair') return <svg viewBox="0 0 32 32" style={s}><path {...common} d="M10 4h12v11H10zM8 17h16M16 17v6M9 27l7-4 7 4M16 23v4" /></svg>;
  if (kind === 'tv') return <svg viewBox="0 0 32 32" style={s}><path {...common} d="M3 18h26v7H3zM16 18v7M6 25v2M26 25v2M9 5h14v10H9z" /></svg>;
  return <svg viewBox="0 0 32 32" style={s}><path {...common} d="M6 8h20v16H6z" /></svg>;
}

/**
 * A centred page (welcome, sign-in, a shared room) on the 12-column grid: the full width on phones,
 * 10 columns on large phones, 8 or 9 on tablets, then 7 or 6 (narrow: 5, then 4) on laptops and up.
 */
export function CenteredPage({ narrow = false, className = '', cardClass = '', children }: { narrow?: boolean; className?: string; cardClass?: string; children: React.ReactNode }) {
  return (
    <div className={`welcome ${className}`.trim()}>
      <div className="container">
        <div className="grid-row justify-content-center">
          <div className={narrow ? 'col-12 col-sm-10 col-md-8 col-lg-5 col-xl-4' : 'col-12 col-sm-10 col-md-9 col-lg-7 col-xl-6'}>
            <div className={`welcome-card ${cardClass}`.trim()}>{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
