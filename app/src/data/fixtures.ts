// The example room, for people who want to look around before measuring their own.
// Typical numbers chosen by us, not measurements. The UI labels it as such everywhere.
import type { Room } from './types';

export const EXAMPLE_ROOM: Room = {
  id: 'example-room',
  name: 'Example room, 3.0 × 3.4 m (not measured)',
  source: 'EXAMPLE: typical values chosen by us, not measured. Create your own room to check a real fit.',
  placeholder: true,
  width: 300,
  depth: 340,
  ceiling: 270,
  floor: null,
  hasLift: null,
  doors: [{ id: 'door', label: 'Room door', wall: 0, offset: 210, width: 76, hinge: 'end', swingsIn: true }],
  windows: [{ id: 'win', wall: 2, offset: 110, width: 120, sill: 95, bearing: null }],
  // An example direction too: the window wall faces west, the side that gets the afternoon sun.
  heading: 270,
  fixed: [
    { id: 'bed', label: 'Bed', kind: 'bed', x: 45, y: 245, l: 190, w: 90, h: 45, rot: 270, accessDepth: 55, colour: '#d9d4ca' },
    { id: 'wardrobe', label: 'Wardrobe', kind: 'wardrobe', x: 272.5, y: 215, l: 90, w: 55, h: 190, rot: 90, accessDepth: 60, frontDoors: { width: 45, count: 2 }, colour: '#c8b9a2' },
  ],
};

// Three example rooms for a first look, one per household the checks are built for. Typical sizes, not
// measurements, like the room above.
export type ExampleId = 'single' | 'family' | 'access';

/** A single person's room: the example room above, as people often leave it (the wardrobe where the door
 *  swings, the bed in the middle of the long wall), so Arrange has something to put right. */
const SINGLE: Room = {
  ...EXAMPLE_ROOM, id: 'example-single', name: 'Single room',
  fixed: [
    { id: 'bed', label: 'Bed', kind: 'bed', x: 45, y: 170, l: 190, w: 90, h: 45, rot: 270, accessDepth: 55, colour: '#d9d4ca' },
    { id: 'wardrobe', label: 'Wardrobe', kind: 'wardrobe', x: 272.5, y: 100, l: 90, w: 55, h: 190, rot: 90, accessDepth: 60, frontDoors: { width: 45, count: 2 }, colour: '#c8b9a2' },
  ],
};

/** A family bedroom with a baby: a queen bed, a cot by the window, tall storage that should be anchored. */
const FAMILY: Room = {
  id: 'example-family',
  name: 'Family room',
  source: 'EXAMPLE: typical values chosen by us, not measured. Create your own room to check a real fit.',
  placeholder: true,
  width: 400,
  depth: 420,
  ceiling: 270,
  floor: null,
  hasLift: null,
  doors: [{ id: 'door', label: 'Room door', wall: 0, offset: 300, width: 80, hinge: 'end', swingsIn: true }],
  windows: [{ id: 'win', wall: 2, offset: 100, width: 140, sill: 60, bearing: null }],
  heading: 270,
  fixed: [
    { id: 'bed', label: 'Bed', kind: 'bed', x: 75, y: 200, l: 190, w: 150, h: 50, rot: 270, accessDepth: 55, colour: '#d9d4ca' },
    { id: 'cot', label: 'Cot', kind: 'bed', x: 170, y: 390, l: 70, w: 60, h: 90, rot: 180, accessDepth: 50, colour: '#e8e2d6' },
    { id: 'wardrobe', label: 'Wardrobe', kind: 'wardrobe', x: 372.5, y: 115, l: 100, w: 55, h: 200, rot: 90, accessDepth: 60, frontDoors: { width: 50, count: 2 }, colour: '#c8b9a2' },
    { id: 'drawers', label: 'Chest of drawers', kind: 'drawers', x: 377.5, y: 300, l: 80, w: 45, h: 100, rot: 90, accessDepth: 55, colour: '#cfc3ae' },
  ],
};

/** A room for someone who uses a wheelchair: a wide door, a bed with space beside it, a desk to roll up to. */
const ACCESS: Room = {
  id: 'example-access',
  name: 'Wheelchair user’s room',
  source: 'EXAMPLE: typical values chosen by us, not measured. Create your own room to check a real fit.',
  placeholder: true,
  width: 380,
  depth: 400,
  ceiling: 270,
  floor: null,
  hasLift: null,
  doors: [{ id: 'door', label: 'Room door', wall: 0, offset: 260, width: 100, hinge: 'end', swingsIn: true }],
  windows: [{ id: 'win', wall: 2, offset: 130, width: 140, sill: 90, bearing: null }],
  heading: 270,
  fixed: [
    { id: 'bed', label: 'Bed', kind: 'bed', x: 50, y: 200, l: 190, w: 100, h: 50, rot: 270, accessDepth: 90, colour: '#d9d4ca' },
    { id: 'wardrobe', label: 'Wardrobe', kind: 'wardrobe', x: 190, y: 372.5, l: 100, w: 55, h: 190, rot: 180, accessDepth: 90, frontDoors: { width: 50, count: 2 }, colour: '#c8b9a2' },
    { id: 'desk', label: 'Desk', kind: 'desk', x: 350, y: 125, l: 110, w: 60, h: 75, rot: 90, accessDepth: 90, colour: '#cfc8bb' },
  ],
};

/** Each example starts untidy; `arranged` is where Arrange puts its furniture for that household (worked
 *  out once by Arrange itself and kept, so it is instant and the same every time). Only the listing being
 *  checked is then fitted in around it. */
export const EXAMPLES: { id: ExampleId; room: Room; household: { youngChildren: boolean; mobility: boolean }; arranged: Record<string, { x: number; y: number; rot: 0 | 90 | 180 | 270 }> }[] = [
  { id: 'single', room: SINGLE, household: { youngChildren: false, mobility: false },
    arranged: { bed: { x: 95, y: 45, rot: 0 }, wardrobe: { x: 272.5, y: 195, rot: 90 } } },
  { id: 'family', room: FAMILY, household: { youngChildren: true, mobility: false },
    arranged: { bed: { x: 95, y: 75, rot: 0 }, cot: { x: 230, y: 30, rot: 0 }, wardrobe: { x: 50, y: 392.5, rot: 180 }, drawers: { x: 377.5, y: 355, rot: 90 } } },
  { id: 'access', room: ACCESS, household: { youngChildren: false, mobility: true },
    arranged: { bed: { x: 95, y: 50, rot: 0 }, wardrobe: { x: 50, y: 372.5, rot: 180 }, desk: { x: 350, y: 340, rot: 90 } } },
];
export const exampleRoom = (id: ExampleId | undefined): Room => (EXAMPLES.find((e) => e.id === id) ?? EXAMPLES[0]).room;
