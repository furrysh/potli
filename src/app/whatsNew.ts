import {phrase} from '../i18n/phrase';

/**
 * "What's new" after an update (Potli plan, later ideas): one short sheet in plain
 * words when a new version has arrived by itself. Each change a family would notice
 * adds one line here, with the next number, in the pull request that makes it.
 * A release's name is set only when it is published, so lines are counted by
 * number, not by version: each phone remembers the highest number it has shown.
 */
export interface NewsLine {
  id: number;
  text: string;
}

export const NEWS: NewsLine[] = [
  {id: 1, text: phrase('After each update, Potli now tells you here what changed.')},
];

/** The most lines shown at once, newest first, so the sheet stays short. */
export const NEWS_MAX = 3;

const SEEN_KEY = 'potli-news-seen';

/**
 * What to show this time. A phone that has never shown any lines: after an update
 * it shows them all (they are all new to it); on a fresh install it shows none.
 */
export function unseenNews(seen: number | null, wasUpdated: boolean, news: NewsLine[] = NEWS): NewsLine[] {
  if (seen === null && !wasUpdated) return [];
  return news
    .filter(n => n.id > (seen ?? 0))
    .sort((a, b) => b.id - a.id)
    .slice(0, NEWS_MAX);
}

export function latestNews(news: NewsLine[] = NEWS): number {
  return news.reduce((m, n) => Math.max(m, n.id), 0);
}

/** The highest line number this phone has shown (kept on the phone; it says nothing about the family). */
export function seenNews(): number | null {
  try {
    const v = localStorage.getItem(SEEN_KEY);
    return v === null || !/^\d+$/.test(v) ? null : Number(v);
  } catch {
    return null;
  }
}

export function markNewsSeen(id = latestNews()): void {
  try {
    localStorage.setItem(SEEN_KEY, String(id));
  } catch {
    // Storage refused: the sheet may show once more, which does no harm.
  }
}
