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
