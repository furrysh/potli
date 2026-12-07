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
