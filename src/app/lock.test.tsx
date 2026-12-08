import {act, cleanup, render, screen} from '@testing-library/react';
import {useState} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {IDLE_LOCK_MS, LockProvider, useLock} from './lock';

function Probe({unlock}: {unlock(): void}) {
  const {isLocked} = useLock();
  return isLocked ? <button onClick={unlock}>locked</button> : <p>open</p>;
}

function Harness() {
  const [isLocked, setLocked] = useState(true);
  return (
    <LockProvider isLocked={isLocked} onLock={() => setLocked(true)}>
      <Probe unlock={() => setLocked(false)} />
    </LockProvider>
  );
}

describe('LockProvider', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('starts locked (every reload is locked)', () => {
    render(<Harness />);
    expect(screen.getByText('locked')).toBeTruthy();
  });

  it('locks a minute after the app is hidden, dropping what was on screen', () => {
    render(<Harness />);
    act(() => screen.getByText('locked').click());
    expect(screen.getByText('open')).toBeTruthy();
    Object.defineProperty(document, 'visibilityState', {value: 'hidden', configurable: true});
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByText('open')).toBeTruthy(); // a quick look at another app keeps the place
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByText('locked')).toBeTruthy();
    Object.defineProperty(document, 'visibilityState', {value: 'visible', configurable: true});
  });

  it('locks after a while without use', () => {
    render(<Harness />);
    act(() => screen.getByText('locked').click());
    act(() => vi.advanceTimersByTime(IDLE_LOCK_MS));
    expect(screen.getByText('locked')).toBeTruthy();
  });
});
