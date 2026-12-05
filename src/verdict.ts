// Verdict states shared by Muat (room fit) and Berbaloi (cost). All lengths are centimetres.

/** The verdict states. `unknown` is a valid answer, never rounded up or down. */
export type VerdictState = 'yes' | 'handling' | 'close' | 'no' | 'unknown';

export const STATE_ORDER: VerdictState[] = ['yes', 'handling', 'close', 'unknown', 'no'];

/** Worst of several states: no > unknown > close > handling > yes. Nothing to judge is unknown, never a pass. */
export function worstState(states: VerdictState[]): VerdictState {
  if (!states.length) return 'unknown';
  let worst: VerdictState = 'yes';
  for (const s of states) if (STATE_ORDER.indexOf(s) > STATE_ORDER.indexOf(worst)) worst = s;
  return worst;
}

export interface Options {
  /** Measurement tolerance in cm. A clearance smaller than this is "too close to call". */
  tolerance: number;
}

export const DEFAULT_OPTIONS: Options = { tolerance: 3 };
