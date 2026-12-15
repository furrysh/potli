import {describe, expect, it} from 'vitest';
import {LINK_BEHIND_WARN_MS, LINK_CHECK_EVERY_MS, linkCheckDue, linkHealthFor, nextLinkCheck} from './linkHealth';

const DAY = 24 * 60 * 60_000;

describe('recovery link check', () => {
  it('looks every few days, and at once for a new sheet', () => {
    const c = nextLinkCheck(null, 'F', 'm1', 'm1', 1000);
    expect(linkCheckDue(null, 'F', 1000)).toBe(true);
    expect(linkCheckDue(c, 'F', 1000 + DAY)).toBe(false);
    expect(linkCheckDue(c, 'F', 1000 + LINK_CHECK_EVERY_MS)).toBe(true);
    expect(linkCheckDue(c, 'G', 1000 + DAY)).toBe(true);
  });

  it('says gone at once when Google no longer has the file', () => {
    expect(nextLinkCheck(null, 'F', null, 'm1', 5).state).toBe('gone');
  });

  it('waits two weeks before calling a copy behind', () => {
    let c = nextLinkCheck(null, 'F', 'old', 'new', 0);
    expect(c).toEqual({file: 'F', at: 0, state: 'ok', behindSince: 0});
    c = nextLinkCheck(c, 'F', 'old', 'new', 10 * DAY);
    expect(c.state).toBe('ok');
    c = nextLinkCheck(c, 'F', 'old', 'newer', LINK_BEHIND_WARN_MS);
    expect(c.state).toBe('behind');
    // Once it catches up, all is well again, and a later lag starts counting afresh.
    c = nextLinkCheck(c, 'F', 'newer', 'newer', LINK_BEHIND_WARN_MS + DAY);
    expect(c).toEqual({file: 'F', at: LINK_BEHIND_WARN_MS + DAY, state: 'ok'});
    expect(nextLinkCheck(c, 'F', 'newer', 'newest', LINK_BEHIND_WARN_MS + 2 * DAY).state).toBe('ok');
  });

  it('counts a copy with no mark yet as behind, not gone', () => {
    expect(nextLinkCheck(null, 'F', '', 'm1', 0)).toMatchObject({state: 'ok', behindSince: 0});
  });

  it('starts afresh for a new sheet', () => {
    const old = nextLinkCheck(nextLinkCheck(null, 'F', 'a', 'b', 0), 'F', 'a', 'b', LINK_BEHIND_WARN_MS);
    expect(old.state).toBe('behind');
    expect(nextLinkCheck(old, 'G', 'a', 'b', LINK_BEHIND_WARN_MS + DAY).state).toBe('ok');
  });

  it('shows only what was found about the newest sheet', () => {
    const gone = nextLinkCheck(null, 'F', null, 'm', 0);
    expect(linkHealthFor(gone, 'F')).toBe('gone');
    expect(linkHealthFor(gone, 'G')).toBe('ok');
    expect(linkHealthFor(gone, undefined)).toBe('ok');
    expect(linkHealthFor(null, 'F')).toBe('ok');
  });
});
