/**
 * Marks English words kept in a table outside a screen (a list of messages, the
 * scanner's directions), so the language check finds them. The words stay in
 * English where they are kept; the screen shows them with `t()`.
 */
export function phrase<T extends string>(english: T): T {
  return english;
}
