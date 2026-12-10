import {describe, expect, it} from 'vitest';
import {canChange, canDelete, changeAllowed} from './permissions';

describe('canDelete', () => {
  it('lets owners delete their own things', () => {
    expect(canDelete({ownerId: 'mom'}, 'mom')).toBe(true);
  });
  it('stops anyone deleting another member\'s things', () => {
    expect(canDelete({ownerId: 'dad'}, 'mom')).toBe(false);
  });
  it('lets the caretaker of a member without a phone delete for them, and nobody else', () => {
    expect(canDelete({ownerId: 'grandpa', caretakerId: 'son'}, 'son')).toBe(true);
    expect(canDelete({ownerId: 'grandpa', caretakerId: 'son'}, 'mom')).toBe(false);
  });
});

describe('canChange', () => {
  it('follows the delete rule: owner or caretaker only', () => {
    expect(canChange({ownerId: 'mom'}, 'mom')).toBe(true);
    expect(canChange({ownerId: 'dad'}, 'mom')).toBe(false);
    expect(canChange({ownerId: 'grandpa', caretakerId: 'son'}, 'son')).toBe(true);
  });
});

describe('changeAllowed (checked on every phone)', () => {
  const mine = {ownerId: 'mom'};
  const grandpas = {ownerId: 'grandpa', caretakerId: 'son'};
  it('lets the owner or caretaker create an entry, nobody else', () => {
    expect(changeAllowed(undefined, mine, 'mom')).toBe(true);
    expect(changeAllowed(undefined, grandpas, 'son')).toBe(true);
    expect(changeAllowed(undefined, mine, 'dad')).toBe(false);
  });
  it('judges a change by the version before, so nobody can take an entry over', () => {
    expect(changeAllowed(mine, {ownerId: 'dad'}, 'dad')).toBe(false);
    expect(changeAllowed(mine, {ownerId: 'dad'}, 'mom')).toBe(true);
    expect(changeAllowed(grandpas, grandpas, 'son')).toBe(true);
    expect(changeAllowed(grandpas, grandpas, 'daughter')).toBe(false);
  });
});

describe('a copy saved twice', () => {
  const upi = {ownerId: 'mom', type: 'upi', title: 'Google Pay UPI (SBI)', facts: [] as Array<[string, string]>};
  it('may be moved to the bin by anyone while its twin stays', () => {
    expect(changeAllowed(upi, {...upi, inBin: true}, 'dad', true)).toBe(true);
  });
  it('needs a twin, and allows nothing but the bin', () => {
    expect(changeAllowed(upi, {...upi, inBin: true}, 'dad', false)).toBe(false);
    const renamed = {...upi, inBin: true, title: 'Mine now'};
    expect(changeAllowed(upi, renamed, 'dad', true)).toBe(false);
    expect(changeAllowed(upi, {...upi, ownerId: 'dad', inBin: true}, 'dad', true)).toBe(false);
    expect(changeAllowed({...upi, inBin: true}, upi, 'dad', true)).toBe(false);
  });
});
