/**
 * How sharp a photo is: the spread (variance) of the Laplacian, the classic
 * blur measure (Pech-Pacheco et al. 2000; used by most phone scanners). A
 * shaky hand or a camera still focusing gives soft edges and a low number.
 * Only compared between frames of the same scene, never against a fixed bar.
 */
export function sharpness(gray: Uint8ClampedArray | Uint8Array, w: number, h: number): number {
  let n = 0;
  let sum = 0;
  let sq = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const l = gray[i - w] + gray[i + w] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
      sum += l;
      sq += l * l;
      n++;
    }
  }
  if (!n) return 0;
  const mean = sum / n;
  return sq / n - mean * mean;
}

/** Grey levels of a canvas region, shrunk so the longer side is at most `max` pixels. */
export function grayOf(src: CanvasImageSource & {width: number; height: number}, box: {x: number; y: number; w: number; h: number}, max = 640): {gray: Uint8ClampedArray; w: number; h: number} {
  const k = Math.min(1, max / Math.max(box.w, box.h));
  const w = Math.max(3, Math.round(box.w * k));
  const h = Math.max(3, Math.round(box.h * k));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', {willReadFrequently: true})!;
  g.drawImage(src, box.x, box.y, box.w, box.h, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  const gray = new Uint8ClampedArray(w * h);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) gray[j] = (d[i] * 54 + d[i + 1] * 183 + d[i + 2] * 19) >> 8;
  return {gray, w, h};
}
