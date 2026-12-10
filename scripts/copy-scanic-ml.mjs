// Puts the scanner's paper-finding model (scanic-ml, MIT, pinned in package-lock)
// into public/scanic-ml/, so Potli serves it itself: nothing loads from other
// websites (review F1). Loaded only when someone scans a paper.
import {copyFileSync, mkdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'node_modules', 'scanic-ml', 'dist');
const to = join(root, 'public', 'scanic-ml');
mkdirSync(to, {recursive: true});
for (const f of ['doccornernet_lean.ort', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) copyFileSync(join(from, f), join(to, f));
