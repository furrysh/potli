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
  before: {ownerId: string; caretakerId?: string} | undefined,
  after: {ownerId: string; caretakerId?: string},
  authorMember: string,
): boolean {
  return before ? canChange(before, authorMember) : canChange(after, authorMember);
}
