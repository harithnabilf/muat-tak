// /models: the Hi3D creations, each scaled to the listing's true size inside its dimension box.
import { Html, OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useState } from 'react';
import { HI3D_MODELS, HI3D_WORKFLOW } from '../data/models';
import type { Listing } from '../data/types';
import { Furniture } from '../three/Furniture';

function Viewer({ l, glb }: { l: Listing; glb?: string }) {
  const L = l.assembled.l.value ?? 100, W = l.assembled.w.value ?? 60, H = l.assembled.h.value ?? 80;
  const [prop, setProp] = useState<{ l: number; w: number; h: number } | null>(null);
  const r = Math.max(L, W, H);
  const off = prop && (Math.abs(prop.l - 1) > 0.12 || Math.abs(prop.w - 1) > 0.12 || Math.abs(prop.h - 1) > 0.12);
  return (
    <div style={{ position: 'relative', height: 300, borderRadius: 14, overflow: 'hidden', background: 'linear-gradient(#fbfbfd,#eceef1)' }}>
      <Canvas shadows camera={{ position: [r * 1.3, r * 0.9, r * 1.5], fov: 35, near: 1, far: 5000 }} dpr={[1, 2]}>
        <hemisphereLight args={['#ffffff', '#d9d4cc', 1.7]} />
        <directionalLight position={[200, 400, 300]} intensity={1.4} castShadow />
        <mesh rotation-x={-Math.PI / 2} receiveShadow><circleGeometry args={[r * 1.2, 48]} /><meshStandardMaterial color="#e9e6e0" /></mesh>
        <Furniture kind={l.kind} l={L} w={W} h={H} colour={l.colour} glb={glb} onProportions={setProp} />
        <Html position={[0, H + 14, 0]} center><div className="label3d">{Math.round(L)} × {Math.round(W)} × {l.assembled.h.value === null ? '?' : Math.round(H)} cm</div></Html>
        <OrbitControls autoRotate autoRotateSpeed={0.8} target={[0, H / 2, 0]} enablePan={false} />
      </Canvas>
      {prop && (
        <div className="small" style={{ position: 'absolute', left: 10, bottom: 8, color: off ? 'var(--close)' : 'var(--ink-2)' }}>
          {off ? `The model's proportions disagree with the size chart (w ${Math.round(prop.l * 100)}%, d ${Math.round(prop.w * 100)}%, h ${Math.round(prop.h * 100)}%). Check the variant.` : 'Model proportions match the size chart within 12%.'}
        </div>
      )}
    </div>
  );
}

export function ModelsPage({ listings }: { listings: Listing[] }) {
  const made = HI3D_MODELS.filter((m) => listings.some((l) => l.id === m.listingId));
  return (
    <div style={{ minHeight: '100%', background: 'var(--bg)' }}>
      <header className="topbar">
        <a className="wordmark" href="#" style={{ color: 'inherit', textDecoration: 'none' }}>Muat Tak? <small>Will it fit?</small></a>
        <div className="center" style={{ fontWeight: 600 }}>Hi3D models</div>
        <div className="right"><a className="btn" href="#">Back to the app</a></div>
      </header>
      <main style={{ maxWidth: 1180, margin: '0 auto', padding: '40px 24px 80px' }}>
        <h1 style={{ fontSize: 48, letterSpacing: '-0.035em', margin: 0, lineHeight: 1.05 }}>Real listings, turned into true-scale 3D.</h1>
        <p style={{ fontSize: 21, color: 'var(--ink-2)', maxWidth: 760, lineHeight: 1.4 }}>
          Each furniture model was generated with Hi3D from the listing's own product photo, then scaled by our code to the size the listing states. The black box around each model is the true size; the model is only the picture inside it. Fit and stairs checks always use the box, never the mesh.
        </p>
        <div className="panel" style={{ maxWidth: 760 }}>
          <h2>Workflow</h2>
          <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6 }}>{HI3D_WORKFLOW.map((s) => <li key={s}>{s}</li>)}</ol>
        </div>
        {made.length === 0 && (
          <div className="panel" style={{ maxWidth: 760, borderLeft: '4px solid #f0c27a' }}>
            <strong>Hi3D models are on their way from the team's workshop session.</strong>
            <div className="muted small" style={{ marginTop: 4 }}>Until they arrive, the items below are drawn as plain stand-ins from the listing's dimensions. They are not Hi3D output.</div>
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 18, marginTop: 18 }}>
          {(made.length ? made.map((m) => ({ m, l: listings.find((l) => l.id === m.listingId)! })) : listings.slice(0, 4).map((l) => ({ m: null, l }))).map(({ m, l }) => (
            <div key={l.id} className="panel" style={{ margin: 0 }}>
              <div className="row between"><strong>{l.titleEn}</strong>{m?.hi3dLink && <a className="small" href={m.hi3dLink} target="_blank" rel="noreferrer">Hi3D page ↗</a>}</div>
              <div className="small muted" style={{ marginBottom: 10 }}>{m ? `Hi3D ${m.hi3dModel ?? ''} · ${m.credits ?? '?'} credits` : 'Stand-in from dimensions (not Hi3D)'}</div>
              <Viewer l={l} glb={m?.glb} />
              {m?.source && (
                <div className="row" style={{ marginTop: 10, gap: 8 }}>
                  <img src={m.source} alt={`Source photo of ${l.titleEn}`} style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 10 }} />
                  {m.process.map((p) => <img key={p} src={p} alt="Hi3D generation screenshot" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 10 }} />)}
                </div>
              )}
              {m?.notes && <div className="small muted" style={{ marginTop: 8 }}>{m.notes}</div>}
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
