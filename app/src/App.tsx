import { useEffect, useState } from 'react';
import type { Listing } from './data/types';
import { allListings, useApp, useOptions, useRoom, type View } from './store';
import { KindIcon, fmtRM } from './ui/bits';
import { AddListing } from './ui/AddListing';
import { Catalogue } from './ui/Catalogue';
import { CATALOG } from './data/catalog';
import { LISTINGS } from './data/listings';
import { Workspace } from './ui/Workspace';
import { Demo } from './ui/Demo';
import { ModelsPage } from './ui/Models';
import { RoomEditor, SharedRoom } from './ui/RoomEditor';
import { AccountButton, SignIn } from './ui/SignIn';
import { Logo } from './ui/brand';
import { Landing } from './ui/Landing';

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
  const a = l.assembled;
  const size = [a.l.value, a.w.value, a.h.value].map((x) => (x === null ? '?' : Math.round(x))).join(' × ');
  const price = l.price.value === null ? 'price unknown' : l.currency === 'CNY' ? `¥${l.price.value}` : fmtRM(l.price.value);
  return (
    <button className="chip" aria-pressed={active} onClick={onClick}>
      <div className="thumb"><KindIcon kind={l.kind} /></div>
      <div>
        <div className="t1">{l.titleEn}</div>
        <div className="t2">{l.platform === 'ikea' ? 'IKEA' : l.platform[0].toUpperCase() + l.platform.slice(1)} · {price}</div>
        <div className="t2">{size} cm</div>
      </div>
    </button>
  );
}

const VIEWS: { v: View; word: string; gloss: string }[] = [
  { v: 'muat', word: 'Muat', gloss: 'fits' },
  { v: 'berbaloi', word: 'Berbaloi', gloss: 'worth it' },
];

export default function App() {
  const hash = useHash();
  const { listingId, setListing, view, setView, extraListings } = useApp();
  const hasRoom = useApp((s) => s.room !== null);
  const listings = allListings(extraListings);
  const listing = listings.find((l) => l.id === listingId) ?? listings[0];
  const room = useRoom(), opt = useOptions();
  // A sheet belongs to the page it was opened on: going to another page closes it.
  const [addingAt, setAddingAt] = useState<string | null>(null);
  const [browsingAt, setBrowsingAt] = useState<string | null>(null);
  const adding = addingAt === hash, browsing = browsingAt === hash;
  // The rail keeps the hand-read listings, any you added, and the catalogue item you picked.
  const picked = CATALOG.find((l) => l.id === listing.id);
  const rail = [...(picked ? [picked] : []), ...LISTINGS, ...extraListings];

  useEffect(() => {
    const m = hash.match(/^#\/(muat|berbaloi)(?:\/([\w-]+))?/);
    if (m) { setView(m[1] as View); if (m[2] && listings.some((l) => l.id === m[2])) setListing(m[2]); }
  }, [hash]); // eslint-disable-line react-hooks/exhaustive-deps

  if (hash.startsWith('#/signin')) return <SignIn />;
  if (hash.startsWith('#/home')) return <Landing hasRoom={hasRoom} />;
  if (hash.startsWith('#/models')) return <ModelsPage listings={listings} />;
  if (hash.startsWith('#/demo')) return <Demo listing={listing} room={room} opt={opt} />;
  if (hash.startsWith('#/room/')) return <SharedRoom code={hash.slice('#/room/'.length)} />;
  if (hash.startsWith('#/room')) return <RoomEditor />;
  if (!hasRoom && !hash.startsWith('#/example') && !hash.match(/^#\/(muat|berbaloi)/)) return <Landing hasRoom={false} />;

  return (
    <div className="app">
      <header className="topbar">
        <a className="logo-link" href="#/home"><Logo height={24} /><small>Will it fit?</small></a>
        <nav className="center segmented" aria-label="Verdict">
          {VIEWS.map((x) => (
            <button key={x.v} aria-pressed={view === x.v} onClick={() => setView(x.v)}>{x.word} <small>{x.gloss}</small></button>
          ))}
        </nav>
        <div className="right">
          <a className="btn" href="#/room">{hasRoom ? 'Your room' : 'Create your room'}</a>
          <a className="btn" href="#/models">3D models</a>
          <a className="btn primary" href="#/demo">Demo</a>
          <AccountButton />
        </div>
      </header>
      <div className="rail" role="list">
        <button className="chip add browse" onClick={() => setBrowsingAt(hash)}>
          <div className="thumb" aria-hidden="true"><KindIcon kind="drawers" /></div>
          <div><div className="t1">Browse {CATALOG.length} more</div><div className="t2">Lazada catalogue: which fit your room</div></div>
        </button>
        {rail.map((l) => <Chip key={l.id} l={l} active={l.id === listing.id} onClick={() => setListing(l.id)} />)}
        <button className="chip add" onClick={() => setAddingAt(hash)} aria-label="Add a listing">
          <div className="thumb" aria-hidden="true">+</div>
          <div><div className="t1">Add a listing</div><div className="t2">Screenshot or type it in</div></div>
        </button>
      </div>
      {adding && <AddListing onClose={() => setAddingAt(null)} />}
      {browsing && <Catalogue onClose={() => setBrowsingAt(null)} />}
      <Workspace listing={listing} room={room} opt={opt} />
    </div>
  );
}
