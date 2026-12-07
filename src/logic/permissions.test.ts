import {describe, expect, it} from 'vitest';
import {canChange, canDelete} from './permissions';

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
