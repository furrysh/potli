import type {Item} from './types';
import {datesOf, type Due, type DueKind} from './comingUp';

/**
 * Renewal reminders in the phone's own calendar (Kshitij, 15 Dec: the app does
 * the work). Potli turns the dates the family already saved into one calendar
 * file; the phone's calendar then reminds them even when Potli is closed.
 *
 * Calendars often sync to Google or Apple, so an event never names the entry:
 * it says only what kind of date it is, and to open Potli.
 */

/** Calendar alarms, days before the date. A passport or licence takes weeks to renew. */
const ALARM_DAYS: Record<DueKind, number[]> = {
  premium: [7, 1],
  expires: [30],
  matures: [7],
  renew: [90, 30],
};

export interface CalendarWords {
  title: (kind: DueKind) => string;
  description: string;
}

/** One key per date, so a date already added is not offered again (a premium repeats, so its key has no year). */
export function calendarKey(d: Due): string {
  const md = `${pad(d.date.getMonth() + 1)}${pad(d.date.getDate())}`;
  return d.kind === 'premium' ? `${d.itemId}|premium|${md}` : `${d.itemId}|${d.kind}|${d.date.getFullYear()}${md}`;
}

/** Every coming date the family's entries hold that is not in the calendar yet (past dates and the Bin left out). */
export function datesToAdd(items: Item[], added: string[], today: Date): Due[] {
  const have = new Set(added);
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  return items
    .filter(i => !i.inBin)
    .flatMap(i => datesOf(i, today))
    .filter(d => d.date.getTime() >= from && !have.has(calendarKey(d)));
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function day(d: Date): string {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
}

/** Text in a calendar file: backslash, semicolon, comma and line breaks escaped (RFC 5545). */
function esc(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** A calendar file (.ics) with one all-day event per date, each with its reminders. */
export function buildIcs(dues: Due[], words: CalendarWords, now = new Date()): string {
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Potli//Family locker//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const d of dues) {
    const end = new Date(d.date.getFullYear(), d.date.getMonth(), d.date.getDate() + 1);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${calendarKey(d).replace(/\|/g, '-')}@potli`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${day(d.date)}`,
      `DTEND;VALUE=DATE:${day(end)}`,
      `SUMMARY:${esc(words.title(d.kind))}`,
      `DESCRIPTION:${esc(words.description)}`,
      'TRANSP:TRANSPARENT',
    );
    if (d.kind === 'premium') lines.push('RRULE:FREQ=YEARLY');
    // A PUC certificate is renewed in minutes: reminders 15 days and 3 days before, not 90 and 30.
    for (const n of d.lead ? [d.lead, 3] : ALARM_DAYS[d.kind]) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(words.title(d.kind))}`, `TRIGGER:-P${n}D`, 'END:VALARM');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
