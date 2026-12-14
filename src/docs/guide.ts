import {phrase} from '../i18n/phrase';
import type {Corners} from './scan';

/**
 * Framing help for the scanner (Kshitij, 10 Dec: parents could not fit the
 * page in the picture). From where the paper sits in the camera picture, one
 * plain instruction at a time, the most important first, with an arrow.
 * The back camera is not mirrored: paper on the left of the picture means
 * "move the phone left".
 */
export type Arrow = 'left' | 'right' | 'up' | 'down' | 'closer' | 'higher' | 'flat' | null;

export interface Guide {
  /** Short words for the screen and for the voice. */
  say: string;
  arrow: Arrow;
  /** The paper is well placed: the photo may be taken by itself. */
  isGood: boolean;
}

export const GUIDE = {
  /** A corner this close to the picture's edge (share of the side) means the paper may run off it. */
  edge: 0.02,
  /** Smaller than this share of the picture: bring the phone closer. */
  small: 0.22,
  /** The paper's middle may sit this far from the picture's middle (share of the side). */
  offCentre: 0.14,
  /** Opposite sides shorter than this share of each other: the phone is tilted. */
  tilt: 0.72,
  /** No paper for this long: suggest lifting the phone (most often the paper's corners are cut off). */
  lostMs: 2500,
};

const pts = (c: Corners) => [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft];

function area(c: Corners): number {
  const p = pts(c);
  let a = 0;
  for (let i = 0; i < 4; i++) a += p[i].x * p[(i + 1) % 4].y - p[(i + 1) % 4].x * p[i].y;
  return Math.abs(a) / 2;
}

const len = (a: {x: number; y: number}, b: {x: number; y: number}) => Math.hypot(a.x - b.x, a.y - b.y);

export function guide(c: Corners | null, w: number, h: number, lostForMs = 0): Guide {
  if (!c) {
    if (lostForMs < GUIDE.lostMs) return {say: phrase('Hold the phone above the paper.'), arrow: null, isGood: false};
    // Usually the phone is too close and a corner is cut off, or the paper lies on a white table.
    return {say: phrase('Lift the phone higher, so all four corners of the paper show.'), arrow: 'higher', isGood: false};
  }
  const p = pts(c);
  const ex = GUIDE.edge * w;
  const ey = GUIDE.edge * h;
  const atLeft = p.some(q => q.x <= ex);
  const atRight = p.some(q => q.x >= w - ex);
  const atTop = p.some(q => q.y <= ey);
  const atBottom = p.some(q => q.y >= h - ey);
  const share = area(c) / (w * h);
  if ((atLeft && atRight) || (atTop && atBottom) || share > 0.92) return {say: phrase('Lift the phone a little higher.'), arrow: 'higher', isGood: false};
  if (share < GUIDE.small) return {say: phrase('Bring the phone closer to the paper.'), arrow: 'closer', isGood: false};
  const cx = p.reduce((s, q) => s + q.x, 0) / 4 / w;
  const cy = p.reduce((s, q) => s + q.y, 0) / 4 / h;
  // Sideways first (easier to judge), then up and down. Touching an edge counts as off to that side.
  if (atLeft || cx < 0.5 - GUIDE.offCentre) return {say: phrase('Move the phone a little to the left.'), arrow: 'left', isGood: false};
  if (atRight || cx > 0.5 + GUIDE.offCentre) return {say: phrase('Move the phone a little to the right.'), arrow: 'right', isGood: false};
  if (atTop || cy < 0.5 - GUIDE.offCentre) return {say: phrase('Move the phone a little up, towards the top of the paper.'), arrow: 'up', isGood: false};
  if (atBottom || cy > 0.5 + GUIDE.offCentre) return {say: phrase('Move the phone a little down, towards the bottom of the paper.'), arrow: 'down', isGood: false};
  const top = len(c.topLeft, c.topRight);
  const bottom = len(c.bottomLeft, c.bottomRight);
  const left = len(c.topLeft, c.bottomLeft);
  const right = len(c.topRight, c.bottomRight);
  if (Math.min(top, bottom) / Math.max(top, bottom) < GUIDE.tilt || Math.min(left, right) / Math.max(left, right) < GUIDE.tilt)
    return {say: phrase('Hold the phone flat, straight above the paper.'), arrow: 'flat', isGood: false};
  return {say: phrase('Good. Hold still.'), arrow: null, isGood: true};
}
