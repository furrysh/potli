// @vitest-environment node
import {beforeAll, describe, expect, it} from 'vitest';
import {CODE_LENGTH, cleanRecoveryCode, groupCode, isRecoveryQr, newRecoveryCode, openWithRecovery, readRecoveryQr, recoveryPublicKey, recoveryQrText, sealToRecovery} from './recovery';
import {cryptoReady, random} from './sodium';

beforeAll(cryptoReady);

describe('family recovery code', () => {
  it('is 32 letters and digits that never read two ways', () => {
    const code = newRecoveryCode();
    expect(code).toHaveLength(CODE_LENGTH);
    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{32}$/);
    expect(newRecoveryCode()).not.toBe(code);
  });

  it('is printed in groups of four and read back however it is typed', () => {
    const code = newRecoveryCode();
    const printed = groupCode(code);
    expect(printed.split(' ')).toHaveLength(8);
    expect(cleanRecoveryCode(printed)).toBe(code);
    expect(cleanRecoveryCode(printed.toLowerCase().replace(/ /g, '-'))).toBe(code);
    expect(cleanRecoveryCode(code.replace(/0/g, 'O').replace(/1/g, 'l'))).toBe(code);
    expect(cleanRecoveryCode(code.slice(1))).toBeNull();
    expect(cleanRecoveryCode('hello')).toBeNull();
  });

  it('its QR code is told apart from an invite and reads back to the code', () => {
    const code = newRecoveryCode();
    const qr = recoveryQrText(code);
    expect(isRecoveryQr(qr)).toBe(true);
    expect(isRecoveryQr(code)).toBe(false);
    expect(isRecoveryQr('potli-invite:abc')).toBe(false);
    expect(cleanRecoveryCode(qr)).toBe(code);
  });

  it('can be a link that any phone camera opens, with the link copy’s Drive file', () => {
    const code = newRecoveryCode();
    const file = '1AbC-dEf_GhIjKlMnOpQrStUvWxYz012';
    const qr = recoveryQrText(code, {site: 'https://potli-furrysh.firebaseapp.com/', file});
    expect(qr).toBe(`https://potli-furrysh.firebaseapp.com/#recover=${code}.${file}`);
    expect(isRecoveryQr(qr)).toBe(true);
    expect(readRecoveryQr(qr)).toEqual({code, file});
    expect(cleanRecoveryCode(qr)).toBe(code);
    // Older sheets and a typed code still read; a link with a bad file keeps only the code.
    expect(readRecoveryQr(recoveryQrText(code))).toEqual({code});
    expect(readRecoveryQr(groupCode(code))).toEqual({code});
    expect(readRecoveryQr(`https://potli-furrysh.firebaseapp.com/#recover=${code}.bad/../x`)).toEqual({code});
    expect(readRecoveryQr('https://potli-furrysh.firebaseapp.com/#recover=nope.' + file)).toBeNull();
    expect(isRecoveryQr('https://potli-furrysh.firebaseapp.com/#join=potli:1:abc')).toBe(false);
  });

  it('opens what was sealed to it, and nothing opens with another code', () => {
    const code = newRecoveryCode();
    const key = random(32);
    const sealed = sealToRecovery(key, recoveryPublicKey(code));
    expect([...openWithRecovery(sealed, code)]).toEqual([...key]);
    expect(() => openWithRecovery(sealed, newRecoveryCode())).toThrow();
  });

  it('always makes the same lock from the same code', () => {
    const code = newRecoveryCode();
    expect(recoveryPublicKey(code)).toBe(recoveryPublicKey(code));
    expect(recoveryPublicKey(code)).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});
