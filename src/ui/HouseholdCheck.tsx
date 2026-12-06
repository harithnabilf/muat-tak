// Young children at home: the Children switch over the 3D room and its card. Everything is worked out from the
// room and the listings (muat/children): nothing to fill in, table corners included.
import type { Listing, Room } from '../data/types';
import { childToDo, type ChildFinding, type ChildPiece } from '../muat/children';
import type { Placed } from '../muat/roomChecks';
import { allListings, useApp } from '../store';
import { StateBadge } from './bits';
import { FixWith, ShoppingList } from './ChildShop';
import { CardHead, ICONS } from './Layers';

/** Every piece in the room for the children's checks, the new item last, each with its listing's words. */
export function childPieces(room: Room, placed: Placed | null, listing: Listing, extra: Listing[]): ChildPiece[] {
  const all = room.fixed.some((f) => f.listingId) ? allListings(extra) : [];
  const words = (l: Listing | undefined) => (l ? `${l.titleEn} ${l.titleOriginal}` : undefined);
  return [
    ...room.fixed.map((f) => ({ ...f, text: words(all.find((l) => l.id === f.listingId)) })),
    ...(placed ? [{ ...placed, label: `New ${placed.label.toLowerCase()}`, kind: listing.kind, text: words(listing) }] : []),
  ];
}

const STATE = { bad: 'no', warn: 'close', good: 'yes' } as const;

export function ChildCard({ findings }: { findings: ChildFinding[] }) {
  const n = childToDo(findings);
  return (
    <div className="panel layer-card child-card">
      <CardHead id="children">Young children</CardHead>
      <p className={`child-sum ${n ? 'todo' : 'ok'}`} aria-live="polite">
        {n ? `${n} thing${n > 1 ? 's' : ''} to make safe in this room` : 'Nothing on the plan to make safe'}
      </p>
      <ul className="seglist">
        {findings.filter((f) => f.tone !== 'good').map((f, i) => (
          <li key={`${f.topic}-${f.label}-${i}`} className="seg">
            <div className="row between"><span className="name">{f.label}</span><StateBadge state={STATE[f.tone]} text={f.badge} /></div>
            <div className="detail small">{f.text}</div>
            <FixWith finding={f} />
          </li>
        ))}
      </ul>
      <ShoppingList findings={findings} />
      <details className="disclose">
        <summary>Also check (not on the plan)</summary>
        <ul className="child-list small">
          <li>Socket covers on every socket a child can reach.</li>
          <li>Curtain and blind cords tied up out of reach, on a cord cleat: they are a strangling risk for small children.</li>
          <li>Finger guards or a door stopper on the room door.</li>
          <li>Coins, button batteries, magnets and medicines on high shelves, never in low drawers.</li>
          <li>Heavy things on the lowest shelves, and nothing tempting on top of tall furniture.</li>
          <li>A cot or bed away from windows, cords and wall-mounted shelves.</li>
        </ul>
      </details>
      <details className="disclose">
        <summary>About this check</summary>
        <p className="footnote">
          Storage from 60 cm is flagged to anchor (US law asks clothing storage from 68.6 cm to pass a tip-over test, and
          furniture makers advise anchoring every wardrobe, chest and bookcase). Table corners are read from the listing:
          one that says round, oval or rounded corners has none to guard; anything else is taken as square. Furniture within
          {' '}45 cm of a window, 25 to 130 cm tall, counts as a step up to it.{' '}
          <a href="https://www.anchorit.gov/" target="_blank" rel="noreferrer">Anchor It! tip-over advice ↗</a>
        </p>
      </details>
    </div>
  );
}

/** While the Children need is off: one line and a switch, so a parent sees it without opening anything. */
export function ChildPrompt() {
  const set = useApp((s) => s.setHousehold);
  return (
    <div className="panel child-prompt">
      <span className="layer-icon" aria-hidden="true">{ICONS.children}</span>
      <label htmlFor="young-children" className="child-prompt-text">
        <strong>Baby or young child at home?</strong>
        <span className="small muted">Check what can tip over, sharp corners and windows a child could climb to.</span>
      </label>
      <input id="young-children" className="switch" type="checkbox" role="switch" checked={false} onChange={(e) => set('youngChildren', e.target.checked)} />
    </div>
  );
}
