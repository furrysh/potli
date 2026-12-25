import type {DraftRecord, Item, ItemType} from '../../logic/types';
import {BANKS} from '../../data/examples';
import {t} from '../../i18n';

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${s}`;
}

const EMI_DAYS = Array.from({length: 31}, (_, i) => `${ordinal(i + 1)} of every month`);

export interface DateParts {
  day?: number;
  month?: number; // 1-12
  year?: number;
}

/** How a picked date is saved and shown: "08/2029", "15 Dec", "15 Dec 2030". */
export function formatDate(kind: 'month-year' | 'day-month' | 'date', p: DateParts): string {
  if (kind === 'month-year') return p.month && p.year ? `${String(p.month).padStart(2, '0')}/${p.year}` : '';
  if (kind === 'day-month') return p.day && p.month ? `${p.day} ${MONTHS[p.month - 1]}` : '';
  return p.day && p.month && p.year ? `${p.day} ${MONTHS[p.month - 1]} ${p.year}` : '';
}

export function parseDate(kind: 'month-year' | 'day-month' | 'date', value: string): DateParts {
  if (kind === 'month-year') {
    const m = /^(\d{1,2})\/(\d{4})$/.exec(value.trim());
    return m ? {month: Number(m[1]), year: Number(m[2])} : {};
  }
  const m = /^(\d{1,2}) ([A-Za-z]{3})(?: (\d{4}))?$/.exec(value.trim());
  if (!m) return {};
  const month = MONTHS.findIndex(x => x.toLowerCase() === m[2].toLowerCase()) + 1;
  return {day: Number(m[1]), month: month || undefined, year: m[3] ? Number(m[3]) : undefined};
}

/** Days in a month; February allows 29 when no year is known. */
export function daysIn(month?: number, year?: number): number {
  if (!month) return 31;
  return new Date(year ?? 2024, month, 0).getDate();
}

export type FieldKind = 'text' | 'digits' | 'choice' | 'month-year' | 'day-month' | 'date' | 'secret-pin' | 'secret-password' | 'secret-text';

export interface Field {
  key: string;
  label: string;
  kind: FieldKind;
  description?: string;
  length?: number;
  options?: string[];
  isOptional?: boolean;
  /** Shorter name shown on the saved entry. */
  factLabel?: string;
  /** Label of the box that appears when "Other" is chosen. */
  otherLabel?: string;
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

const bank: Field = {key: 'issuer', label: 'Which bank?', kind: 'choice', options: BANKS, otherLabel: 'Name of the bank'};

/** Kinds made in Add something. The "If something happens to me" note has its own page (screens/FamilyNote.tsx). */
export type AddableType = Exclude<ItemType, 'note'>;

export const FORMS: Record<AddableType, TypeForm> = {
  card: {
    identityTitle: 'Which card?',
    identity: [bank, {key: 'last4', label: 'Last 4 digits on the card', kind: 'digits', length: 4}],
    detailsTitle: 'About the card',
    details: [
      {key: 'cardKind', label: 'Debit or credit?', kind: 'choice', options: ['Debit card', 'Credit card']},
      {key: 'first4', label: 'First 4 digits on the card', kind: 'digits', length: 4},
      {key: 'expires', label: 'Expiry month and year', kind: 'month-year', isOptional: true},
    ],
    secretTitle: 'What is the PIN?',
    secrets: [{key: 'ATM PIN', label: 'ATM or card PIN', kind: 'secret-pin', length: 6}],
    note: 'Potli never keeps the CVV or the full card number. There is no place to type them.',
    makeTitle: d => `${d.issuer} ${d.cardKind === 'Credit card' ? 'credit' : 'debit'} card`,
  },
  upi: {
    // No UPI ID: nobody remembers it (Kshitij, 10 Dec). The app and the bank are enough to find the PIN.
    identityTitle: 'Which UPI app and bank?',
    identity: [
      {key: 'app', label: 'Which app?', factLabel: 'App', kind: 'choice', options: ['Google Pay', 'PhonePe', 'Paytm', 'BHIM', 'Bank app', 'Other'], otherLabel: 'Name of the app'},
      {key: 'issuer', label: 'Linked bank', factLabel: 'Bank', kind: 'choice', options: BANKS, otherLabel: 'Name of the bank'},
      {key: 'accountNumber', label: 'Account number', kind: 'digits', length: 18, isOptional: true},
    ],
    detailsTitle: '',
    details: [],
    secretTitle: 'PINs for this UPI',
    secrets: [
      {key: 'UPI PIN', label: 'UPI PIN', kind: 'secret-pin', length: 6},
      {key: 'App lock PIN', label: 'App lock PIN', kind: 'secret-pin', length: 6, isOptional: true},
    ],
    // The bank is in the name: the same app on two banks must not look like a copy.
    makeTitle: d => (d.issuer ? `${d.app} UPI (${d.issuer})` : `${d.app} UPI`),
  },
  login: {
    identityTitle: 'Which website or app?',
    identity: [
      {key: 'site', label: 'Website or app name', factLabel: 'Website or app', kind: 'text'},
      {key: 'username', label: 'User ID, email or phone used to sign in', factLabel: 'Signs in with', kind: 'text'},
    ],
    detailsTitle: 'Anything else?',
    details: [{key: 'secondStep', label: 'Where does the OTP go?', kind: 'text', isOptional: true}],
    secretTitle: 'Passwords and PINs for this login',
    secrets: [
      {key: 'Password', label: 'Login password', kind: 'secret-password'},
      {key: 'App PIN (MPIN)', label: 'App PIN', kind: 'secret-pin', length: 6, isOptional: true},
    ],
    note: 'If Google Password Manager already keeps it, you can leave the password empty.',
    makeTitle: d => d.site,
  },
  bank: {
    identityTitle: 'Which account?',
    identity: [
      {key: 'ifsc', label: 'IFSC code', kind: 'text', description: 'Printed on the cheque book or passbook'},
      {key: 'accountNumber', label: 'Account number', kind: 'text'},
    ],
    detailsTitle: 'About the account',
    details: [bank, {key: 'holders', label: 'Account holders', kind: 'text'}, {key: 'nominee', label: 'Nominee', kind: 'text', isOptional: true}],
    secretTitle: 'Net banking and the bank app (all optional)',
    secrets: [
      {key: 'Net banking password', label: 'Net banking password', kind: 'secret-password', isOptional: true},
      {key: 'Net banking user ID', label: 'Net banking user ID', kind: 'secret-text', isOptional: true},
      {key: 'Transaction password', label: 'Transaction password', kind: 'secret-password', isOptional: true},
      {key: 'Mobile banking PIN (MPIN)', label: 'Bank app PIN or MPIN', kind: 'secret-pin', length: 6, isOptional: true},
    ],
    makeTitle: d => `${d.issuer} account`,
  },
  demat: {
    identityTitle: 'Which DEMAT account?',
    identity: [{key: 'boId', label: 'BO ID (16 characters)', kind: 'text', description: 'On the broker’s welcome letter or app profile'}],
    detailsTitle: 'About the account',
    details: [{key: 'issuer', label: 'Broker', kind: 'choice', options: ['Zerodha', 'Groww', 'Upstox', 'ICICI Direct', 'HDFC Securities', 'Other'], otherLabel: 'Name of the broker'}, {key: 'nominee', label: 'Nominee', kind: 'text', isOptional: true}],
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
      {key: 'issuer', label: 'Insurer', kind: 'choice', options: ['LIC', 'Star Health', 'HDFC Life', 'ICICI Lombard', 'Niva Bupa', 'SBI Life', 'Other'], otherLabel: 'Name of the insurer'},
      {key: 'policyNumber', label: 'Policy number', kind: 'text'},
    ],
    detailsTitle: 'About the policy',
    details: [
      {key: 'kind', label: 'Type', kind: 'choice', options: ['Life', 'Health', 'Vehicle', 'Home', 'Other'], otherLabel: 'Type of insurance'},
      {key: 'nominee', label: 'Nominee', kind: 'text', isOptional: true},
      {key: 'premiumDue', label: 'Premium due every year on', kind: 'day-month', factLabel: 'Premium due', isOptional: true},
    ],
    secretTitle: 'Insurer website (optional)',
    secrets: [{key: 'Insurer website password', label: 'Insurer website password', kind: 'secret-password'}],
    makeTitle: d => `${d.issuer} ${(d.kind || 'insurance').toLowerCase()} policy`,
  },
  investment: {
    identityTitle: 'Which deposit?',
    identity: [{key: 'issuer', label: 'Bank or institution', kind: 'choice', options: BANKS, otherLabel: 'Name of the bank or institution'}, {key: 'accountNumber', label: 'Account or folio number', kind: 'text'}],
    detailsTitle: 'About it',
    details: [{key: 'kind', label: 'Kind', kind: 'choice', options: ['Fixed deposit', 'PPF', 'NPS', 'Mutual fund', 'Other'], otherLabel: 'What kind?'}, {key: 'maturity', label: 'Matures on', kind: 'date', isOptional: true}, {key: 'nominee', label: 'Nominee', kind: 'text', isOptional: true}],
    secretTitle: 'Website login (optional)',
    secrets: [{key: 'Password', label: 'Password', kind: 'secret-password'}],
    makeTitle: d => `${d.issuer} ${d.kind || 'deposit'}`,
  },
  loan: {
    identityTitle: 'Which loan?',
    identity: [{key: 'issuer', label: 'Lender', kind: 'choice', options: BANKS, otherLabel: 'Name of the lender'}, {key: 'accountNumber', label: 'Loan account number', kind: 'text'}],
    detailsTitle: 'About the loan',
    details: [{key: 'emi', label: 'EMI date', kind: 'choice', options: EMI_DAYS, isOptional: true}],
    secretTitle: 'Website login (optional)',
    secrets: [{key: 'Password', label: 'Password', kind: 'secret-password'}],
    makeTitle: d => `${d.issuer} loan`,
  },
  document: {
    identityTitle: 'Which document?',
    identity: [{key: 'docType', label: 'Document', kind: 'choice', options: ['Property papers', 'Will', 'Passport', 'Birth certificate', 'Marriage certificate', 'Share certificates', 'Driving licence', 'Vehicle RC', 'PUC certificate', 'Other'], otherLabel: 'Name of the document'}],
    detailsTitle: 'Where is the original?',
    details: [
      {key: 'place', label: 'Where it is kept', kind: 'text'},
      {key: 'validUntil', label: 'Valid until', kind: 'date', isOptional: true, description: 'For a passport, licence, vehicle RC or PUC: Potli reminds you before it runs out.'},
    ],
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
    upiApp: type === 'upi' ? d.app : undefined,
    site: d.site,
    username: d.username,
    boId: d.boId,
    policyNumber: d.policyNumber,
    docType: d.docType,
    holder: type === 'document' || type === 'upi' ? owner : undefined,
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

/** The name a choice is saved under on an entry ("Which bank?" → "Which bank"). */
export function factLabelOf(field: Field): string {
  return field.factLabel ?? field.label.replace(/\?$/, '');
}

const OTHER = 'Other';

/**
 * Options for a choice: the built-in list, plus every name the family already typed
 * under "Other" for the same question, so it can be picked next time. Names come from
 * saved entries, so they reach every phone with the entries themselves.
 */
export function choiceOptions(field: Field, items: Item[]): string[] {
  const base = (field.options ?? []).filter(o => o !== OTHER);
  if (!(field.options ?? []).includes(OTHER)) return base;
  const label = factLabelOf(field);
  const known = new Set(base.map(o => o.toLowerCase()));
  const added: string[] = [];
  for (const item of items) {
    if (item.inBin) continue;
    for (const [l, v] of item.facts) {
      const name = v.trim();
      if (l !== label || !name || name === OTHER || known.has(name.toLowerCase())) continue;
      known.add(name.toLowerCase());
      added.push(name);
    }
  }
  added.sort((a, b) => a.localeCompare(b));
  return [...base, ...added, OTHER];
}

/** A typed name that matches a listed option ("sbi") is saved as that option ("SBI"). */
export function matchChoice(typed: string, options: string[]): string {
  const t = typed.trim().replace(/\s+/g, ' ');
  return options.find(o => o !== OTHER && o.toLowerCase() === t.toLowerCase()) ?? t;
}

/**
 * A choice as the screen shows it, in the chosen language. The English is what is
 * saved, so every phone reads the entry the same way. "15th of every month" is
 * built from its number.
 */
export function shownChoice(option: string): string {
  const m = /^(\d{1,2})(?:st|nd|rd|th) of every month$/.exec(option);
  return m ? t('Day {n} of every month', {n: m[1]}) : t(option);
}
