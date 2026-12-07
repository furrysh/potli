import {describe, expect, it} from 'vitest';
import {findDuplicate} from '../../logic/duplicates';
import {initialItems} from '../../data/fakeFamily';
import {toDraft} from './forms';

describe('add flow duplicate check on the practice data', () => {
  it("stops a second copy of Mom's SBI debit card", () => {
    expect(findDuplicate(toDraft('card', 'mom', {issuer: 'SBI', last4: '2207'}), initialItems)?.id).toBe('i1');
  });
  it('stops a second SBI net banking login typed as a full web address', () => {
    expect(findDuplicate(toDraft('login', 'mom', {site: 'https://retail.onlinesbi.sbi/', username: 'MOM_practice'}), initialItems)?.id).toBe('i6');
  });
  it("lets Dad add his own SBI card with a different number", () => {
    expect(findDuplicate(toDraft('card', 'dad', {issuer: 'SBI', last4: '7781'}), initialItems)).toBeNull();
  });
});

import {FORMS, buildSecrets} from './forms';

describe('one entry can hold several PINs and passwords', () => {
  it('bank accounts offer login, transaction password and app PIN', () => {
    const keys = FORMS.bank.secrets.map(f => f.key);
    expect(keys).toEqual(expect.arrayContaining(['Net banking password', 'Transaction password', 'Mobile banking PIN (MPIN)']));
  });
  it('website and app logins offer a transaction password and an app PIN', () => {
    const keys = FORMS.login.secrets.map(f => f.key);
    expect(keys).toEqual(expect.arrayContaining(['Password', 'Transaction password', 'App PIN (MPIN)']));
  });
  it('keeps every filled one, skips empty ones, and adds extras the person named', () => {
    const got = buildSecrets(FORMS.bank, {'Net banking password': 'Practice-One-11', 'Transaction password': 'Practice-Two-22', 'Mobile banking PIN (MPIN)': ''}, [
      {label: 'Cheque book PIN', kind: 'pin', value: '1234'},
      {label: '', kind: 'password', value: 'no-name'},
      {label: 'Empty one', kind: 'pin', value: ''},
    ]);
    expect(got).toEqual([
      {label: 'Net banking password', value: 'Practice-One-11', kind: 'password'},
      {label: 'Transaction password', value: 'Practice-Two-22', kind: 'password'},
      {label: 'Cheque book PIN', value: '1234', kind: 'pin'},
      {label: 'Another password', value: 'no-name', kind: 'password'},
    ]);
  });
});
