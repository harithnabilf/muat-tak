// #/app: put Muat Tak? in the phone's Share menu, so a screenshot of any listing opens here already
// being read. Android: install the app (Chrome makes it a real app with a share target). iPhone: web
// pages can't be share targets there, so an Apple Shortcut uploads the screenshot and opens it in Safari.
import { useState } from 'react';
import { Logo } from '../ui/brand';
import { PUBLIC_READER, useReaderHealth } from '../reader/api';
import { isAndroid, isIPhone, useInstall } from './install';
import './share.css';

/** iCloud link of the ready-made shortcut, once one is shared from an iPhone. Empty: show how to make it. */
export const SHORTCUT_LINK = '';
const UPLOAD = `${PUBLIC_READER}/api/share`;

function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <span className="ga-copy">
      <code>{text}</code>
      <button className="btn" onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1800); }, () => {})}>{done ? 'Copied' : 'Copy'}</button>
    </span>
  );
}

function Android() {
  const { canPrompt, installed, install } = useInstall();
  return (
    <section className="ga-card" aria-labelledby="ga-android">
      <h2 id="ga-android">Android</h2>
      {installed && isAndroid() ? <p className="ga-ok">Installed. Muat Tak? is in your Share menu.</p>
        : canPrompt ? <button className="btn primary large" onClick={() => void install()}>Install Muat Tak?</button>
          : <p>In <b>Chrome</b>, open this page, tap <b>⋮</b> at the top right, then <b>Add to Home screen</b> and <b>Install</b>.</p>}
      <h3 className="ga-then">Then, for any listing</h3>
      <ol className="ga-steps">
        <li>Take a screenshot of the listing, in Shopee, Lazada or anywhere.</li>
        <li>Tap <b>Share</b> on the screenshot and choose <b>Muat Tak?</b>.</li>
        <li>It opens here and reads the listing. Check the numbers, then see it in your room.</li>
      </ol>
      <p className="small muted">The screenshot stays on your phone until the listing is read.</p>
    </section>
  );
}

function IPhone() {
  if (!PUBLIC_READER) return (
    <section className="ga-card" aria-labelledby="ga-iphone">
      <h2 id="ga-iphone">iPhone</h2>
      <p>Sharing from iPhone needs our server, which is off on this site. Open Muat Tak? in Safari and add a listing there.</p>
    </section>
  );
  return (
    <section className="ga-card" aria-labelledby="ga-iphone">
      <h2 id="ga-iphone">iPhone</h2>
      <p>iPhone doesn't let websites into the Share menu, so Muat Tak? gets there with a shortcut from Apple's <b>Shortcuts</b> app. Add it once.</p>
      {SHORTCUT_LINK ? (
        <>
          <a className="btn primary large" href={SHORTCUT_LINK}>Add the shortcut</a>
          <p className="small muted">Then tap <b>Add Shortcut</b>.</p>
        </>
      ) : null}
      <details className="ga-make" open={!SHORTCUT_LINK}>
        <summary>{SHORTCUT_LINK ? 'Or make it yourself' : 'Make the shortcut (about a minute)'}</summary>
        <ol className="ga-steps">
          <li>Open <b>Shortcuts</b>, tap <b>+</b>, and name it <b>Muat Tak?</b>.</li>
          <li>Tap <b>ⓘ</b> and turn on <b>Show in Share Sheet</b>. At the top of the shortcut, tap the input type and keep only <b>Images</b>.</li>
          <li>Add <b>Convert Image</b>: convert <i>Shortcut Input</i> to <b>JPEG</b>, with <b>Preserve Metadata</b> off (so your location isn't sent).</li>
          <li>Add <b>Get Contents of URL</b> with this address: <Copy text={UPLOAD} /> Tap <b>›</b> to show more: Method <b>POST</b>, Request Body <b>Form</b>, add a <b>File</b> field named <b>image</b> set to <i>Converted Image</i>.</li>
          <li>Add <b>Open URLs</b> with <i>Contents of URL</i>. Tap <b>Done</b>.</li>
        </ol>
      </details>
      <h3 className="ga-then">Then, for any listing</h3>
      <ol className="ga-steps">
        <li>Take a screenshot of the listing, tap it, then tap <b>Share</b>.</li>
        <li>Choose <b>Muat Tak?</b> (the first time, scroll down to find it).</li>
        <li>Safari opens Muat Tak? and reads the listing.</li>
      </ol>
      <p className="small muted">Use Muat Tak? in Safari, not from a Home Screen icon: the shortcut opens Safari, and that's where your room is saved. The shortcut sends the screenshot through our server so Safari can open it; it's deleted when you close it in the app, or after 15 minutes.</p>
    </section>
  );
}

export function GetApp() {
  const ios = isIPhone(), android = isAndroid();
  const health = useReaderHealth();
  return (
    <div className="get-app">
      <header className="ga-top">
        <a className="logo-link" href="#/" aria-label="Muat Tak?, back to the app"><Logo height={24} /></a>
        <a className="btn" href="#/">Back to the app</a>
      </header>
      <main className="ga-main">
        <h1>Share a screenshot.<br />See if it fits.</h1>
        {health !== null && <p className="ga-lead">Put Muat Tak? in your phone's Share menu. Then a screenshot of any furniture listing opens here, already being read, without opening the app or choosing files.</p>}
        {health === null ? (
          <div className="ga-cards one"><section className="ga-card"><p>Sharing a screenshot to Muat Tak? needs the AI reader, which is off on this site. Add a listing by typing its sizes and price instead.</p></section></div>
        ) : (
          <div className={`ga-cards${ios || android ? ' one' : ''}`}>
            {ios ? <><IPhone /><Android /></> : <><Android /><IPhone /></>}
          </div>
        )}
        {health !== null && !ios && !android && <p className="small muted ga-foot">On a computer, drop or paste screenshots into <b>Add a listing</b> instead.</p>}
      </main>
    </div>
  );
}
