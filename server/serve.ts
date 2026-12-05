// Serves the built app (dist/) and the /api proxy from one process, for the table demo:
//   npm run serve        -> http://localhost:8787
// Works with no network: saved listings, the solver and the 3D views need nothing from the internet.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApi } from './api.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const port = Number(process.env.PORT ?? 8787);
const api = createApi(root);
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.json': 'application/json',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4',
};

if (!existsSync(join(dist, 'index.html'))) {
  console.error('No build found. Run "npm run build" first.');
  process.exit(1);
}

createServer((req, res) => {
  api(req, res, () => {
    const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
    let file = normalize(join(dist, path));
    if (!file.startsWith(dist)) { res.statusCode = 403; return res.end(); }
    if (!existsSync(file) || statSync(file).isDirectory()) file = join(dist, 'index.html');
    res.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
    res.end(readFileSync(file));
  });
}).listen(port, () => console.log(`Muat Tak? on http://localhost:${port}`));
