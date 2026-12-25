export type ItemType =
  | 'card'
  | 'upi'
  | 'login'
  | 'bank'
  | 'demat'
  | 'insurance'
  | 'investment'
  | 'loan'
  | 'document'
  /** One person's "If something happens to me" note (logic/note.ts): plain words, no secrets. */
  | 'note';

/** What the add flow knows so far. Only identity fields matter for the duplicate check. */
export interface DraftRecord {
  type: ItemType;
  issuer?: string; // bank, insurer, broker, lender, institution
  last4?: string;
  ifsc?: string;
  accountNumber?: string;
  /** Older UPI entries; new ones are found by app, bank and whose they are. */
  upiId?: string;
  upiApp?: string;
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
  /** When the entry went into the Bin (ISO). Bin entries are emptied BIN_DAYS after it (logic/bin.ts). */
  binnedAt?: string;
  /**
   * Emptied from the Bin for good: only the id, type and owner are left, so every
   * family phone and the Google Drive copy drop the details. Never shown.
   */
  gone?: boolean;
  /** Scanned papers and PDFs kept with this entry (locked separately, see src/docs). */
  docs?: DocRef[];
}

/**
 * A document's pages are locked with their own key, which lives only here, inside
 * the locked and signed entry. The pages sit in one of the family's document files.
 */
export interface DocRef {
  id: string;
  name: string;
  pages: number;
  bytes: number;
  /** base64url XChaCha20 key for this document's pages. */
  key: string;
  addedAt: string;
  /** A small JPEG of the first page for the list (docs/pages.ts thumbnail); older documents have none. */
  thumb?: string;
}

export interface DeviceEntry {
  index: number;
  deviceId: string;
  deviceName: string;
  memberId: string;
  action: 'add' | 'remove';
  /** The device's public keys (base64url): Ed25519 for signing, X25519 for receiving the family key. */
  signPublicKey: string;
  boxPublicKey: string;
  /** deviceId of the existing device that signed this entry; null only for the family's first device. */
  approvedBy: string | null;
  checkedInPerson: boolean;
  prevHash: string;
  /** BLAKE2b of every field above (review F4: hash-chained). */
  hash: string;
  /** Ed25519 signature over `hash` by the approving device (the first device signs itself). */
  sig: string;
  /** ISO date and time. */
  when: string;
}

/** The family's own name and photo, shown on Home and when adding a phone. */
export interface FamilyProfile {
  name: string;
  /** A small JPEG as a data: URL (about 320 px square), or none. */
  photo?: string;
  /**
   * The family's home language (a code such as 'hi'), shown beside English on every family
   * phone. 'en' means English only. None for families made before 0.3.9 until one is chosen.
   */
  language?: string;
}

/** Keeps only a sane name and a small JPEG/WebP data URL, whatever arrived. */
export function cleanProfile(p: unknown): FamilyProfile | null {
  if (!p || typeof p !== 'object') return null;
  const o = p as Record<string, unknown>;
  const name = typeof o.name === 'string' ? o.name.trim().slice(0, 40) : '';
  const photo = typeof o.photo === 'string' && /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(o.photo) && o.photo.length <= 200_000 ? o.photo : undefined;
  // A short language code only; the screens use it only if Potli speaks that language.
  const language = typeof o.language === 'string' && /^[a-z]{2,3}$/.test(o.language) ? o.language : undefined;
  return name || photo || language ? {name, ...(photo ? {photo} : {}), ...(language ? {language} : {})} : null;
}

export interface Member {
  id: string;
  name: string;
  relation: string;
  /** Managed profile: no phone and no password; a caretaker looks after it. */
  caretakerId?: string;
  /**
   * Taken off the family list (all their phones removed). Kept so their entries
   * still show their name; the same name joining again brings them back.
   */
  leftAt?: string;
}
