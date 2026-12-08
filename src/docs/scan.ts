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
export function plausible(c: Corners | null, w: number, h: number): c is Corners {
  return !!c && area(c) > w * h * 0.12;
}

/** Finds the paper's four corners in a (small) picture, live from the camera; null if none. */
export async function findPaper(src: HTMLCanvasElement): Promise<Corners | null> {
  try {
    const {scanDocument} = await lib();
    const r = await scanDocument(src, {mode: 'detect', maxProcessingDimension: Math.max(src.width, src.height)});
    const c = r.success ? (r.corners as Corners | null) : null;
    return plausible(c, src.width, src.height) ? c : null;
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
    const {scanDocument, extractDocument} = await lib();
    const r = await scanDocument(photo, {mode: 'extract', output: 'canvas', maxProcessingDimension: 1000});
    let out = r.success && plausible(r.corners as Corners | null, photo.width, photo.height) ? (r.output as HTMLCanvasElement | null) : null;
    if (!out && seen && plausible(scale(seen, k), photo.width, photo.height)) {
      const e = await extractDocument(photo, scale(seen, k), {output: 'canvas'});
      out = e.success ? (e.output as HTMLCanvasElement | null) : null;
    }
    if (out) return {page: toPage(cleanUp(fit(out))), straightened: true, whole};
  } catch {
    // Detection is a help, not a must: keep the whole photo.
  }
  return {page: whole, straightened: false, whole};
}
