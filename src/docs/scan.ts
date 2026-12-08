import {cleanUp, fit, toPage} from './pages';

export interface ScannedPage {
  page: string;
  /** True when the paper's edges were found and the page was straightened. */
  straightened: boolean;
  /** The plain photo, cleaned up but not cut, for "Use the whole photo". */
  whole: string;
}

/**
 * A photo of a paper: finds its four corners (scanic, MIT, WebAssembly on the
 * phone), straightens it, and cleans it up. Falls back to the whole photo.
 */
export async function scanPhoto(file: File): Promise<ScannedPage> {
  if (!/^image\//.test(file.type)) throw new Error('Not a picture');
  const bmp = await createImageBitmap(file);
  const photo = fit(bmp, 2200);
  bmp.close();
  const whole = toPage(cleanUp(fit(photo)));
  try {
    const {scanDocument} = await import('scanic');
    const r = (await scanDocument(photo, {mode: 'extract', output: 'canvas', maxProcessingDimension: 800})) as {success: boolean; output?: HTMLCanvasElement};
    const out = r.success ? r.output : undefined;
    // A "page" much smaller than the photo is usually a wrong guess (a shadow or a fold).
    if (out && out.width * out.height > photo.width * photo.height * 0.12) return {page: toPage(cleanUp(fit(out))), straightened: true, whole};
  } catch {
    // Detection is a help, not a must: keep the whole photo.
  }
  return {page: whole, straightened: false, whole};
}
