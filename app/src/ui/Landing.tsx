// The landing page. Laid out like a product page: one idea per section, a large headline over a short
// line of grey text with its key words in ink, and the real app as the picture. The pictures in
// public/landing/ are screenshots of this app, taken by scripts/render-landing-shots.mjs.
import { lazy, Suspense, useRef, useState, type ReactNode } from 'react';
import { CATALOG } from '../data/catalog';
import { LISTINGS } from '../data/listings';
import { Logo, Mark } from './brand';
import { ICONS, LAYER_IDS, NAMES, type LayerId } from './Layers';
import { useCountUp, useOnScreen, useReveal, useScrollProgress } from './scroll';
import { AccountButton } from './SignIn';
import './landing.css';

const StoryRoom = lazy(() => import('../three/StoryRoom').then((m) => ({ default: m.StoryRoom })));

const LISTING_COUNT = CATALOG.length + LISTINGS.length;
const MODEL_COUNT = LISTINGS.filter((l) => l.model).length;

// The three steps the 3D room acts out as you scroll.
const STORY: { n: string; t: string; d: ReactNode }[] = [
  { n: '01', t: 'Measure once.', d: <><b>Two wall lengths, the ceiling, every door and window.</b> From your floor plan or a tape measure. The plan redraws as you type.</> },
  { n: '02', t: 'Drop in any listing.', d: <><b>{LISTING_COUNT} IKEA and Lazada listings to try,</b> or type in any listing's size and price. It stands in your room at its <b>true size</b>, in 3D.</> },
  { n: '03', t: 'Get two answers.', d: <><b>Room fit:</b> it clears the door swing and the walkway, and fits under the ceiling. <b>Cost:</b> what it costs delivered to your floor.</> },
];

// What each need checks, in the app's own figures.
const NEEDS: [LayerId, ReactNode][] = [
  ['wheelchair', <>A way <b>at least 90 cm wide</b> to everything, each door's width, and a <b>150 cm circle</b> to turn in.</>],
  ['children', <>Tall storage to <b>anchor to the wall</b>, corners at a toddler's height, and nothing to climb up to a window.</>],
  ['fengShui', <>The bed's head on a <b>solid wall</b>, its foot away from the door, and the door in view from the desk.</>],
  ['sun', <>Once you say which way the room faces: where the <b>afternoon sun</b> lands on the floor today, and what it reaches.</>],
  ['qibla', <>Once you say which way the room faces: a clear spot for the <b>prayer mat</b>, turned to face the qibla.</>],
];

const scrollTo = (id: string) => (e: React.MouseEvent) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); };

function Stat({ to, label }: { to: number; label: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const n = useCountUp(ref, to);
  return (
    <div className="l-stat" ref={ref} data-reveal>
      <div className="l-stat-n">{n}</div>
      <div className="l-stat-l">{label}</div>
    </div>
  );
}

/** A screenshot of the app in a phone's outline. */
function Phone({ src, alt }: { src: string; alt: string }) {
  return <div className="l-phone"><img src={src} alt={alt} width={390} height={844} loading="lazy" decoding="async" /></div>;
}

export function Landing({ hasRoom }: { hasRoom: boolean }) {
  const page = useRef<HTMLDivElement>(null);
  const story = useRef<HTMLElement>(null);
  const [phase, setPhase] = useState(0);

  useReveal(page);
  const storyP = useScrollProgress(story, 'sticky', (p) => {
    const ph = p < 0.33 ? 0 : p < 0.64 ? 1 : 2;
    setPhase((x) => (x === ph ? x : ph));
  });
  const storyOn = useOnScreen(story);

  const primary = hasRoom ? { href: '#/muat', text: 'Open your room' } : { href: '#/room', text: 'Create your room' };

  return (
    <div className="landing" ref={page}>
      <nav className="lnav" aria-label="Main">
        <a href="#/home" className="lnav-logo" aria-label="Muat Tak? home"><Logo height={22} /></a>
        <div className="lnav-links">
          <a href="#/home" onClick={scrollTo('how')}>How it works</a>
          <a href="#/home" onClick={scrollTo('verdicts')}>Two answers</a>
          <a href="#/home" onClick={scrollTo('needs')}>Your needs</a>
          <a href="#/models">3D models</a>
        </div>
        <div className="lnav-cta">
          <AccountButton />
          <a className="btn primary" href={primary.href}>{primary.text}</a>
        </div>
      </nav>

      {/* Hero: the name, the question, and the app itself */}
      <header className="l-hero">
        <div className="l-hero-copy">
          <p className="l-eyebrow" data-reveal>Muat Tak?</p>
          <h1 data-reveal style={{ ['--d' as string]: '60ms' }}>Will it fit?</h1>
          <p className="l-intro" data-reveal style={{ ['--d' as string]: '120ms' }}>See any furniture listing in your room at its <b>true size</b>, and what it costs <b>delivered to your floor</b>, before you pay.</p>
          <div className="l-actions" data-reveal style={{ ['--d' as string]: '180ms' }}>
            <a className="btn primary large" href={primary.href}>{primary.text}</a>
            <a className="l-more" href="#/">Look around an example room</a>
          </div>
        </div>
        <figure className="l-hero-shot" data-reveal style={{ ['--d' as string]: '240ms' }}>
          {/* A phone gets the app as a phone shows it: the laptop picture would be too small to read. */}
          <picture>
            <source media="(max-width: 734px)" srcSet="landing/phone-arranged.webp" width={390} height={844} />
            <img src="landing/app.webp" alt="Muat Tak? showing a wheelchair user's room in 3D with an IKEA sofa in it, arranged for a wheelchair and the afternoon sun, with the Room fit and Cost answers" width={1440} height={900} fetchPriority="high" decoding="async" />
          </picture>
          <figcaption>The example wheelchair room after <b>Arrange for my needs</b>: a 95 cm way through it, a 150 cm circle to turn in, and the afternoon sun shown on the floor.</figcaption>
        </figure>
      </header>

      {/* How it works: the room builds itself in 3D as you scroll */}
      <section className="l-story" id="how" ref={story} aria-label="How it works">
        <div className="l-story-pin">
          <div className="l-story-copy">
            <h2 className="l-eyebrow">How it works</h2>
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
              <div className="l-vf-row"><b>Room fit</b><span className="verdict v-fit">Yes · fits</span></div>
              <div className="l-vf-row"><b>Cost</b><span className="mono">RM 999 <small>delivered</small></span></div>
            </div>
          </div>
        </div>
      </section>

      {/* The two answers, shown in the app */}
      <section className="l-sec l-alt" id="verdicts">
        <div className="l-wrap">
          <div className="l-head center">
            <p className="l-eyebrow" data-reveal>Two answers</p>
            <h2 data-reveal>Before you pay, <em>not after.</em></h2>
            <p className="l-intro" data-reveal>Each answer is yes, tight, no, or unknown. <b>Unknown is a real answer:</b> it names exactly what to measure or ask the seller.</p>
          </div>
          <div className="l-pair">
            <article className="l-tile" data-reveal>
              <div className="l-tile-copy">
                <p className="l-tile-k">Room fit</p>
                <h3>Checked to the centimetre.</h3>
                <p>Door swings, the walkway and the ceiling, checked against <b>your own room</b>. Anything in a door's swing says so, and every narrow gap shows its centimetres.</p>
              </div>
              <div className="l-tile-pic l-pic-phone"><Phone src="landing/phone.webp" alt="Muat Tak? on a phone: in the wheelchair room the desk stands in the door's swing, marked Door blocked, and the gap between the bed and the wardrobe is 55 cm" /></div>
            </article>
            <article className="l-tile" data-reveal style={{ ['--d' as string]: '100ms' }}>
              <div className="l-tile-copy">
                <p className="l-tile-k">Cost</p>
                <h3>The price at your door.</h3>
                <p>Item, delivery, SST and the carry up to your floor, <b>each marked stated, official, estimated or unknown</b>. Until your floor is known, the total says subtotal.</p>
              </div>
              <div className="l-tile-pic l-pic-panel"><img src="landing/cost.webp" alt="The Cost panel for an IKEA sofa: item price RM 1,995, truck delivery RM 69, SST RM 4.14, carrying it to your floor unknown, subtotal RM 2,068.14" width={480} height={661} loading="lazy" decoding="async" /></div>
            </article>
          </div>
        </div>
      </section>

      {/* Who lives there: the five needs and Arrange */}
      <section className="l-sec" id="needs">
        <div className="l-wrap">
          <div className="l-head">
            <p className="l-eyebrow" data-reveal>Your needs</p>
            <h2 data-reveal>Planned for <em>who lives there.</em></h2>
            <p className="l-intro" data-reveal>Switch on what matters in your home. Each one <b>draws on the floor</b> of the 3D room and adds its own check.</p>
          </div>
          <div className="l-needs">
            <article className="l-need wide" data-reveal>
              <span className="l-need-k">Arrange for my needs</span>
              <h3>One press moves <em>every piece.</em></h3>
              <p>The room's furniture and the listings you're trying are placed again, aiming for <b>every door free to open, a way to every piece</b> and the widest walkway. It says what it couldn't avoid. Deterministic code, no AI, with Undo.</p>
              <div className="l-ba">
                <figure><img src="landing/before.webp" alt="Before: the desk stands in the door's swing, and the gap between the bed and the wardrobe is 55 cm" width={960} height={661} loading="lazy" decoding="async" /><figcaption>Before</figcaption></figure>
                <figure><img src="landing/after.webp" alt="After Arrange: the desk has moved beside the wardrobe so the door opens, the sofa is in the far corner, and there is a 150 cm circle to turn in" width={960} height={661} loading="lazy" decoding="async" /><figcaption>After Arrange</figcaption></figure>
              </div>
            </article>
            {NEEDS.map(([id, d], i) => (
              <article className={`l-need n-${id}`} key={id} data-reveal style={{ ['--d' as string]: `${(i + 1) * 60}ms` }}>
                <span className="l-need-i">{ICONS[id]}</span>
                <h3>{NAMES[id]}</h3>
                <p>{d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Measuring: the floor-plan screen */}
      <section className="l-sec l-alt">
        <div className="l-wrap l-measure">
          <div className="l-measure-copy">
            <p className="l-eyebrow" data-reveal>Your room</p>
            <h2 data-reveal>Start from your <em>floor plan.</em></h2>
            <p className="l-intro" data-reveal>Upload a screenshot or a photo of it, mark the corners and doors, and <b>check every length</b> before it's used. No plan? Type the measurements from a tape.</p>
            <ul className="l-methods">
              <li data-reveal><b>Floor plan</b><span>Mark the corners, doors and windows on the drawing and type the lengths it labels. Your room is built in 3D from it.</span></li>
              <li data-reveal style={{ ['--d' as string]: '80ms' }}><b>Tape measure</b><span>Type each length in. The plan redraws as you go, so a wrong corner shows at once.</span></li>
              <li data-reveal style={{ ['--d' as string]: '160ms' }}><b>Several rooms</b><span>Keep a bedroom, a study or a room you're about to rent, and switch between them.</span></li>
            </ul>
          </div>
          <div className="l-measure-pic" data-reveal><Phone src="landing/room.webp" alt="Muat Tak? on a phone: Upload your floor plan, with a button to choose a plan image and a sample plan to try" /></div>
        </div>
      </section>

      {/* Numbers */}
      <section className="l-sec l-stats-sec">
        <div className="l-wrap">
          <div className="l-stats">
            <Stat to={LISTING_COUNT} label={<><b>listings</b> to try from IKEA and Lazada</>} />
            <Stat to={MODEL_COUNT} label={<><b>listings modelled in 3D</b> with Hi3D, each from one product photo</>} />
            <Stat to={LAYER_IDS.length} label={<><b>needs</b> it plans for: wheelchair, children, Feng Shui, sun and qibla</>} />
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section className="l-cta">
        <div className="l-wrap center">
          <div className="l-cta-mark" data-reveal><Mark size={64} draw /></div>
          <h2 data-reveal>Check before you <em>check out.</em></h2>
          <div className="l-actions center" data-reveal>
            <a className="btn primary large" href={primary.href}>{primary.text}</a>
            <a className="l-more" href="#/">Look around an example room</a>
          </div>
          <p className="l-fine">The example rooms use typical numbers, not measurements.</p>
        </div>
      </section>

      <footer className="l-foot">
        <div className="l-foot-brand">
          <Logo height={26} tone="dark" />
          <span>Built for Malaysian renters. <b>Third place</b>, ATOX × TAMAPUSC Malaysia AI Hackathon 2026, Hi3D Special Track.</span>
        </div>
        <div className="l-foot-meta">
          <span>By <a href="https://github.com/harithnabilf">Harith Nabil</a>, <a href="https://github.com/nasuhv">Nur Anis Nasuha</a> and <a href="https://github.com/tansyehng">Tan Sye Hng</a></span>
          <span><a href="https://github.com/harithnabilf/muat-tak">Source on GitHub</a> · 3D models by <a href="https://www.hi3d.ai/">Hi3D</a></span>
        </div>
      </footer>
    </div>
  );
}
