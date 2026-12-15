// @vitest-environment node
import {beforeAll, describe, expect, it} from 'vitest';
import {deviceIdentity, sign} from '../crypto/keys';
import {b64, cryptoReady, random} from '../crypto/sodium';
import {accountNote, accountsToRemove, readAccounts, verifiedAccounts} from './accounts';

beforeAll(cryptoReady);

describe('Gmail address notes', () => {
  it('count only when the phone itself signed them, newest first', () => {
    const mom = deviceIdentity(random(32));
    const dad = deviceIdentity(random(32));
    const devices = new Map([
      [mom.deviceId, {signPublicKey: b64(mom.signPublicKey)}],
      [dad.deviceId, {signPublicKey: b64(dad.signPublicKey)}],
    ]);
    const notes = [
      accountNote(mom.deviceId, ' Mom@Gmail.com ', 1, b => sign(b, mom)),
      accountNote(mom.deviceId, 'mom.new@gmail.com', 2, b => sign(b, mom)),
      // Dad's phone cannot say which address is Mom's.
      accountNote(mom.deviceId, 'dad@gmail.com', 3, b => sign(b, dad)),
      // Changed after signing: refused.
      {...accountNote(dad.deviceId, 'dad@gmail.com', 1, b => sign(b, dad)), email: 'someone@gmail.com'},
    ];
    expect(verifiedAccounts(notes, devices)).toEqual({[mom.deviceId]: 'mom.new@gmail.com'});
    expect(notes[0].email).toBe('mom@gmail.com');
  });

  it('reads notes beside the seen times and ignores junk', () => {
    expect(readAccounts(JSON.stringify({a: '2026-12-10T00:00:00Z', accounts: [{deviceId: 'x', email: 'e', at: 1, sig: 's'}, {deviceId: 2}]}))).toEqual([{deviceId: 'x', email: 'e', at: 1, sig: 's'}]);
    expect(readAccounts('not json')).toEqual([]);
    expect(readAccounts(null)).toEqual([]);
  });

  it('removes a leaving person’s address, but never one a staying phone still uses', () => {
    const known = {momPhone: 'mom@gmail.com', momTablet: 'mom@gmail.com', dad: 'dad@gmail.com', son: 'family@gmail.com', daughter: 'family@gmail.com'};
    expect(accountsToRemove(['momPhone', 'momTablet'], known, ['dad', 'son', 'daughter'])).toEqual({emails: ['mom@gmail.com'], unknown: false});
    // The son leaves, but the daughter still uses the same Gmail: it stays.
    expect(accountsToRemove(['son'], known, ['momPhone', 'dad', 'daughter'])).toEqual({emails: [], unknown: false});
  });

  it('leaves the choice to the family when any phone never said its address', () => {
    const known = {mom: 'mom@gmail.com', dad: 'dad@gmail.com'};
    expect(accountsToRemove(['mom'], known, ['dad', 'oldPotli'])).toEqual({emails: [], unknown: true});
    expect(accountsToRemove(['oldPotli'], known, ['mom', 'dad'])).toEqual({emails: [], unknown: true});
  });
});
