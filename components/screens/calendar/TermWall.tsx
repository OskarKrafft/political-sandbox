"use client";

import type { World } from '@/lib/types/world';
import type { MonthCalendar } from '@/lib/game-engine/calendar';
import { isPlan } from '@/lib/game-engine/bill-course';
import { Ballot, Sheet, billOf } from './marks';
import { cn } from '@/lib/utils';

const SHORT = ['Jan', 'Feb', 'März', 'Apr', 'Mai', 'Juni', 'Juli', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

/**
 * The term as a wall of month sheets: each bill lies in the month that settled it (or will, if it gets that far), each
 * election is a cross. A tap takes the month off the wall.
 */
export function TermWall({ world, months, now, onOpen }: { world: World | null; months: MonthCalendar[]; now: number; onOpen: (round: number) => void }) {
  const years = [...new Set(months.map(month => month.year))];
  return (
    <div className="space-y-4">
      {years.map(year => (
        <section key={year} aria-label={String(year)}>
          <h2 className="font-numeric mb-1.5 text-sm font-bold text-muted-foreground">{year}</h2>
          <ol className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 xl:grid-cols-12">
            {months.filter(month => month.year === year).map((month, index) => {
              const bills = month.entries.filter(entry => entry.final && world && isPlan(world, billOf(world, entry)!));
              const elections = month.entries.filter(entry => entry.kind === 'election');
              const federal = elections.some(entry => !entry.short);
              const says = [...elections.map(entry => entry.title), ...bills.map(entry => `${entry.title}${entry.result === 'passed' ? ', durch' : entry.result === 'failed' ? ', gescheitert' : ', offen'}`)];
              return (
                // The first sheet of a year hangs under its month, so the columns read down the years.
                <li key={month.round} className="xl:[grid-column-start:var(--at)]" style={index === 0 ? { ['--at' as string]: month.month } : undefined}>
                  <button type="button" onClick={() => onOpen(month.round)} aria-label={`${month.label}${month.round === now ? ', heute' : ''}${says.length ? `: ${says.join('; ')}` : ''}`}
                    className={cn('flex h-[76px] w-full flex-col rounded-lg border bg-card p-1.5 text-left transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-primary',
                      month.round === now ? 'border-primary bg-primary/15' : 'border-border', federal && 'border-warning', month.round < now && 'bg-card/50')}>
                    <span className={cn('text-xs font-semibold leading-tight', month.round < now && 'text-muted-foreground')}>{SHORT[month.month - 1]}</span>
                    {elections.length > 0 && <span className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold leading-tight text-warning"><Ballot past={month.round < now} /><span className="truncate">{federal ? 'Bund' : elections.map(entry => entry.short).join(' ')}</span></span>}
                    <span className="mt-auto flex items-end gap-[3px]">
                      {bills.slice(0, 3).map((entry, at) => <Sheet key={at} author={billOf(world, entry)!.author} result={entry.result} expected={!entry.result} />)}
                      {bills.length > 3 && <span className="text-[11px] leading-none text-muted-foreground">+{bills.length - 3}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
