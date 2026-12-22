import {describe, expect, it} from 'vitest';
import {BIN_DAYS, binWork, daysLeft, emptied, isDue, shown, withBin} from './bin';
import {changeAllowed} from './permissions';
import type {Item} from './types';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 20, 12);
const card: Item = {
  id: 'c1', type: 'card', title: 'SBI debit card', ownerId: 'mom', issuer: 'SBI', last4: '1234',
  facts: [['Expires', '08/29']], secrets: [{label: 'PIN', value: '4321', kind: 'pin'}],
  docs: [{id: 'd1', name: 'Front', pages: 1, bytes: 10, key: 'k', addedAt: '2026-12-01'}],
};
const binnedDaysAgo = (n: number): Item => ({...card, inBin: true, binnedAt: new Date(NOW - n * DAY).toISOString()});

describe('moving in and out of the Bin', () => {
  it('starts the 30 days when an entry goes in', () => {
    expect(withBin(card, true, NOW)).toMatchObject({inBin: true, binnedAt: new Date(NOW).toISOString()});
  });
  it('keeps the first time if it is binned again', () => {
    expect(withBin(binnedDaysAgo(5), true, NOW).binnedAt).toBe(binnedDaysAgo(5).binnedAt);
  });
  it('forgets the time when it is brought back', () => {
    const back = withBin(binnedDaysAgo(5), false, NOW);
    expect(back.inBin).toBe(false);
    expect('binnedAt' in back).toBe(false);
  });
});

describe('days left', () => {
  it('counts down from 30', () => {
    expect(daysLeft(binnedDaysAgo(0), NOW)).toBe(BIN_DAYS);
    expect(daysLeft(binnedDaysAgo(29.5), NOW)).toBe(1);
    expect(daysLeft(binnedDaysAgo(30), NOW)).toBe(0);
  });
  it('shows 30 for an entry binned before the time was kept', () => {
    expect(daysLeft({...card, inBin: true}, NOW)).toBe(BIN_DAYS);
    expect(isDue({...card, inBin: true}, NOW)).toBe(false);
  });
});

describe('emptying', () => {
  it('leaves nothing but the id, type and owner', () => {
    const e = emptied({...binnedDaysAgo(31), caretakerId: 'son'});
    expect(e).toEqual({id: 'c1', type: 'card', title: '', ownerId: 'mom', caretakerId: 'son', facts: [], secrets: [], inBin: true, gone: true, binnedAt: binnedDaysAgo(31).binnedAt});
    expect(JSON.stringify(e)).not.toMatch(/4321|1234|SBI|d1/);
  });
  it('is a change every phone accepts from the owner, and from nobody else', () => {
    const before = binnedDaysAgo(31);
    expect(changeAllowed(before, emptied(before), 'mom')).toBe(true);
    expect(changeAllowed(before, emptied(before), 'dad', true)).toBe(false);
  });
});

describe('the Bin work after loading', () => {
  it('empties only the owner’s entries whose time is up, and starts the clock on old ones', () => {
    const items: Item[] = [
      binnedDaysAgo(31),
      {...binnedDaysAgo(3), id: 'c2'},
      {...card, id: 'c3', inBin: true},
      {...binnedDaysAgo(40), id: 'c4', ownerId: 'dad'},
      {...card, id: 'c5'},
      {...emptied(binnedDaysAgo(60)), id: 'c6'},
    ];
    const work = binWork(items, 'mom', NOW);
    expect(work.empty.map(i => i.id)).toEqual(['c1']);
    expect(work.stamp.map(i => [i.id, i.binnedAt])).toEqual([['c3', new Date(NOW).toISOString()]]);
  });
  it('stops showing emptied entries and ones whose time is up, on every phone', () => {
    const items: Item[] = [binnedDaysAgo(31), {...binnedDaysAgo(3), id: 'c2'}, {...card, id: 'c5'}, {...emptied(card), id: 'c6'}];
    expect(shown(items, NOW).map(i => i.id)).toEqual(['c2', 'c5']);
  });
  it('lets another member still bin an extra copy (the time does not count as a change)', () => {
    const twin = {...card, ownerId: 'mom'};
    expect(changeAllowed(twin, withBin(twin, true, NOW), 'dad', true)).toBe(true);
  });
});
