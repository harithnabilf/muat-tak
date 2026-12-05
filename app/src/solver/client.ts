// Main-thread side of the solver worker: a promise API with a result cache.
import { useEffect, useState } from 'react';
import type { SolverRequest } from './worker';
import type { BoxResult, BoxSpec, Route, SolveOptions } from './types';
import type { Listing } from '../data/types';

type Pending = { resolve: (v: unknown) => void; reject: (e: unknown) => void };
const workers: Worker[] = [];
let rr = 0;
let nextId = 1;
const pending = new Map<number, Pending>();
const cache = new Map<string, Promise<unknown>>();

/** A small pool, so several listings solve in parallel on first load. */
function getWorker(): Worker {
  if (!workers.length) {
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e) => {
        const p = pending.get(e.data.id);
        if (!p) return;
        pending.delete(e.data.id);
        if (e.data.ok) p.resolve(e.data.result); else p.reject(new Error(e.data.error));
      };
      workers.push(w);
    }
  }
  return workers[rr++ % workers.length];
}

type Distribute<T> = T extends unknown ? Omit<T, 'id'> : never;
function call<T>(req: Distribute<SolverRequest>): Promise<T> {
  const key = JSON.stringify(req);
  const hit = cache.get(key);
  if (hit) return hit as Promise<T>;
  const id = nextId++;
  const pr = new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    getWorker().postMessage({ ...req, id });
  });
  cache.set(key, pr);
  return pr;
}

export const solveBoxAsync = (route: Route, box: BoxSpec, opt: SolveOptions) => call<BoxResult>({ type: 'solve', route, box, opt });
export const routeLimitAsync = (route: Route, end: [number, number], allowHandling: boolean, opt: SolveOptions) =>
  call<{ length: number | null; limitedBy?: string }>({ type: 'limit', route, end, allowHandling, opt });

/** The shipping boxes of a listing, as solver inputs. */
export function boxesOf(l: Listing): BoxSpec[] {
  return l.boxes.map((b, i) => ({
    id: `${l.id}-${i}`,
    label: b.count > 1 ? `${b.label} (×${b.count})` : b.label,
    dims: [b.l.value, b.w.value, b.h.value],
    mayStandOnEnd: l.mayStandOnEnd.value,
  }));
}

/** Solve every box of a listing; the listing's verdict is its worst box. */
export function useLepas(listing: Listing | undefined, route: Route, opt: SolveOptions): { results: BoxResult[] | null; pending: boolean } {
  const [state, setState] = useState<{ key: string; results: BoxResult[] | null }>({ key: '', results: null });
  const key = listing ? JSON.stringify([listing.id, listing.boxes, listing.mayStandOnEnd, route, opt]) : '';
  useEffect(() => {
    if (!listing) return;
    let live = true;
    Promise.all(boxesOf(listing).map((b) => solveBoxAsync(route, b, opt))).then((results) => {
      if (live) setState({ key, results });
    });
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return { results: state.key === key ? state.results : null, pending: state.key !== key };
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): T | null {
  const [v, setV] = useState<{ k: string; v: T | null }>({ k: '', v: null });
  const k = JSON.stringify(deps);
  useEffect(() => {
    let live = true;
    fn().then((r) => { if (live) setV({ k, v: r }); }).catch(() => { if (live) setV({ k, v: null }); });
    return () => { live = false; };
  }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  return v.k === k ? v.v : null;
}
