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
    case 'upi': {
      // Same app, same bank, same person (older entries also had a UPI ID; it is not needed).
      const u = upiParts(d);
      return join(u.app, u.bank, u.holder);
    }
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
    case 'note':
      // One note per person, found by its owner (logic/note.ts); no duplicate check.
      return null;
  }
}

type Known = DraftRecord & {ownerId?: string; title?: string; facts?: Array<[string, string]>};

/** A UPI entry's app, bank and person, from today's fields or from an older entry's saved facts. */
function upiParts(d: Known): {app: string | null; bank: string | null; holder: string | null} {
  const fact = (...labels: string[]) => d.facts?.find(f => labels.includes(f[0]))?.[1];
  const t = (v?: string) => (v && v.trim() ? normaliseText(v) : null);
  return {
    app: t(d.upiApp ?? fact('App', 'Which app') ?? d.title?.replace(/\s*UPI\b.*$/i, '')),
    bank: t(d.issuer ?? fact('Bank', 'Linked bank')),
    holder: t(d.holder ?? d.ownerId),
  };
}

/** Are these the same thing? Same identity; for UPI, an unknown bank on an older entry still matches. */
export function isSame(a: Known, b: Known): boolean {
  if (a.type !== b.type) return false;
  if (a.type === 'upi') {
    const x = upiParts(a);
    const y = upiParts(b);
    if (a.upiId?.trim() && b.upiId?.trim() && normaliseText(a.upiId) === normaliseText(b.upiId)) return true;
    return !!x.app && x.app === y.app && !!x.holder && x.holder === y.holder && (!x.bank || !y.bank || x.bank === y.bank);
  }
  const key = identityKey(a);
  return !!key && key === identityKey(b);
}

/** Finds an existing record (bin included) with the same identity. */
export function findDuplicate(draft: Known, existing: Item[]): Item | null {
  if (draft.type === 'upi' ? !upiParts(draft).app && !draft.upiId?.trim() : !identityKey(draft)) return null;
  return existing.find(i => isSame(draft, i)) ?? null;
}

/** Things saved more than once (outside the Bin), so the family can delete the extra copy. */
export function duplicateGroups(items: Item[]): Item[][] {
  const live = items.filter(i => !i.inBin);
  const groups: Item[][] = [];
  const used = new Set<string>();
  for (const a of live) {
    if (used.has(a.id)) continue;
    const same = live.filter(b => b.id !== a.id && !used.has(b.id) && isSame(a, b));
    if (!same.length) continue;
    for (const x of [a, ...same]) used.add(x.id);
    groups.push([a, ...same]);
  }
  return groups;
}

/**
 * Anyone in the family may move an entry to the bin when its owner saved the same
 * thing twice and the other copy stays out (Kshitij, 10 Dec). The vault applies
 * the same rule to every signed change (permissions.changeAllowed, hasTwin).
 */
export function hasTwin(item: Item, items: Item[]): boolean {
  return !item.inBin && items.some(i => i.id !== item.id && !i.inBin && i.ownerId === item.ownerId && isSame(i, item));
}
