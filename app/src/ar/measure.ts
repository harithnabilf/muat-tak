// Camera tape measure: WebXR immersive-ar with hit-test (Chrome on Android phones with ARCore).
// The user taps two points on the floor; the horizontal distance between them is the reading.
// Session setup follows three.js ARButton: hit-test required, dom-overlay optional, 'local' space.
// iPhone Safari has no WebXR AR, so the room editor offers typed entry (from Apple's Measure app) there.
import { useEffect, useState } from 'react';
import * as THREE from 'three';

/** Horizontal distance in cm between two points given in metres (y is up). */
export function horizontalCm(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.round(Math.hypot(b.x - a.x, b.z - a.z) * 1000) / 10;
}

/** null while checking; true when this browser can start a camera measuring session. */
export function useArSupport(): boolean | null {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    const xr = (navigator as Navigator & { xr?: XRSystem }).xr;
    if (!xr?.isSessionSupported) { setOk(false); return; }
    xr.isSessionSupported('immersive-ar').then(setOk, () => setOk(false));
  }, []);
  return ok;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
}

/**
 * Start a measuring session. Must be called straight from a tap (browsers require a user gesture).
 * Resolves with the distance in cm, or null if the user cancels. Rejects if the session can't start.
 */
export async function measureWithCamera(prompt: string): Promise<number | null> {
  const xr = (navigator as Navigator & { xr?: XRSystem }).xr;
  if (!xr) throw new Error('This browser cannot use the camera to measure.');

  // The overlay is ordinary page content drawn over the camera view.
  const overlay = el('div', 'ar-overlay');
  const top = el('div', 'ar-top');
  const title = el('div', 'ar-prompt', prompt);
  const status = el('div', 'ar-status', 'Move the phone slowly so it can find the floor.');
  top.append(title, status);
  const reading = el('div', 'ar-reading', '');
  const bar = el('div', 'ar-bar');
  const cancel = el('button', 'ar-btn', 'Cancel');
  const again = el('button', 'ar-btn', 'Start again');
  const use = el('button', 'ar-btn primary', 'Use');
  again.style.display = 'none'; use.style.display = 'none';
  bar.append(cancel, again, use);
  overlay.append(top, reading, bar);
  document.body.appendChild(overlay);
  // Taps on the buttons must not also drop a point.
  overlay.addEventListener('beforexrselect', (e) => { if ((e.target as Element)?.closest?.('button')) e.preventDefault(); });

  let session: XRSession;
  try {
    session = await xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay'], domOverlay: { root: overlay } });
  } catch (err) {
    overlay.remove();
    throw err;
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.xr.enabled = true;
  renderer.domElement.style.display = 'none';
  document.body.appendChild(renderer.domElement);
  renderer.xr.setReferenceSpaceType('local');
  await renderer.xr.setSession(session);
  const hasOverlay = !!session.domOverlayState;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 30);
  const reticle = new THREE.Mesh(new THREE.RingGeometry(0.025, 0.035, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  reticle.matrixAutoUpdate = false;
  reticle.visible = false;
  scene.add(reticle);
  const dotGeo = new THREE.SphereGeometry(0.012, 16, 12);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0x0a84ff });
  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x0a84ff }));
  line.visible = false;
  scene.add(line);

  const points: THREE.Vector3[] = [];
  const dots: THREE.Mesh[] = [];
  const here = new THREE.Vector3();
  let result: number | null = null;

  const viewer = await session.requestReferenceSpace('viewer');
  const maybeSource = await session.requestHitTestSource?.({ space: viewer });
  if (!maybeSource) { await session.end().catch(() => undefined); renderer.dispose(); renderer.domElement.remove(); overlay.remove(); throw new Error('This phone cannot find surfaces with its camera.'); }
  const hitSource: XRHitTestSource = maybeSource;

  const show = () => {
    if (points.length === 0) { title.textContent = prompt; status.textContent = reticle.visible ? 'Tap to set the first point.' : 'Move the phone slowly so it can find the floor.'; }
    else if (points.length === 1) status.textContent = reticle.visible ? 'Tap to set the second point.' : 'Point at the floor where it ends.';
    else status.textContent = 'Check the line sits where you meant, then use it.';
    again.style.display = points.length ? '' : 'none';
    use.style.display = points.length === 2 ? '' : 'none';
    if (result !== null) use.textContent = `Use ${Math.round(result)} cm`;
  };

  const reset = () => {
    points.length = 0; result = null;
    for (const d of dots) scene.remove(d);
    dots.length = 0; line.visible = false; reading.textContent = '';
    show();
  };

  return new Promise<number | null>((resolve) => {
    let done = false;
    const finish = (v: number | null) => {
      if (done) return;
      done = true;
      renderer.setAnimationLoop(null);
      hitSource.cancel();
      session.end().catch(() => undefined);
      renderer.dispose();
      renderer.domElement.remove();
      overlay.remove();
      resolve(v);
    };
    session.addEventListener('end', () => finish(result));
    cancel.onclick = () => { result = null; finish(null); };
    again.onclick = reset;
    use.onclick = () => finish(result);

    const controller = renderer.xr.getController(0);
    controller.addEventListener('select', () => {
      if (!reticle.visible || points.length >= 2) return;
      const p = here.clone();
      points.push(p);
      const d = new THREE.Mesh(dotGeo, dotMat);
      d.position.copy(p);
      scene.add(d); dots.push(d);
      if (points.length === 2) {
        result = horizontalCm(points[0], points[1]);
        reading.textContent = `${Math.round(result)} cm`;
        lineGeo.setFromPoints(points);
        // Without the overlay there is no Use button, so take the reading at once.
        if (!hasOverlay) finish(result);
      }
      show();
    });
    scene.add(controller);

    renderer.setAnimationLoop((_t, frame) => {
      if (frame) {
        const ref = renderer.xr.getReferenceSpace();
        const hits = ref ? frame.getHitTestResults(hitSource) : [];
        const pose = hits.length && ref ? hits[0].getPose(ref) : null;
        const was = reticle.visible;
        reticle.visible = !!pose;
        if (pose) {
          reticle.matrix.fromArray(pose.transform.matrix);
          here.setFromMatrixPosition(reticle.matrix);
        }
        if (points.length === 1 && pose) {
          line.visible = true;
          lineGeo.setFromPoints([points[0], here]);
          reading.textContent = `${Math.round(horizontalCm(points[0], here))} cm`;
        }
        if (was !== reticle.visible) show();
      }
      renderer.render(scene, camera);
    });
    show();
  });
}
