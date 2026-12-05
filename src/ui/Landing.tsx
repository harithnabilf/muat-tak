// The landing page: brand v3 ("Bright room") with an interactive 3D hero and scroll-driven motion.
// Sample figures are marked as such; every verdict in the app itself comes from deterministic code.
import { lazy, Suspense, useRef, useState, type ReactNode } from 'react';
import { CATALOG } from '../data/catalog';
import { LISTINGS } from '../data/listings';
import { Logo, Mark } from './brand';
import { useCountUp, useOnScreen, useReveal, useScrollProgress } from './scroll';
import { AccountButton } from './SignIn';
import './landing.css';

const HeroMark = lazy(() => import('../three/HeroMark').then((m) => ({ default: m.HeroMark })));
const StoryRoom = lazy(() => import('../three/StoryRoom').then((m) => ({ default: m.StoryRoom })));

// Key words in bold, so a skim still catches what each step needs and gives.
const STORY: { n: string; t: string; d: ReactNode }[] = [
  { n: '01', t: 'Measure once.', d: <><b>Two wall lengths, the ceiling, every door and window.</b> With the phone camera, Apple’s Measure app, a photo with an A4 sheet as the ruler, or a tape. The plan redraws as you type.</> },
  { n: '02', t: 'Drop in any listing.', d: <><b>IKEA, Lazada, Shopee or Taobao.</b> Read from a screenshot or typed in, then placed in your room at its <b>true size</b>.</> },
  { n: '03', t: 'Get two verdicts.', d: <><b>Muat:</b> it clears the door swing and the walkway, and fits under the ceiling. <b>Berbaloi:</b> what it costs delivered to your floor, in MYR.</> },
];

