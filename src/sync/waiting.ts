import {envelopeHash, type Envelope} from '../vault/records';

/**
 * Changes made on this phone that are not yet in the family copy (plan item 2).
 * After every good update the phone remembers each entry's fingerprint as it was
 * then. An entry added, changed or deleted since then is still waiting.
 */
export type SyncedIndex = Record<string, string>;

export function syncedIndex(mine: Envelope[]): SyncedIndex {
  const index: SyncedIndex = {};
  for (const env of mine) index[env.id] = envelopeHash(env);
  return index;
}

/** How many entries changed here since the last good update. Unknown (never updated on this version) counts as none. */
export function waitingCount(mine: Envelope[], synced: SyncedIndex | null): number {
  if (!synced) return 0;
  let n = 0;
  for (const env of mine) if (synced[env.id] !== envelopeHash(env)) n++;
  return n;
}
