import {useEffect, useRef, useState} from 'react';
import {useLook} from './look';

/**
 * Printing a screen as paper (large-print list, recovery sheet, the recovered family
 * list): while printing, the screen leaves off Back, the look switch and Lock, and
 * uses dark ink on white even when the phone uses the dark look (UI audit, 14 Dec).
 * `onPrinted` runs once the print dialog closes.
 */
export function usePaper(onPrinted?: () => void): {isPaper: boolean; print(): void} {
  const look = useLook();
  const [paper, setPaper] = useState<{mode: typeof look.mode} | null>(null);
  const latest = useRef({setMode: look.setMode, onPrinted});
  useEffect(() => {
    latest.current = {setMode: look.setMode, onPrinted};
  });
  useEffect(() => {
    if (!paper) return;
    const done = () => {
      latest.current.setMode(paper.mode);
      setPaper(null);
      latest.current.onPrinted?.();
    };
    window.addEventListener('afterprint', done, {once: true});
    const frame = requestAnimationFrame(() => window.print());
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('afterprint', done);
    };
  }, [paper]);
  return {
    isPaper: !!paper,
    print: () => {
      setPaper({mode: look.mode});
      if (look.isDark) look.setMode('light');
    },
  };
}
