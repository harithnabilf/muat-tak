// See a listing standing in your own room at its true size, on iPhone and iPad: AR Quick Look, which
// Safari opens straight from a link to a USDZ file (no app to install). The furniture shown in the 3D
// view is exported to USDZ in metres, and pinch-to-resize is turned off (#allowsContentScaling=0) so it
// stays at the listing's size. Android uses the WebXR camera instead; this is only offered where Quick
// Look is available (an <a rel="ar"> link is supported).
import * as THREE from 'three';

let supported: boolean | null = null;
/** True where Safari can open AR Quick Look in the camera: iPhone and iPad (a Mac only previews the file). */
export function canQuickLook(): boolean {
  if (supported === null) {
    const a = document.createElement('a');
    const ua = navigator.userAgent;
    const touchApple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    supported = touchApple && !!a.relList?.supports?.('ar');
  }
  return supported;
}

/** True while the furniture is still a see-through stand-in because its 3D model is loading. */
export function stillLoading(furniture: THREE.Object3D): boolean {
  let loading = false;
  furniture.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    if (mats.some((x) => (x as THREE.MeshStandardMaterial).isMeshStandardMaterial && x.transparent && x.opacity > 0 && x.opacity < 1)) loading = true;
  });
  return loading;
}

/** A copy of the furniture, in metres, standing on its own origin, with the invisible true-size box left out. */
function prepare(src: THREE.Object3D): THREE.Object3D {
  const copy = src.clone(true);
  copy.position.set(0, 0, 0);
  copy.rotation.set(0, 0, 0);
  copy.scale.setScalar(0.01); // the app works in cm; USDZ here is metres
  const drop: THREE.Object3D[] = [];
  copy.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    // The outline box is an invisible mesh; Quick Look would draw it as a solid.
    if (mats.every((x) => !(x as THREE.MeshStandardMaterial).isMeshStandardMaterial && x.transparent && x.opacity === 0)) drop.push(o);
  });
  for (const o of drop) o.removeFromParent();
  const scene = new THREE.Scene();
  scene.add(copy);
  scene.updateMatrixWorld(true);
  // Stand it on the floor whatever its parts' offsets.
  const box = new THREE.Box3().setFromObject(copy);
  if (Number.isFinite(box.min.y)) copy.position.y -= box.min.y;
  return scene;
}

/** Build the USDZ for this furniture; resolves with an object URL (revoke it when done). */
export async function makeUsdz(furniture: THREE.Object3D): Promise<string> {
  // Loaded only when needed: the exporter and its zip library are of no use off iPhone and iPad.
  const { USDZExporter } = await import('three/examples/jsm/exporters/USDZExporter.js');
  const exporter = new USDZExporter();
  const bytes = await exporter.parseAsync(prepare(furniture), { quickLookCompatible: true, maxTextureSize: 1024 });
  return URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'model/vnd.usdz+zip' }));
}

/** Open a USDZ object URL in AR Quick Look. Must run from a tap. */
export function openQuickLook(url: string): void {
  const a = document.createElement('a');
  a.setAttribute('rel', 'ar');
  a.setAttribute('download', 'furniture.usdz');
  a.href = `${url}#allowsContentScaling=0`;
  // Safari only treats the link as AR when its first child is an image.
  a.appendChild(document.createElement('img'));
  document.body.appendChild(a);
  a.click();
  a.remove();
}
