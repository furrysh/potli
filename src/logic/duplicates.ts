import {normaliseNumber, normaliseSite, normaliseText} from './normalise';
import type {DraftRecord, Item} from './types';

/**
 * The one identity per record type (plan: "What gets stored"). Returns null
 * while an identity field is still empty. In the real app this cleaned key is
 * turned into a blind index with a separate key derived from the family key
 * (review F11); the mock-up compares the cleaned keys directly.
 */
export function identityKey(d: DraftRecord): string | null {
  const t = (v?: string) => (v && v.trim() ? normaliseText(v) : null);
  const n = (v?: string) => (v && v.trim() ? normaliseNumber(v) : null);
  const join = (...parts: Array<string | null>) =>
    parts.every(p => p !== null) ? `${d.type}|${parts.join('|')}` : null;
  switch (d.type) {
    case 'card':
      return join(t(d.issuer), n(d.last4));
    case 'upi':
      // Older entries kept the UPI ID; new ones: the same app and bank for the same person.
      if (d.upiId?.trim()) return join(t(d.upiId));
      return join(t(d.upiApp), t(d.issuer), t(d.holder));
    case 'login':
      return join(d.site?.trim() ? normaliseSite(d.site) : null, t(d.username));
    case 'bank':
      return join(n(d.ifsc), n(d.accountNumber));
    case 'demat':
      return join(n(d.boId));
    case 'insurance':
    case 'investment':
    case 'loan':
      return join(t(d.issuer), n(d.accountNumber ?? d.policyNumber));
    case 'document':
      return join(t(d.docType), t(d.holder));
  }
}

/** Finds an existing record (bin included) with the same identity. */
export function findDuplicate(draft: DraftRecord, existing: Item[]): Item | null {
  const key = identityKey(draft);
  if (!key) return null;
  return existing.find(i => identityKey(i) === key) ?? null;
}
