// /models: the Hi3D creations, each scaled to the listing's true size inside its dimension box.
import { displayName } from '../data/names';
import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useEffect, useRef, useState, type ComponentRef, type KeyboardEvent } from 'react';
import * as THREE from 'three';
import { HI3D_MODELS, HI3D_WORKFLOW } from '../data/models';
import type { Listing } from '../data/types';
import { Furniture } from '../three/Furniture';
import { Label3D } from '../three/Label3D';
import { StudioLight } from '../three/look';
import { Logo } from './brand';
import { reducedMotion } from './scroll';
import './models.css';

/** One listing in 3D at its true size, turned by dragging. Used on /models and in the catalogue. */
export function Viewer({ l, glb }: { l: Listing; glb?: string }) {
  const L = l.assembled.l.value ?? 100, W = l.assembled.w.value ?? 60, H = l.assembled.h.value ?? 80;
  const [prop, setProp] = useState<{ l: number; w: number; h: number } | null>(null);
  // The wheel zooms only after a click inside the viewer, so scrolling the page past it still scrolls.
  const [zoom, setZoom] = useState(false);
  const ctrl = useRef<ComponentRef<typeof OrbitControls>>(null);
  // Every listing has a model, so the page holds a dozen viewers. Each 3D view is made only while it
  // is on or near the screen: phones allow few at once, and the rest would load for nothing.
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '300px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const r = Math.max(L, W, H);
  const off = prop && (Math.abs(prop.l - 1) > 0.12 || Math.abs(prop.w - 1) > 0.12 || Math.abs(prop.h - 1) > 0.12);
  const size = `${Math.round(L)} × ${Math.round(W)} × ${l.assembled.h.value === null ? '?' : Math.round(H)} cm`;

  // Keyboard: arrow keys turn the model, + and - zoom, Escape lets the wheel scroll the page again.
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const c = ctrl.current;
    if (!c) return;
    const cam = c.object, v = cam.position.clone().sub(c.target);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') v.applyAxisAngle(new THREE.Vector3(0, 1, 0), (e.key === 'ArrowLeft' ? -1 : 1) * (Math.PI / 12));
    else if (e.key === '+' || e.key === '=' || e.key === '-' || e.key === '_') v.setLength(Math.min(r * 4, Math.max(r * 0.8, v.length() * (e.key === '-' || e.key === '_' ? 1.15 : 0.87))));
    else if (e.key === 'Escape') { setZoom(false); return; }
    else return;
    e.preventDefault();
    c.autoRotate = false;
    cam.position.copy(c.target).add(v);
    c.update();
  };

  return (
    <div
      ref={box}
      className={`viewer${zoom ? ' zoom' : ''}`}
      tabIndex={0}
      role="application"
      aria-roledescription="3D viewer"
      aria-label={`${displayName(l)} in 3D, ${size}. Arrow keys turn it; plus and minus zoom.`}
      onPointerDown={() => setZoom(true)}
      onPointerLeave={() => setZoom(false)}
      onBlur={() => setZoom(false)}
      onKeyDown={onKey}
    >
      {near && <Canvas shadows="percentage" camera={{ position: [r * 1.3, r * 0.9, r * 1.5], fov: 35, near: 1, far: 5000 }} dpr={[1, 2]}>
        <StudioLight span={r} />
        <mesh rotation-x={-Math.PI / 2} receiveShadow><circleGeometry args={[r * 1.2, 48]} /><meshStandardMaterial color="#e9e6e0" /></mesh>
        <Furniture kind={l.kind} l={L} w={W} h={H} colour={l.colour} glb={glb} onProportions={setProp} />
        <Label3D position={[0, H + 14, 0]}>{size}</Label3D>
        <OrbitControls ref={ctrl} autoRotate={!reducedMotion()} autoRotateSpeed={0.8} target={[0, H / 2, 0]} enablePan={false} enableZoom={zoom} minDistance={r * 0.8} maxDistance={r * 4} />
      </Canvas>}
      <div className="viewer-hint small" aria-hidden="true">{zoom ? 'Scroll to zoom' : 'Drag to turn · click to zoom'}</div>
      {prop && (
        <div className={`viewer-note small${off ? ' off' : ''}`}>
          {off ? `The model's proportions disagree with the size chart (w ${Math.round(prop.l * 100)}%, d ${Math.round(prop.w * 100)}%, h ${Math.round(prop.h * 100)}%). Check the variant.` : 'Model proportions match the size chart within 12%.'}
        </div>
      )}
    </div>
  );
}

