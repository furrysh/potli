import {describe, expect, it} from 'vitest';
import {createSteadier, STEADY} from './steady';
import type {Corners} from './scan';

const paper = (dx = 0, dy = 0): Corners => ({
  topLeft: {x: 100 + dx, y: 100 + dy},
  topRight: {x: 900 + dx, y: 100 + dy},
  bottomRight: {x: 900 + dx, y: 1300 + dy},
  bottomLeft: {x: 100 + dx, y: 1300 + dy},
});

describe('createSteadier', () => {
  it('shows an outline only once two looks agree', () => {
    const s = createSteadier(1000, 1400);
    expect(s.look(paper()).shown).toBeNull();
    expect(s.look(paper(5)).shown).not.toBeNull();
  });
  it('counts a shaky hand (a few pixels each way) as still and gets to the photo', () => {
    const s = createSteadier(1000, 1400);
    s.look(paper());
    s.look(paper());
    let last = 0;
    for (const dx of [12, -15, 10, -8, 14]) last = s.look(paper(dx, -dx)).steady;
    expect(last).toBe(STEADY.looks);
  });
  it('ignores one wild guess but follows a real move', () => {
    const s = createSteadier(1000, 1400);
    s.look(paper());
    s.look(paper());
    const calm = s.look(paper(400, 0)).shown!;
    expect(calm.topLeft.x).toBeLessThan(150);
    expect(s.look(paper(400, 0)).shown!.topLeft.x).toBe(500);
  });
  it('keeps the outline through a short miss', () => {
    const s = createSteadier(1000, 1400);
    s.look(paper());
    s.look(paper());
    expect(s.look(null).shown).not.toBeNull();
    s.look(null);
    s.look(null);
    expect(s.look(null).shown).toBeNull();
  });
});
