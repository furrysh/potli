import type {Item} from './types';

/**
 * "Coming up" (plan item 4): the dates the add forms already save (a premium due
 * every year, a card's expiry month, a deposit's maturity, a passport's or
 * licence's last valid day) turned into one short
 * line on Home and a badge on the entry. Works on the phone alone, no internet.
 */
export type DueKind = 'premium' | 'expires' | 'matures' | 'renew';

export interface Due {
  itemId: string;
  title: string;
  kind: DueKind;
  /** Midnight, phone time, of the day it falls due. */
  date: Date;
  /** Days ahead it shows in Coming up, when not the kind's usual (a PUC certificate: see PUC_DAYS). */
  lead?: number;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** The saved fact names for each kind of date (the add forms' names, and the older example names). */
const LABELS: Record<DueKind, string[]> = {
  premium: ['premium due'],
  expires: ['expiry month and year', 'expires'],
  matures: ['matures on', 'matures'],
  renew: ['valid until'],
};

/** How many days ahead "Coming up" looks. */
export const COMING_UP_DAYS = 30;

/** A passport or licence takes weeks to renew, so it shows 90 days ahead. */
export const RENEW_DAYS = 90;

/**
 * A pollution (PUC) certificate lasts only months and is renewed at any petrol pump
 * in minutes, so it shows 15 days ahead instead of 90.
 */
export const PUC_DAYS = 15;

/** Is this entry a PUC certificate (picked from the list, or typed as "PUC" under Other)? */
export function isPuc(item: Pick<Item, 'docType' | 'title'>): boolean {
  return /\bPUCC?\b|pollution/i.test(`${item.docType ?? ''} ${item.title}`);
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function monthOf(word: string): number {
  return MONTHS.indexOf(word.slice(0, 3).toLowerCase());
}

/** When this fact next falls due on or after today, or null if it can't be read. */
export function nextDate(kind: DueKind, value: string, today: Date): Date | null {
  const t = startOfDay(today);
  const v = value.trim();
  if (kind === 'expires') {
    const m = /^(\d{1,2})\/(\d{4})$/.exec(v);
    if (!m) return null;
    const month = Number(m[1]);
    if (month < 1 || month > 12) return null;
    // A card works to the end of its expiry month.
    return new Date(Number(m[2]), month, 0);
  }
  const m = /^(\d{1,2}) ([A-Za-z]{3,9})(?: (\d{4}))?$/.exec(v);
  if (!m) return null;
  const day = Number(m[1]);
  const month = monthOf(m[2]);
  if (month < 0 || day < 1 || day > 31) return null;
  if (m[3]) return new Date(Number(m[3]), month, day);
  if (kind !== 'premium') return null;
  // Every year on this day: this year's, or next year's once this year's has passed.
  const thisYear = new Date(t.getFullYear(), month, day);
  return thisYear >= t ? thisYear : new Date(t.getFullYear() + 1, month, day);
}

/** Every date this entry holds, next one first. */
export function datesOf(item: Item, today: Date): Due[] {
  const out: Due[] = [];
  for (const [label, value] of item.facts) {
    const l = label.trim().toLowerCase();
    for (const kind of Object.keys(LABELS) as DueKind[]) {
      if (!LABELS[kind].includes(l)) continue;
      const date = nextDate(kind, value, today);
      if (date) out.push({itemId: item.id, title: item.title, kind, date, ...(kind === 'renew' && isPuc(item) ? {lead: PUC_DAYS} : {})});
    }
  }
  return out.sort((a, b) => a.date.getTime() - b.date.getTime());
}

/** What falls due in the next 30 days (90 for a renewal; from today, inclusive), soonest first. Entries in the Bin are left out. */
export function comingUp(items: Item[], today: Date, days = COMING_UP_DAYS): Due[] {
  const from = startOfDay(today).getTime();
  const to = (d: Due) => from + (d.lead ?? (d.kind === 'renew' ? Math.max(days, RENEW_DAYS) : days)) * 86_400_000;
  return items
    .filter(i => !i.inBin)
    .flatMap(i => datesOf(i, today))
    .filter(d => d.date.getTime() >= from && d.date.getTime() <= to(d))
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}

/** The one date to badge on this entry, if it falls in the next 30 days. */
export function dueOf(item: Item, today: Date, days = COMING_UP_DAYS): Due | null {
  return comingUp([item], today, days)[0] ?? null;
}
