// Listing and room data. Every number carries where it came from.

export type SourceStatus = 'stated' | 'official' | 'estimated' | 'unknown' | 'placeholder' | 'measured';

export interface Sourced<T> {
  value: T | null;
  status: SourceStatus;
  /** Where the value came from, e.g. "IKEA product page, read 5 Dec 2026". */
  source?: string;
}

export interface ListingBox {
  label: string;
  l: Sourced<number>;
  w: Sourced<number>;
  h: Sourced<number>;
  kg: Sourced<number>;
  count: number;
}

export type Platform = 'taobao' | 'shopee' | 'lazada' | 'ikea' | 'other';

export interface Listing {
  id: string;
  platform: Platform;
  url: string;
  titleOriginal: string;
  titleEn: string;
  /** The name shown in the app ("Klippan 2-seat sofa"); see displayName. The titles stay as the data. */
  short?: string;
  kind: 'sofa' | 'wardrobe' | 'bookcase' | 'desk' | 'bed' | 'drawers' | 'chair' | 'tv' | 'other';
  price: Sourced<number>;
  currency: 'MYR' | 'CNY';
  fxRate?: { rate: number; date: string; source: string };
  /** Assembled size: l = width along the wall, w = depth, h = height. */
  assembled: { l: Sourced<number>; w: Sourced<number>; h: Sourced<number> };
  shipsAssembled: Sourced<boolean>;
  boxes: ListingBox[];
  shipping: Sourced<number>;
  shippingNote?: string;
  upstairsFee: Sourced<number>;
  assemblyFee: Sourced<number>;
  mayStandOnEnd: Sourced<boolean>;
  missing: { field: string; askSeller: { original: string; en: string } }[];
  model?: { glb: string; hi3dLink?: string; source?: string };
  /** Read date and how the listing got in (saved page, screenshot, etc). */
  provenance: string;
  placeholder?: boolean;
  colour?: string;
}

export interface Pt { x: number; y: number }

/** How a length got into the room: from a floor plan, or typed in (from a tape measure). */
export type MeasuredHow = 'plan' | 'typed';

export interface RoomDoor {
  id: string;
  label: string;
  /** Wall index (0 = y=0 wall, going anticlockwise: 0 bottom, 1 right, 2 top, 3 left) and offset of the hinge along it. */
  wall: 0 | 1 | 2 | 3;
  offset: number; // cm from the wall's start corner to the opening's start
  width: number; // leaf width
  hinge: 'start' | 'end'; // hinge at the start or end of the opening along the wall
  swingsIn: boolean;
}

export interface RoomWindow {
  id: string;
  wall: 0 | 1 | 2 | 3;
  offset: number;
  width: number;
  sill: number | null; // height of the sill above the floor; null = not measured
  bearing: number | null; // compass direction the window faces, degrees
}

/** What a piece already in the room is. A table is drawn as a desk (a top on legs) and keeps its own label. */
export const FIXED_KINDS = ['bed', 'wardrobe', 'desk', 'sofa', 'bookcase', 'drawers', 'chair', 'tv', 'other'] as const;
export type FixedKind = (typeof FIXED_KINDS)[number];

export interface FixedItem {
  id: string;
  label: string;
  x: number; // centre
  y: number;
  l: number; // along x when rot = 0
  w: number;
  h: number;
  rot: 0 | 90 | 180 | 270;
  /** Front-facing access zone depth (where you stand to use it), cm. */
  accessDepth: number;
  /** Swing doors on the front face, e.g. a wardrobe with two 40 cm doors. */
  frontDoors?: { width: number; count: number };
  kind: FixedKind;
  colour?: string;
  /** Only on a listing kept in the room (worked out, never saved in the room): which listing it is, and
   *  its Hi3D model to draw. */
  listingId?: string;
  glb?: string;
}

/** How the room's direction was found: the phone's compass, a reading typed from a compass app, or the
 * qibla sign in the room (a hotel or surau arrow) matched on the plan. */
export const HEADING_HOW = ['compass', 'typed', 'sign'] as const;
export type HeadingHow = (typeof HEADING_HOW)[number];

/** A place to pray in the room: which way the qibla is, and the prayer mat that needs a clear spot facing it. */
export interface RoomPrayer {
  /** Compass bearing, in degrees clockwise from north, of the way you face with your back to the door wall
   * (wall 0, the bottom of the plan) looking straight at the far wall (along +y). null = not taken yet. */
  heading: number | null;
  headingHow: HeadingHow | null;
  /** Bearing of the qibla (towards the Kaaba) from where the room is, degrees clockwise from north. */
  qibla: number;
  /** Where that bearing was worked out for, in words ("Kuala Lumpur", "your location"). Never coordinates. */
  qiblaFrom: string;
  /** The prayer mat (sejadah): w across, l from where you stand to where you prostrate, cm. */
  mat: { w: number; l: number };
}

export interface Room {
  id: string;
  name: string;
  source: string;
  placeholder: boolean;
  /** Rectangular room, x along wall 0, y along wall 1. */
  width: number;
  depth: number;
  /** Ceiling height; null = not measured. */
  ceiling: number | null;
  /** Floor the room is on (0 = ground) and whether a lift reaches it; null = not entered. */
  floor: number | null;
  hasLift: boolean | null;
  /** How each value was measured, by field key (e.g. "width", "door:door-x:offset"). Missing: typed for
   * the room's own lengths, our example size for a door, window or piece's size (see exampleKeys). */
  measured?: Record<string, MeasuredHow>;
  /** 2 for rooms where a missing `measured` key on a door, window or piece means "our example size".
   * Rooms saved before that (no schema) treat every length as typed. */
  schema?: 2;
  doors: RoomDoor[];
  windows: RoomWindow[];
  fixed: FixedItem[];
  /** Set when the person prays in this room: the checks then keep a clear spot facing the qibla. */
  prayer?: RoomPrayer;
  /** Which way the room faces, for the sun and the qibla: the compass bearing of the far wall seen from the
   *  door wall, as RoomPrayer.heading (which a room with a place to pray uses instead). null = not set. */
  heading?: number | null;
  /** The direction is made up, not taken in the room: the sample plan's, as the example rooms' are. Cleared
   *  when the person sets the direction. */
  headingMadeUp?: boolean;
}
