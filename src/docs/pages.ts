/** Shared page helpers: everything happens on the phone, nothing is uploaded unlocked. */

export const PAGE_LONG_SIDE = 1600;
export const PAGE_MAX_BYTES = 350_000;

export function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** Draws `src` scaled so its long side is at most `max`. */
export function fit(src: CanvasImageSource & {width: number; height: number}, max = PAGE_LONG_SIDE): HTMLCanvasElement {
  const scale = Math.min(1, max / Math.max(src.width, src.height));
  const c = canvas(src.width * scale, src.height * scale);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/**
 * Makes a photo of paper easier to read: stretches the light and dark ends so the
 * page turns white and the ink dark, keeping colours (stamps, photos on ID cards).
 */
export function cleanUp(c: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = c.getContext('2d', {willReadFrequently: true})!;
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) hist[(d[i] * 54 + d[i + 1] * 183 + d[i + 2] * 19) >> 8]++;
  const total = d.length / 4;
  let lo = 0;
  let hi = 255;
  for (let s = 0; lo < 255 && s + hist[lo] < total * 0.02; lo++) s += hist[lo];
  for (let s = 0; hi > 0 && s + hist[hi] < total * 0.1; hi--) s += hist[hi];
  if (hi - lo < 40) return c;
  const map = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) map[v] = ((v - lo) * 255) / (hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    d[i] = map[d[i]];
    d[i + 1] = map[d[i + 1]];
    d[i + 2] = map[d[i + 2]];
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** A JPEG data URL under the page size limit (re-drawing also drops camera details such as location). */
export function toPage(c: HTMLCanvasElement): string {
  let src = c;
  for (let round = 0; round < 3; round++) {
    for (const q of [0.72, 0.6, 0.5]) {
      const url = src.toDataURL('image/jpeg', q);
      if (url.length <= PAGE_MAX_BYTES * 1.37) return url;
    }
    src = fit(src, Math.round(Math.max(src.width, src.height) * 0.75));
  }
  return src.toDataURL('image/jpeg', 0.45);
}

/** Approximate size in bytes of a data URL's contents. */
export function pageBytes(url: string): number {
  return Math.round(((url.length - url.indexOf(',') - 1) * 3) / 4);
}
