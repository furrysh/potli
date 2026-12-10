// @vitest-environment node
import {beforeAll, describe, expect, it} from 'vitest';
import {deviceIdentity, sign} from '../crypto/keys';
import {b64, cryptoReady, random} from '../crypto/sodium';
import {leaveNote, leaveNoteValid, readLeaving} from './leaving';

beforeAll(cryptoReady);

describe('leaving note', () => {
  it('is accepted only with the leaving phone’s own signature', () => {
    const me = deviceIdentity(random(32));
    const other = deviceIdentity(random(32));
    const now = Date.now();
    const n = leaveNote(me.deviceId, now, b => sign(b, me));
    expect(leaveNoteValid(n, b64(me.signPublicKey), now)).toBe(true);
    expect(leaveNoteValid(n, b64(other.signPublicKey), now)).toBe(false);
    // Signed by another phone for this one: refused.
    expect(leaveNoteValid(leaveNote(me.deviceId, now, b => sign(b, other)), b64(me.signPublicKey), now)).toBe(false);
    // Changed after signing: refused.
    expect(leaveNoteValid({...n, at: now + 1}, b64(me.signPublicKey), now)).toBe(false);
    // Very old notes are ignored.
    expect(leaveNoteValid(n, b64(me.signPublicKey), now + 91 * 86_400_000)).toBe(false);
  });
  it('reads notes beside the seen times and ignores junk', () => {
    expect(readLeaving(JSON.stringify({a: '2026-12-10T00:00:00Z', leaving: [{deviceId: 'x', at: 1, sig: 's'}, {deviceId: 2}]}))).toEqual([{deviceId: 'x', at: 1, sig: 's'}]);
    expect(readLeaving('not json')).toEqual([]);
    expect(readLeaving(null)).toEqual([]);
  });
});
