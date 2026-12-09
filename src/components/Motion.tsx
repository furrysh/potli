import {useLayoutEffect, useRef, type ReactNode} from 'react';
import {createAnimator} from '@astryxdesign/core';
import {VStack} from '@astryxdesign/core/VStack';
import type {NavDirection} from '../app/nav';

/** How far a screen travels as it slides in (Stitch: push from the right, back from the left). */
const SLIDE_PX = 96;

/**
 * Moves an element from `from` to rest on Astryx's own animator: its springs
 * follow the theme's motion knobs, and under Reduce Motion it fades instead.
 * Set before the first paint, so the element never flashes at rest first.
 */
function useArrive(from: {x?: number; y?: number} | null) {
  const ref = useRef<HTMLElement>(null);
  const key = from ? `${from.x ?? 0},${from.y ?? 0}` : '';
  useLayoutEffect(() => {
    if (!from || !ref.current) return;
    const a = createAnimator(ref.current);
    a.set({...from, opacity: 0});
    const frame = requestAnimationFrame(() => void a.animate({x: 0, y: 0, opacity: 1}));
    return () => {
      cancelAnimationFrame(frame);
      a.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return ref;
}

/** The open screen slides in from the side it came from. */
export function ScreenMotion({direction, children}: {direction: NavDirection; children: ReactNode}) {
  const ref = useArrive(direction === 'none' ? null : {x: direction === 'push' ? SLIDE_PX : -SLIDE_PX});
  return (
    <VStack ref={ref} gap={0}>
      {children}
    </VStack>
  );
}

/** A shown PIN or password rises a little into place (Stitch "pin reveal"). */
export function RiseIn({children}: {children: ReactNode}) {
  const ref = useArrive({y: 6});
  return (
    <VStack ref={ref} gap={0}>
      {children}
    </VStack>
  );
}
