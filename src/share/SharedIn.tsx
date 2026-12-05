// #/shared…: the phone's share sheet sent screenshots here. Open them in "Add a listing" and read
// them at once; or, if it's a floor plan, hand the image to the room editor's plan sheet.
import { useEffect, useRef, useState } from 'react';
import { AddListing } from '../ui/AddListing';
import { forgetShared, handOverPlan, loadShared, type Shared } from './inbox';
import './share.css';

type State = { s: 'loading' } | { s: 'ready'; shared: Shared } | { s: 'failed'; why: string } | { s: 'typing' };

export function SharedIn({ hash }: { hash: string }) {
  const [st, setSt] = useState<State>({ s: 'loading' });
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let live = true; // App keys this by the address, so a new share starts fresh
    loadShared(hash).then((shared) => live && setSt({ s: 'ready', shared }), (e: Error) => live && setSt({ s: 'failed', why: e.message }));
    return () => { live = false; };
  }, [hash]);

  useEffect(() => { if (st.s === 'failed') close.current?.focus(); }, [st.s]);

  // Leave #/shared without keeping it in history, so Back doesn't reopen a share that is gone.
  const leave = (to: string) => window.location.replace(to);
  const done = (shared?: Shared) => { if (shared) forgetShared(shared); leave('#/muat'); };

  if (st.s === 'ready') {
    const shared = st.shared;
    const toPlan = async () => { await handOverPlan(shared); forgetShared(shared); leave('#/room?plan'); };
    return <AddListing shared={shared} onClose={() => done(shared)} onPlan={toPlan} />;
  }
  if (st.s === 'typing') return <AddListing onClose={() => done()} />;

  return (
    <div className="sheet-backdrop">
      <div className="sheet share-sheet" role="dialog" aria-modal="true" aria-labelledby="shared-title" aria-busy={st.s === 'loading'}>
        <h2 id="shared-title">{st.s === 'loading' ? 'Opening your screenshot…' : "Couldn't open the share"}</h2>
        {st.s === 'loading' ? (
          <div className="share-wait" aria-hidden="true"><span /><span /><span /></div>
        ) : (
          <>
            <p>{st.why}</p>
            <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn" ref={close} onClick={() => done()}>Close</button>
              <button className="btn primary" onClick={() => setSt({ s: 'typing' })}>Add a listing here</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
