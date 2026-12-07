import {act, cleanup, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {IDLE_LOCK_MS, LockProvider, useLock} from './lock';

function Probe() {
  const {isLocked, unlock} = useLock();
  return isLocked ? <button onClick={unlock}>locked</button> : <p>open</p>;
}

describe('LockProvider', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('starts locked (every reload is locked)', () => {
    render(<LockProvider><Probe /></LockProvider>);
    expect(screen.getByText('locked')).toBeTruthy();
  });

  it('locks when the app is hidden, dropping what was on screen', () => {
    render(<LockProvider><Probe /></LockProvider>);
    act(() => screen.getByText('locked').click());
    expect(screen.getByText('open')).toBeTruthy();
    Object.defineProperty(document, 'visibilityState', {value: 'hidden', configurable: true});
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByText('locked')).toBeTruthy();
    Object.defineProperty(document, 'visibilityState', {value: 'visible', configurable: true});
  });

  it('locks after a minute without use', () => {
    render(<LockProvider><Probe /></LockProvider>);
    act(() => screen.getByText('locked').click());
    act(() => vi.advanceTimersByTime(IDLE_LOCK_MS));
    expect(screen.getByText('locked')).toBeTruthy();
  });
});
