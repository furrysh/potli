import type {Item} from './types';
import {REGISTER_TYPES} from './dueText';

/**
 * Lost phone help (Kshitij, 15 Dec: Potli does the work). After a phone is taken
 * out of the family, Potli lists what is left to do outside Potli: block the SIM,
 * lock the phone from far away, sign it out of Google, and change every PIN and
 * password that phone could see. The list stays on this phone only.
 */
export interface LostPhoneList {
  deviceName: string;
  /** Whose phone it was. */
  owner: string;
  /** Looks like an iPhone (so Find My iPhone, not Find My Device). */
  isIphone: boolean;
  at: string;
  /** Every step, in order: the three fixed ones, then entry ids. */
  steps: string[];
  done: string[];
}

export const LOST_PHONE_KEY = 'lostPhone';
export const FIXED_STEPS = ['sim', 'find', 'google'] as const;

/** Entries holding a PIN or password, money first (the family register's order). */
export function secretsSeen(items: Item[]): Item[] {
  const rank = (i: Item) => {
    const r = REGISTER_TYPES.indexOf(i.type);
    return r < 0 ? REGISTER_TYPES.length : r;
  };
  return items.filter(i => !i.inBin && i.secrets.some(s => s.value.trim())).sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title));
}

export function newLostPhoneList(deviceName: string, owner: string, items: Item[], at = new Date()): LostPhoneList {
  return {deviceName, owner, isIphone: /iphone|ipad/i.test(deviceName), at: at.toISOString(), steps: [...FIXED_STEPS, ...secretsSeen(items).map(i => i.id)], done: []};
}

/** Steps not done yet (entries moved to the Bin or deleted since no longer count). */
export function stepsLeft(list: LostPhoneList, items: Item[]): string[] {
  const live = new Set(items.filter(i => !i.inBin).map(i => i.id));
  return list.steps.filter(s => !list.done.includes(s) && ((FIXED_STEPS as readonly string[]).includes(s) || live.has(s)));
}

export function markDone(list: LostPhoneList, step: string): LostPhoneList {
  return list.done.includes(step) ? list : {...list, done: [...list.done, step]};
}
