/** Cleaning before comparing (plan: "Zero-duplicates design", step 1). */

const SITE_ALIASES: Record<string, string> = {
  'netbanking.hdfcbank.com': 'hdfcbank.com',
  'onlinesbi.sbi': 'sbi.co.in',
  'onlinesbi.com': 'sbi.co.in',
  'retail.onlinesbi.sbi': 'sbi.co.in',
  'kite.zerodha.com': 'zerodha.com',
};

export function normaliseSite(input: string): string {
  let s = input.trim().toLowerCase();
  s = s.replace(/^[a-z]+:\/\//, '');
  s = s.split(/[/?#]/)[0];
  s = s.replace(/:\d+$/, '');
  if (SITE_ALIASES[s]) return SITE_ALIASES[s];
  s = s.replace(/^(www\d?|m)\./, '');
  return SITE_ALIASES[s] ?? s;
}

export function normaliseNumber(input: string): string {
  const s = input.replace(/[\s-]/g, '').toUpperCase().replace(/^0+/, '');
  return s === '' && /0/.test(input) ? '0' : s;
}

export function normaliseText(input: string): string {
  return input.trim().toLowerCase().replace(/\s+/g, ' ');
}
