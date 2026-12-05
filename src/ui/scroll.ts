// Scroll-driven motion for the landing page. Progress lives in refs and CSS variables, never in
// React state, so scrolling re-renders nothing; 3D scenes read the ref inside useFrame.
import { useEffect, useRef, useState, type RefObject } from 'react';

export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * 0..1 progress of an element through the viewport, also written to its `--p` CSS variable.
 * `through`: 0 when its top meets the bottom of the screen, 1 when its bottom leaves the top.
 * `sticky`:  0 when its top reaches the top of the screen, 1 when its bottom reaches the bottom
 *            (for tall sections with a sticky child).
 * `leave`:   0 while its top is at the top of the screen, 1 when it has scrolled fully away.
 */
export function useScrollProgress(ref: RefObject<HTMLElement | null>, mode: 'through' | 'sticky' | 'leave', onChange?: (p: number) => void) {
  const p = useRef(0);
  const cb = useRef(onChange);
  useEffect(() => { cb.current = onChange; });
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect(), vh = window.innerHeight;
      const v = mode === 'through' ? (vh - r.top) / (r.height + vh)
        : mode === 'sticky' ? -r.top / Math.max(1, r.height - vh)
        : -r.top / Math.max(1, r.height);
      const n = clamp01(v);
      if (n !== p.current) {
        p.current = n;
        el.style.setProperty('--p', n.toFixed(4));
        cb.current?.(n);
      }
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); cancelAnimationFrame(raf); };
  }, [ref, mode]);
  return p;
}

/** Adds `.in` to every `[data-reveal]` inside root as it scrolls into view (once). */
export function useReveal(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const items = el.querySelectorAll<HTMLElement>('[data-reveal]');
    if (reducedMotion() || !('IntersectionObserver' in window)) { items.forEach((i) => i.classList.add('in')); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    items.forEach((i) => io.observe(i));
    return () => io.disconnect();
  }, [root]);
}

/** True while the element is on screen (with a margin), to pause 3D scenes that are out of view. */
export function useOnScreen(ref: RefObject<HTMLElement | null>, margin = '200px') {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin]);
  return on;
}

/** Counts from 0 to `to` once the element is revealed. */
export function useCountUp(ref: RefObject<HTMLElement | null>, to: number, ms = 1200) {
  const [n, setN] = useState(reducedMotion() ? to : 0);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t: number) => {
        const k = clamp01((t - t0) / ms), eased = 1 - Math.pow(1 - k, 3);
        setN(Math.round(to * eased));
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.5 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [ref, to, ms]);
  return n;
}
