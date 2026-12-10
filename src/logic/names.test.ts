import {describe, expect, it} from 'vitest';
import {editDistance, nearName, sameName} from './names';
import type {Member} from './types';

const fam: Member[] = [
  {id: 'a', name: 'Rashmi', relation: ''},
  {id: 'b', name: 'Kshitij', relation: ''},
  {id: 'c', name: 'Dad', relation: ''},
  {id: 'd', name: 'Ravi', relation: '', leftAt: '2026-12-10T00:00:00Z'},
];

describe('names', () => {
  it('counts slips', () => {
    expect(editDistance('rashmi', 'rashmii')).toBe(1);
    expect(editDistance('kshitij', 'kshitji')).toBe(2);
  });
  it('finds the same name in any case, someone who left included', () => {
    expect(sameName('  rashmi ', fam)?.id).toBe('a');
    expect(sameName('RAVI', fam)?.id).toBe('d');
    expect(sameName('Mom', fam)).toBeNull();
  });
  it('finds a likely typo but not a different person', () => {
    expect(nearName('Rashmii', fam)?.id).toBe('a');
    expect(nearName('Rashni', fam)?.id).toBe('a');
    expect(nearName('Kshitji', fam)?.id).toBe('b');
    expect(nearName('Rashmi Sharma', fam)?.id).toBe('a');
    expect(nearName('Dadi', fam)).toBeNull();
    expect(nearName('Mom', fam)).toBeNull();
    expect(nearName('Rashmi', fam)).toBeNull();
  });
});
