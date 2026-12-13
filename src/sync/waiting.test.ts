// @vitest-environment node
import {beforeAll, describe, expect, it} from 'vitest';
import {cryptoReady} from '../crypto/sodium';
import type {Envelope} from '../vault/records';
import {syncedIndex, waitingCount} from './waiting';

beforeAll(cryptoReady);

const env = (id: string, version: number): Envelope => ({kind: 'item', id, version, author: 'phone1', blind: null, at: '2026-12-13T10:00:00Z', box: {n: 'n', c: `c${version}`}, sig: 's'});

describe('changes waiting to go to the family copy', () => {
  it('counts entries added or changed since the last good update', () => {
    const synced = syncedIndex([env('a', 1), env('b', 1)]);
    expect(waitingCount([env('a', 1), env('b', 1)], synced)).toBe(0);
    expect(waitingCount([env('a', 2), env('b', 1), env('c', 1)], synced)).toBe(2);
  });
  it('counts nothing before the first update on this version', () => {
    expect(waitingCount([env('a', 1)], null)).toBe(0);
  });
});
