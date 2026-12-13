import type {Member} from '../logic/types';
import {t} from '../i18n';

/**
 * Who is in the family and who holds this phone, for wording such as
 * "Mom's SBI debit card". Filled by the store while Potli is unlocked and
 * emptied when it locks.
 */
let current: {me: string; members: Member[]} = {me: '', members: []};

export function setFamily(me: string, members: Member[]): void {
  current = {me, members};
}

export function clearFamily(): void {
  current = {me: '', members: []};
}

export function me(): string {
  return current.me;
}

export function members(): Member[] {
  return current.members;
}

export function memberName(id: string): string {
  return current.members.find(m => m.id === id)?.name ?? 'Someone';
}

/** "Your SBI debit card", "Mom's SBI debit card" (each language puts the name where it goes). */
export function possessive(id: string, thing: string): string {
  return id === current.me ? t('Your {thing}', {thing}) : t("{name}'s {thing}", {name: memberName(id), thing});
}
