// Repairs to a raw Hi3D GLB, made before tools/shrink-hi3d.sh shrinks it.
//   node tools/hi3d-fix.mjs in.glb out.glb [--fit x y z] [--back-panel] [--texture clean.png] [--matte] [--turn degrees]
//   --fit x y z      the mesh stretched to the listing's stated size (cm across, high, front to back, in
//                    the model's own axes), when Hi3D's proportions from one photo are off by more than the
//                    app's 12% check: the listing's numbers are the truth, the mesh is only its picture
//   --back-panel     a plain white panel across the back (lowest z) inside the item's outline (BILLY's had holes)
//   --texture png    the base colour texture replaced by a cleaned copy (marks painted out)
//   --matte          the metal/roughness map dropped for a plain painted finish
//   --turn degrees   the whole model turned about the vertical, on a parent node the shrinking keeps,
//                    so its length runs along x as the app expects (the mattress came out turned)
// Needs glTF-Transform's library: npm i --no-save @gltf-transform/core @gltf-transform/extensions
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { readFileSync } from 'node:fs';
const [inp, out, ...opts] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(inp);
const root = doc.getRoot();
for (const n of root.listNodes()) {
  const t = n.getTranslation(), r = n.getRotation(), s = n.getScale();
  if (t.some((v) => v) || r[3] !== 1 || s.some((v) => v !== 1)) throw new Error(`node ${n.getName()} has a transform`);
}
const prim = root.listMeshes()[0].listPrimitives()[0];
const arr = prim.getAttribute('POSITION').getArray();
let min, max;
const measure = () => {
  min = [Infinity, Infinity, Infinity]; max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < arr.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], arr[i + k]); max[k] = Math.max(max[k], arr[i + k]); }
  console.log('bbox', min.map((v) => v.toFixed(3)), max.map((v) => v.toFixed(3)));
};
measure();
for (let o = 0; o < opts.length; o++) {
  if (opts[o] === '--fit') {
    const want = [Number(opts[++o]), Number(opts[++o]), Number(opts[++o])];
    const s = want.map((v, k) => v / (max[k] - min[k]));
    const top = Math.max(...s);
    for (let i = 0; i < arr.length; i += 3) for (let k = 0; k < 3; k++) arr[i + k] *= s[k] / top;
    prim.getAttribute('POSITION').setArray(arr);
    console.log('stretched', s.map((v) => (v / top).toFixed(3)));
    measure();
  } else if (opts[o] === '--back-panel') {
    const inset = 0.006, th = 0.006;
    const x0 = min[0] + inset, x1 = max[0] - inset, y0 = min[1] + inset, y1 = max[1] - inset, z0 = min[2] + 0.002, z1 = z0 + th;
    const P = [], N = [], I = [];
    const face = (a, b, c, d, nrm) => { const k = P.length / 3; P.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) N.push(...nrm); I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
    const buf = root.listBuffers()[0];
    const mat = doc.createMaterial('back panel').setBaseColorFactor([0.93, 0.93, 0.92, 1]).setRoughnessFactor(0.85).setMetallicFactor(0);
    const p2 = doc.createPrimitive().setMaterial(mat)
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(P)).setBuffer(buf))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(N)).setBuffer(buf))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(I)).setBuffer(buf));
    const mesh = doc.createMesh('back panel').addPrimitive(p2);
    root.listScenes()[0].listChildren()[0].addChild(doc.createNode('back panel').setMesh(mesh));
    console.log('back panel', [x0, x1].map((v) => v.toFixed(3)), [y0, y1].map((v) => v.toFixed(3)), z0.toFixed(3));
  } else if (opts[o] === '--matte') {
    const m = root.listMaterials()[0];
    m.setMetallicRoughnessTexture(null).setMetallicFactor(0).setRoughnessFactor(0.6);
    console.log('matte');
  } else if (opts[o] === '--turn') {
    o++; // done last, below
  } else if (opts[o] === '--texture') {
    root.listMaterials()[0].getBaseColorTexture().setImage(new Uint8Array(readFileSync(opts[++o]))).setMimeType('image/png').setURI('');
    console.log('texture replaced');
  }
}
const turn = opts.indexOf('--turn');
if (turn >= 0) { // last, so the repairs above work in the model's own coordinates
  const a = (Number(opts[turn + 1]) * Math.PI) / 180;
  for (const scene of root.listScenes()) {
    const t = doc.createNode('turn').setRotation([0, Math.sin(a / 2), 0, Math.cos(a / 2)]);
    for (const n of scene.listChildren()) { scene.removeChild(n); t.addChild(n); }
    scene.addChild(t);
  }
  console.log('turned', opts[turn + 1]);
}
await io.write(out, doc);
