/** Locks after `idleMs` without use, and at once when the app is hidden (plan + review F13). */
export function createAutoLock(opts: {idleMs: number; onLock: () => void}) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      opts.onLock();
    }, opts.idleMs);
  };
  arm();
  return {
    touch: arm,
    hidden() {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      opts.onLock();
    },
    dispose() {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    },
  };
}
