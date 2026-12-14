// @vitest-environment node
import {beforeAll, describe, expect, it} from 'vitest';
import {cryptoReady, random, wipe} from '../crypto/sodium';
import {heirKeyFrom} from '../crypto/keys';
import {newRecoveryCode, recoveryPublicKey} from '../crypto/recovery';
import {lockDoc, unlockDoc} from '../docs/lock';
import type {Item, Member} from '../logic/types';
import {HeirOpenError, heirPartIsStale, heirSnapshot, makeHeirPart, openHeirFiles, openHeirPart} from './heir';

beforeAll(cryptoReady);

const PAGE = 'data:image/jpeg;base64,/9j/AAAA';

function family() {
  const members: Member[] = [
    {id: 'dad', name: 'Dad', relation: 'Father'},
    {id: 'nani', name: 'Nani', relation: 'Grandmother', caretakerId: 'dad'},
    {id: 'gone', name: 'Old phone', relation: '', leftAt: '2026-01-01T00:00:00Z'},
  ];
  const doc = lockDoc('Passbook', [PAGE]);
  const items: Item[] = [
    {
      type: 'bank',
      id: 'b1',
      title: 'SBI savings',
      ownerId: 'nani',
      facts: [
        ['Account number', '30123456789'],
        ['Nominee', 'Dad'],
      ],
      secrets: [{label: 'Net banking password', value: 'mango rain blue table', kind: 'password'}],
      docs: [{...doc.ref, thumb: 'data:image/jpeg;base64,THUMB'}],
    },
    {type: 'card', id: 'c1', title: 'SBI debit card', ownerId: 'dad', facts: [['Ends with', '4921']], secrets: [{label: 'PIN', value: '8842', kind: 'pin'}]},
    {type: 'bank', id: 'x1', title: 'Deleted account', ownerId: 'dad', facts: [], secrets: [], inBin: true},
  ];
  return {members, items, doc};
}

function packed(parts: Record<string, string>): string {
  return JSON.stringify({format: 'potli-copy/2', parts});
}

describe('the heir copy', () => {
  it('holds the register and the papers’ keys, and never a PIN or password', () => {
    const {members, items} = family();
    const snap = heirSnapshot({family: 'Sharma family', members, items});
    const text = JSON.stringify(snap);
    expect(text).not.toContain('mango rain blue table');
    expect(text).not.toContain('8842');
    expect(text).not.toContain('secrets');
    expect(text).not.toContain('THUMB');
    expect(text).not.toContain('Deleted account');
    expect(snap.items.map(i => i.id)).toEqual(['b1', 'c1']);
    expect(snap.items[0].facts).toContainEqual(['Account number', '30123456789']);
    expect(snap.people.map(p => p.id)).toEqual(['dad', 'nani']);
    expect(snap.people[1].caretaker).toBe('Dad');
  });

  it('opens with the sheet’s code, and with no other code', () => {
    const {members, items} = family();
    const code = newRecoveryCode();
    const heirKey = random(32);
    const snap = heirSnapshot({family: 'Sharma family', members, items});
    const part = makeHeirPart(snap, heirKey, recoveryPublicKey(code), new Date('2026-12-14T10:00:00Z'));
    const copy = openHeirPart(part, code);
    expect(copy.family).toBe('Sharma family');
    expect(copy.updatedAt).toBe('2026-12-14T10:00:00.000Z');
    expect(copy.items).toHaveLength(2);
    expect(() => openHeirPart(part, newRecoveryCode())).toThrow(HeirOpenError);
  });

  it('is written again only for a new sheet or changed entries', () => {
    const {members, items} = family();
    const code = newRecoveryCode();
    const pub = recoveryPublicKey(code);
    const heirKey = random(32);
    const snap = heirSnapshot({family: 'Sharma family', members, items});
    const part = makeHeirPart(snap, heirKey, pub);
    expect(heirPartIsStale(null, snap, heirKey, pub)).toBe(true);
    expect(heirPartIsStale(part, snap, heirKey, pub)).toBe(false);
    expect(heirPartIsStale(part, snap, heirKey, recoveryPublicKey(newRecoveryCode()))).toBe(true);
    const changed = heirSnapshot({family: 'Sharma family', members, items: items.map(i => (i.id === 'c1' ? {...i, title: 'SBI credit card'} : i))});
    expect(heirPartIsStale(part, changed, heirKey, pub)).toBe(true);
  });

  it('cannot reach the family key: the heir key is its own subkey', () => {
    const familyKey = random(32);
    const heirKey = heirKeyFrom(familyKey);
    expect([...heirKey]).not.toEqual([...familyKey]);
    expect([...heirKeyFrom(familyKey)]).toEqual([...heirKey]);
    wipe(heirKey);
  });
});

describe('recovering from the family file', () => {
  it('opens the copy and the scanned papers from the family file', () => {
    const {members, items, doc} = family();
    const code = newRecoveryCode();
    const part = makeHeirPart(heirSnapshot({family: 'Sharma family', members, items}), random(32), recoveryPublicKey(code));
    const shelf = JSON.stringify({format: 'potli-docs/1', docs: {[doc.ref.id]: doc.sealed}});
    const {copy, papers} = openHeirFiles([packed({heir: part, docs: shelf, family: '{}'})], code);
    const ref = copy.items[0].docs![0];
    expect(unlockDoc(ref, papers.get(ref.id)!)).toEqual([PAGE]);
  });

  it('keeps the newest copy when given more than one file', () => {
    const {members, items} = family();
    const code = newRecoveryCode();
    const pub = recoveryPublicKey(code);
    const older = makeHeirPart(heirSnapshot({family: 'Old name', members, items}), random(32), pub, new Date('2026-01-01T00:00:00Z'));
    const newer = makeHeirPart(heirSnapshot({family: 'New name', members, items}), random(32), pub, new Date('2026-12-01T00:00:00Z'));
    expect(openHeirFiles([packed({heir: newer}), packed({heir: older})], code).copy.family).toBe('New name');
    expect(openHeirFiles([packed({heir: older}), packed({heir: newer})], code).copy.family).toBe('New name');
  });

  it('says what is wrong: a wrong code, a family file with no copy, or not a Potli file', () => {
    const {members, items} = family();
    const code = newRecoveryCode();
    const part = makeHeirPart(heirSnapshot({family: 'F', members, items}), random(32), recoveryPublicKey(code));
    const problem = (texts: string[], c: string) => {
      try {
        openHeirFiles(texts, c);
        return 'opened';
      } catch (e) {
        return e instanceof HeirOpenError ? e.problem : 'other';
      }
    };
    expect(problem([packed({heir: part})], newRecoveryCode())).toBe('wrong-code');
    expect(problem([packed({family: '{}'})], code)).toBe('no-copy');
    expect(problem(['%PDF-1.7 not a family file'], code)).toBe('not-potli');
    expect(problem([''], code)).toBe('not-potli');
  });
});
