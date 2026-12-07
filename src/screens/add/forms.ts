import type {DraftRecord, ItemType} from '../../logic/types';
import {BANKS} from '../../data/fakeFamily';

export type FieldKind = 'text' | 'digits' | 'choice' | 'secret-pin' | 'secret-password';

export interface Field {
  key: string;
  label: string;
  kind: FieldKind;
  description?: string;
  placeholder?: string;
  length?: number;
  options?: string[];
  isOptional?: boolean;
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
    secretTitle: 'What is the UPI PIN?',
    secrets: [{key: 'UPI PIN', label: 'UPI PIN', kind: 'secret-pin', length: 6}],
    makeTitle: d => `${d.app} UPI`,
  },
  login: {
    identityTitle: 'Which website or app?',
    identity: [
      {key: 'site', label: 'Website or app name', kind: 'text', placeholder: 'amazon.in'},
      {key: 'username', label: 'User ID, email or phone used to sign in', kind: 'text', placeholder: 'name@example.com'},
    ],
    detailsTitle: 'Anything else?',
    details: [{key: 'secondStep', label: 'Where does the OTP go?', kind: 'text', placeholder: 'Mom’s phone', isOptional: true}],
    secretTitle: 'What is the password?',
    secrets: [{key: 'Password', label: 'Password', kind: 'secret-password'}],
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
    secretTitle: 'Net banking (optional)',
    secrets: [{key: 'Net banking password', label: 'Net banking password', kind: 'secret-password'}],
    makeTitle: d => `${d.issuer} account`,
  },
  demat: {
    identityTitle: 'Which DEMAT account?',
    identity: [{key: 'boId', label: 'BO ID (16 characters)', kind: 'text', placeholder: '1208160000123456', description: 'On the broker’s welcome letter or app profile'}],
    detailsTitle: 'About the account',
    details: [{key: 'issuer', label: 'Broker', kind: 'choice', options: ['Zerodha', 'Groww', 'Upstox', 'ICICI Direct', 'HDFC Securities', 'Other']}, {key: 'nominee', label: 'Nominee', kind: 'text', isOptional: true}],
    secretTitle: 'What is the TPIN?',
    secrets: [{key: 'TPIN', label: 'TPIN', kind: 'secret-pin', length: 6}],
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
