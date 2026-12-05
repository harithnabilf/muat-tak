// Core types for the Lepas (delivery route) solver. All lengths are centimetres.

export type MStatus = 'measured' | 'estimated' | 'unknown' | 'placeholder';

/** A measurement with where it came from. `value: null` means not measured. */
export interface Meas {
  value: number | null;
  status: MStatus;
  note?: string;
}

/** The five verdict states. `unknown` is a valid answer, never rounded up or down. */
export type VerdictState = 'yes' | 'handling' | 'close' | 'no' | 'unknown';

export interface OpeningSeg {
  kind: 'opening';
  id: string;
  label: string;
  width: Meas; // clear width with the door fully open
  height: Meas; // clear height
}

export interface CorridorSeg {
  kind: 'corridor';
  id: string;
  label: string;
  width: Meas;
  ceiling: Meas;
}

export interface CornerSeg {
  kind: 'corner';
  id: string;
  label: string;
  widthIn: Meas;
  widthOut: Meas;
  ceiling: Meas;
}

export interface FlightSeg {
  kind: 'flight';
  id: string;
  label: string;
  width: Meas; // clear width, wall to handrail
  riser: Meas;
  tread: Meas;
  headroom: Meas; // measured vertically from the step nosing line
  steps?: Meas;
}

/** A U-turn half landing between two flights that run in opposite directions. */
export interface LandingSeg {
  kind: 'landing';
  id: string;
  label: string;
  depth: Meas; // in the walking direction, from the top step to the back wall
  totalWidth: Meas; // wall to wall, across both flights and the gap
  gap: Meas; // the well or wall between the two flights
  divider: 'wall' | 'rail'; // what separates the flights
  railHeight: Meas; // handrail height above the landing
  ceiling: Meas; // clear height above the landing
  repeat?: number; // identical landings further up (e.g. 7 for a 4th floor walk-up)
}

export interface LiftSeg {
  kind: 'lift';
  id: string;
  label: string;
  doorWidth: Meas;
  doorHeight: Meas;
  carWidth: Meas;
  carDepth: Meas;
  carHeight: Meas;
}

export type Segment = OpeningSeg | CorridorSeg | CornerSeg | FlightSeg | LandingSeg | LiftSeg;

export interface Route {
  id: string;
  name: string;
  floor: number;
  hasLift: boolean;
  source: string; // where the numbers came from
  placeholder: boolean;
  segments: Segment[];
}

/** One shipping box. Dimensions in any order; the solver sorts them. */
export interface BoxSpec {
  id: string;
  label: string;
  dims: [number | null, number | null, number | null];
  /** false = the listing forbids standing it on end; null = the listing doesn't say. */
  mayStandOnEnd: boolean | null;
}

export interface SolveOptions {
  /** Measurement tolerance in cm (default 3). A pass with less total slack is "too close to call". */
  tolerance: number;
  /** Grid step for the landing search, cm (default 2.5). */
  gridStep: number;
  /** Angle step for the landing search, degrees (default 1.5). */
  maxAngleStepDeg: number;
}

export const DEFAULT_OPTIONS: SolveOptions = { tolerance: 3, gridStep: 2.5, maxAngleStepDeg: 1.5 };

/** A configuration of the box footprint in a landing's plan. */
export interface PlanPose {
  x: number;
  y: number;
  theta: number; // radians, direction of the footprint's long side
}

export interface PlanPath {
  /** Which way up the box is carried during the turn. */
  carry: 'flat' | 'side' | 'end';
  overRail: boolean;
  footprint: [number, number]; // long, short side of the footprint in plan
  vertical: number; // box dimension that is vertical
  poses: PlanPose[];
  reachedGoal: boolean;
  contact?: { x: number; y: number; against: string };
  resolution: { step: number; angleDeg: number };
}

export interface SegmentResult {
  segmentId: string;
  label: string;
  kind: Segment['kind'];
  state: VerdictState;
  /** Short line for the UI, e.g. "Clears with 12 cm to spare". */
  headline: string;
  /** The numbers behind the verdict. */
  detail: string;
  /** Total slack in the binding direction, cm. Negative = does not fit by that much. */
  margin?: number;
  handling?: string;
  /** Measurements or listing values that are needed but missing. */
  missing?: string[];
  /** For landings: the path for the 3D animation. */
  path?: PlanPath;
  /** For landings passed only with handling: the plain level attempt that failed, to show first. */
  levelAttempt?: PlanPath;
  /** True when the check is a search with stated limits rather than a closed-form proof. */
  searched?: boolean;
}

export interface BoxResult {
  boxId: string;
  label: string;
  dims: [number, number, number] | null; // sorted a <= b <= c
  state: VerdictState;
  headline: string;
  segments: SegmentResult[];
  /** The segment that decides the verdict (the worst one). */
  decidingSegmentId?: string;
  missing: string[];
  sellerQuestions: string[];
}

export interface RouteResult {
  state: VerdictState;
  boxes: BoxResult[];
}

export const STATE_ORDER: VerdictState[] = ['yes', 'handling', 'close', 'unknown', 'no'];

/** Worst of several states: no > unknown > close > handling > yes. */
export function worstState(states: VerdictState[]): VerdictState {
  let worst: VerdictState = 'yes';
  for (const s of states) if (STATE_ORDER.indexOf(s) > STATE_ORDER.indexOf(worst)) worst = s;
  return worst;
}
