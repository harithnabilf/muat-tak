// Hi3D models made by the team. Filled in from inbox/hi3d/<item>/ as the files arrive.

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
];

export const hi3dFinish = (glb: string): Hi3DFinish | undefined => HI3D_MODELS.find((m) => m.glb === glb)?.finish;

export const HI3D_WORKFLOW = [
  'Pick the listing\'s cleanest product photo (plain background, whole item in frame).',
  'Generate a textured 3D model in Hi3D from that photo.',
  'Export GLB and shrink it for the web (simplify, compress, 1024 px textures) so it loads offline.',
  'Scale it uniformly by code to fit the listing\'s stated width, depth and height; flag it if its proportions disagree with the size chart.',
  'Place it in the room at true size. The verdicts use the stated dimensions, never the mesh.',
];
