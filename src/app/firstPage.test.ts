import {expect, test} from 'vitest';

// Every source file, read as text, to follow what the first page loads straight away.
const sources = import.meta.glob(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}'], {query: '?raw', import: 'default', eager: true}) as Record<string, string>;

/** The files main.tsx loads at once, following plain imports (not `import type`, not `import()`). */
function loadedAtOnce(): Set<string> {
  const files = new Set(Object.keys(sources));
  const find = (from: string, spec: string): string | null => {
    if (!spec.startsWith('.')) return null;
    const parts = from.split('/').slice(0, -1);
    for (const p of spec.split('/')) {
      if (p === '..') parts.pop();
      else if (p !== '.') parts.push(p);
    }
    const base = parts.join('/');
    return ['.ts', '.tsx', '/index.ts', '/index.tsx'].map(e => base + e).find(f => files.has(f)) ?? null;
  };
  const start = '../main.tsx';
  const seen = new Set([start]);
  const queue = [start];
  const plain = /^\s*import\s+(?!type\b)[^'"]*?from\s+['"]([^'"]+)['"]|^\s*import\s+['"]([^'"]+)['"]/gm;
  while (queue.length) {
    const f = queue.shift()!;
    for (const m of sources[f].matchAll(plain)) {
      const next = find(f, m[1] ?? m[2]);
      if (next && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

// Google Safe Browsing flagged potli.furrysh.com as deceptive (Dec 2026). The first page a
// new visitor or Google's checker opens should not carry the names of every PIN and
// password an entry can hold: those come only once Potli is unlocked, or with a language.
test('the first page does not load the entry forms or the language files', () => {
  const first = loadedAtOnce();
  expect(first.has('../screens/Setup.tsx')).toBe(true);
  for (const f of ['../screens/add/forms.ts', '../data/examples.ts', '../components/itemMeta.tsx', '../screens/Recover.tsx', '../i18n/hi.ts', '../i18n/bn.ts']) {
    expect(first.has(f), f).toBe(false);
  }
});
