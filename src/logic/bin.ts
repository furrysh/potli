import type {Item} from './types';
import {canChange} from './permissions';

/** Deleted entries stay in the Bin this long, then they are emptied for good (Kshitij, 20 Dec 2026). */
export const BIN_DAYS = 30;
const DAY = 86_400_000;

/** The entry moved into the Bin (with the time, which starts its 30 days) or back out of it. */
export function withBin(item: Item, inBin: boolean, now = Date.now()): Item {
  if (!inBin) {
    const out: Item = {...item, inBin: false};
    delete out.binnedAt;
    return out;
  }
  return {...item, inBin: true, binnedAt: item.inBin && item.binnedAt ? item.binnedAt : new Date(now).toISOString()};
}

/** Whole days an entry has left in the Bin; BIN_DAYS for an entry binned before the time was kept. */
export function daysLeft(item: Item, now = Date.now()): number {
  const at = item.binnedAt ? Date.parse(item.binnedAt) : NaN;
  if (Number.isNaN(at)) return BIN_DAYS;
  return Math.max(0, Math.ceil((at + BIN_DAYS * DAY - now) / DAY));
}

/** In the Bin for its full 30 days. */
export function isDue(item: Item, now = Date.now()): boolean {
  return !!item.inBin && !item.gone && !!item.binnedAt && daysLeft(item, now) === 0;
}

/** What is left of an entry emptied from the Bin: nothing but who it belonged to. */
export function emptied(item: Item): Item {
  const out: Item = {id: item.id, type: item.type, title: '', ownerId: item.ownerId, facts: [], secrets: [], inBin: true, gone: true};
  if (item.caretakerId) out.caretakerId = item.caretakerId;
  if (item.binnedAt) out.binnedAt = item.binnedAt;
  return out;
}

/**
 * The Bin's work on this phone after loading. Only the owner or caretaker may
 * change an entry (every phone checks), so their phone does the work:
 * - `stamp`: Bin entries from before the time was kept start their 30 days now.
 * - `empty`: entries whose 30 days are up, emptied (their documents are dropped too).
 * Other phones simply stop showing an entry whose 30 days are up; it is emptied
 * when its owner's phone next opens Potli.
 */
export function binWork(items: Item[], me: string, now = Date.now()): {stamp: Item[]; empty: Item[]} {
  const stamp: Item[] = [];
  const empty: Item[] = [];
  for (const i of items) {
    if (!i.inBin || i.gone || !canChange(i, me)) continue;
    if (!i.binnedAt) stamp.push({...i, binnedAt: new Date(now).toISOString()});
    else if (isDue(i, now)) empty.push(emptied(i));
  }
  return {stamp, empty};
}

/** The entries to show: never an emptied one, nor one whose Bin time is up. */
export function shown(items: Item[], now = Date.now()): Item[] {
  return items.filter(i => !i.gone && !isDue(i, now));
}
