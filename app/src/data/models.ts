// Hi3D models made by the team. Filled in from inbox/hi3d/<item>/ as the files arrive.
export interface Hi3DModel {
  listingId: string;
  glb: string; // optimised GLB under public/models/
  source?: string; // the product photo given to Hi3D
  process: string[]; // screenshots of the generation
  hi3dLink?: string;
  hi3dModel?: string;
  credits?: number;
  notes?: string;
}

export const HI3D_MODELS: Hi3DModel[] = [];

export const HI3D_WORKFLOW = [
  'Pick the listing\'s cleanest product photo (plain background, whole item in frame).',
  'Generate a textured 3D model in Hi3D from that photo (the team did this at the Hi3D Creator Workshop).',
  'Export GLB and shrink it for the web (simplify, compress, 1024 px textures) so it loads offline.',
  'Scale it uniformly by code to fit the listing\'s stated width, depth and height; flag it if its proportions disagree with the size chart.',
  'Place it in the room at true size. The verdicts use the stated dimensions, never the mesh.',
];
