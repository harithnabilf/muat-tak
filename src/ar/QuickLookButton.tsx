// "See it in your room" on iPhone and iPad: opens the listing's furniture in AR Quick Look at its true
// size. Safari opens Quick Look only straight from a tap, so the USDZ is built ahead of time (once the
// item and any 3D model have loaded) and the button waits until it is ready.
import { useEffect, useRef, useState, type RefObject } from 'react';
import type * as THREE from 'three';
import { canQuickLook, makeUsdz, openQuickLook, stillLoading } from './quickLook';

export function QuickLookButton({ target, version }: { target: RefObject<THREE.Group | null>; version: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const current = useRef<string | null>(null);
  const ok = canQuickLook();

  useEffect(() => {
    if (!ok) return;
    let cancelled = false, tries = 0;
    let t: ReturnType<typeof setTimeout>;
    setUrl(null);
    setErr('');
    const build = async () => {
      if (cancelled) return;
      // Wait for the item to be drawn and its 3D model (if any) to finish loading; give up after ~20 s.
      if (!target.current || stillLoading(target.current)) {
        if (++tries < 40) t = setTimeout(build, 500);
        else setErr('the 3D model did not load');
        return;
      }
      try {
        const u = await makeUsdz(target.current);
        if (cancelled) { URL.revokeObjectURL(u); return; }
        if (current.current) URL.revokeObjectURL(current.current);
        current.current = u;
        setUrl(u);
      } catch (e) {
        if (!cancelled) setErr(e instanceof Error ? e.message : String(e));
      }
    };
    t = setTimeout(build, 600);
    return () => { cancelled = true; clearTimeout(t); };
  }, [ok, version, target]);

  useEffect(() => () => { if (current.current) URL.revokeObjectURL(current.current); }, []);

  if (!ok) return null;
  return (
    <>
      <button className="btn" onClick={() => url && openQuickLook(url)} disabled={!url} aria-busy={!url && !err}
        title="Opens the camera with this item at its true size. Walk around it where you plan to put it.">
        {url ? 'See it in your room' : err ? 'AR view unavailable' : 'Preparing AR view…'}
      </button>
      {err && <span className="small" style={{ color: 'var(--no)' }}>Couldn't prepare the AR view: {err}.</span>}
    </>
  );
}
