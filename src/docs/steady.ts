import type {Corners} from './scan';

const KEYS = ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'] as const;

/** How far the outline moved, as a share of the picture's longer side. */
export function moved(a: Corners, b: Corners, w: number, h: number): number {
  return Math.max(...KEYS.map(k => Math.hypot(a[k].x - b[k].x, a[k].y - b[k].y))) / Math.max(w, h);
}

/** Part of the way from a to b (0 = a, 1 = b). */
export function blend(a: Corners, b: Corners, t: number): Corners {
  const out = {} as Corners;
  for (const k of KEYS) out[k] = {x: a[k].x + (b[k].x - a[k].x) * t, y: a[k].y + (b[k].y - a[k].y) * t};
  return out;
}

/** Tuned for older hands (Kshitij, 10 Dec): a shaky hand still counts as holding still. */
export const STEADY = {
  /** New looks pull the outline this far: the rest of the shake is smoothed away. */
  follow: 0.35,
  /** A look this far from the outline is a wrong guess, unless the next look agrees (the paper really moved). */
  jump: 0.12,
  /** Looks without a paper before the outline goes: about a second. */
  keepThroughMisses: 3,
  /** A hand moving less than this (share of the picture) is holding still. */
  still: 0.045,
  /** Still looks needed before the photo is taken by itself (looks are ~300 ms apart). */
  looks: 4,
};

export interface Look {
  /** The outline to show (smoothed), or null. */
  shown: Corners | null;
  /** Still looks so far (0..STEADY.looks); a single wobble takes one away instead of starting over. */
  steady: number;
}

/**
 * Turns the detector's jumpy guesses into a calm outline: smooths small shakes,
 * ignores a single wild guess, keeps the outline through short misses, and counts
 * how long the paper has been held still.
 */
export function createSteadier(w: number, h: number) {
  let shown: Corners | null = null;
  let pending: Corners | null = null;
  let misses = 0;
  let steady = 0;
  return {
    look(raw: Corners | null): Look {
      if (!raw) {
        pending = null;
        if (++misses > STEADY.keepThroughMisses) {
          shown = null;
          steady = 0;
        } else steady = Math.max(0, steady - 1);
        return {shown, steady};
      }
      misses = 0;
      if (!shown) {
        // A first guess shows once a second look agrees: no flashes of wrong outlines.
        if (pending && moved(raw, pending, w, h) < STEADY.jump) shown = blend(pending, raw, 0.5);
        pending = shown ? null : raw;
        steady = 0;
        return {shown, steady};
      }
      const d = moved(raw, shown, w, h);
      if (d > STEADY.jump) {
        // One wild guess is ignored; two that agree mean the paper moved.
        if (pending && moved(raw, pending, w, h) < STEADY.jump) {
          shown = raw;
          pending = null;
        } else pending = raw;
        steady = 0;
        return {shown, steady};
      }
      pending = null;
      shown = blend(shown, raw, STEADY.follow);
      steady = d < STEADY.still ? Math.min(STEADY.looks, steady + 1) : Math.max(0, steady - 1);
      return {shown, steady};
    },
    reset() {
      shown = pending = null;
      misses = steady = 0;
    },
  };
}
