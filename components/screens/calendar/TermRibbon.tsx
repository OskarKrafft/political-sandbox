"use client";

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * The whole term as one line with a handle: pull it, and the month's sheet follows, back to the start and on to the
 * election. The line is full up to today; the crosses are the elections on the way.
 */
export function TermRibbon({ from, to, now, shown, elections, name, onMove }: {
  from: number;
  to: number;
  now: number;
  shown: number;
  elections: { round: number; label: string }[];
  name: string;
  onMove: (round: number) => void;
}) {
  // The handle's middle runs from half its width to half its width before the end.
  const at = (round: number) => `calc(14px + (100% - 28px) * ${(round - from) / Math.max(1, to - from)})`;
  const step = (by: 1 | -1, label: string, Icon: typeof ChevronLeft) => (
    <button type="button" onClick={() => onMove(shown + by)} disabled={shown + by < from || shown + by > to} aria-label={label}
      className="grid h-11 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-30"><Icon className="h-5 w-5" aria-hidden="true" /></button>
  );
  return (
    <div className="flex items-start gap-1">
      {step(-1, 'Voriger Monat', ChevronLeft)}
      <div className="relative min-w-0 flex-1 sm:mb-7">
        <span aria-hidden="true" className="absolute inset-x-[14px] top-1/2 h-1 -translate-y-1/2 rounded bg-foreground/15" />
        <span aria-hidden="true" className="absolute left-[14px] top-1/2 h-1 -translate-y-1/2 rounded bg-primary/70" style={{ width: `calc((100% - 28px) * ${(now - from) / Math.max(1, to - from)})` }} />
        {elections.map((election, index) => (
          <span key={election.round} aria-hidden="true" className="absolute top-1/2" style={{ left: at(election.round) }}>
            <span className={cn('absolute -left-px -top-2 h-4 w-0.5', election.round < now ? 'bg-warning/50' : 'bg-warning')} />
            {/* Two rows, so neighbours never overlap. */}
            <span className={cn('absolute hidden -translate-x-1/2 whitespace-nowrap text-[11px] text-muted-foreground sm:block', index % 2 ? 'top-8' : 'top-4')}>{election.label}</span>
          </span>
        ))}
        <input type="range" min={from} max={to} step={1} value={shown} onChange={event => onMove(Number(event.target.value))}
          aria-label="Durch die Wahlperiode blättern" aria-valuetext={name} className="walk-slider term-slider relative block w-full" />
      </div>
      {step(1, 'Nächster Monat', ChevronRight)}
    </div>
  );
}
