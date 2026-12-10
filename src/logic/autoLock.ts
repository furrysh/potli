/**
 * Locks after `idleMs` without use (plan + review F13). When the app is hidden
 * (screen off, another app opened) it locks once `graceMs` have passed: a short
 * look at another app or a dark screen keeps the person's place, which older
 * family members need while typing slowly. `graceMs` 0 locks at once.
 * Timers may sleep while the phone is in the background, so the time away is
 * also checked when the app comes back.
 */
export function createAutoLock(opts: {
  idleMs: number;
  graceMs?: number | (() => number);
  onLock: () => void;
  now?: () => number;
  /**
   * While this is in the future, Potli stays open without a touch, and a look
   * away gets `heldGraceMs` instead of the usual grace (a phone showing the
   * add-a-phone code waits while someone else signs in to Google).
   */
  heldUntil?: () => number;
  heldGraceMs?: number;
}) {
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
  const heldLeft = () => (opts.heldUntil ? opts.heldUntil() - now() : 0);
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
  // When the idle time is up during a hold, it waits for the hold to end, then locks.
  const onIdle = () => {
    const held = heldLeft();
    if (held > 0) timer = setTimeout(onIdle, Math.min(held, 60_000));
    else lock();
  };
  const armIdle = () => {
    stop();
    timer = setTimeout(onIdle, opts.idleMs);
  };
  armIdle();
  return {
    touch() {
      if (hiddenAt === null && !locked) armIdle();
    },
    hidden() {
      if (locked || hiddenAt !== null) return;
      hiddenAt = now();
      grace = heldLeft() > 0 ? Math.max(graceOf(), opts.heldGraceMs ?? 0) : graceOf();
      if (grace <= 0) lock();
      else arm(grace);
    },
    visible() {
      if (locked || hiddenAt === null) return;
      const away = now() - hiddenAt;
      hiddenAt = null;
      if (away >= grace) lock();
      else armIdle();
    },
    dispose: stop,
  };
}
