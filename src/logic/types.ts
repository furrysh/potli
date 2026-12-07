export type ItemType =
  | 'card'
  | 'upi'
  | 'login'
  | 'bank'
  | 'demat'
  | 'insurance'
  | 'investment'
  | 'loan'
  | 'document';

/** What the add flow knows so far. Only identity fields matter for the duplicate check. */
export interface DraftRecord {
  type: ItemType;
  issuer?: string; // bank, insurer, broker, lender, institution
  last4?: string;
  ifsc?: string;
  accountNumber?: string;
  upiId?: string;
  site?: string;
  username?: string;
  boId?: string;
  policyNumber?: string;
  docType?: string;
  holder?: string;
}

export interface Item extends DraftRecord {
  id: string;
  title: string; // "SBI debit card"
  ownerId: string;
  caretakerId?: string;
  /** Family-visible facts, label → value. */
  facts: Array<[string, string]>;
  /** Hidden until tapped. kind 'pin' is shown, never copied (F8). */
  secrets: Array<{label: string; value: string; kind: 'pin' | 'password' | 'text'}>;
  nominee?: string;
  dueSoon?: string;
  inBin?: boolean;
}

export interface DeviceEntry {
  index: number;
  deviceId: string;
  deviceName: string;
  memberId: string;
  action: 'add' | 'remove';
  /** deviceId of the existing device that signed this entry; null only for the founder. */
  approvedBy: string | null;
  checkedInPerson: boolean;
  prevHash: string;
  hash: string;
  when: string;
}
