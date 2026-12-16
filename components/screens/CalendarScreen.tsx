"use client";

/**
 * Kalender (concept art round 5): the month on the real sitting calendar, what to prepare, what comes after, and the
 * term as one line with the Landtag elections along it. A projection (lib/game-engine/calendar.ts); the world decides
 * in months, the calendar shows on which day each body sits.
 */

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { GameState } from '@/lib/types/game-state';
import { monthCalendar, termProgress, type CalendarEntry, type CalendarKind } from '@/lib/game-engine/calendar';
import { monthDecisions } from '@/lib/game-engine/decisions';
import { monthLabel } from '@/lib/game-engine/world/fiscal';
import { Eyebrow, GmMove, PageHeader, Panel, PanelLink, Segmented } from '@/components/shell/primitives';
import { cn } from '@/lib/utils';

const KIND: Record<CalendarKind, { label: string; dot: string }> = {
  parliament: { label: 'Parlament', dot: 'bg-primary' },
  government: { label: 'Regierung', dot: 'bg-foreground/55' },
  party: { label: 'Partei', dot: 'bg-destructive' },
  media: { label: 'Medien', dot: 'bg-warning' },
  eu_land: { label: 'EU und Länder', dot: 'bg-sky-400/80' },
  election: { label: 'Wahlen', dot: 'bg-warning' },
};
const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const WEEKDAY_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

const dayOf = (date: string) => Number(date.slice(8, 10));
const weekdayOf = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
const inWeek = (date: string, weeks: [string, string][]) => weeks.some(([start, end]) => date >= start && date <= end);

function EntryLine({ entry }: { entry: CalendarEntry }) {
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span className="w-9 shrink-0 text-center">
        {entry.date ? (
          <>
            <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{WEEKDAY_SHORT[weekdayOf(entry.date)]}</span>
            <span className="font-numeric block text-lg font-bold leading-tight">{dayOf(entry.date)}</span>
          </>
        ) : <span className="block pt-1 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Monat</span>}
      </span>
      <span className={cn('mt-1 h-8 w-[3px] shrink-0 rounded', KIND[entry.kind].dot)} aria-hidden="true" />
      <span className="min-w-0">
        <span className={cn('block text-sm font-semibold leading-snug', entry.own && 'text-primary')}>{entry.title}{entry.own ? ' · dein Vorhaben' : ''}</span>
        <span className="block text-xs text-muted-foreground">{[entry.note, KIND[entry.kind].label, entry.approximate ? 'Tag nach üblichem Rhythmus' : null].filter(Boolean).join(' · ')}</span>
      </span>
    </li>
  );
}

