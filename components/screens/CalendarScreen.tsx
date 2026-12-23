"use client";

/**
 * Kalender (concept art round 5; to handle since December 23, 2026): the month as a sheet of a tear-off calendar on the
 * real sitting calendar, the term as one line with a handle that leafs through all of it, and the month's days as cards.
 * Back, the calendar shows how the votes went; ahead, when the player's bills are due. "Wahlperiode" is the wall of all
 * month sheets. A projection (lib/game-engine/calendar.ts); the world decides in months, the calendar shows on which day
 * each body sits.
 */

import { useMemo, useState } from 'react';
import type { GameState } from '@/lib/types/game-state';
import { monthCalendar, termProgress, type CalendarEntry, type MonthCalendar } from '@/lib/game-engine/calendar';
import { monthDecisions } from '@/lib/game-engine/decisions';
import { GmMove, PageHeader, Segmented } from '@/components/shell/primitives';
import { DayCards } from './calendar/DayCards';
import { MonthSheet, dayKey } from './calendar/MonthSheet';
import { TermRibbon } from './calendar/TermRibbon';
import { TermWall } from './calendar/TermWall';
import { KIND } from './calendar/marks';
import { cn } from '@/lib/utils';

/** The month's notable entries by day, the days in order, the ones without a day last. */
function daysOf(calendar: MonthCalendar) {
  const days = new Map<string, CalendarEntry[]>();
  for (const entry of calendar.entries) if (!entry.background) days.set(dayKey(entry), [...(days.get(dayKey(entry)) ?? []), entry]);
  // On a day a bill is voted on, the sitting itself says nothing more.
  return [...days].map(([key, entries]) => ({ key, entries: entries.some(entry => entry.proposal) ? entries.filter(entry => entry.proposal || entry.title !== 'Bundesrat') : entries }));
}

