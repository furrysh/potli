import type {DraftRecord, Item, ItemType} from '../../logic/types';
import {BANKS} from '../../data/fakeFamily';

export type FieldKind = 'text' | 'digits' | 'choice' | 'secret-pin' | 'secret-password' | 'secret-text';

export interface Field {
  key: string;
  label: string;
  kind: FieldKind;
  description?: string;
  placeholder?: string;
  length?: number;
  options?: string[];
  isOptional?: boolean;
  /** Shorter name shown on the saved entry. */
  factLabel?: string;
}

export interface TypeForm {
  /** Asked first, one screen; the duplicate check runs on these. */
  identityTitle: string;
  identity: Field[];
  /** Asked next: what the family sees. */
  detailsTitle: string;
  details: Field[];
  /** Asked last: hidden until tapped. */
  secretTitle: string;
  secrets: Field[];
  makeTitle(d: Record<string, string>): string;
  note?: string;
}

const bank: Field = {key: 'issuer', label: 'Which bank?', kind: 'choice', options: BANKS};

export const FORMS: Record<ItemType, TypeForm> = {
  card: {
    identityTitle: 'Which card?',
    identity: [bank, {key: 'last4', label: 'Last 4 digits on the card', kind: 'digits', length: 4, placeholder: '4421'}],
    detailsTitle: 'About the card',
    details: [
      {key: 'cardKind', label: 'Debit or credit?', kind: 'choice', options: ['Debit card', 'Credit card']},
      {key: 'first4', label: 'First 4 digits on the card', kind: 'digits', length: 4, placeholder: '4591'},
      {key: 'expires', label: 'Expiry month and year', kind: 'text', placeholder: '08/2029', isOptional: true},
    ],
    secretTitle: 'What is the PIN?',
    secrets: [{key: 'ATM PIN', label: 'ATM or card PIN', kind: 'secret-pin', length: 6}],
    note: 'Potli never keeps the CVV or the full card number. There is no place to type them.',
    makeTitle: d => `${d.issuer} ${d.cardKind === 'Credit card' ? 'credit' : 'debit'} card`,
  },
  upi: {
    identityTitle: 'Which UPI ID?',
    identity: [{key: 'upiId', label: 'UPI ID', kind: 'text', placeholder: 'name@oksbi', description: 'Shown in your UPI app under your name'}],
    detailsTitle: 'About this UPI',
    details: [
      {key: 'app', label: 'Which app?', kind: 'choice', options: ['Google Pay', 'PhonePe', 'Paytm', 'BHIM', 'Bank app', 'Other']},
      {key: 'bankName', label: 'Linked bank', kind: 'choice', options: BANKS},
    ],
    secretTitle: 'PINs for this UPI',
    secrets: [
      {key: 'UPI PIN', label: 'UPI PIN', kind: 'secret-pin', length: 6},
      {key: 'App lock PIN', label: 'PIN to open the app (if it asks)', kind: 'secret-pin', length: 6, isOptional: true},
    ],
    makeTitle: d => `${d.app} UPI`,
  },
  login: {
    identityTitle: 'Which website or app?',
    identity: [
      {key: 'site', label: 'Website or app name', factLabel: 'Website or app', kind: 'text', placeholder: 'amazon.in'},
      {key: 'username', label: 'User ID, email or phone used to sign in', factLabel: 'Signs in with', kind: 'text', placeholder: 'name@example.com'},
    ],
    detailsTitle: 'Anything else?',
    details: [{key: 'secondStep', label: 'Where does the OTP go?', kind: 'text', placeholder: 'Mom’s phone', isOptional: true}],
    secretTitle: 'Passwords and PINs for this login',
    secrets: [
      {key: 'Password', label: 'Login password', kind: 'secret-password'},
      {key: 'Transaction password', label: 'Transaction password (if there is one)', kind: 'secret-password', isOptional: true},
      {key: 'App PIN (MPIN)', label: 'App PIN or MPIN (if there is one)', kind: 'secret-pin', length: 6, isOptional: true},
    ],
    note: 'If Google Password Manager already keeps it, you can leave the password empty.',
    makeTitle: d => d.site,
  },
  bank: {
    identityTitle: 'Which account?',
    identity: [
      {key: 'ifsc', label: 'IFSC code', kind: 'text', placeholder: 'SBIN0004321', description: 'Printed on the cheque book or passbook'},
      {key: 'accountNumber', label: 'Account number', kind: 'text', placeholder: '30012345678'},
    ],
    detailsTitle: 'About the account',
    details: [bank, {key: 'holders', label: 'Account holders', kind: 'text', placeholder: 'Mom, Dad (joint)'}, {key: 'nominee', label: 'Nominee', kind: 'text', placeholder: 'Rohan', isOptional: true}],
    secretTitle: 'Net banking and the bank app (all optional)',
    secrets: [
      {key: 'Net banking user ID', label: 'Net banking user ID', kind: 'secret-text', isOptional: true},
      {key: 'Net banking password', label: 'Login password', kind: 'secret-password', isOptional: true},
      {key: 'Transaction password', label: 'Transaction password (for sending money)', kind: 'secret-password', isOptional: true},
      {key: 'Mobile banking PIN (MPIN)', label: 'Bank app PIN or MPIN', kind: 'secret-pin', length: 6, isOptional: true},
    ],
    makeTitle: d => `${d.issuer} account`,
  },
  demat: {
    identityTitle: 'Which DEMAT account?',
    identity: [{key: 'boId', label: 'BO ID (16 characters)', kind: 'text', placeholder: '1208160000123456', description: 'On the broker’s welcome letter or app profile'}],
    detailsTitle: 'About the account',
    details: [{key: 'issuer', label: 'Broker', kind: 'choice', options: ['Zerodha', 'Groww', 'Upstox', 'ICICI Direct', 'HDFC Securities', 'Other']}, {key: 'nominee', label: 'Nominee', kind: 'text', isOptional: true}],
    secretTitle: 'PINs and passwords for this account',
    secrets: [
      {key: 'TPIN', label: 'TPIN (for selling shares)', kind: 'secret-pin', length: 6},
      {key: 'Broker app password', label: 'Broker app or website password', kind: 'secret-password', isOptional: true},
      {key: 'Broker app PIN', label: 'Broker app PIN', kind: 'secret-pin', length: 6, isOptional: true},
    ],
    makeTitle: d => `${d.issuer} DEMAT account`,
  },
  insurance: {
    identityTitle: 'Which policy?',
    identity: [
      {key: 'issuer', label: 'Insurer', kind: 'choice', options: ['LIC', 'Star Health', 'HDFC Life', 'ICICI Lombard', 'Niva Bupa', 'SBI Life', 'Other']},
      {key: 'policyNumber', label: 'Policy number', kind: 'text'},
    ],
    detailsTitle: 'About the policy',
    details: [
      {key: 'kind', label: 'Type', kind: 'choice', options: ['Life', 'Health', 'Vehicle', 'Home']},
      {key: 'nominee', label: 'Nominee', kind: 'text', isOptional: true},
      {key: 'premiumDue', label: 'Next premium due', kind: 'text', placeholder: '15 Dec', isOptional: true},
    ],
    secretTitle: 'Insurer website (optional)',
    secrets: [{key: 'Insurer website password', label: 'Insurer website password', kind: 'secret-password'}],
    makeTitle: d => `${d.issuer} ${(d.kind || 'insurance').toLowerCase()} policy`,
  },
  investment: {
    identityTitle: 'Which deposit?',
    identity: [{key: 'issuer', label: 'Bank or institution', kind: 'choice', options: BANKS}, {key: 'accountNumber', label: 'Account or folio number', kind: 'text'}],
    detailsTitle: 'About it',
    details: [{key: 'kind', label: 'Kind', kind: 'choice', options: ['Fixed deposit', 'PPF', 'NPS', 'Mutual fund', 'Other']}, {key: 'maturity', label: 'Matures on', kind: 'text', isOptional: true}, {key: 'nominee', label: 'Nominee', kind: 'text', isOptional: true}],
    secretTitle: 'Website login (optional)',
    secrets: [{key: 'Password', label: 'Password', kind: 'secret-password'}],
    makeTitle: d => `${d.issuer} ${d.kind || 'deposit'}`,
  },
  loan: {
    identityTitle: 'Which loan?',
    identity: [{key: 'issuer', label: 'Lender', kind: 'choice', options: BANKS}, {key: 'accountNumber', label: 'Loan account number', kind: 'text'}],
    detailsTitle: 'About the loan',
    details: [{key: 'emi', label: 'EMI date', kind: 'text', placeholder: '5th of every month', isOptional: true}],
    secretTitle: 'Website login (optional)',
    secrets: [{key: 'Password', label: 'Password', kind: 'secret-password'}],
    makeTitle: d => `${d.issuer} loan`,
  },
  document: {
    identityTitle: 'Which document?',
    identity: [{key: 'docType', label: 'Document', kind: 'choice', options: ['Property papers', 'Will', 'Passport', 'Birth certificate', 'Marriage certificate', 'Share certificates', 'Other']}],
    detailsTitle: 'Where is the original?',
    details: [{key: 'place', label: 'Where it is kept', kind: 'text', placeholder: 'SBI locker 214, key in steel cupboard'}],
    secretTitle: 'Nothing secret here',
    secrets: [],
    makeTitle: d => d.docType,
  },
};

