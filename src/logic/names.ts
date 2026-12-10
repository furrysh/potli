import type {Member} from './types';

const clean = (s: string) => s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

/** Letters to change, add or drop to turn one word into the other (Levenshtein). */
export function editDistance(a: string, b: string): number {
  const prev = Array.from({length: b.length + 1}, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const up = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = up;
    }
  }
  return prev[b.length];
}

/** The person with exactly this name (any case and spacing), including someone who left. Someone still in the family comes first. */
export function sameName(name: string, all: Member[]): Member | null {
  const n = clean(name);
  if (!n) return null;
  const hits = all.filter(m => clean(m.name) === n);
  return hits.find(m => !m.leftAt) ?? hits[0] ?? null;
}

/**
 * Someone whose name is a likely typo of this one (Kshitij, 10 Dec: "Rashmii"
 * became a second person). One slip in a name of 5-6 letters, two in a longer one (not in very short names: Dad and Dadi are two people), or
 * the same first name ("Rashmi" and "Rashmi Sharma").
 */
export function nearName(name: string, all: Member[]): Member | null {
  const n = clean(name);
  if (!n || sameName(name, all)) return null;
  let best: {m: Member; d: number} | null = null;
  for (const m of all) {
    const o = clean(m.name);
    if (!o) continue;
    const d = editDistance(n, o);
    const short = Math.min(n.length, o.length);
    const allowed = short <= 4 ? 0 : short <= 6 ? 1 : 2;
    const sameFirst = n.split(' ')[0] === o.split(' ')[0] && n.split(' ')[0].length >= 3;
    if ((d <= allowed || sameFirst) && (!best || d < best.d || (d === best.d && best.m.leftAt && !m.leftAt))) best = {m, d};
  }
  return best?.m ?? null;
}