export function CalendarScreen({ state, onGameMaster, onOpenLage }: {
  state: GameState;
  onGameMaster: (text: string) => void;
  onOpenLage: () => void;
}) {
  const world = state.world;
  const now = world?.meta.round ?? state.round.number;
  const [offset, setOffset] = useState(0);
  const [scope, setScope] = useState<'month' | 'term'>('month');
  const shown = now + offset;
  const calendar = useMemo(() => monthCalendar(state, shown), [state, shown]);
  const later = useMemo(() => [1, 2].map(step => monthCalendar(state, shown + step)), [state, shown]);
  const term = useMemo(() => termProgress(state), [state]);
  const open = offset === 0 ? monthDecisions(state).filter(decision => decision.status === 'open') : [];
  const notable = (entries: CalendarEntry[]) => entries.filter(entry => !entry.background);
  const nextMarker = term.markers.find(marker => marker.round >= now);

  // The month's grid, Monday first.
  const first = new Date(Date.UTC(calendar.year, calendar.month - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(calendar.year, calendar.month, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, at) => at - lead + 1);
  const iso = (day: number) => `${calendar.year}-${String(calendar.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return (
    <div className="space-y-5">
      <PageHeader eyebrow={`Kalender · Monat ${term.month} von ${term.of}`} title={scope === 'term' ? 'Die Wahlperiode' : calendar.label}
        right={
          <div className="flex items-center gap-2">
            {scope === 'month' && (
              <>
                <button type="button" onClick={() => setOffset(value => Math.max(-now, value - 1))} aria-label="Voriger Monat" className="grid h-9 w-9 place-items-center rounded-[10px] border border-input text-muted-foreground hover:text-foreground"><ChevronLeft className="h-4 w-4" aria-hidden="true" /></button>
                <button type="button" onClick={() => setOffset(value => value + 1)} aria-label="Nächster Monat" className="grid h-9 w-9 place-items-center rounded-[10px] border border-input text-muted-foreground hover:text-foreground"><ChevronRight className="h-4 w-4" aria-hidden="true" /></button>
                {offset !== 0 && <button type="button" onClick={() => setOffset(0)} className="px-2 text-xs font-medium text-primary hover:underline">Heute</button>}
              </>
            )}
            <Segmented label="Zeitraum" value={scope} onChange={setScope} options={[{ value: 'month', label: 'Monat' }, { value: 'term', label: 'Wahlperiode' }]} />
          </div>
        } />

      {scope === 'term' ? (
        <Panel title="Wahlperiode" hint={`Monat ${term.month} von ${term.of} · bis ${world ? monthLabel(world, term.electionRound) : ''}`}>
          <ol className="divide-y divide-border">
            {term.markers.map(marker => (
              <li key={marker.round} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
                <span className="font-semibold">Landtagswahl {marker.label}</span>
                <span className="text-muted-foreground">{world ? monthLabel(world, marker.round) : ''} · in {marker.round - now} {marker.round - now === 1 ? 'Monat' : 'Monaten'}</span>
              </li>
            ))}
            <li className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
              <span className="font-semibold text-primary">Bundestagswahl</span>
              <span className="text-muted-foreground">{world ? monthLabel(world, term.electionRound) : ''} · in {term.electionRound - now} Monaten</span>
            </li>
          </ol>
        </Panel>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Legende">
              {(['parliament', 'government', 'party', 'media', 'eu_land'] as CalendarKind[]).map(kind => <span key={kind} className="flex items-center gap-1.5"><i className={cn('h-1.5 w-1.5 rounded-full', KIND[kind].dot)} />{KIND[kind].label}</span>)}
              <span className="ml-auto flex items-center gap-1.5"><i className="h-0.5 w-4 rounded bg-primary/60" />Sitzungswoche des Bundestags</span>
            </div>
            <div className="hidden overflow-hidden rounded-2xl border border-border bg-card sm:block" role="group" aria-label={`Kalender ${calendar.label}`}>
              <div className="grid grid-cols-7 border-b border-border">
                {WEEKDAYS.map(day => <span key={day} className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{day}</span>)}
              </div>
              <div className="grid grid-cols-7">
                {cells.map((day, at) => {
                  const valid = day >= 1 && day <= days;
                  const date = valid ? iso(day) : '';
                  const entries = valid ? calendar.entries.filter(entry => entry.date === date) : [];
                  const sitting = valid && inWeek(date, calendar.weeks);
                  return (
                    <div key={at} className={cn('min-h-[92px] border-b border-r border-border p-2 [&:nth-child(7n)]:border-r-0', !valid && 'bg-foreground/[0.015]', sitting && 'border-t-2 border-t-primary/45')}>
                      {valid && (
                        <>
                          <span className="font-numeric text-sm font-bold">{day}</span>
                          <ul className="mt-1 space-y-1">
                            {entries.slice(0, 3).map((entry, index) => (
                              <li key={index} className={cn('flex items-start gap-1.5 text-[11px] leading-tight', entry.own ? 'rounded-md bg-foreground/[0.07] px-1.5 py-1 font-semibold text-foreground' : 'text-muted-foreground')} title={entry.note}>
                                {!entry.own && <i className={cn('mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full', KIND[entry.kind].dot)} aria-hidden="true" />}
                                <span className="min-w-0 break-words">{entry.title}</span>
                              </li>
                            ))}
                            {entries.length > 3 && <li className="text-[11px] text-muted-foreground">+ {entries.length - 3}</li>}
                          </ul>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            {calendar.approximate && <p className="text-xs text-muted-foreground">Einige Tage folgen dem üblichen Sitzungsrhythmus; der veröffentlichte Kalender reicht nur bis Ende 2026.</p>}
            <div className="pt-2 sm:pb-12">
              <div className="flex items-baseline justify-between text-xs text-muted-foreground">
                <span><b className="text-foreground">Wahlperiode</b> · Monat {term.month} von {term.of}</span>
                <span className="hidden sm:inline">Landtagswahlen markiert</span>
              </div>
              <div className="relative mt-2 h-1.5 rounded-full bg-foreground/10" aria-hidden="true">
                <div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.min(100, (term.month / term.of) * 100)}%` }} />
                {term.markers.map((marker, index) => {
                  const at = (marker.round - term.startRound + 1) / term.of;
                  return (
                    <span key={marker.round} title={`Landtagswahl ${marker.label}`} className="absolute -top-1 h-3.5 w-px bg-muted-foreground" style={{ left: `${Math.min(100, at * 100)}%` }}>
                      {/* Three rows, and flush with the line's ends, so neighbours never overlap and nothing runs off the screen (screen audit 2). */}
                      <span className={cn('absolute hidden whitespace-nowrap text-[10px] text-muted-foreground sm:block', ['top-4', 'top-7', 'top-10'][index % 3],
                        at < 0.1 ? 'left-0' : at > 0.9 ? 'right-0' : 'left-1/2 -translate-x-1/2')}>{marker.label}</span>
                    </span>
                  );
                })}
              </div>
              {nextMarker && world && (
                <p className="mt-3 text-xs text-muted-foreground sm:hidden">Nächste Landtagswahl: {nextMarker.label}, {monthLabel(world, nextMarker.round)}</p>
              )}
            </div>
          </div>

          <aside className="space-y-4 pt-6 sm:pt-0">
            <Panel title={offset === 0 ? 'Diesen Monat vorbereiten' : `Im ${calendar.label}`} hint={calendar.label}>
              {open.length > 0 && (
                <div className="mb-2 rounded-xl border border-warning/40 bg-warning/[0.06] p-3">
                  <Eyebrow className="!text-warning">Jetzt entscheiden</Eyebrow>
                  <ul className="mt-1 space-y-0.5 text-sm">{open.map(decision => <li key={decision.kind} className="font-semibold">{decision.title}</li>)}</ul>
                  <div className="mt-1.5"><PanelLink onClick={onOpenLage}>Zur Lage</PanelLink></div>
                </div>
              )}
              {notable(calendar.entries).length
                ? <ul className="divide-y divide-border">{notable(calendar.entries).map((entry, index) => <EntryLine key={index} entry={entry} />)}</ul>
                : <p className="text-sm text-muted-foreground">Keine Sitzung, die eines deiner Vorhaben entscheidet.</p>}
            </Panel>
            {later.map(month => notable(month.entries).length > 0 && (
              <Panel key={month.round} title={`Im ${month.label.split(' ')[0]}`}>
                <ul className="divide-y divide-border">{notable(month.entries).map((entry, index) => <EntryLine key={index} entry={entry} />)}</ul>
              </Panel>
            ))}
            <GmMove title="Eigenen Termin ansetzen" hint="Ein Treffen, eine Reise, eine Rede: Der Game Master setzt es an und spielt es durch."
              placeholder="Ich will mich vor der Abstimmung mit … treffen" context={`Termin im ${calendar.label}`} onSubmit={onGameMaster} />
          </aside>
        </div>
      )}
    </div>
  );
}
