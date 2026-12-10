import {useMemo} from 'react';

const SIZE = 56;
const STROKE = 6;
const R = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * R;

/**
 * A round countdown, like an authenticator app's (Kshitij, 10 Dec): the ring
 * empties clockwise as the seconds pass, with the seconds left in the middle.
 * It turns red for the last 5 seconds. Astryx has no round progress part, so it
 * is drawn here, with theme colours only.
 */
export function CountdownRing({secondsLeft, total, label}: {secondsLeft: number; total: number; label: string}) {
  const isEnding = secondsLeft <= 5;
  const isStill = useMemo(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  // Drawn one second ahead, gliding over that second, so the ring moves smoothly.
  const left = Math.max(0, Math.min(total, isStill ? secondsLeft : secondsLeft - 1));
  const offset = LENGTH * (1 - left / total);
  const colour = isEnding ? 'var(--color-error)' : 'var(--color-accent)';
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} role="timer" aria-label={label} aria-live="off">
      <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="var(--color-border)" strokeWidth={STROKE} />
      <circle
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={R}
        fill="none"
        stroke={colour}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeDasharray={LENGTH}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
        style={{transition: isStill ? 'none' : 'stroke-dashoffset 1s linear, stroke 0.3s'}}
      />
      <text
        x="50%"
        y="50%"
        dominantBaseline="central"
        textAnchor="middle"
        fontSize={20}
        fontWeight={700}
        fill={isEnding ? 'var(--color-text-error)' : 'var(--color-text-primary)'}
        style={{fontVariantNumeric: 'tabular-nums', fontFamily: 'inherit'}}
        aria-hidden="true"
      >
        {secondsLeft}
      </text>
    </svg>
  );
}
