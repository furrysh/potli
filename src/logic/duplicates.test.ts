import {describe, expect, it} from 'vitest';
import {duplicateGroups, findDuplicate, identityKey} from './duplicates';
import type {Item} from './types';

const base = {facts: [], secrets: [], ownerId: 'dad'};
const existing: Item[] = [
  {...base, id: 'c1', title: 'HDFC credit card', type: 'card', issuer: 'HDFC Bank', last4: '4421'},
  {...base, id: 'l1', title: 'Amazon', type: 'login', site: 'amazon.in', username: 'dad@example.com'},
  {...base, id: 'b1', title: 'SBI savings', type: 'bank', ifsc: 'SBIN0001234', accountNumber: '00012345678'},
  {...base, id: 'u1', title: 'GPay UPI', type: 'upi', upiId: 'dad@okhdfc'},
  {...base, id: 'd1', title: 'Zerodha DEMAT', type: 'demat', boId: '1208160000123456'},
  {...base, id: 'i1', title: 'LIC policy', type: 'insurance', issuer: 'LIC', policyNumber: '123-456-789'},
  {...base, id: 'x1', title: 'Old card', type: 'card', issuer: 'SBI', last4: '1111', inBin: true},
];

describe('identityKey', () => {
  it('returns null until the identity fields are filled', () => {
    expect(identityKey({type: 'card', issuer: 'HDFC Bank'})).toBeNull();
    expect(identityKey({type: 'login', site: 'amazon.in'})).toBeNull();
  });
});

describe('findDuplicate', () => {
  it('catches a card typed differently', () => {
    expect(findDuplicate({type: 'card', issuer: ' hdfc bank ', last4: '4421'}, existing)?.id).toBe('c1');
  });
  it('does not flag a different card at the same bank', () => {
    expect(findDuplicate({type: 'card', issuer: 'HDFC Bank', last4: '9900'}, existing)).toBeNull();
  });
  it('catches a login with a full URL and different case', () => {
    expect(
      findDuplicate({type: 'login', site: 'https://www.Amazon.in/signin', username: ' Dad@Example.com'}, existing)?.id,
    ).toBe('l1');
  });
  it('catches a bank account with spaces and missing leading zeros', () => {
    expect(
      findDuplicate({type: 'bank', ifsc: 'sbin0001234', accountNumber: '1234 5678'}, existing)?.id,
    ).toBe('b1');
  });
  it('catches UPI, DEMAT and insurance', () => {
    expect(findDuplicate({type: 'upi', upiId: 'DAD@okhdfc '}, existing)?.id).toBe('u1');
    // New UPI entries have no UPI ID: same app and bank for the same person is the same one.
    const gpay = [{...base, id: 'u2', title: 'Google Pay UPI', type: 'upi' as const, upiApp: 'Google Pay', issuer: 'SBI', holder: 'mom'}];
    expect(findDuplicate({type: 'upi', upiApp: 'google pay', issuer: 'sbi', holder: 'mom'}, gpay)?.id).toBe('u2');
    expect(findDuplicate({type: 'upi', upiApp: 'Google Pay', issuer: 'SBI', holder: 'dad'}, gpay)).toBeNull();
    expect(findDuplicate({type: 'upi', upiApp: 'PhonePe', issuer: 'SBI', holder: 'mom'}, gpay)).toBeNull();
    expect(findDuplicate({type: 'demat', boId: '1208 1600 0012 3456'}, existing)?.id).toBe('d1');
    expect(findDuplicate({type: 'insurance', issuer: 'lic', policyNumber: '123456789'}, existing)?.id).toBe('i1');
  });
  it('still finds an item sitting in the bin (so it can be brought back, not re-added)', () => {
    expect(findDuplicate({type: 'card', issuer: 'SBI', last4: '1111'}, existing)?.id).toBe('x1');
  });
  it('does not match across types', () => {
    expect(findDuplicate({type: 'card', issuer: 'LIC', last4: '6789'}, existing)).toBeNull();
  });

describe('UPI saved twice (Kshitij, 10 Dec)', () => {
  const old: Item = {facts: [['UPI ID', 'rashmi@oksbi'], ['Which app', 'Google Pay'], ['Linked bank', 'SBI']], secrets: [], ownerId: 'rashmi', id: 'o1', title: 'Google Pay UPI', type: 'upi', upiId: 'rashmi@oksbi'};
  it('a new entry matches an older one that had a UPI ID', () => {
    expect(findDuplicate({type: 'upi', upiApp: 'Google Pay', issuer: 'SBI', holder: 'rashmi'}, [old])?.id).toBe('o1');
  });
  it('an older entry with no bank still matches the same app for the same person', () => {
    const noBank: Item = {...old, id: 'o2', facts: [['Which app', 'Google Pay']], upiId: undefined};
    expect(findDuplicate({type: 'upi', upiApp: 'Google Pay', issuer: 'HDFC', holder: 'rashmi'}, [noBank])?.id).toBe('o2');
  });
  it('the same app on another bank is a different entry', () => {
    expect(findDuplicate({type: 'upi', upiApp: 'Google Pay', issuer: 'HDFC', holder: 'rashmi'}, [old])).toBeNull();
  });
  it('lists copies already saved, so one can be deleted', () => {
    const copy: Item = {...old, id: 'o3', upiId: undefined, upiApp: 'Google Pay', issuer: 'SBI', facts: [['App', 'Google Pay'], ['Bank', 'SBI']]};
    expect(duplicateGroups([old, copy, {...old, id: 'o4', inBin: true}]).map(g => g.map(i => i.id))).toEqual([['o1', 'o3']]);
  });
});
});
