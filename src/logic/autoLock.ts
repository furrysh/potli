/**
 * Locks after `idleMs` without use (plan + review F13). When the app is hidden
 * (screen off, another app opened) it locks once `graceMs` have passed: a short
 * look at another app or a dark screen keeps the person's place, which older
 * family members need while typing slowly. `graceMs` 0 locks at once.
 * Timers may sleep while the phone is in the background, so the time away is
 * also checked when the app comes back.
 */
export function createAutoLock(opts: {idleMs: number; graceMs?: number | (() => number); onLock: () => void; now?: () => number}) {
  const now = opts.now ?? (() => Date.now());
  const graceOf = () => (typeof opts.graceMs === 'function' ? opts.graceMs() : (opts.graceMs ?? 0));
  let grace = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let hiddenAt: number | null = null;
  let locked = false;
  const stop = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  const lock = () => {
    stop();
    if (locked) return;
    locked = true;
    opts.onLock();
  };
  const arm = (ms: number) => {
    stop();
    timer = setTimeout(lock, ms);
  };
  arm(opts.idleMs);
  return {
    touch() {
      if (hiddenAt === null && !locked) arm(opts.idleMs);
    },
    hidden() {
      if (locked || hiddenAt !== null) return;
      hiddenAt = now();
      grace = graceOf();
      if (grace <= 0) lock();
      else arm(grace);
    },
    visible() {
      if (locked || hiddenAt === null) return;
      const away = now() - hiddenAt;
      hiddenAt = null;
      if (away >= grace) lock();
      else arm(opts.idleMs);
    },
    dispose: stop,
  };
}