function Stat({ to, unit, label }: { to: number; unit?: string; label: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const n = useCountUp(ref, to);
  return (
    <div className="col-12 col-sm-6 col-lg-4">
      <div className="l-stat" ref={ref} data-reveal>
        <div className="l-stat-n">{n}{unit && <small>{unit}</small>}</div>
        <div className="l-stat-l">{label}</div>
      </div>
    </div>
  );
}

function Hatch({ pct, tone = 'gold' }: { pct: number; tone?: 'gold' | 'green' | 'amber' }) {
  return <div className={`hb ${tone}`}><i style={{ ['--w' as string]: `${pct}%` }} /></div>;
}

export function Landing({ hasRoom }: { hasRoom: boolean }) {
  const page = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLElement>(null);
  const steps = useRef<HTMLElement>(null);
  const story = useRef<HTMLElement>(null);
  const phone = useRef<HTMLElement>(null);
  const band = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState(0);

  useReveal(page);
  const heroP = useScrollProgress(hero, 'leave');
  useScrollProgress(steps, 'through');
  useScrollProgress(phone, 'through');
  useScrollProgress(band, 'through');
  const storyP = useScrollProgress(story, 'sticky', (p) => {
    const ph = p < 0.33 ? 0 : p < 0.64 ? 1 : 2;
    setPhase((x) => (x === ph ? x : ph));
  });
  const heroOn = useOnScreen(hero);
  const storyOn = useOnScreen(story);

  const primary = hasRoom ? { href: '#/muat', text: 'Open your room' } : { href: '#/room', text: 'Create your room' };

  return (
    <div className="landing" ref={page}>
      <nav className="lnav" aria-label="Main">
        <a href="#/home" className="lnav-logo" aria-label="Muat Tak? home"><Logo height={26} /></a>
        <div className="lnav-links">
          <a href="#/home" onClick={(e) => { e.preventDefault(); document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' }); }}>How it works</a>
          <a href="#/home" onClick={(e) => { e.preventDefault(); document.getElementById('verdicts')?.scrollIntoView({ behavior: 'smooth' }); }}>Verdicts</a>
          <a href="#/models">3D models</a>
          <a href="#/demo">Demo</a>
          <a href="#/app">Get the app</a>
        </div>
        <div className="lnav-cta">
          <AccountButton />
          <a className="btn primary" href={primary.href}>{primary.text}</a>
        </div>
      </nav>

      {/* Hero: sky, clouds, the mark in 3D */}
      <header className="l-hero" ref={hero}>
        <div className="cloud c1" /><div className="cloud c2" /><div className="cloud c3" />
        <div className="l-hero-in"><div className="grid-row g-4 align-items-center">
          <div className="col-12 col-lg-7 col-xl-6"><div className="l-hero-copy">
            <span className="tag" data-reveal>Muat tak? · Will it fit?</span>
            <h1 data-reveal style={{ ['--d' as string]: '80ms' }}>Check the room before you <em>check out</em>.</h1>
            <p className="lead" data-reveal style={{ ['--d' as string]: '160ms' }}>Measure your room once with your phone. Then see any furniture listing in it at its <b>true size</b>, with the <b>delivery cost to your floor</b>, before you pay.</p>
            <div className="l-actions" data-reveal style={{ ['--d' as string]: '240ms' }}>
              <a className="btn primary large" href={primary.href}>{primary.text}</a>
              <a className="btn large" href="#/example">Look around an example room</a>
            </div>
            <div className="l-meta" data-reveal style={{ ['--d' as string]: '320ms' }}>
              <span className="pill">IKEA</span><span className="pill">Lazada</span><span className="pill">Shopee</span><span className="pill">Taobao</span>
            </div>
          </div></div>
          <div className="col-12 col-lg-5 col-xl-6"><div className="l-hero-3d">
            <Suspense fallback={<div className="l-hero-fallback"><Mark size={180} draw /></div>}>
              <HeroMark scroll={heroP} active={heroOn} />
            </Suspense>
            <div className="l-hint" aria-hidden="true"><span className="h-pointer">Drag to turn · tap the box</span><span className="h-keys">Arrow keys turn · Enter hops</span></div>
          </div></div>
        </div></div>
        <div className="l-scrollcue" aria-hidden="true"><span /></div>
      </header>

      {/* A band of the words people say, sliding with the scroll */}
      <div className="l-band" ref={band} aria-hidden="true">
        <div className="l-band-row">
          {Array.from({ length: 3 }).map((_, i) => (
            <span key={i}>Muat <i /> Ketat <i /> Tak muat <i /> Berbaloi <i /> {''}<b className="mono">198 × 88 × 84 cm</b> <i /> </span>
          ))}
        </div>
      </div>

      {/* How it works */}
      <section className="l-sec" id="how" ref={steps}>
        <div className="l-wrap">
          <div className="l-head">
            <span className="tag" data-reveal>How it works</span>
            <h2 data-reveal>Three steps, <em>in centimetres</em>.</h2>
          </div>
          <svg className="l-stepline" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true">
            <path pathLength={1} d="M10 110 H250 V80 H500 V50 H750 V20 H960" />
            <rect x="952" y="2" width="30" height="30" rx="5" />
          </svg>
          <div className="grid-row g-3 g-lg-4">
            {STORY.map((s, i) => (
              <div className="col-12 col-md-4" key={s.n}><article className="l-card" data-reveal style={{ ['--d' as string]: `${i * 110}ms` }}>
                <span className="l-num mono">{s.n}</span>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </article></div>
            ))}
          </div>
        </div>
      </section>

      {/* Scroll story: the room builds itself in 3D */}
      <section className="l-story" ref={story} aria-label="See it in your room">
        <div className="l-story-pin">
          <div className="l-story-copy">
            <span className="tag">See it in your room</span>
            <ol className="l-story-steps">
              {STORY.map((s, i) => (
                <li key={s.n} className={i === phase ? 'on' : i < phase ? 'done' : ''}>
                  <span className="mono">{s.n}</span>
                  <div><h3>{s.t}</h3><p>{s.d}</p></div>
                </li>
              ))}
            </ol>
            <div className="l-story-bar"><i /></div>
            <p className="l-fine">Example room and listing, typical numbers, not measurements. Drag the room to look around.</p>
          </div>
          <div className="l-story-3d">
            <Suspense fallback={null}>
              <StoryRoom scroll={storyP} phase={phase} active={storyOn} />
            </Suspense>
            <div className={`l-verdict-float${phase >= 2 ? ' on' : ''}`}>
              <div className="l-vf-row"><b>Muat</b><span className="verdict v-fit">Yes · fits</span></div>
              <div className="l-vf-row"><b>Berbaloi</b><span className="mono">RM 999 <small>at your door</small></span></div>
            </div>
          </div>
        </div>
      </section>

      {/* The two verdicts, on Ink */}
      <section className="l-sec l-dark" id="verdicts">
        <div className="l-wrap">
          <div className="l-head center">
            <span className="tag dark" data-reveal>Two verdicts</span>
            <h2 data-reveal>Say the number, <em>then</em> the answer.</h2>
            <p className="l-sub" data-reveal>Every verdict is yes, yes with handling, tight, no, or unknown. Unknown is a real answer: it names exactly what to measure or ask.</p>
          </div>
          <div className="grid-row g-3 g-lg-4 l-scope">
            <div className="col-12 col-md-6 col-lg-4"><article className="l-vcard" data-reveal>
              <span className="tag">Muat · fits</span>
              <h3>Will it fit the room?</h3>
              <p><b>Door swings, the walkway and the ceiling,</b> checked against your plan.</p>
              <div className="l-vline"><span>Walkway</span><b className="mono">92 cm</b></div>
              <Hatch pct={88} tone="green" />
              <span className="verdict v-fit">Muat · 12 cm to spare</span>
            </article></div>
            <div className="col-12 col-md-6 col-lg-4"><article className="l-vcard gold" data-reveal style={{ ['--d' as string]: '120ms' }}>
              <span className="tag light">Berbaloi · worth it</span>
              <h3>What does it really cost?</h3>
              <p><b>Price, delivery and the carry to your floor,</b> each marked stated, official, estimated or unknown.</p>
              <div className="l-cost mono"><span>Listing</span><b>RM 899</b><span>Delivery</span><b>RM 60</b><span>3 floors, no lift</span><b>RM 40</b></div>
              <div className="l-total"><span>At your door</span><b className="mono">RM 999</b></div>
            </article></div>
            <div className="col-12 col-lg-4"><article className="l-vcard" data-reveal style={{ ['--d' as string]: '240ms' }}>
              <span className="tag">Unknown · ask</span>
              <h3>Never rounded up.</h3>
              <p>If a listing leaves out a size, <b>we say which one</b>, and draft the question to the seller in the listing’s language.</p>
              <div className="l-ask">
                <div className="mono">Tinggi sofa ini berapa cm?</div>
                <div className="l-ask-en">How tall is this sofa, in cm?</div>
              </div>
              <span className="verdict v-unk">Unknown · height</span>
            </article></div>
          </div>
          <p className="l-fine center">Sample figures for layout.</p>
        </div>
      </section>

      {/* Measure with your phone: the phone floats and turns with the scroll */}
      <section className="l-sec l-sky" ref={phone}>
        <div className="l-wrap"><div className="grid-row gx-4 gy-5 align-items-center">
          <div className="col-12 col-lg-7 col-xl-6">
            <span className="tag" data-reveal>Measure with your phone</span>
            <h2 data-reveal>Any phone. <em>No</em> tape needed.</h2>
            <p className="l-sub" data-reveal>Every length is marked with how it was measured, so a wrong corner shows at once.</p>
            <ul className="l-methods">
              {[
                ['Camera', 'Chrome on Android: tap two points on the floor.'],
                ['Measure app', 'On iPhone, read it from Apple’s Measure app.'],
                ['Photo + A4 sheet', 'Tape a sheet to the wall, take one photo.'],
                ['Tape', 'Type it in. The plan redraws as you go.'],
              ].map(([a, b], i) => (
                <li key={a} data-reveal style={{ ['--d' as string]: `${i * 80}ms` }}><b>{a}</b><span>{b}</span></li>
              ))}
            </ul>
          </div>
          <div className="col-12 col-lg-5 col-xl-6"><div className="l-phone-wrap" data-reveal>
            <div className="l-phone">
              <div className="scr">
                <div className="bar"><span>9:41</span><span>●●● ▮</span></div>
                <div className="scr-top"><Logo height={16} /><span className="avatar-dot">A</span></div>
                <div className="mc pic">
                  <svg viewBox="0 0 280 120"><rect width="280" height="120" fill="#efe9e2" /><rect y="92" width="280" height="28" fill="#e2d8cc" /><rect x="200" y="20" width="44" height="72" rx="4" fill="#f6f2ec" /><path d="M60 58h150v34H60z" fill="#9aa3ad" /><rect x="68" y="40" width="134" height="24" rx="8" fill="#b4bcc5" /><rect x="52" y="54" width="20" height="38" rx="6" fill="#8b949e" /><rect x="198" y="54" width="20" height="38" rx="6" fill="#8b949e" /><g stroke="#0A0A0A" strokeWidth="1.2"><path d="M52 30H218M52 26V34M218 26V34" /></g><text x="135" y="22" textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="10" fill="#0A0A0A">198 cm</text><circle cx="30" cy="40" r="14" fill="#7da36f" /><rect x="26" y="52" width="8" height="40" fill="#b48a5e" /></svg>
                  <div className="pic-cap"><b>3-seater fabric sofa</b><span className="mono">198 × 88 × 84 cm · RM 899</span></div>
                </div>
                <div className="mc"><div className="mc-row"><b>Muat</b><span className="verdict v-fit">Yes</span></div><Hatch pct={88} tone="green" /><div className="mono mc-sub">Walkway 92 cm · 12 cm spare</div></div>
                <div className="mc"><div className="mc-row"><b>Ceiling</b><span className="verdict v-tight">Tight</span></div><Hatch pct={96} tone="amber" /><div className="mono mc-sub">Standing up 248 cm · 2 cm spare</div></div>
                <div className="mc"><b>Berbaloi</b><div className="mc-big">RM 999</div><div className="mono mc-sub">899 item · 60 delivery · 40 stairs</div></div>
                <div className="btn primary mc-btn">Check another listing</div>
              </div>
            </div>
            <div className="l-phone-shadow" />
          </div></div>
        </div></div>
      </section>

      {/* Numbers */}
      <section className="l-sec">
        <div className="l-wrap">
          <div className="grid-row g-4">
            <Stat to={CATALOG.length + LISTINGS.length} label={<><b>saved listings</b> to try, IKEA and Lazada, read on 5 Dec 2026</>} />
            <Stat to={12} unit="/12" label={<><b>IKEA box sizes</b> the AI reader got right from the product page</>} />
            <Stat to={0} label={<><b>AI calls</b> in a verdict. Muat and Berbaloi are plain arithmetic.</>} />
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section className="l-cta">
        <div className="l-wrap center">
          <div className="l-cta-mark" data-reveal><Mark size={72} draw /></div>
          <h2 data-reveal>Muat tak? <em>Check</em> before you check out.</h2>
          <div className="l-actions center" data-reveal>
            <a className="btn primary large" href={primary.href}>{primary.text}</a>
            <a className="btn large" href="#/demo">Watch the demo</a>
          </div>
          <p className="l-fine">The example room uses typical numbers, not measurements.</p>
        </div>
      </section>

      <footer className="l-foot">
        <Logo height={30} tone="dark" />
        <span>Built for Malaysian renters. ATOX × TAMAPUSC Malaysia AI Hackathon 2026.</span>
      </footer>
    </div>
  );
}
