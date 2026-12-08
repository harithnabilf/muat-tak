// The switches over the 3D room (what to show on its floor) and the card each one adds to the side panel.
// Like a toolbar of toggles on Apple platforms: an icon with its name under it, the pressed one filled.
import { useMemo, type ReactNode } from 'react';
import { fengShuiGuide } from '../data/fengShuiGuide';
import type { Room } from '../data/types';
import type { Finding } from '../muat/fengShui';
import { fromDoorWall, roomHeading, suggestedPrayer } from '../muat/direction';
import { mobilityTip } from '../muat/household';
import { newPrayer } from '../muat/prayer';
import { roomPlace, WINDOW_HEAD, WINDOW_SILL, type SunResult } from '../muat/sun';
import { doorWidths, turningSpace } from '../muat/layers';
import { WHEELCHAIR_TURN, WHEELCHAIR_WALKWAY, type MuatResult, type Placed } from '../muat/roomChecks';
import { useApp, useHasRoom, type Layers } from '../store';

const icon = (children: ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
export const ICONS = {
  wheelchair: icon(<><circle cx="10" cy="4.2" r="1.7" fill="currentColor" stroke="none" /><path d="M10 7.5v5.5h5.5l2.5 5.5" /><path d="M7.2 10.6a5.6 5.6 0 1 0 8.3 6.4" /></>),
  fengShui: icon(<><circle cx="12" cy="12" r="9" /><path d="M12 3a4.5 4.5 0 0 1 0 9a4.5 4.5 0 0 0 0 9" /><circle cx="12" cy="7.5" r="1.1" fill="currentColor" stroke="none" /><circle cx="12" cy="16.5" r="1.1" /></>),
  sun: icon(<><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" /></>),
  qibla: icon(<><circle cx="12" cy="12" r="9" /><path d="M12 5.5l2.6 6.5L12 18.5 9.4 12z" fill="currentColor" fillOpacity="0.25" /></>),
  children: icon(<><circle cx="12" cy="4.6" r="2.4" fill="currentColor" stroke="none" /><path d="M6.5 9.8l5.5 1.4 5.5-1.4M12 11.2v4.3M12 15.5l-3.4 5M12 15.5l3.4 5" /></>),
};

export type LayerId = 'wheelchair' | 'children' | keyof Layers;
export const NAMES: Record<LayerId, string> = { wheelchair: 'Wheelchair', children: 'Children', fengShui: 'Feng Shui', sun: 'Sun', qibla: 'Qibla' };
const HINTS: Record<LayerId, string> = {
  wheelchair: 'Someone uses a wheelchair: show where it can go, the door widths and room to turn',
  children: 'A baby or young child at home: show what can tip over, sharp corners and what a child could climb to a window',
  fengShui: 'Show Feng Shui placement tips on the room',
  sun: 'Show where the sun comes in and what gets hot',
  qibla: 'Show the qibla and a place to pray',
};

/** The layers this build offers, in order. */
export const LAYER_IDS: LayerId[] = ['wheelchair', 'children', 'fengShui', 'sun', 'qibla'];

/** Whether a need is switched on, and how to switch it: the wheelchair and children are the household's. */
export function useLayer() {
  const household = useApp((s) => s.household), setHousehold = useApp((s) => s.setHousehold);
  const layers = useApp((s) => s.layers), setLayer = useApp((s) => s.setLayer);
  const on = (id: LayerId) => (id === 'wheelchair' ? household.mobility : id === 'children' ? household.youngChildren : layers[id]);
  const set = (id: LayerId, v: boolean) => (id === 'wheelchair' ? setHousehold('mobility', v) : id === 'children' ? setHousehold('youngChildren', v) : setLayer(id, v));
  return { on, set };
}

/** Sun and Qibla work from which way the room faces; until that is set they can't be switched on. */
const NEEDS_FACING: LayerId[] = ['sun', 'qibla'];

export function LayerBar({ counts, faces }: {
  /** Things to fix that a switched-on need found (shown as a badge on its switch). */
  counts?: Partial<Record<LayerId, number>>;
  /** Whether the room's direction is known (from the compass, or typed in Edit room). */
  faces: boolean;
}) {
  const { on, set } = useLayer();
  return (
    <div className="layer-bar" role="group" aria-label="Your needs: show on the room">
      {LAYER_IDS.map((id) => {
        const blocked = !faces && NEEDS_FACING.includes(id);
        const n = on(id) && !blocked ? counts?.[id] ?? 0 : 0;
        // Blocked, a tap goes to where the direction is set instead of switching on a need that can't work.
        const tap = () => { if (blocked) window.location.hash = '#/room?facing'; else set(id, !on(id)); };
        return (
          <button key={id} className={`layer-${id}${blocked ? ' needs-facing' : ''}`} aria-pressed={on(id) && !blocked} onClick={tap}
            title={blocked ? `${NAMES[id]} needs to know which way the room faces. Tap to set it.` : HINTS[id]}
            aria-label={blocked ? `${NAMES[id]}, needs the room's direction: opens Edit room` : n ? `${NAMES[id]}, ${n} to fix` : undefined}>
            {ICONS[id]}
            <span>{NAMES[id]}</span>
            {n > 0 && <b className="layer-count" aria-hidden="true">{n}</b>}
          </button>
        );
      })}
    </div>
  );
}

export function CardHead({ id, children }: { id: LayerId; children?: ReactNode }) {
  const { set } = useLayer();
  const off = () => set(id, false);
  return (
    <div className="layer-head">
      <span className="layer-icon">{ICONS[id]}</span>
      <h2>{children ?? NAMES[id]}</h2>
      <button className="link small" onClick={off} aria-label={`Hide ${NAMES[id]}`}>Hide</button>
    </div>
  );
}

export function WheelchairCard({ room, result }: { room: Room; result: MuatResult }) {
  const doors = doorWidths(room), turn = turningSpace(result);
  // Every walkway counts here, ones the room already had included: they are what the person meets.
  const narrowest = result.walkways.reduce<MuatResult['narrowest']>((m, w) => (m === null || (w.width ?? -1) < (m.width ?? -1) ? w : m), null);
  return (
    <div className="panel layer-card">
      <CardHead id="wheelchair" />
      {(doors.some((d) => !d.ok) || (turn && !turn.ok)) && (
        <ul className="fit-problems">
          {doors.filter((d) => !d.ok).map((d) => <li key={d.id} className="fit-problem close">{d.label} is {d.width} cm wide, under {WHEELCHAIR_WALKWAY.amber} cm</li>)}
          {turn && !turn.ok && <li className="fit-problem close">No room to turn round: {turn.d} cm of the {WHEELCHAIR_TURN} cm a chair needs</li>}
        </ul>
      )}
      <p className="small" aria-live="polite">{mobilityTip(narrowest, room.doors.length > 0)}</p>
      <details className="disclose">
        <summary>About this check</summary>
        <p className="footnote">
          Walkways are checked at {WHEELCHAIR_WALKWAY.green} cm and a turn needs a {WHEELCHAIR_TURN} cm circle: the figures of the Malaysian accessibility standard MS 1184, as quoted by the Malaysian Institute of Architects (PAM). Check with the person's own chair.{' '}
          <a href="https://www.access-board.gov/ada/guides/chapter-3-clear-floor-or-ground-space-and-turning-space/" target="_blank" rel="noreferrer">Wheelchair floor space and turning guide ↗</a>
        </p>
      </details>
    </div>
  );
}

export function FengShuiCard({ findings }: { findings: Finding[] }) {
  return (
    <div className="panel layer-card">
      <CardHead id="fengShui">Feng Shui</CardHead>
      {findings.some((f) => f.tone !== 'good') ? (
        <ul className="seglist" aria-live="polite">
          {findings.filter((f) => f.tone !== 'good').map((f, i) => (
            <li key={i} className="seg">
              <div className="name">{f.label}</div>
              <div className="detail">{f.text}</div>
            </li>
          ))}
        </ul>
      ) : <p className="small">Nothing to change in this layout.</p>}
      <details className="disclose">
        <summary>About Feng Shui</summary>
        <p className="footnote">A cultural tradition, not a prediction.</p>
        {fengShuiGuide.map((rule) => (
          <details key={rule.title} style={{ margin: '10px 0' }}>
            <summary>{rule.title}</summary><p>{rule.question}</p><p>{rule.meaning}</p><p>{rule.action}</p>
            <a href={rule.source} target="_blank" rel="noreferrer">Read source</a>
            {rule.other && <> · <a href={rule.other} target="_blank" rel="noreferrer">Another school’s view</a></>}
          </details>
        ))}
      </details>
    </div>
  );
}

export function QiblaCard({ room, result, placed }: { room: Room; result: MuatResult; placed: Placed | null }) {
  const own = useHasRoom(), setRoomPrayer = useApp((s) => s.setRoomPrayer);
  const s = useMemo(() => suggestedPrayer(room, placed), [room, placed]);
  const state = room.prayer ? (result.prayer?.state ?? 'unknown') : s?.spot ? (s.roomy ? 'yes' : 'close') : 'no';
  return (
    <div className="panel layer-card">
      <CardHead id="qibla" />
      {!s ? null : (
        <>
          <p className="small">The qibla is {fromDoorWall(s.angle)} ({s.qibla}° from {s.from}). The green mat shows where to pray.</p>
          {state !== 'yes' && <ul className="fit-problems"><li className={`fit-problem ${state === 'close' ? 'close' : 'no'}`}>{state === 'close' ? 'Only a tight spot to pray' : state === 'no' ? 'No clear spot to pray' : 'No spot set yet'}</li></ul>}
          {own && !room.prayer && s.spot && (
            <p><button className="btn" onClick={() => setRoomPrayer({ ...newPrayer(), heading: roomHeading(room), headingHow: room.headingMadeUp ? null : 'typed' })}>Keep this spot clear</button></p>
          )}
          {(room.placeholder || room.headingMadeUp) && <p className="footnote">{room.placeholder ? "The example room's direction is made up." : <>The sample plan's direction is made up. Set your room's own in <a href="#/room">Edit room</a>.</>}</p>}
          {own && room.prayer && <p className="footnote">The checks keep this spot clear. Change the city or the mat in <a href="#/room">Edit room</a>.</p>}
          <details className="disclose">
            <summary>About this check</summary>
            {own && !room.prayer && <p className="footnote">Kept, the checks say when new furniture would take the spot. The bearing is from Kuala Lumpur; choose your city in Edit room.</p>}
            <p className="footnote">The app finds floor space facing the direction set; it doesn't rule on the qibla. Phone compasses are thrown off by metal and wiring: check the arrow against a qibla sign or a nearby surau.</p>
          </details>
        </>
      )}
    </div>
  );
}

export function SunCard({ room, sun, hot, day, onCool }: {
  room: Room; sun: SunResult | null; hot: string[]; day: Date;
  /** Moves the new item to the best spot out of the afternoon sun; given when the sun is on it. */
  onCool?: () => void;
}) {
  const place = roomPlace(room);
  const date = day.toLocaleDateString('en-MY', { day: 'numeric', month: 'long', timeZone: 'Asia/Kuala_Lumpur' });
  return (
    <div className="panel layer-card">
      <CardHead id="sun" />
      {!sun ? null : (
        <>
          {hot.length > 0 ? (
            <ul className="fit-problems"><li className="fit-problem close">In the hot afternoon sun: {hot.join(', ')}</li></ul>
          ) : (
            <p className="small">{!room.windows.length ? 'No windows, so no direct sun.' : sun.windows.some((w) => w.afternoon) ? 'Nothing stands in the afternoon sun.' : 'No window gets the afternoon sun.'}</p>
          )}
          {onCool && <p><button className="btn" onClick={onCool}>Move it out of the sun</button></p>}
          <p className="footnote">Orange on the floor: afternoon sun. Yellow: morning.</p>
          {room.headingMadeUp && <p className="footnote">The sample plan's direction is made up. Set your room's own in <a href="#/room">Edit room</a>.</p>}
          <details className="disclose">
            <summary>About this check</summary>
            <p className="footnote">
              Orange is where the sun reaches through the windows from when it crosses to the west until 6:30 pm.
              Malaysia's passive design guideline (BSEEP) advises windows facing north and south and as few as possible facing east and west,
              where the low sun shines straight in. Blinds, curtains or an awning on those keep the room cooler.
            </p>
            <p className="footnote">
              The sun's path over {place.name} on {date}{room.placeholder ? ", in the example room's made-up direction" : room.headingMadeUp ? ", in the sample plan's made-up direction" : ''}. Windows are taken
              as {WINDOW_SILL}–{WINDOW_HEAD} cm above the floor where not measured, and furniture in the way doesn't cast its shade here.
            </p>
          </details>
        </>
      )}
    </div>
  );
}
