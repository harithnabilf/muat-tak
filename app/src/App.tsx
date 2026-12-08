import { useEffect, useState } from 'react';
import { allListings, roomKey, useApp, useOptions, useRoom, type View } from './store';
import { AskGemini, SparkIcon } from './chat/AskGemini';
import { chatBase } from './chat/api';
import { AddListing } from './ui/AddListing';
import { Catalogue } from './ui/Catalogue';
import { CATALOG } from './data/catalog';
import { LISTINGS } from './data/listings';
import { Workspace } from './ui/Workspace';
import { Landing } from './ui/Landing';
import { ModelsPage } from './ui/Models';
import { RoomEditor, SharedRoom } from './ui/RoomEditor';
import { AccountButton, SignIn } from './ui/SignIn';
import { Logo, Mark } from './ui/brand';
import { Rail, RAIL_CATALOGUE, railGroups } from './ui/Rail';
import { ItemSheet } from './ui/Item3D';
import { RoomMenu } from './ui/RoomMenu';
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

export default function App() {
  const hash = useHash();
  const { listingId, setListing, setView, extraListings } = useApp();
  const hasRooms = useApp((s) => s.rooms.length > 0);
  const listings = allListings(extraListings);
  // None picked (the picked one tapped again in the rail): the room is shown on its own.
  const listing = listingId === null ? null : listings.find((l) => l.id === listingId) ?? null;
  const room = useRoom(), opt = useOptions();
  // A sheet belongs to the page it was opened on: going to another page closes it.
  const [addingAt, setAddingAt] = useState<string | null>(null);
  const [browsingAt, setBrowsingAt] = useState<string | null>(null);
  const [askingAt, setAskingAt] = useState<string | null>(null);
  // Ask Muat Tak? needs an AI server (the local proxy, or a public reader); without one it shows its saved answers only.
  const [canAsk, setCanAsk] = useState(false);
  useEffect(() => { let live = true; chatBase().then((b) => live && setCanAsk(!!b)); return () => { live = false; }; }, []);
  // The rail listing open in 3D, if any, and the page it was opened on.
  const [viewingAt, setViewingAt] = useState<{ at: string; id: string } | null>(null);
  const adding = addingAt === hash, browsing = browsingAt === hash, asking = askingAt === hash;
  // The rail keeps the hand-read listings, a choice from the catalogue, any you added, and the catalogue items
  // you picked or kept in your room.
  const kept = useApp((s) => s.inRoom[roomKey(s)]);
  const fromCatalogue = CATALOG.filter((l) => RAIL_CATALOGUE.includes(l.id) || l.id === listing?.id || kept?.includes(l.id));
  const rail = [...LISTINGS, ...fromCatalogue, ...extraListings];
  const viewing = viewingAt?.at === hash ? rail.find((l) => l.id === viewingAt.id) : undefined;

  useEffect(() => {
    const m = hash.match(/^#\/(muat|berbaloi)(?:\/([\w-]+))?/);
    if (m) { setView(m[1] as View); if (m[2] && listings.some((l) => l.id === m[2])) setListing(m[2]); }
  }, [hash]); // eslint-disable-line react-hooks/exhaustive-deps
  // #/demo: everything back to how the demo starts, then the new-room page (the floor plan comes first).
  const startDemo = useApp((s) => s.startDemo);
  useEffect(() => { if (hash.startsWith('#/demo')) { startDemo(); window.location.replace('#/room?new'); } }, [hash, startDemo]);

  if (hash.startsWith('#/demo')) return null; // being reset (the effect above), then on to a new room
  // Opening the site shows the landing page first; #/ (and every link back to the app) opens the app itself.
  if (hash === '' || hash === '#' || hash.startsWith('#/home')) return <Landing hasRoom={hasRooms} />;
  if (hash.startsWith('#/signin')) return <SignIn />;
  if (hash.startsWith('#/models')) return <ModelsPage listings={listings} />;
  if (hash.startsWith('#/room/')) return <SharedRoom code={hash.slice('#/room/'.length)} />;
  if (hash.startsWith('#/room')) return <RoomEditor key={hash.includes('?new') ? 'new' : 'edit'} />;
  if (hash.startsWith('#/app')) return <GetApp />;
  // Everything else opens the app itself: your room, or the example room until you make one.
  const sharing = hash.startsWith('#/shared'); // screenshots sent from the phone's Share menu

  return (
    <div className="app">
      <header className="topbar">
        <a className="logo-link" href="#/home" aria-label="Muat Tak? home"><span className="logo-full"><Logo height={24} /></span><Mark size={30} className="logo-mark" /></a>
        <div className="right">
          <button className="btn ask-btn" onClick={() => setAskingAt(hash)} aria-label="Ask Muat Tak?"><SparkIcon size={16} /><span className="ask-text">Ask Muat Tak?</span></button>
          <RoomMenu />
          {!hasRooms && <a className="btn primary" href="#/room">Create your room</a>}
          <AccountButton />
        </div>
      </header>
      <Rail items={rail} activeId={listing?.id ?? null} kept={kept} onPick={setListing} onView={(id) => setViewingAt({ at: hash, id })} onBrowse={() => setBrowsingAt(hash)} onAdd={() => setAddingAt(hash)} catalogCount={CATALOG.length - RAIL_CATALOGUE.length} />
      {viewing && (
        <ItemSheet groups={railGroups(rail)} l={viewing} activeId={listing?.id ?? null} kept={kept}
          onStep={(id) => setViewingAt({ at: hash, id })} onPick={(id) => { setListing(id); setViewingAt(null); }} onClose={() => setViewingAt(null)} />
      )}
      {adding && <AddListing onClose={() => setAddingAt(null)} />}
      {browsing && <Catalogue onClose={() => setBrowsingAt(null)} />}
      {asking && <AskGemini live={canAsk} onClose={() => setAskingAt(null)} onBrowse={() => { setAskingAt(null); setBrowsingAt(hash); }} />}
      {sharing && <SharedIn key={hash} hash={hash} />}
      <Workspace listing={listing} room={room} opt={opt} />
    </div>
  );
}
