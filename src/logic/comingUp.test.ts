import {describe, expect, it} from 'vitest';
import type {Item} from './types';
import {comingUp, dueOf, isPuc, nextDate} from './comingUp';
import {buildIcs} from './calendar';

const item = (id: string, facts: Array<[string, string]>, extra: Partial<Item> = {}): Item => ({id, type: 'insurance', title: `Entry ${id}`, ownerId: 'dad', facts, secrets: [], ...extra});
const today = new Date(2026, 11, 13); // 13 Dec 2026

describe('coming up', () => {
  it('reads a yearly premium day, rolling to next year once passed', () => {
    expect(nextDate('premium', '15 Dec', today)).toEqual(new Date(2026, 11, 15));
    expect(nextDate('premium', '1 Dec', today)).toEqual(new Date(2027, 11, 1));
    expect(nextDate('premium', '13 Dec', today)).toEqual(new Date(2026, 11, 13));
  });
  it('reads a card expiry as the end of that month, and a maturity date', () => {
    expect(nextDate('expires', '01/2027', today)).toEqual(new Date(2027, 0, 31));
    expect(nextDate('matures', '10 Jan 2027', today)).toEqual(new Date(2027, 0, 10));
    expect(nextDate('matures', 'soon', today)).toBeNull();
  });
  it('lists only the next 30 days, soonest first, leaving out the Bin', () => {
    const items = [
      item('a', [['Premium due', '20 Dec']]),
      item('b', [['Expiry month and year', '12/2026']]),
      item('c', [['Matures on', '1 Mar 2027']]),
      item('d', [['Premium due', '14 Dec']], {inBin: true}),
    ];
    expect(comingUp(items, today).map(d => [d.itemId, d.kind])).toEqual([
      ['a', 'premium'],
      ['b', 'expires'],
    ]);
    expect(dueOf(items[2], today)).toBeNull();
  });
  it('shows a passport or licence renewal 90 days ahead', () => {
    const items = [item('p', [['Valid until', '1 Mar 2027']], {type: 'document'}), item('q', [['Valid until', '1 Jun 2027']], {type: 'document'})];
    expect(comingUp(items, today).map(d => [d.itemId, d.kind])).toEqual([['p', 'renew']]);
  });
  it('shows vehicle papers 90 days ahead, and a PUC certificate only 15 days ahead', () => {
    const rc = item('rc', [['Valid until', '1 Feb 2027']], {type: 'document', docType: 'Vehicle RC', title: 'Vehicle RC'});
    const puc = item('puc', [['Valid until', '20 Jan 2027']], {type: 'document', docType: 'PUC certificate', title: 'PUC certificate'});
    const soon = item('puc2', [['Valid until', '25 Dec 2026']], {type: 'document', docType: 'Other', title: 'Scooty PUC'});
    expect(comingUp([rc, puc, soon], today).map(d => d.itemId)).toEqual(['puc2', 'rc']);
    expect(dueOf(puc, new Date(2027, 0, 6))?.kind).toBe('renew');
  });
  it('knows a PUC certificate however it was named', () => {
    expect(isPuc({docType: 'PUC certificate', title: 'PUC certificate'})).toBe(true);
    expect(isPuc({docType: 'Other', title: 'Car pollution certificate'})).toBe(true);
    expect(isPuc({docType: 'Passport', title: 'Passport'})).toBe(false);
    expect(isPuc({title: 'Pucca house papers'})).toBe(false);
  });
  it('puts PUC reminders in the calendar 15 and 3 days before', () => {
    const puc = item('puc', [['Valid until', '20 Jan 2027']], {type: 'document', docType: 'PUC certificate', title: 'PUC certificate'});
    const [due] = comingUp([puc], new Date(2027, 0, 10));
    const ics = buildIcs([due], {title: () => 'Renew', description: 'Open Potli'});
    expect(ics.match(/TRIGGER:-P\d+D/g)).toEqual(['TRIGGER:-P15D', 'TRIGGER:-P3D']);
  });
});
