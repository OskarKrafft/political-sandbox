"use client";

import { Flame } from 'lucide-react';
import { todayParts } from '@/lib/daily-results';
import { cn } from '@/lib/utils';

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/** The head of a tear-off calendar sheet: the perforation, which daily it is, the streak and today's date. */
export function CalendarHead({ title, streak, className }: { title: string; streak: number; className?: string }) {
  const [, month, day] = todayParts();
  return (
    <span className={cn('block px-5 pb-3 pt-2', className)}>
      <span className="start-holes -mx-3 mb-2 block h-3" aria-hidden="true" />
      <span className="flex items-end justify-between gap-3">
        <span className="min-w-0 text-sm font-bold leading-tight">
          <span className="block">{title}</span>
          {streak > 0 && <span className="mt-1 inline-flex items-center gap-1 font-semibold"><Flame className="h-3.5 w-3.5" aria-hidden="true" />Serie {streak}</span>}
        </span>
        <span className="flex shrink-0 items-baseline gap-2"><span className="start-title text-5xl tabular-nums">{day}.</span><span className="text-sm font-bold">{MONTHS[month - 1]}</span></span>
      </span>
    </span>
  );
}
