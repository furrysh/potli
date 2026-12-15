// @vitest-environment node
import {beforeAll, describe, expect, it} from 'vitest';
import {open, seal} from './aead';
import {deviceIdentity, familyKeys, newSecret, openFamilyKey, sealFamilyKeyFor, sign, verify} from './keys';
import {cleanPassword, passwordKey, passwordProblem, suggestPassword, SUGGEST_WORD_COUNT} from './password';
import {cryptoReady, fromB64, random, utf8} from './sodium';

beforeAll(cryptoReady);

describe('locked boxes (XChaCha20-Poly1305)', () => {
  it('opens with the right key and context', () => {
    const key = newSecret();
    const box = seal(key, utf8('PIN 4921'), 'record|i1|v1');
    expect(new TextDecoder().decode(open(key, box, 'record|i1|v1'))).toBe('PIN 4921');
  });
  it('refuses a box moved to another record or version (review F5)', () => {
    const key = newSecret();
    const box = seal(key, utf8('x'), 'record|i1|v2');
    expect(() => open(key, box, 'record|i1|v1')).toThrow();
    expect(() => open(key, box, 'record|i2|v2')).toThrow();
  });
  it('refuses the wrong key and tampered contents', () => {
    const key = newSecret();
    const box = seal(key, utf8('x'), 'c');
    expect(() => open(newSecret(), box, 'c')).toThrow();
    const bad = {...box, c: box.c.slice(0, -2) + (box.c.endsWith('A') ? 'BB' : 'AA')};
    expect(() => open(key, bad, 'c')).toThrow();
  });
  it('uses a fresh nonce every time', () => {
    const key = newSecret();
    expect(seal(key, utf8('x'), 'c').n).not.toBe(seal(key, utf8('x'), 'c').n);
  });
});

describe('device and family keys', () => {
  it('the same device secret always gives the same identity', () => {
    const s = newSecret();
    expect(deviceIdentity(s).deviceId).toBe(deviceIdentity(new Uint8Array(s)).deviceId);
    expect(deviceIdentity(s).deviceId).not.toBe(deviceIdentity(newSecret()).deviceId);
  });
  it('only the device it was sealed for can open the family key', () => {
    const fk = newSecret();
    const a = deviceIdentity(newSecret());
    const b = deviceIdentity(newSecret());
    const sealed = fromB64(sealFamilyKeyFor(fk, a.boxPublicKey));
    expect(openFamilyKey(sealed, a)).toEqual(fk);
    expect(() => openFamilyKey(sealed, b)).toThrow();
  });
  it('record key and blind key are different (review F11)', () => {
    const k = familyKeys(newSecret());
    expect(k.recordKey).not.toEqual(k.blindKey);
  });
  it('signatures verify only for the signer and the exact message', () => {
    const a = deviceIdentity(newSecret());
    const b = deviceIdentity(newSecret());
    const sig = fromB64(sign(utf8('hello'), a));
    expect(verify(sig, utf8('hello'), a.signPublicKey)).toBe(true);
    expect(verify(sig, utf8('hellO'), a.signPublicKey)).toBe(false);
    expect(verify(sig, utf8('hello'), b.signPublicKey)).toBe(false);
    expect(verify(random(64), utf8('hello'), a.signPublicKey)).toBe(false);
  });
});

describe('master password', () => {
  it('ignores extra spaces and capitals', () => {
    expect(cleanPassword('  Lotus  kettle Rain mango ')).toBe('lotus kettle rain mango');
  });
  it('asks for four words or 16 characters', () => {
    expect(passwordProblem('one two three')).not.toBeNull();
    expect(passwordProblem('cotton meadow silver bridge')).toBeNull();
    expect(passwordProblem('घर नदी आम चाय')).toBeNull();
    expect(passwordProblem('a quiet evening by the river')).toBeNull();
    // Easy to guess on a computer, even though they are long enough (security audit finding 9).
    expect(passwordProblem('lotus kettle rain mango')).not.toBeNull();
    expect(passwordProblem('a a a a')).not.toBeNull();
    expect(passwordProblem('rain rain rain rain')).not.toBeNull();
    expect(passwordProblem('1111111111111111')).not.toBeNull();
    expect(passwordProblem('aaaa bbbb aaaa bbbb')).not.toBeNull();
  });
  it('gives the same key for the same password and salt (small memory in tests)', async () => {
    const salt = random(16);
    const a = await passwordKey('lotus kettle rain mango', salt, 1024, 1);
    const b = await passwordKey('Lotus Kettle Rain  Mango', salt, 1024, 1);
    const c = await passwordKey('lotus kettle rain mangoes', salt, 1024, 1);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(a).toHaveLength(32);
  });
});

describe('suggested password', () => {
  it('is four different everyday words that pass the password rule', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const p = suggestPassword();
      const words = p.split(' ');
      expect(words).toHaveLength(4);
      expect(new Set(words).size).toBe(4);
      for (const w of words) expect(w).toMatch(/^[a-z]{3,9}$/);
      expect(passwordProblem(p)).toBeNull();
      seen.add(p);
    }
    // Random each time, from a list big enough to be hard to guess.
    expect(seen.size).toBe(200);
    expect(SUGGEST_WORD_COUNT).toBeGreaterThanOrEqual(400);
  });
});
