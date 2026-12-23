"use client";

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

/** A step of a model's reading, said from `at` milliseconds on. */
export interface ReadingStep { at: number; text: string }

/**
 * While the model reads the player's words: what happens meanwhile, in steps,
 * and a bar that approaches its end without reaching it, an honest „still
 * working“ rather than a promise. It stands where the button stood: a grey
 * button with a spinner read as a dead one (persona quick checks, December 3
 * and December 23, 2026: „statt ewig auf einen toten Button zu starren“).
 */
export function ReadingProgress({ steps, label, pace = 12_000, className }: {
  steps: ReadingStep[];
  /** What is being read, for assistive technology („Dein Ziel wird übersetzt“). */
  label: string;
  /** Milliseconds until the bar stands at about two thirds: the model's usual time. */
  pace?: number;
  className?: string;
}) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const started = performance.now();
    const timer = setInterval(() => setElapsed(performance.now() - started), 250);
    return () => clearInterval(timer);
  }, []);
  const step = [...steps].reverse().find(entry => elapsed >= entry.at) ?? steps[0];
  const share = 1 - Math.exp(-elapsed / pace);
  return (
    <div className={cn('basis-full', className)}>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
        <div className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out" style={{ width: `${Math.round(share * 95)}%` }} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">{step.text}</p>
    </div>
  );
}
