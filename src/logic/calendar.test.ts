import {describe, expect, it} from 'vitest';
import type {Item} from './types';
import {buildIcs, calendarKey, datesToAdd} from './calendar';

const item = (id: string, facts: [string, string][], inBin = false): Item => ({id, title: `Entry ${id}`, ownerId: 'm1', type: 'document', facts, secrets: [], inBin}) as unknown as Item;
const today = new Date(2026, 11, 15);
const words = {title: (k: string) => `Potli: ${k}`, description: 'Open Potli to see which one.'};

describe('calendar', () => {
  const items = [item('a', [['Valid until', '10 Mar 2031']]), item('b', [['Premium due', '5 Jan']]), item('c', [['Valid until', '1 Feb 2030']], true), item('d', [['Matures on', '1 Jan 2020']])];

  it('offers every coming date not yet added, leaving out the Bin and past dates', () => {
    const dues = datesToAdd(items, [], today);
    expect(dues.map(d => d.itemId).sort()).toEqual(['a', 'b']);
    expect(datesToAdd(items, dues.map(calendarKey), today)).toEqual([]);
  });

  it('keys a premium without its year, so next year is not offered again', () => {
    const [premium] = datesToAdd([items[1]], [], today);
    expect(calendarKey(premium)).toBe('b|premium|0105');
    const nextYear = datesToAdd([items[1]], [], new Date(2027, 1, 1));
    expect(calendarKey(nextYear[0])).toBe('b|premium|0105');
  });

  it('writes all-day events that never name the entry', () => {
    const ics = buildIcs(datesToAdd(items, [], today), words, new Date(Date.UTC(2026, 11, 15, 10, 0, 0)));
    expect(ics).toContain('DTSTART;VALUE=DATE:20310310');
    expect(ics).toContain('DTEND;VALUE=DATE:20310311');
    expect(ics).toContain('TRIGGER:-P90D');
    expect(ics).toContain('RRULE:FREQ=YEARLY');
    expect(ics).toContain('DTSTAMP:20261215T100000Z');
    expect(ics).not.toContain('Entry a');
    expect(ics.split('\r\n').filter(l => l === 'BEGIN:VEVENT')).toHaveLength(2);
  });

  it('escapes backslashes, semicolons, commas and line breaks in event text', () => {
    const tricky = {title: () => 'a;b,c\\d', description: 'one\ntwo'};
    const ics = buildIcs(datesToAdd(items, [], today), tricky, new Date(Date.UTC(2026, 11, 15, 10, 0, 0)));
    expect(ics).toContain('SUMMARY:a\\;b\\,c\\\\d');
    expect(ics).toContain('DESCRIPTION:one\\ntwo');
  });
});
