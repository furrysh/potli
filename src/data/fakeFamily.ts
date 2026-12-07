/**
 * MADE-UP PRACTICE DATA. Every number, PIN and password here is invented.
 * Never put a real secret in this file, in the repository, or in a chat.
 */
import {appendEntry} from '../logic/deviceLog';
import type {DeviceEntry, Item} from '../logic/types';

export interface Member {
  id: string;
  name: string;
  relation: string;
  /** Managed profile: no phone and no password; a caretaker looks after it. */
  caretakerId?: string;
}

export const ME = 'mom'; // the person holding this phone in the practice copy

export const members: Member[] = [
  {id: 'mom', name: 'Mom', relation: 'Mother'},
  {id: 'dad', name: 'Dad', relation: 'Father'},
  {id: 'son', name: 'Rohan', relation: 'Son'},
  {id: 'daughter', name: 'Meera', relation: 'Daughter'},
  {id: 'grandpa', name: 'Grandpa', relation: 'Grandfather', caretakerId: 'son'},
];

export function memberName(id: string): string {
  return members.find(m => m.id === id)?.name ?? 'Someone';
}

export function possessive(id: string): string {
  return id === ME ? 'Your' : `${memberName(id)}'s`;
}

const pin = (label: string, value: string) => ({label, value, kind: 'pin' as const});
const pw = (label: string, value: string) => ({label, value, kind: 'password' as const});
const txt = (label: string, value: string) => ({label, value, kind: 'text' as const});

