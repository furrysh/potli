/**
 * Who may change or delete an entry (Kshitij, 7 Dec): only its owner, or the caretaker
 * of a member without a phone. Everyone can still see everything.
 * In the real app other phones will also refuse a delete that was not signed
 * by the owner's (or caretaker's) device, so this is not just a hidden button.
 */
export function canDelete(item: {ownerId: string; caretakerId?: string}, me: string): boolean {
  return item.ownerId === me || item.caretakerId === me;
}

/** Changing details follows the same rule as deleting (Kshitij, 7 Dec). */
export const canChange = canDelete;
