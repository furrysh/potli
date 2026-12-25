import {describe, expect, it} from 'vitest';
import {FORMS} from '../screens/add/forms';
import {credentialLook, inShowOrder, purposeOf} from './credentials';

describe('credentialLook', () => {
  it('gives every PIN, password and user ID on the add forms a plain use line', () => {
    const missing = Object.values(FORMS)
      .flatMap(f => f.secrets)
      .filter(f => !purposeOf(f.key))
      .map(f => f.key);
    expect(missing).toEqual([]);
  });

  it('tells the two bank passwords apart by what they are for', () => {
    const login = credentialLook({label: 'Net banking password', kind: 'password'});
    const send = credentialLook({label: 'Transaction password', kind: 'password'});
    expect(login.use).not.toBe(send.use);
    expect(login.icon).not.toBe(send.icon);
  });

  it('names the kind: PIN, password or user ID', () => {
    expect(credentialLook({label: 'UPI PIN', kind: 'pin'}).kindWord).toBe('PIN');
    expect(credentialLook({label: 'Password', kind: 'password'}).kindWord).toBe('Password');
    expect(credentialLook({label: 'Net banking user ID', kind: 'text'}).kindWord).toBe('User ID');
  });

  it('gives a PIN the family named themselves no use line', () => {
    expect(credentialLook({label: 'Cheque book PIN', kind: 'pin'})).toEqual({kindWord: 'PIN', use: '', icon: 'own'});
  });
});

describe('inShowOrder', () => {
  it('puts user IDs first and keeps the hidden ones in their saved order', () => {
    const got = inShowOrder([
      {label: 'Net banking password', value: 'a', kind: 'password'},
      {label: 'Net banking user ID', value: 'b', kind: 'text'},
      {label: 'Transaction password', value: 'c', kind: 'password'},
    ]);
    expect(got.ids.map(s => s.label)).toEqual(['Net banking user ID']);
    expect(got.hidden.map(s => s.label)).toEqual(['Net banking password', 'Transaction password']);
  });
});