export function ModelsPage({ listings }: { listings: Listing[] }) {
  const made = HI3D_MODELS.filter((m) => listings.some((l) => l.id === m.listingId));
  const hi3d = made.map((m) => ({ m, l: listings.find((l) => l.id === m.listingId)! }));
  const standIns = listings.filter((l) => !made.some((m) => m.listingId === l.id)).slice(0, made.length ? 6 : 8);
  return (
    <div className="models">
      <header className="topbar">
        <a className="logo-link" href="#/"><Logo height={24} /><small>Will it fit?</small></a>
        <div className="center" style={{ fontWeight: 600 }}>{made.length ? 'Hi3D models' : '3D models'}</div>
        <div className="right"><a className="btn" href="#/">Back to the app</a></div>
      </header>

      <main className="container models-main">
        {/* Intro: text 8 of 12 columns, key numbers 4 of 12 on laptops; stacked on phones and tablets */}
        <section className="grid-row g-4 align-items-end models-intro">
          <div className="col-12 col-lg-8">
            <span className="m-tag">{made.length ? 'Hi3D · true scale' : 'True scale'}</span>
            <h1>{made.length ? 'Real listings, turned into true-scale 3D.' : 'Every listing, drawn at its true size.'}</h1>
            <p className="m-lead">
              {made.length
                ? "These models were generated with Hi3D from the listing's own product photo, then scaled by our code to the size the listing states. The black box around each model is the true size; the model is only the picture inside it. The room checks always use the box, never the mesh."
                : "No Hi3D model is in the app yet. Each item below is a stand-in built by our code from the listing's stated size: the black box is the true size, and the room checks always use the box. When a Hi3D model is added, it is scaled to sit inside that same box."}
            </p>
          </div>
          <div className="col-12 col-lg-4">
            <div className="grid-row g-3">
              <div className="col-6 col-sm-4 col-lg-6"><div className="m-stat"><b>{made.length}</b><span>Hi3D {made.length === 1 ? 'model' : 'models'}</span></div></div>
              <div className="col-6 col-sm-4 col-lg-6"><div className="m-stat"><b>{listings.length}</b><span>listings at true size</span></div></div>
              <div className="col-12 col-sm-4 col-lg-12"><div className="m-stat wide"><b>Box</b><span>is the true size. Verdicts use the box, never the mesh.</span></div></div>
            </div>
          </div>
        </section>

        {/* Workflow beside the models on laptops (4 + 8 columns), above them on smaller screens */}
        <section className="grid-row g-4 models-body">
          <div className="col-12 col-lg-4 order-lg-last">
            <div className="panel m-flow sticky-lg-top">
              <h2>{made.length ? 'Workflow' : 'How a Hi3D model gets in'}</h2>
              <ol>{HI3D_WORKFLOW.map((step, i) => <li key={step}><span>{String(i + 1).padStart(2, '0')}</span><p>{step}</p></li>)}</ol>
            </div>
          </div>
          <div className="col-12 col-lg-8">
            <div className="grid-row g-4">
              {(made.length ? hi3d : standIns.slice(0, 2).map((l) => ({ m: null, l }))).map(({ m, l }) => (
                <div key={l.id} className={made.length === 1 ? 'col-12' : 'col-12 col-md-6'}>
                  <article className="panel m-card">
                    <div className="m-card-head">
                      <div><strong>{displayName(l)}</strong><div className="small muted">{m ? `Hi3D ${m.hi3dModel ?? ''} · ${m.credits ?? '?'} credits` : 'Stand-in from dimensions (not Hi3D)'}</div></div>
                      {m?.hi3dLink && <a className="btn small-btn" href={m.hi3dLink} target="_blank" rel="noreferrer">Hi3D page ↗</a>}
                    </div>
                    <Viewer l={l} glb={m?.glb} />
                    {m?.source && (
                      <div className="grid-row g-2 m-thumbs">
                        <div className="col-4 col-sm-3 col-xl-2"><figure><img src={m.source} alt={`Source photo of ${displayName(l)}`} /><figcaption>Source photo</figcaption></figure></div>
                        {m.process.map((src, i) => <div key={src} className="col-4 col-sm-3 col-xl-2"><figure><img src={src} alt="Hi3D generation screenshot" /><figcaption>Hi3D step {i + 1}</figcaption></figure></div>)}
                      </div>
                    )}
                    {m?.notes && <p className="small muted m-notes">{m.notes}</p>}
                  </article>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Stand-ins: 1 per row on phones, 2 on tablets, 3 on laptops, 4 on wide screens */}
        {standIns.length > (made.length ? 0 : 2) && (
          <section className="models-more">
            <div className="grid-row g-3 align-items-end m-more-head">
              <div className="col-12 col-md"><h2>{made.length ? 'Every other listing is a stand-in.' : 'More stand-ins.'}</h2></div>
              <div className="col-12 col-md-5 col-lg-4"><p className="muted">Built by our code from the stated size, with real parts: legs, cushions, doors, drawers. The box is still the true size.</p></div>
            </div>
            <div className="grid-row g-4 row-cols-1 row-cols-md-2 row-cols-lg-3 row-cols-xxl-4">
              {standIns.slice(made.length ? 0 : 2).map((l) => (
                <div key={l.id}>
                  <article className="panel m-card compact">
                    <div className="m-card-head"><div><strong>{displayName(l)}</strong><div className="small muted">Stand-in · {l.platform === 'ikea' ? 'IKEA' : l.platform[0].toUpperCase() + l.platform.slice(1)}</div></div></div>
                    <Viewer l={l} />
                  </article>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
