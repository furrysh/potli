import {describe, expect, it} from 'vitest';
import {PENDING_KEY, readArrival, REPLY_KEY} from './auth';

function store(items: Record<string, string>) {
  const m = new Map(Object.entries(items));
  return {getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => void m.delete(k), m};
}

describe('coming back from Google sign-in', () => {
  const pending = (nonce: string, at = 1000) => JSON.stringify({nonce, purpose: {kind: 'connect'}, at});
  it('hands over the token for the sign-in Potli started, and clears it', () => {
    const s = store({[PENDING_KEY]: pending('a'.repeat(32)), [REPLY_KEY]: JSON.stringify({nonce: 'a'.repeat(32), ok: true, token: 'T', expiresAt: 5, picked: []})});
    expect(readArrival(s, 2000)).toEqual({purpose: {kind: 'connect'}, result: {token: 'T', expiresAt: 5, picked: []}});
    expect(s.m.size).toBe(0);
  });
  it('refuses a reply for a different sign-in', () => {
    const s = store({[PENDING_KEY]: pending('a'.repeat(32)), [REPLY_KEY]: JSON.stringify({nonce: 'b'.repeat(32), ok: true, token: 'T', expiresAt: 5, picked: []})});
    expect(readArrival(s, 2000)).toBeNull();
    expect(s.m.size).toBe(0);
  });
  it('refuses an old one and reports a cancelled one', () => {
    const old = store({[PENDING_KEY]: pending('a'.repeat(32)), [REPLY_KEY]: JSON.stringify({nonce: 'a'.repeat(32), ok: true, token: 'T', expiresAt: 5, picked: []})});
    expect(readArrival(old, 1000 + 11 * 60_000)).toBeNull();
    const no = store({[PENDING_KEY]: pending('a'.repeat(32)), [REPLY_KEY]: JSON.stringify({nonce: 'a'.repeat(32), ok: false, reason: 'cancelled'})});
    expect(readArrival(no, 2000)?.result).toEqual({failed: 'cancelled'});
  });
});
