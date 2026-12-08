import {describe, expect, it} from 'vitest';
import {findDuplicate} from '../../logic/duplicates';
import {initialItems} from '../../data/examples';
import {choiceOptions, daysIn, formatDate, matchChoice, ordinal, parseDate, toDraft} from './forms';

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
  it('website and app logins ask for the password first and never a transaction password', () => {
    const keys = FORMS.login.secrets.map(f => f.key);
    expect(keys[0]).toBe('Password');
    expect(keys).not.toContain('Transaction password');
    expect(FORMS.bank.secrets.map(f => f.key)).toContain('Transaction password');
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

describe('"Other" names are offered next time', () => {
  const bankField = FORMS.card.identity.find(f => f.key === 'issuer')!;
  const item = (facts: Array<[string, string]>, inBin = false) => ({...initialItems[0], id: Math.random().toString(), facts, inBin});

  it('adds names the family typed, keeps Other last, and skips the Bin', () => {
    const items = [item([['Which bank', 'Saraswat Bank']]), item([['Which bank', 'Cosmos Bank']]), item([['Which bank', 'Gone Bank']], true)];
    const options = choiceOptions(bankField, items);
    expect(options.slice(-3)).toEqual(['Cosmos Bank', 'Saraswat Bank', 'Other']);
    expect(options).not.toContain('Gone Bank');
  });
  it('does not repeat a listed bank typed in other letters', () => {
    const options = choiceOptions(bankField, [item([['Which bank', 'sbi']])]);
    expect(options.filter(o => o.toLowerCase() === 'sbi')).toEqual(['SBI']);
    expect(matchChoice('  sbi ', options)).toBe('SBI');
    expect(matchChoice('Janata  Sahakari Bank', options)).toBe('Janata Sahakari Bank');
  });
  it('a choice without Other stays as it is', () => {
    const kind = FORMS.card.details.find(f => f.key === 'cardKind') ?? FORMS.card.identity.find(f => f.key === 'cardKind')!;
    expect(choiceOptions(kind, [])).toEqual(['Debit card', 'Credit card']);
  });
});

describe('picked dates', () => {
  it('saves card expiry, premium day and maturity in short forms and reads them back', () => {
    expect(formatDate('month-year', {month: 8, year: 2029})).toBe('08/2029');
    expect(formatDate('day-month', {day: 15, month: 12})).toBe('15 Dec');
    expect(formatDate('date', {day: 1, month: 4, year: 2031})).toBe('1 Apr 2031');
    expect(formatDate('date', {day: 1, month: 4})).toBe('');
    expect(parseDate('month-year', '08/2029')).toEqual({month: 8, year: 2029});
    expect(parseDate('day-month', '15 Dec')).toEqual({day: 15, month: 12, year: undefined});
    expect(parseDate('date', 'next year')).toEqual({});
  });
  it('knows month lengths and ordinals', () => {
    expect(daysIn(2, 2027)).toBe(28);
    expect(daysIn(2)).toBe(29);
    expect(daysIn(4, 2030)).toBe(30);
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(ordinal).join(' ')).toBe('1st 2nd 3rd 4th 11th 12th 13th 21st 22nd 23rd 31st');
  });
});
