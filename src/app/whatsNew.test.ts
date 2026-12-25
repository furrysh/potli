import {afterEach, describe, expect, test} from 'vitest';
import {latestNews, markNewsSeen, NEWS, NEWS_MAX, seenNews, unseenNews, type NewsLine} from './whatsNew';

const news: NewsLine[] = [1, 2, 3, 4, 5].map(id => ({id, text: `line ${id}`}));

describe("What's new", () => {
  afterEach(() => localStorage.clear());

  test('a fresh install shows nothing', () => {
    expect(unseenNews(null, false, news)).toEqual([]);
  });

  test('the first update after this feature shows the newest lines', () => {
    expect(unseenNews(null, true, news).map(n => n.id)).toEqual([5, 4, 3]);
  });

  test('later only lines not shown before, newest first, at most three', () => {
    expect(unseenNews(3, true, news).map(n => n.id)).toEqual([5, 4]);
    expect(unseenNews(5, true, news)).toEqual([]);
    expect(unseenNews(0, false, news)).toHaveLength(NEWS_MAX);
  });

  test('remembers what this phone has shown', () => {
    expect(seenNews()).toBeNull();
    markNewsSeen(4);
    expect(seenNews()).toBe(4);
    markNewsSeen();
    expect(seenNews()).toBe(latestNews());
  });

  test('every line has its own number', () => {
    expect(new Set(NEWS.map(n => n.id)).size).toBe(NEWS.length);
    expect(NEWS.every(n => n.text.trim())).toBe(true);
  });
});
