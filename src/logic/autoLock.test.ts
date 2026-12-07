import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {createAutoLock} from './autoLock';

describe('createAutoLock', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('locks after one minute without use', () => {
    const onLock = vi.fn();
    createAutoLock({idleMs: 60_000, onLock});
    vi.advanceTimersByTime(59_999);
    expect(onLock).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onLock).toHaveBeenCalledTimes(1);
  });
  it('use resets the timer', () => {
    const onLock = vi.fn();
    const a = createAutoLock({idleMs: 60_000, onLock});
    vi.advanceTimersByTime(50_000);
    a.touch();
    vi.advanceTimersByTime(50_000);
    expect(onLock).not.toHaveBeenCalled();
  });
  it('locks at once when the app is hidden', () => {
    const onLock = vi.fn();
    const a = createAutoLock({idleMs: 60_000, onLock});
    a.hidden();
    expect(onLock).toHaveBeenCalledTimes(1);
  });
  it('dispose stops the timer', () => {
    const onLock = vi.fn();
    const a = createAutoLock({idleMs: 60_000, onLock});
    a.dispose();
    vi.advanceTimersByTime(120_000);
    expect(onLock).not.toHaveBeenCalled();
  });
});
