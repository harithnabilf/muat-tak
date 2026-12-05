// Runs the route solver off the main thread so dragging and the 3D view never stall.
import { routeLimit, solveBox } from './solve';
import type { BoxSpec, Route, SolveOptions } from './types';

export type SolverRequest =
  | { id: number; type: 'solve'; route: Route; box: BoxSpec; opt: SolveOptions }
  | { id: number; type: 'limit'; route: Route; end: [number, number]; allowHandling: boolean; opt: SolveOptions };

self.onmessage = (e: MessageEvent<SolverRequest>) => {
  const req = e.data;
  try {
    if (req.type === 'solve') {
      (self as unknown as Worker).postMessage({ id: req.id, ok: true, result: solveBox(req.route, req.box, req.opt) });
    } else {
      (self as unknown as Worker).postMessage({ id: req.id, ok: true, result: routeLimit(req.route, req.end, req.allowHandling, req.opt) });
    }
  } catch (err) {
    (self as unknown as Worker).postMessage({ id: req.id, ok: false, error: String(err) });
  }
};
