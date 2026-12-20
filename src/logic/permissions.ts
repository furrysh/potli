/**
 * Who may change or delete an entry (Kshitij, 7 Dec): only its owner, or the caretaker
 * of a member without a phone. Everyone can still see everything.
 */
export function canDelete(item: {ownerId: string; caretakerId?: string}, me: string): boolean {
  return item.ownerId === me || item.caretakerId === me;
}

/** Changing details follows the same rule as deleting (Kshitij, 7 Dec). */
export const canChange = canDelete;

/**
 * The rule every phone applies to every signed change it receives, so it is
 * not just a hidden button: a new entry must be made by its owner or
 * caretaker; a change (including moving to the bin or handing the entry to
 * someone else) must be made by the owner or caretaker of the version before.
 */
export function changeAllowed(
  before: {ownerId: string; caretakerId?: string; inBin?: boolean} | undefined,
  after: {ownerId: string; caretakerId?: string; inBin?: boolean},
  authorMember: string,
  hasTwin = false,
): boolean {
  if (before ? canChange(before, authorMember) : canChange(after, authorMember)) return true;
  // An entry saved twice (Kshitij, 10 Dec: his mother's UPI twice, her phone since erased):
  // any family member may move the extra copy to the bin, and only that, while the
  // other copy stays. `hasTwin` says an identical entry of the same owner is still out.
  return !!before && hasTwin && !before.inBin && after.inBin === true && sameButBin(before, after);
}

/** The two versions differ only in being in the bin (and when it went there). */
function sameButBin(a: object, b: object): boolean {
  const plain = (o: object) => JSON.stringify(Object.entries({...o, inBin: undefined, binnedAt: undefined}).filter(e => e[1] !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)));
  return plain(a) === plain(b);
}
