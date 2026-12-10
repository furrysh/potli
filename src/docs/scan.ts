import type {DetectionOptions} from 'scanic';
import {cleanUp, fit, toPage} from './pages';

export interface Point {
  x: number;
  y: number;
}
export interface Corners {
  topLeft: Point;
  topRight: Point;
  bottomRight: Point;
  bottomLeft: Point;
}

export interface ScannedPage {
  page: string;
  /** True when the paper's edges were found and the page was straightened. */
  straightened: boolean;
  /** The plain photo, cleaned up but not cut, for "Show the whole photo". */
  whole: string;
}

type Scanic = typeof import('scanic');
let scanic: Promise<Scanic> | null = null;
const lib = () => (scanic ??= import('scanic'));

const area = (c: Corners) => {
  const p = [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft];
  let a = 0;
  for (let i = 0; i < 4; i++) a += p[i].x * p[(i + 1) % 4].y - p[(i + 1) % 4].x * p[i].y;
  return Math.abs(a) / 2;
};

/** A "paper" much smaller than the picture is usually a wrong guess (a shadow, a fold, a label). */
export function plausible(c: Corners | null, w: number, h: number, min = 0.12): c is Corners {
  return !!c && area(c) > w * h * min;
}

/**
 * The paper finder that learned from photos (DocCornerNet, scanic-ml, MIT, 1.9 MB):
 * finds a page on a white table, a busy cloth or in dim light, at any angle and
 * either way round, where the edge-tracing finder gives up. Its files are served
 * by Potli itself (public/scanic-ml, nothing from other websites) and fetched on
 * the first scan. Until they arrive, or with no internet, the edge-tracing
 * finder is used.
 */
const ML = (): DetectionOptions => ({detector: 'ml', ml: {assetBaseUrl: new URL('scanic-ml/', document.baseURI).href, modelFetchTimeoutMs: 20000, minScore: 0.5}});
let ml: 'idle' | 'loading' | 'ready' | 'broken' = 'idle';

/** Starts fetching the learned finder in the background (once). */
export function warmUp(): void {
  if (ml !== 'idle') return;
  ml = 'loading';
  void (async () => {
    try {
      const {scanDocument} = await lib();
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      await scanDocument(c, {...ML(), mode: 'detect'});
      ml = 'ready';
    } catch {
      ml = 'broken';
    }
  })();
}

/** Which finder is in use now (for tests and for the hint). */
export const finder = () => (ml === 'ready' ? 'ml' : 'classic');

async function detect(src: HTMLCanvasElement, maxDim: number): Promise<Corners | null> {
  const {scanDocument} = await lib();
  if (ml === 'ready') {
    try {
      const r = await scanDocument(src, {...ML(), mode: 'detect'});
      return r.success ? (r.corners as Corners | null) : null;
    } catch {
      ml = 'broken';
    }
  }
  const r = await scanDocument(src, {mode: 'detect', maxProcessingDimension: maxDim});
  const c = r.success ? (r.corners as Corners | null) : null;
  return plausible(c, src.width, src.height) ? c : null;
}

/** Finds the paper's four corners in a (small) picture, live from the camera; null if none. */
export async function findPaper(src: HTMLCanvasElement): Promise<Corners | null> {
  warmUp();
  try {
    const c = await detect(src, Math.max(src.width, src.height));
    // Even a small paper is reported, so Potli can say "bring the phone closer".
    return plausible(c, src.width, src.height, 0.03) ? c : null;
  } catch {
    return null;
  }
}

const scale = (c: Corners, k: number): Corners => ({
  topLeft: {x: c.topLeft.x * k, y: c.topLeft.y * k},
  topRight: {x: c.topRight.x * k, y: c.topRight.y * k},
  bottomRight: {x: c.bottomRight.x * k, y: c.bottomRight.y * k},
  bottomLeft: {x: c.bottomLeft.x * k, y: c.bottomLeft.y * k},
});

/**
 * A photo of a paper: finds its four corners (scanic, MIT, WebAssembly on the
 * phone), straightens it, and cleans it up. `seen` are the corners the live
 * view last found (in the shot's own size), used if the photo itself gives
 * none. Falls back to the whole photo: this is a visual record, not a copy
 * to print, so nobody is ever asked to drag corners.
 */
export async function scanPhoto(shot: HTMLCanvasElement, seen?: Corners | null): Promise<ScannedPage> {
  const photo = fit(shot, 2200);
  const k = photo.width / shot.width;
  const whole = toPage(cleanUp(fit(photo)));
  try {
    const {extractDocument} = await lib();
    // The photo's own corners first (sharper than the live view's), else the live view's.
    let c: Corners | null = null;
    try {
      const small = fit(photo, 1000);
      c = await detect(small, 1000);
      if (c) c = scale(c, photo.width / small.width);
    } catch {
      c = null;
    }
    if (!plausible(c, photo.width, photo.height, 0.03)) c = seen && plausible(scale(seen, k), photo.width, photo.height, 0.03) ? scale(seen, k) : null;
    if (c) {
      const e = await extractDocument(photo, c, {output: 'canvas'});
      const out = e.success ? (e.output as HTMLCanvasElement | null) : null;
      if (out) return {page: toPage(cleanUp(fit(out))), straightened: true, whole};
    }
  } catch {
    // Detection is a help, not a must: keep the whole photo.
  }
  return {page: whole, straightened: false, whole};
}
