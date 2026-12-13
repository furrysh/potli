/**
 * Joining on an iPhone (plan item 1). Google's file picker used to open as a window
 * inside Potli's Google page. Safari's "Prevent Cross-Site Tracking" (on by default)
 * keeps Google's sign-in away from such windows, so older members got stuck there.
 *
 * Google can also show the file choice on its own full page, straight after sign-in
 * ("trigger_onepick"). Nothing is shown inside Potli, so Safari has nothing to block.
 * Google then sends the picked file ids back with the sign-in answer.
 */

/** Extra sign-in settings that make Google show the Potli files on its own page. */
export function fullPagePick(files: string[]): Record<string, string> {
  return {
    prompt: 'consent',
    trigger_onepick: 'true',
    allow_multiple: 'true',
    file_ids: files.join(','),
  };
}

/** Google's answer can come after # (the pass) or after ? (some page versions): read both, # first. */
export function googleAnswer(hash: string, search: string): URLSearchParams {
  const q = new URLSearchParams(search.replace(/^\?/, ''));
  for (const [k, v] of new URLSearchParams(hash.replace(/^#/, ''))) q.set(k, v);
  return q;
}

const ID = /^[A-Za-z0-9_-]{10,100}$/;

/** The picked files Google sent back, keeping only the Potli files that were asked for. */
export function pickedFiles(q: URLSearchParams, wanted: string[]): string[] {
  const got = (q.get('picked_file_ids') ?? '')
    .split(/[,\s]+/)
    .filter(id => ID.test(id) && wanted.includes(id));
  return [...new Set(got)];
}