export const initialItems: Item[] = [
  {id: 'i1', type: 'card', title: 'SBI debit card', ownerId: 'mom', issuer: 'SBI', last4: '2207',
    facts: [['Card', 'Debit, Visa'], ['Starts with', '4591'], ['Ends with', '2207'], ['Expires', '08/2029'], ['Linked account', 'SBI savings']],
    secrets: [pin('ATM PIN', '4921')]},
  {id: 'i2', type: 'upi', title: 'Google Pay UPI', ownerId: 'mom', upiId: 'mom.practice@oksbi',
    facts: [['UPI ID', 'mom.practice@oksbi'], ['App', 'Google Pay'], ['Bank', 'SBI savings']],
    secrets: [pin('UPI PIN', '482916')]},
  {id: 'i3', type: 'card', title: 'HDFC credit card', ownerId: 'dad', issuer: 'HDFC Bank', last4: '4421',
    facts: [['Card', 'Credit, Mastercard'], ['Starts with', '5326'], ['Ends with', '4421'], ['Expires', '11/2027']],
    secrets: [pin('Card PIN', '7350')]},
  {id: 'i4', type: 'upi', title: 'PhonePe UPI', ownerId: 'dad', upiId: 'dad.practice@ybl',
    facts: [['UPI ID', 'dad.practice@ybl'], ['App', 'PhonePe'], ['Bank', 'HDFC savings']],
    secrets: [pin('UPI PIN', '735102')]},
  {id: 'i5', type: 'card', title: 'ICICI debit card', ownerId: 'son', issuer: 'ICICI Bank', last4: '9034',
    facts: [['Card', 'Debit, RuPay'], ['Starts with', '6521'], ['Ends with', '9034']],
    secrets: [pin('ATM PIN', '1968')]},
  {id: 'i6', type: 'login', title: 'SBI net banking', ownerId: 'mom', site: 'onlinesbi.sbi', username: 'mom_practice',
    facts: [['Website', 'onlinesbi.sbi'], ['User ID', 'mom_practice'], ['Second step', 'OTP to Mom’s phone']],
    secrets: [pw('Password', 'Lotus-Kettle-Rain-42'), pw('Transaction password', 'Mango-Bridge-Tiger-17')]},
  {id: 'i7', type: 'login', title: 'IRCTC train tickets', ownerId: 'dad', site: 'irctc.co.in', username: 'dad_practice',
    facts: [['Website', 'irctc.co.in'], ['User ID', 'dad_practice']],
    secrets: [pw('Password', 'Saffron-Pebble-Train-08')]},
  {id: 'i8', type: 'login', title: 'Amazon', ownerId: 'daughter', site: 'amazon.in', username: 'meera.practice@example.com',
    facts: [['Website', 'amazon.in'], ['Email', 'meera.practice@example.com'], ['Saved in', 'Google Password Manager on Meera’s phone']],
    secrets: []},
  {id: 'i9', type: 'login', title: 'Netflix', ownerId: 'son', site: 'netflix.com', username: 'rohan.practice@example.com',
    facts: [['Website', 'netflix.com'], ['Email', 'rohan.practice@example.com']],
    secrets: [pw('Password', 'Violin-Harbour-Kite-55')]},
  {id: 'i10', type: 'bank', title: 'SBI savings account', ownerId: 'mom', issuer: 'SBI', ifsc: 'SBIN0004321', accountNumber: '30012345678',
    nominee: 'Rohan',
    facts: [['Branch', 'Kothrud, Pune'], ['IFSC', 'SBIN0004321'], ['Account ends with', '5678'], ['Holders', 'Mom, Dad (joint)'], ['Nominee', 'Rohan']],
    secrets: [txt('Net banking user ID', 'mom_practice'), pw('Net banking password', 'Lotus-Kettle-Rain-42'), pw('Transaction password', 'Mango-Bridge-Tiger-17'), pin('Mobile banking PIN (MPIN)', '3091')]},
  {id: 'i11', type: 'bank', title: 'HDFC savings account', ownerId: 'dad', issuer: 'HDFC Bank', ifsc: 'HDFC0000123', accountNumber: '50100987654321',
    facts: [['Branch', 'FC Road, Pune'], ['IFSC', 'HDFC0000123'], ['Account ends with', '4321'], ['Holders', 'Dad'], ['Nominee', 'Not added']],
    secrets: [txt('Customer ID', '88776655'), pw('Net banking password', 'Cotton-Meadow-Silver-31')]},
  {id: 'i12', type: 'demat', title: 'Zerodha DEMAT account', ownerId: 'dad', issuer: 'Zerodha', boId: '1208160000123456', nominee: 'Mom',
    facts: [['Broker', 'Zerodha (CDSL)'], ['BO ID', '1208 1600 0012 3456'], ['Linked bank', 'HDFC savings'], ['Nominee', 'Mom']],
    secrets: [txt('Client ID', 'PR1234'), pin('TPIN', '246810')]},
  {id: 'i13', type: 'insurance', title: 'LIC life policy', ownerId: 'dad', issuer: 'LIC', policyNumber: '912345678', nominee: 'Mom', dueSoon: 'Premium due 15 Dec',
    facts: [['Type', 'Life'], ['Policy number', '912345678'], ['Sum assured', '₹10,00,000'], ['Premium', '₹24,500 every year, due 15 Dec'], ['Nominee', 'Mom'], ['Agent', 'Mr Joshi (practice)']],
    secrets: []},
  {id: 'i14', type: 'insurance', title: 'Star Health family policy', ownerId: 'son', issuer: 'Star Health', policyNumber: 'P/111/2026/000123',
    facts: [['Type', 'Health, whole family'], ['Covers', 'Mom, Dad, Rohan, Meera'], ['Sum insured', '₹5,00,000'], ['Renews', '02 Mar 2027'], ['Nominee', 'Not added']],
    secrets: [pw('Insurer website password', 'Feather-Island-Ginger-60')]},
  {id: 'i15', type: 'investment', title: 'Post office fixed deposit', ownerId: 'grandpa', caretakerId: 'son', issuer: 'India Post', accountNumber: '0012345',
    nominee: 'Dad',
    facts: [['Kind', 'Fixed deposit, 5 years'], ['Matures', '10 Jun 2027'], ['Nominee', 'Dad'], ['Looked after by', 'Rohan']],
    secrets: []},
  {id: 'i16', type: 'bank', title: 'Bank of Maharashtra pension account', ownerId: 'grandpa', caretakerId: 'son', issuer: 'Bank of Maharashtra', ifsc: 'MAHB0000456', accountNumber: '60111222333',
    facts: [['Branch', 'Deccan, Pune'], ['Holders', 'Grandpa (single holder)'], ['Nominee', 'Not added'], ['Looked after by', 'Rohan']],
    secrets: [pin('ATM PIN', '5813')]},
  {id: 'i17', type: 'loan', title: 'HDFC home loan', ownerId: 'dad', issuer: 'HDFC Bank', accountNumber: 'HL123456',
    facts: [['Outstanding (typed in)', '₹18,40,000'], ['EMI date', '5th of every month'], ['Co-borrower', 'Mom']],
    secrets: []},
  {id: 'i18', type: 'document', title: 'Flat sale deed', ownerId: 'dad', docType: 'Property papers', holder: 'dad',
    facts: [['Where the original is', 'SBI locker, Kothrud branch, locker 214'], ['Locker key', 'Steel cupboard, top shelf']],
    secrets: []},
  {id: 'i19', type: 'investment', title: 'PPF account', ownerId: 'mom', issuer: 'SBI', accountNumber: '3344556677', nominee: 'Meera',
    facts: [['Kind', 'PPF'], ['Matures', '01 Apr 2031'], ['Nominee', 'Meera']],
    secrets: [txt('Account number', '33445 56677')]},
];

