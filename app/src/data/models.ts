// Hi3D models made by the team: every listing in the sample set has one. The raw files and the
// photos given to Hi3D are in inbox/hi3d/<item>/; the rail's pictures of them in public/thumbs/.

/**
 * What the item is covered in, as the listing says. Hi3D's colour comes from the photo, but its
 * guess at the surface can be wrong (the fabric sofa came back semi-gloss, roughness about 0.5, and
 * drew as black vinyl under studio light); with a finish set, the app draws that surface instead.
 */
export type Hi3DFinish = 'fabric';

export interface Hi3DModel {
  listingId: string;
  glb: string; // optimised GLB under public/models/
  source?: string; // the product photo given to Hi3D
  process: string[]; // screenshots of the generation
  hi3dLink?: string;
  hi3dModel?: string;
  credits?: number;
  finish?: Hi3DFinish;
  notes?: string;
}

export const HI3D_MODELS: Hi3DModel[] = [
  {
    listingId: 'lazada-unico-alisa',
    glb: 'models/unico-alisa-hi3d.glb',
    process: [],
    hi3dLink: 'https://www.hi3d.ai/3d-model/8119e984dfb0426e84fd3ecb8e8063a3',
    hi3dModel: 'v3.0 quality',
    credits: 45,
    finish: 'fabric', // "FABRIC SOFA SET" in the listing's title
    notes: "Made on 5 Dec 2026 from one photo: the seller's own product picture on the Lazada listing. Hi3D returned 2 million triangles and 8192 px textures (47 MB); we simplified it to 59,000 triangles with 1024 px WebP textures and meshopt compression (0.39 MB) so it loads on a phone. Hi3D's shape and colours are kept; its surface is semi-gloss, which under the app's studio lights read as black vinyl, so the app draws it as matte fabric, as the listing says.",
  },
  {
    listingId: 'ikea-klippan',
    glb: 'models/ikea-klippan-hi3d.glb',
    process: [],
    hi3dLink: 'https://www.hi3d.ai/3d-model/4da0ff826b1044558a313d969c6cb188',
    hi3dModel: 'v3.0 quality',
    credits: 45,
    notes: "Made on 5 Dec 2026 from IKEA's main product photo. Shrunk like the UNICO sofa: about 2 million triangles and 8192 px textures (about 46 MB) down to 58,000 to 59,000 triangles with 1024 px WebP textures (tools/shrink-hi3d.sh).",
  },
  {
    listingId: 'ikea-glostad',
    glb: 'models/ikea-glostad-hi3d.glb',
    process: [],
    hi3dLink: 'https://www.hi3d.ai/3d-model/a75dd993d58e48bc8ae1081e5451969c',
    hi3dModel: 'v3.0 quality',
    credits: 45,
    notes: "Made on 5 Dec 2026 from IKEA's main product photo. Shrunk like the UNICO sofa: about 2 million triangles and 8192 px textures (about 46 MB) down to 58,000 to 59,000 triangles with 1024 px WebP textures (tools/shrink-hi3d.sh).",
  },
  {
    listingId: 'ikea-friheten',
    glb: 'models/ikea-friheten-hi3d.glb',
    process: [],
    hi3dLink: 'https://www.hi3d.ai/3d-model/0f00259c15bd495180bedf87e2be4cc6',
    hi3dModel: 'v3.0 quality',
    credits: 45,
    notes: "Made on 5 Dec 2026 from IKEA's main product photo. Shrunk like the UNICO sofa: about 2 million triangles and 8192 px textures (about 46 MB) down to 58,000 to 59,000 triangles with 1024 px WebP textures (tools/shrink-hi3d.sh).",
  },
  {
    listingId: 'ikea-billy',
    glb: 'models/ikea-billy-hi3d.glb',
    process: [],
    hi3dLink: 'https://www.hi3d.ai/3d-model/c7cc92bcd6244ad6ae1ca40497a2f9b0',
    hi3dModel: 'v3.0 quality',
    credits: 45,
    notes: "Made on 5 Dec 2026 from IKEA's main product photo. Hi3D left holes in the back panel; a plain white back panel was added to the file. From one photo Hi3D got the proportions wrong (about a fifth too deep), so the file is stretched to the listed size (tools/hi3d-fix.mjs --fit); otherwise the app would warn that the model doesn't match the listing. Shrunk like the UNICO sofa: about 2 million triangles and 8192 px textures (about 46 MB) down to 58,000 to 59,000 triangles with 1024 px WebP textures (tools/shrink-hi3d.sh).",
  },
  {
    listingId: 'ikea-kleppstad',
    glb: 'models/ikea-kleppstad-hi3d.glb',
    process: [],
    hi3dLink: 'https://www.hi3d.ai/3d-model/a9aea0bb91654553a594d8d88e4ac309',
    hi3dModel: 'v3.0 quality',
    credits: 45,
    notes: "Made on 5 Dec 2026 from IKEA's main product photo. Shrunk like the UNICO sofa: about 2 million triangles and 8192 px textures (about 46 MB) down to 58,000 to 59,000 triangles with 1024 px WebP textures (tools/shrink-hi3d.sh).",
  },
  {
    listingId: 'ikea-lagkapten',
    glb: 'models/ikea-lagkapten-hi3d.glb',
    process: [],
    hi3dLink: 'https://www.hi3d.ai/3d-model/b6a96a184fea48448ee32644d28060be',
    hi3dModel: 'v3.0 quality',
    credits: 45,
    notes: "Made on 5 Dec 2026 from IKEA's main product photo. Dark marks in the texture were painted out; the top keeps small ridges from Hi3D's mesh, which show as faint grey lines. Shrunk like the UNICO sofa: about 2 million triangles and 8192 px textures (about 46 MB) down to 58,000 to 59,000 triangles with 1024 px WebP textures (tools/shrink-hi3d.sh).",
  },
  {
    listingId: 'lazada-essehome-wardrobe',
    glb: 'models/lazada-essehome-wardrobe-hi3d.glb',
    process: [],
    hi3dLink: 'https://www.hi3d.ai/3d-model/361c4b88b29b4c86840312df360a7261',
    hi3dModel: 'v3.0 quality',
    credits: 45,
    notes: "Made on 5 Dec 2026 from the seller's photo, with the shop's logo across the doors painted out first. From one photo Hi3D got the proportions wrong (about a quarter too wide and deep for its height), so the file is stretched to the listed size (tools/hi3d-fix.mjs --fit); otherwise the app would warn that the model doesn't match the listing. Shrunk like the UNICO sofa: about 2 million triangles and 8192 px textures (about 46 MB) down to 58,000 to 59,000 triangles with 1024 px WebP textures (tools/shrink-hi3d.sh).",
  },
  {
    listingId: 'lazada-kekee-desk',
    glb: 'models/lazada-kekee-desk-hi3d.glb',
    process: [],
    hi3dLink: 'https://www.hi3d.ai/3d-model/529dab03123e47b298fad929d57045e8',
    hi3dModel: 'v3.0 quality',
    credits: 49,
    notes: "Made on 5 Dec 2026 from the seller's photo. A Hi3D image edit (Nano-Banana 2, 4 credits) first took away the chair, laptop and things on the desk; dark marks they left in the texture were painted out. Shrunk like the UNICO sofa: about 2 million triangles and 8192 px textures (about 46 MB) down to 58,000 to 59,000 triangles with 1024 px WebP textures (tools/shrink-hi3d.sh).",
  },
  {
    listingId: 'lazada-oskar-sofa',
    glb: 'models/lazada-oskar-sofa-hi3d.glb',
    process: [],
    hi3dLink: 'https://www.hi3d.ai/3d-model/9a296e536e81485996b616251e6607dd',
    hi3dModel: 'v3.0 quality',
    credits: 49,
    notes: "Made on 5 Dec 2026 from the seller's photo of this colour. A Hi3D image edit (Nano-Banana 2, 4 credits) first took away the vase, rug and room. From one photo Hi3D got the proportions wrong (about a fifth too shallow front to back), so the file is stretched to the listed size (tools/hi3d-fix.mjs --fit); otherwise the app would warn that the model doesn't match the listing. Shrunk like the UNICO sofa: about 2 million triangles and 8192 px textures (about 46 MB) down to 58,000 to 59,000 triangles with 1024 px WebP textures (tools/shrink-hi3d.sh).",
  },
  {
    listingId: 'lazada-spinarez-mattress',
    glb: 'models/lazada-spinarez-mattress-hi3d.glb',
    process: [],
    hi3dLink: 'https://www.hi3d.ai/3d-model/8e4b839f71c4405ea3526c263432b92b',
    hi3dModel: 'v3.0 quality',
    credits: 45,
    notes: "Made on 5 Dec 2026 from the seller's photo with its title text cropped off. Hi3D made it with the long side running front to back, so the file turns it a quarter. From one photo Hi3D got the proportions wrong (about a quarter too thick and an eighth too wide for its length), so the file is stretched to the listed size (tools/hi3d-fix.mjs --fit); otherwise the app would warn that the model doesn't match the listing. Shrunk like the UNICO sofa: about 2 million triangles and 8192 px textures (about 46 MB) down to 58,000 to 59,000 triangles with 1024 px WebP textures (tools/shrink-hi3d.sh).",
  },
];

export const hi3dFinish = (glb: string): Hi3DFinish | undefined => HI3D_MODELS.find((m) => m.glb === glb)?.finish;

export const HI3D_WORKFLOW = [
  'Pick the listing\'s cleanest product photo (plain background, whole item in frame).',
  'Generate a textured 3D model in Hi3D from that photo.',
  'Export GLB and shrink it for the web (simplify, compress, 1024 px textures) so it loads offline.',
  'Scale it uniformly by code to fit the listing\'s stated width, depth and height; flag it if its proportions disagree with the size chart.',
  'Place it in the room at true size. The verdicts use the stated dimensions, never the mesh.',
];