/** Turns the add-flow answers into the identity fields the duplicate check reads. */
export function toDraft(type: ItemType, owner: string, d: Record<string, string>): DraftRecord {
  return {
    type,
    issuer: d.issuer,
    last4: d.last4,
    ifsc: d.ifsc,
    accountNumber: d.accountNumber,
    upiId: d.upiId,
    site: d.site,
    username: d.username,
    boId: d.boId,
    policyNumber: d.policyNumber,
    docType: d.docType,
    holder: type === 'document' ? owner : undefined,
  };
}

/** One more PIN or password the person names themselves ("Cheque book PIN"). */
export interface ExtraSecret {
  label: string;
  kind: 'pin' | 'password';
  value: string;
}

/**
 * Everything hidden on one entry: each filled field of the form, then any
 * extra ones the person added. Empty ones are skipped. An entry can hold as
 * many as it needs (login + transaction password + app PIN, Kshitij, 7 Dec).
 */
export function buildSecrets(form: TypeForm, d: Record<string, string>, extras: ExtraSecret[]): Item['secrets'] {
  const kindOf = (k: FieldKind) => (k === 'secret-pin' ? ('pin' as const) : k === 'secret-text' ? ('text' as const) : ('password' as const));
  const fromForm = form.secrets
    .filter(f => (d[f.key] ?? '').trim())
    .map(f => ({label: f.key, value: d[f.key], kind: kindOf(f.kind)}));
  const fromExtras = extras
    .filter(x => x.value.trim())
    .map(x => ({label: x.label.trim() || (x.kind === 'pin' ? 'Another PIN' : 'Another password'), value: x.value, kind: x.kind}));
  return [...fromForm, ...fromExtras];
}