export interface Device {
  id: string;
  name: string;
  memberId: string;
  kind: 'Android phone' | 'iPhone' | 'Laptop' | 'iPad';
  lastUsed: string;
}

export const initialDevices: Device[] = [
  {id: 'pixel', name: "Dad's Pixel", memberId: 'dad', kind: 'Android phone', lastUsed: 'Today'},
  {id: 'iphone', name: "Mom's iPhone", memberId: 'mom', kind: 'iPhone', lastUsed: 'Now'},
  {id: 'rohan-oneplus', name: "Rohan's OnePlus", memberId: 'son', kind: 'Android phone', lastUsed: 'Yesterday'},
  {id: 'meera-iphone', name: "Meera's iPhone", memberId: 'daughter', kind: 'iPhone', lastUsed: '3 days ago'},
  {id: 'laptop', name: 'Family laptop', memberId: 'dad', kind: 'Laptop', lastUsed: 'Last week'},
];

export function initialDeviceLog(): DeviceEntry[] {
  let log: DeviceEntry[] = [];
  log = appendEntry(log, {deviceId: 'pixel', deviceName: "Dad's Pixel", memberId: 'dad', action: 'add', approvedBy: null, checkedInPerson: true, when: '1 Dec'});
  log = appendEntry(log, {deviceId: 'iphone', deviceName: "Mom's iPhone", memberId: 'mom', action: 'add', approvedBy: 'pixel', checkedInPerson: true, when: '1 Dec'});
  log = appendEntry(log, {deviceId: 'rohan-oneplus', deviceName: "Rohan's OnePlus", memberId: 'son', action: 'add', approvedBy: 'pixel', checkedInPerson: true, when: '2 Dec'});
  log = appendEntry(log, {deviceId: 'meera-iphone', deviceName: "Meera's iPhone", memberId: 'daughter', action: 'add', approvedBy: 'iphone', checkedInPerson: true, when: '3 Dec'});
  log = appendEntry(log, {deviceId: 'laptop', deviceName: 'Family laptop', memberId: 'dad', action: 'add', approvedBy: 'pixel', checkedInPerson: true, when: '4 Dec'});
  return log;
}

export const BANKS = ['SBI', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank', 'Bank of Maharashtra', 'Bank of Baroda', 'Canara Bank', 'Punjab National Bank', 'Union Bank of India', 'India Post', 'Other'];
