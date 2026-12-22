"use client";

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * The handle that takes a picture back through the months and forward again, by hand (month report, Vorhaben). `ago`
 * counts back from today; `last` is the start.
 */
export function MonthHandle({ ago, last, onMove, label, name, children }: {
  ago: number;
  last: number;
  onMove: (ago: number) => void;
  label: string;
  /** The month the picture shows, in words. */
  name: string;
  /** What happened then. */
  children?: ReactNode;
}) {
  const end = (to: number, text: string) => <button type="button" onClick={() => onMove(to)} className="min-h-11 text-xs font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary">{text}</button>;
  return (
    <div>
      <div className="flex items-center gap-3">
        {end(last, 'Start')}
        <input type="range" min={-last} max={0} step={1} value={-ago} onChange={event => onMove(-Number(event.target.value))}
          aria-label={label} aria-valuetext={name} className="walk-slider min-w-0 flex-1" />
        {end(0, 'Heute')}
      </div>
      {/* Two lines are kept free, so that the handle stays under the finger. */}
      <p className="line-clamp-2 min-h-10 text-xs leading-relaxed text-muted-foreground" aria-live="polite">
        <span className={cn('font-semibold', ago > 0 && 'text-foreground')}>{name}</span>{children && <>: {children}</>}
      </p>
    </div>
  );
}
