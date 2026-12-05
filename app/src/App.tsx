import { useEffect, useState } from 'react';
import type { Listing } from './data/types';
import { useLepas } from './solver/client';
import { worstState } from './solver/types';
import { allListings, useApp, useOptions, useRoom, useRoute, type View } from './store';
import { KindIcon, StateBadge } from './ui/bits';
import { AddListing } from './ui/AddListing';
import { Workspace } from './ui/Workspace';
import { Demo } from './ui/Demo';
import { ModelsPage } from './ui/Models';

function useHash(): string {
  const [h, setH] = useState(window.location.hash);
  useEffect(() => {
    const on = () => setH(window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return h;
}

function Chip({ l, active, onClick }: { l: Listing; active: boolean; onClick: () => void }) {
  const route = useRoute(), opt = useOptions();
  const { results } = useLepas(l, route, opt);
  const st = results ? worstState(results.map((r) => r.state)) : null;
  return (
    <button className="chip" aria-pressed={active} onClick={onClick}>
      <div className="thumb"><KindIcon kind={l.kind} /></div>
      <div>
        <div className="t1">{l.titleEn}</div>
        <div className="t2">{l.platform === 'ikea' ? 'IKEA' : l.platform[0].toUpperCase() + l.platform.slice(1)} · {l.boxes.reduce((s, b) => s + b.count, 0)} box{l.boxes.reduce((s, b) => s + b.count, 0) > 1 ? 'es' : ''}</div>
        <div className="dots">{st ? <StateBadge state={st} text={`Lepas: ${st === 'no' ? 'no path' : st === 'handling' ? 'with handling' : st === 'close' ? 'too close' : st}`} /> : <span className="t2">checking…</span>}</div>
      </div>
    </button>
  );
}

const VIEWS: { v: View; word: string; gloss: string }[] = [
  { v: 'lepas', word: 'Lepas', gloss: 'gets in' },
  { v: 'muat', word: 'Muat', gloss: 'fits' },
  { v: 'berbaloi', word: 'Berbaloi', gloss: 'worth it' },
];

export default function App() {
  const hash = useHash();
  const { listingId, setListing, view, setView, extraListings } = useApp();
  const listings = allListings(extraListings);
  const listing = listings.find((l) => l.id === listingId) ?? listings[0];
  const route = useRoute(), room = useRoom(), opt = useOptions();
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const m = hash.match(/^#\/(lepas|muat|berbaloi)(?:\/([\w-]+))?/);
    if (m) { setView(m[1] as View); if (m[2] && listings.some((l) => l.id === m[2])) setListing(m[2]); }
  }, [hash]); // eslint-disable-line react-hooks/exhaustive-deps

  if (hash.startsWith('#/models')) return <ModelsPage listings={listings} />;
  if (hash.startsWith('#/demo')) return <Demo listings={listings} route={route} room={room} opt={opt} />;

  return (
    <div className="app">
      <header className="topbar">
        <div className="wordmark">Muat Tak? <small>Will it fit?</small></div>
        <nav className="center segmented" aria-label="Verdict">
          {VIEWS.map((x) => (
            <button key={x.v} aria-pressed={view === x.v} onClick={() => setView(x.v)}>{x.word} <small>{x.gloss}</small></button>
          ))}
        </nav>
        <div className="right">
          <a className="btn" href="#/models">Hi3D models</a>
          <a className="btn primary" href="#/demo">Demo</a>
        </div>
      </header>
      <div className="rail" role="list">
        {listings.map((l) => <Chip key={l.id} l={l} active={l.id === listing.id} onClick={() => setListing(l.id)} />)}
        <button className="chip add" onClick={() => setAdding(true)} aria-label="Add a listing">
          <div className="thumb" aria-hidden="true">+</div>
          <div><div className="t1">Add a listing</div><div className="t2">Screenshot or type it in</div></div>
        </button>
      </div>
      {adding && <AddListing onClose={() => setAdding(false)} />}
      <Workspace listing={listing} route={route} room={room} opt={opt} />
    </div>
  );
}
