import { clsx } from 'cn/lite';

import type { Verdict } from '@/lib/detection';

const RADIUS = 40;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Nothing noticed in stone, possible signs in the owl's peach, strong signs in red. */
const TONE: Record<Verdict, string> = {
  none: 'stroke-chart-3',
  possible: 'stroke-attention-signal',
  strong: 'stroke-destructive',
};

interface ScoreRingProps {
  /** Between 0 and 100. */
  score: number;
  verdict: Verdict;
  /** What is being measured, for assistive technology. */
  label: string;
  /** Spins, without a score, while a closer check runs. */
  busy?: boolean;
}

/** A score as a ring in its verdict's colour, like the website's `ScoreMeter`. */
export function ScoreRing({ score, verdict, label, busy = false }: ScoreRingProps) {
  const shown = Math.round(Math.max(0, Math.min(100, score)));

  return (
    <div
      className="relative size-10 shrink-0"
      {...(busy
        ? { 'aria-hidden': true }
        : { role: 'meter', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': shown })}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true" className={clsx('size-full -rotate-90', busy && 'animate-spin')}>
        <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="10" className="stroke-muted" />
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - (busy ? 25 : shown) / 100)}
          className={clsx('transition-[stroke-dashoffset] duration-300', busy ? 'stroke-foreground' : TONE[verdict])}
        />
      </svg>
      {!busy && (
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center text-xs font-semibold tabular-nums"
        >
          {shown}
        </span>
      )}
    </div>
  );
}
