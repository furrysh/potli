import type {Item, ItemType} from './types';
import {dueOf, type Due} from './comingUp';
import {MONTHS} from '../screens/add/forms';
import {t} from '../i18n';

/** The family register's order: money and papers first, then PINs and passwords. */
export const REGISTER_TYPES: ItemType[] = ['bank', 'demat', 'investment', 'insurance', 'loan', 'document', 'card', 'upi', 'login'];

/** "today", "tomorrow" or "15 Dec", in the chosen language. */
export function dayText(date: Date, today = new Date()): string {
  const days = Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86_400_000);
  if (days === 0) return t('today');
  if (days === 1) return t('tomorrow');
  return t('{day} {month}', {day: date.getDate(), month: t(MONTHS[date.getMonth()])});
}

/** "Premium due 15 Dec": what falls due on an entry, for its badge and the Coming up line. */
export function dueText(due: Due, today = new Date()): string {
  const date = dayText(due.date, today);
  if (due.kind === 'premium') return t('Premium due {date}', {date});
  if (due.kind === 'expires') return t('Expires {date}', {date});
  if (due.kind === 'renew') return t('Renew by {date}', {date});
  return t('Matures {date}', {date});
}

/** The badge for an entry: a date in the next 30 days (or the made-up examples' own note). */
export function dueLabel(item: Item, today = new Date()): string | undefined {
  const due = dueOf(item, today);
  return due ? dueText(due, today) : item.dueSoon && t(item.dueSoon);
}
