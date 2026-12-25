import type {Item} from './types';
import {phrase} from '../i18n/phrase';

type Secret = Item['secrets'][number];

/**
 * What each saved PIN, password or user ID is for, in plain words, so an older
 * parent can tell them apart at a glance (Kshitij, 25 Dec: "the login password,
 * user ID and transaction password all look alike").
 *
 * Three looks, always with an icon and a word, never colour alone:
 * - a user ID is not a secret: shown in plain text, nothing to tap;
 * - a password: blue tile;
 * - a PIN (numbers only): pink tile.
 * The icon and the grey line say what it is used for.
 */
export type Use = 'login' | 'send' | 'app' | 'atm' | 'upi' | 'shares' | 'id' | 'own';

export interface CredentialLook {
  /** The kind word shown first on the grey line. */
  kindWord: string;
  /** What it is used for, or '' for one the family named themselves. */
  use: string;
  icon: Use;
}

/** Saved labels are the English form keys, the same on every phone. */
const BY_LABEL: Record<string, {use: string; icon: Use}> = {
  'Net banking user ID': {use: phrase('Type it first, then the password'), icon: 'id'},
  'Net banking password': {use: phrase('To log in to net banking'), icon: 'login'},
  'Transaction password': {use: phrase('To send money or add a payee'), icon: 'send'},
  'Mobile banking PIN (MPIN)': {use: phrase('To open the bank app'), icon: 'app'},
  'ATM PIN': {use: phrase('At the ATM and the card machine'), icon: 'atm'},
  'UPI PIN': {use: phrase('To pay or send money by UPI'), icon: 'upi'},
  'App lock PIN': {use: phrase('To open the UPI app'), icon: 'app'},
  Password: {use: phrase('To log in'), icon: 'login'},
  'App PIN (MPIN)': {use: phrase('To open the app'), icon: 'app'},
  TPIN: {use: phrase('To sell shares'), icon: 'shares'},
  'Broker app password': {use: phrase('To log in to the broker'), icon: 'login'},
  'Broker app PIN': {use: phrase('To open the broker app'), icon: 'app'},
  'Insurer website password': {use: phrase('To log in to the insurer website'), icon: 'login'},
};

export function credentialLook(secret: Pick<Secret, 'label' | 'kind'>): CredentialLook {
  const kindWord = secret.kind === 'pin' ? phrase('PIN') : secret.kind === 'text' ? phrase('User ID') : phrase('Password');
  const known = BY_LABEL[secret.label];
  if (known) return {kindWord, ...known};
  return {kindWord, use: '', icon: secret.kind === 'text' ? 'id' : 'own'};
}

/** The plain use line for a form field, shown under its box while adding. */
export function purposeOf(label: string): string {
  return BY_LABEL[label]?.use ?? '';
}

/** User IDs first (they are typed first), then the hidden ones in the order saved. */
export function inShowOrder(secrets: Secret[]): {ids: Secret[]; hidden: Secret[]} {
  return {ids: secrets.filter(s => s.kind === 'text'), hidden: secrets.filter(s => s.kind !== 'text')};
}
