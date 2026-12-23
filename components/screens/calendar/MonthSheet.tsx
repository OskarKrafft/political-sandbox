"use client";

/**
 * The month as a sheet of a tear-off calendar: a tap on a day takes it up, a swipe tears the sheet off (or lays the one
 * before back on). Bills lie on the day their body votes.
 */

import { useRef } from 'react';
import type { World } from '@/lib/types/world';
import type { CalendarEntry, MonthCalendar } from '@/lib/game-engine/calendar';
import { Mark } from './marks';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
/** The days no date is known for: one place at the foot of the sheet. */
export const NO_DAY = 'monat';
export const dayKey = (entry: CalendarEntry) => entry.date ?? NO_DAY;
export const longDay = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

/** What a screen reader hears for an entry. */
const spoken = (entry: CalendarEntry) => `${entry.title}${entry.own && entry.proposal ? ', dein Vorhaben' : ''}${entry.result === 'passed' ? ', durch' : entry.result === 'failed' ? ', gescheitert' : entry.expected ? ', voraussichtlich' : ''}`;

export function MonthSheet({ world, calendar, selected, onSelect, onLeaf }: {
  world: World | null;
  calendar: MonthCalendar;
  selected: string | null;
  onSelect: (key: string) => void;
  /** A swipe: one month on (1) or back (-1). */
  onLeaf: (step: 1 | -1) => void;
}) {
  const touch = useRef<{ x: number; y: number } | null>(null);
  const first = new Date(Date.UTC(calendar.year, calendar.month - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(calendar.year, calendar.month, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, at) => at - lead + 1);
  const iso = (day: number) => `${calendar.year}-${String(calendar.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const undated = calendar.entries.filter(entry => !entry.date && !entry.background);

  return (
    <div role="group" aria-label={`Kalender ${calendar.label}`} className="overflow-hidden rounded-2xl border border-border bg-card [touch-action:pan-y]"
      onTouchStart={event => { touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }}
      onTouchEnd={event => {
        const from = touch.current, to = event.changedTouches[0];
        touch.current = null;
        if (!from || Math.abs(to.clientX - from.x) < 56 || Math.abs(to.clientX - from.x) < 1.6 * Math.abs(to.clientY - from.y)) return;
        onLeaf(to.clientX < from.x ? 1 : -1);
      }}>
      <div className="grid grid-cols-7 border-b border-border" aria-hidden="true">
        {WEEKDAYS.map(day => <span key={day} className="py-1.5 text-center text-[11px] font-semibold text-muted-foreground sm:px-3 sm:text-left">{day}</span>)}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((day, at) => {
          const valid = day >= 1 && day <= days;
          const date = valid ? iso(day) : '';
          const entries = valid ? calendar.entries.filter(entry => entry.date === date) : [];
          const notable = entries.filter(entry => !entry.background);
          const sitting = valid && calendar.weeks.some(([start, end]) => date >= start && date <= end);
          // Bills first: they are what the day is about.
          const shown = [...entries.filter(entry => entry.proposal || entry.kind === 'election'), ...entries.filter(entry => !entry.proposal && entry.kind !== 'election')];
          const cell = cn('relative min-h-[50px] border-b border-r border-border px-0.5 py-1 text-left [&:nth-child(7n)]:border-r-0 sm:min-h-[88px] sm:p-2', !valid && 'bg-foreground/[0.015]', sitting && 'shadow-[inset_0_2px_0_0_color-mix(in_oklab,var(--color-primary)_55%,transparent)]');
          const inside = valid && (
            <>
              <span className={cn('font-numeric block text-center text-[13px] leading-tight sm:text-left sm:text-sm', notable.length ? 'font-bold' : 'text-muted-foreground')}>{day}</span>
              <span className="mt-1 flex min-h-[17px] flex-wrap items-center justify-center gap-x-[2px] gap-y-[3px] sm:hidden">
                {shown.slice(0, 3).map((entry, index) => <Mark key={index} world={world} entry={entry} />)}
              </span>
              <span className="mt-1 hidden space-y-1 sm:block">
                {shown.slice(0, 3).map((entry, index) => (
                  <span key={index} className={cn('flex items-start gap-1.5 text-[11px] leading-tight', entry.own ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
                    <span className={cn('shrink-0', !entry.proposal && entry.kind !== 'election' && 'pt-[5px]')}><Mark world={world} entry={entry} /></span>
                    <span className="line-clamp-3 min-w-0 [overflow-wrap:anywhere] hyphens-auto">{entry.title}</span>
                  </span>
                ))}
                {shown.length > 3 && <span className="block text-[11px] text-muted-foreground">+ {shown.length - 3}</span>}
              </span>
            </>
          );
          return notable.length
            ? <button key={at} type="button" data-day={date} onClick={() => onSelect(date)} aria-pressed={selected === date} aria-label={`${longDay(date)}: ${notable.map(spoken).join('; ')}`}
                className={cn(cell, 'transition-colors hover:bg-foreground/[0.05] focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary', selected === date && 'bg-primary/15')}>{inside}</button>
            : <div key={at} className={cell}>{inside}</div>;
        })}
      </div>
      {undated.length > 0 && (
        <button type="button" onClick={() => onSelect(NO_DAY)} aria-pressed={selected === NO_DAY} aria-label={`Ohne festen Tag: ${undated.map(spoken).join('; ')}`}
          className={cn('flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-foreground/[0.05] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary', selected === NO_DAY && 'bg-primary/15')}>
          <span className="shrink-0 text-muted-foreground">Ohne festen Tag</span>
          <span className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
            {undated.slice(0, 3).map((entry, index) => <span key={index} className={cn('flex min-w-0 items-center gap-1.5 font-semibold', index > 0 && 'hidden sm:flex')}><Mark world={world} entry={entry} /><span className="truncate">{entry.title}</span></span>)}
          </span>
          {undated.length > 1 && <span className="shrink-0 text-muted-foreground sm:hidden">+ {undated.length - 1}</span>}
        </button>
      )}
    </div>
  );
}
