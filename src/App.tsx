import { useEffect, useState } from 'react';
import { allListings, useApp, useOptions, useRoom, type View } from './store';
import { AskGemini } from './chat/AskGemini';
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
import { Rail } from './ui/Rail';
import { GetApp } from './share/GetApp';
import { SharedIn } from './share/SharedIn';

function useHash(): string {
  const [h, setH] = useState(window.location.hash);
  useEffect(() => {
    const on = () => setH(window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return h;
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
  const [askingAt, setAskingAt] = useState<string | null>(null);
  const adding = addingAt === hash, browsing = browsingAt === hash, asking = askingAt === hash;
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
  if (hash.startsWith('#/app')) return <GetApp />;
  const sharing = hash.startsWith('#/shared'); // screenshots sent from the phone's Share menu
  if (!hasRoom && !sharing && !hash.startsWith('#/example') && !hash.match(/^#\/(muat|berbaloi)/)) return <Landing hasRoom={false} />;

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
      <Rail items={rail} activeId={listing.id} onPick={setListing} onBrowse={() => setBrowsingAt(hash)} onAdd={() => setAddingAt(hash)} catalogCount={CATALOG.length} onAsk={() => setAskingAt(hash)} />
      {adding && <AddListing onClose={() => setAddingAt(null)} />}
      {browsing && <Catalogue onClose={() => setBrowsingAt(null)} />}
      {asking && <AskGemini onClose={() => setAskingAt(null)} onBrowse={() => { setAskingAt(null); setBrowsingAt(hash); }} />}
      {sharing && <SharedIn key={hash} hash={hash} />}
      <Workspace listing={listing} room={room} opt={opt} />
    </div>
  );
}
