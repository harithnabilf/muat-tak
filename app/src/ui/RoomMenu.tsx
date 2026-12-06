// Which room the listings are checked in: a pull-down menu of your rooms (and the example room),
// with Edit and Add a room. Like a pop-up button on Apple platforms: the button shows the choice.
import { useEffect, useRef, useState } from 'react';
import { EXAMPLES, type ExampleId } from '../data/fixtures';
import { EXAMPLE_KEY, activeRoom, useApp } from '../store';

export function RoomMenu() {
  const rooms = useApp((s) => s.rooms), roomId = useApp((s) => s.roomId), selectRoom = useApp((s) => s.selectRoom);
  const active = useApp(activeRoom);
  const exampleId = useApp((s) => s.exampleId), selectExample = useApp((s) => s.selectExample);
  const example = (EXAMPLES.find((e) => e.id === exampleId) ?? EXAMPLES[0]).room;
  // The example has been moved about: it can be put back as it was.
  const changed = useApp((s) => s.roomId === null && (Object.keys(s.exampleMoves).length > 0 || s.exampleRemoved.length > 0
    || Object.keys(s.positions[EXAMPLE_KEY] ?? {}).length > 0 || (s.inRoom[EXAMPLE_KEY]?.length ?? 0) > 0));
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);

  // Opening puts focus on the chosen room; Escape, a tap outside or a choice closes it.
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const away = (e: PointerEvent) => { if (!menu.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const close = () => { setOpen(false); button.current?.focus(); };
  const onKey = (e: React.KeyboardEvent) => {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); items[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); items.at(-1)?.focus(); }
    // Space chooses a link as it does a button.
    else if (e.key === ' ' && document.activeElement instanceof HTMLAnchorElement) { e.preventDefault(); document.activeElement.click(); }
    else if (e.key === 'Tab') setOpen(false);
  };
  const pick = (id: string | null) => { selectRoom(id); close(); };
  const pickExample = (id: ExampleId) => { selectExample(id); close(); };
  const shown = active ? active.name : example.name;

  return (
    <div className="room-menu">
      <button ref={button} className="btn room-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        aria-label={`Room: ${active ? '' : 'example, '}${shown}. Change room`}>
        {!active && <span className="room-btn-ex" aria-hidden="true">Example</span>}
        <span className="room-btn-name">{shown}</span>
        <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <div ref={menu} className="room-pop" role="menu" aria-label="Rooms" onKeyDown={onKey}>
          {rooms.map((r) => (
            <button key={r.id} role="menuitemradio" aria-checked={r.id === roomId} onClick={() => pick(r.id)}>
              <span className="tick" aria-hidden="true">{r.id === roomId ? '✓' : ''}</span>
              <span className="nm">{r.name}</span>
            </button>
          ))}
          {rooms.length > 0 && <div className="sep" role="separator" />}
          <div className="room-pop-h" aria-hidden="true">Examples</div>
          {EXAMPLES.map((e) => (
            <button key={e.id} role="menuitemradio" aria-checked={roomId === null && exampleId === e.id} onClick={() => pickExample(e.id)}>
              <span className="tick" aria-hidden="true">{roomId === null && exampleId === e.id ? '✓' : ''}</span>
              <span className="nm">{e.room.name}</span>
            </button>
          ))}
          {changed && <button role="menuitem" onClick={() => pickExample(exampleId)}><span className="tick" aria-hidden="true">↺</span><span className="nm">Start the example over</span></button>}
          <div className="sep" role="separator" />
          {active && <a role="menuitem" href="#/room" onClick={() => setOpen(false)}><span className="tick" aria-hidden="true" /><span className="nm">Edit {active.name}</span></a>}
          <a role="menuitem" href="#/room?new" onClick={() => setOpen(false)}><span className="tick" aria-hidden="true">+</span><span className="nm">Add a room</span></a>
        </div>
      )}
    </div>
  );
}
