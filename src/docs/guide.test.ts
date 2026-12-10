import {describe, expect, it} from 'vitest';
import {guide} from './guide';
import type {Corners} from './scan';

const W = 1000;
const H = 1400;
/** A paper as a box: left, top, right, bottom in picture pixels. */
const box = (l: number, t: number, r: number, b: number): Corners => ({topLeft: {x: l, y: t}, topRight: {x: r, y: t}, bottomRight: {x: r, y: b}, bottomLeft: {x: l, y: b}});

describe('framing help', () => {
  it('a centred paper of good size is good', () => {
    expect(guide(box(150, 200, 850, 1200), W, H)).toMatchObject({isGood: true, arrow: null});
  });
  it('no paper: first hold above, then lift higher', () => {
    expect(guide(null, W, H, 500).arrow).toBe(null);
    expect(guide(null, W, H, 4000).arrow).toBe('higher');
  });
  it('a small paper: closer', () => {
    expect(guide(box(400, 550, 600, 850), W, H).arrow).toBe('closer');
  });
  it('touching both sides: higher', () => {
    expect(guide(box(0, 200, 1000, 1200), W, H).arrow).toBe('higher');
  });
  it('paper on the left of the picture: move left; on the right: right', () => {
    expect(guide(box(20, 300, 560, 1100), W, H).arrow).toBe('left');
    expect(guide(box(440, 300, 990, 1100), W, H).arrow).toBe('right');
  });
  it('paper high or low in the picture: up or down', () => {
    expect(guide(box(150, 10, 850, 800), W, H).arrow).toBe('up');
    expect(guide(box(150, 600, 850, 1395), W, H).arrow).toBe('down');
  });
  it('a strongly slanted outline: hold flat', () => {
    const c: Corners = {topLeft: {x: 330, y: 250}, topRight: {x: 670, y: 250}, bottomRight: {x: 900, y: 1150}, bottomLeft: {x: 100, y: 1150}};
    expect(guide(c, W, H).arrow).toBe('flat');
  });
});
