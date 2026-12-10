import {describe, expect, it} from 'vitest';
import {sharpness} from './sharp';

/** A page of black and white stripes, optionally softened by a box blur. */
function stripes(w: number, h: number, blur: number): Uint8ClampedArray {
  const a = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = Math.floor(x / 4) % 2 ? 255 : 0;
  if (!blur) return a;
  const b = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let s = 0;
      let n = 0;
      for (let d = -blur; d <= blur; d++) {
        const xx = Math.min(w - 1, Math.max(0, x + d));
        s += a[y * w + xx];
        n++;
      }
      b[y * w + x] = s / n;
    }
  return b;
}

describe('sharpness', () => {
  it('scores a crisp page above a blurred one', () => {
    const crisp = sharpness(stripes(64, 32, 0), 64, 32);
    const soft = sharpness(stripes(64, 32, 2), 64, 32);
    const softer = sharpness(stripes(64, 32, 4), 64, 32);
    expect(crisp).toBeGreaterThan(soft);
    expect(soft).toBeGreaterThan(softer);
  });
  it('is zero for a flat grey picture', () => {
    expect(sharpness(new Uint8ClampedArray(100).fill(128), 10, 10)).toBe(0);
  });
});
