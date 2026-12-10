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
  it('with a grace time, a short switch away keeps it open', () => {
    const onLock = vi.fn();
    let t = 0;
    const a = createAutoLock({idleMs: 60_000, graceMs: 180_000, onLock, now: () => t});
    a.hidden();
    t = 120_000;
    vi.advanceTimersByTime(120_000);
    a.visible();
    expect(onLock).not.toHaveBeenCalled();
    vi.advanceTimersByTime(59_000);
    expect(onLock).not.toHaveBeenCalled();
  });
  it('locks once the grace time has passed, even if timers slept in the background', () => {
    const onLock = vi.fn();
    let t = 0;
    const a = createAutoLock({idleMs: 60_000, graceMs: 180_000, onLock, now: () => t});
    a.hidden();
    t = 200_000; // the phone slept: no timer fired
    a.visible();
    expect(onLock).toHaveBeenCalledTimes(1);
    const b = createAutoLock({idleMs: 60_000, graceMs: 180_000, onLock, now: () => t});
    b.hidden();
    vi.advanceTimersByTime(180_000);
    expect(onLock).toHaveBeenCalledTimes(2);
  });
  it('dispose stops the timer', () => {
    const onLock = vi.fn();
    const a = createAutoLock({idleMs: 60_000, onLock});
    a.dispose();
    vi.advanceTimersByTime(120_000);
    expect(onLock).not.toHaveBeenCalled();
  });
  it('a hold keeps it open without touches, then it locks once the hold ends', () => {
    const onLock = vi.fn();
    let t = 0;
    let until = 20 * 60_000;
    createAutoLock({idleMs: 180_000, onLock, now: () => t, heldUntil: () => until});
    for (let i = 0; i < 19; i++) {
      t += 60_000;
      vi.advanceTimersByTime(60_000);
    }
    expect(onLock).not.toHaveBeenCalled();
    until = 0; // released
    t += 60_000;
    vi.advanceTimersByTime(60_000);
    expect(onLock).toHaveBeenCalledTimes(1);
  });
  it('during a hold, looking away gets the longer grace', () => {
    const onLock = vi.fn();
    let t = 0;
    const a = createAutoLock({idleMs: 180_000, graceMs: 60_000, onLock, now: () => t, heldUntil: () => 3_600_000, heldGraceMs: 600_000});
    a.hidden();
    t = 300_000;
    vi.advanceTimersByTime(300_000);
    a.visible();
    expect(onLock).not.toHaveBeenCalled();
    a.hidden();
    t += 600_000;
    vi.advanceTimersByTime(600_000);
    expect(onLock).toHaveBeenCalledTimes(1);
  });
});