export function CalendarScreen({ state, onGameMaster, onOpenLage, onOpenPress, onOpenBill }: {
  state: GameState;
  onGameMaster: (text: string) => void;
  onOpenLage: () => void;
  onOpenPress: () => void;
  onOpenBill: (proposal: string) => void;
}) {
  const world = state.world ?? null;
  const now = world?.meta.round ?? state.round.number;
  const term = useMemo(() => termProgress(state), [state]);
  /** The month laid out; null follows today, also when a month ends. */
  const [round, setRound] = useState<number | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [scope, setScope] = useState<'month' | 'term'>('month');
  /** The sheet that is being torn off, or laid back on, over the one shown. */
  const [leaf, setLeaf] = useState<{ round: number; from: number; forward: boolean; key: number } | null>(null);
  const months = useMemo(() => Array.from({ length: term.electionRound - term.startRound + 1 }, (_, at) => monthCalendar(state, term.startRound + at)), [state, term]);
  const shown = Math.min(term.electionRound, Math.max(term.startRound, round ?? now));
  const calendar = months[shown - term.startRound];
  const days = useMemo(() => daysOf(calendar), [calendar]);
  const selected = days.find(entry => entry.key === day)?.key ?? (days.find(entry => entry.entries.some(item => item.own)) ?? days[0])?.key ?? null;
  const elections = useMemo(() => months.map(month => ({ round: month.round, label: month.entries.filter(entry => entry.kind === 'election').map(entry => entry.short ?? 'Bundestag').join(', ') })).filter(entry => entry.label), [months]);
  const open = shown === now ? monthDecisions(state).filter(decision => decision.status === 'open') : [];

  const move = (to: number) => {
    const next = Math.min(term.electionRound, Math.max(term.startRound, to));
    if (next === shown) return;
    setLeaf(current => ({ round: next > shown ? shown : next, from: shown, forward: next > shown, key: (current?.key ?? 0) + 1 }));
    setRound(next === now ? null : next);
    setDay(null);
  };
  const sheet = (month: MonthCalendar, live: boolean) => <MonthSheet world={world} calendar={month} selected={live ? selected : null} onSelect={setDay} onLeaf={step => move(shown + step)} />;

  return (
    <div className="space-y-4">
      <PageHeader className="gap-x-3" eyebrow={`Monat ${(scope === 'term' ? now : shown) - term.startRound + 1} von ${term.of}`}
        title={<span className="text-[1.6rem] sm:text-[length:inherit]">{scope === 'term' ? 'Die Wahlperiode' : calendar.label}</span>}
        right={<Segmented label="Zeitraum" value={scope} onChange={setScope} options={[{ value: 'month', label: 'Monat' }, { value: 'term', label: 'Wahlperiode' }]} />} />

      {scope === 'term' ? (
        <TermWall world={world} months={months} now={now} onOpen={to => { setLeaf(null); setRound(to === now ? null : to); setDay(null); setScope('month'); }} />
      ) : (
        <>
          <div>
            <TermRibbon from={term.startRound} to={term.electionRound} now={now} shown={shown} elections={elections} name={calendar.label} onMove={move} />
            <div className="flex min-h-8 items-center justify-between gap-3 px-9 text-xs text-muted-foreground sm:justify-center">
              <span className="sm:hidden">{months[0].label}</span>
              {shown !== now && <button type="button" onClick={() => move(now)} className="-my-2 min-h-11 px-3 font-semibold text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary">Heute</button>}
              <span className="text-right sm:hidden">Bundestagswahl</span>
            </div>
          </div>
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px] xl:gap-5">
            <div className="min-w-0">
              <div className="relative -mx-4 overflow-x-clip px-4">
                {sheet(calendar, true)}
                {leaf && (
                  <div key={leaf.key} aria-hidden="true" inert className="pointer-events-none absolute inset-x-4 top-0 z-10 [perspective:1200px]">
                    {/* Going back, the old sheet lies there until the one before has come down on it. */}
                    {!leaf.forward && sheet(months[leaf.from - term.startRound], false)}
                    <div className={leaf.forward ? 'leaf-off' : 'leaf-on absolute inset-x-0 top-0'} onAnimationEnd={() => setLeaf(null)}>{sheet(months[leaf.round - term.startRound], false)}</div>
                  </div>
                )}
              </div>
              <div className="mt-2 hidden flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground sm:flex">
                {(['parliament', 'government', 'party', 'media', 'eu_land'] as const).map(kind => <span key={kind} className="flex items-center gap-1.5"><i className={cn('h-1.5 w-1.5 rounded-full', KIND[kind].dot)} />{KIND[kind].label}</span>)}
                <span className="ml-auto flex items-center gap-1.5"><i className="h-0.5 w-4 rounded bg-primary/60" />Sitzungswoche</span>
              </div>
            </div>
            <aside className="min-w-0 space-y-4">
              {open.length > 0 && (
                <button type="button" onClick={onOpenLage} className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-warning/40 bg-warning/[0.06] px-3 py-2 text-left text-sm hover:bg-warning/10 focus-visible:outline-2 focus-visible:outline-primary">
                  <span className="shrink-0 text-xs font-semibold text-warning">Jetzt</span>
                  <span className="min-w-0 flex-1 font-semibold">{open.map(decision => decision.title).join(', ')}</span>
                  <span className="shrink-0 text-xs font-medium text-primary">Lage ›</span>
                </button>
              )}
              {days.length ? <DayCards key={shown} world={world} days={days} selected={selected} onSelect={setDay} doors={{ onOpenBill, onOpenPress }} />
                : <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">Keine Sitzung und keine Wahl in diesem Monat.</p>}
              {calendar.approximate && <p className="text-xs text-muted-foreground">Einige Tage folgen dem üblichen Sitzungsrhythmus, der veröffentlichte Kalender reicht nur bis Ende 2026.</p>}
              {shown >= now && <GmMove title="Eigenen Termin ansetzen" hint="Ein Treffen, eine Reise, eine Rede: Der Game Master setzt es an und spielt es durch."
                placeholder="Ich will mich vor der Abstimmung mit … treffen" context={`Termin im ${calendar.label}`} onSubmit={onGameMaster} />}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
