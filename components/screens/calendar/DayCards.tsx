"use client";

/**
 * The month's days as cards beside each other (a phone swipes them, the sheet's day follows; a wide screen stacks them):
 * who decides what that day, how it stands or how it went, and the door to where the player can do something about it.
 */

import { useEffect, useMemo, useRef } from 'react';
import { ChevronRight } from 'lucide-react';
import type { World } from '@/lib/types/world';
import type { CalendarEntry } from '@/lib/game-engine/calendar';
import { isPlan } from '@/lib/game-engine/bill-course';
import { billOutlook } from '@/lib/game-engine/bill-outlook';
import { previewProcedure } from '@/lib/game-engine/world/legislation';
import { prefersReducedMotion } from '@/lib/motion';
import { GlossaryText } from '@/components/game/GlossaryText';
import { KIND, Mark, billOf } from './marks';
import { NO_DAY, longDay } from './MonthSheet';
import { cn } from '@/lib/utils';

export interface CalendarDoors {
  onOpenBill: (proposal: string) => void;
  onOpenPress: () => void;
}

/** The yes votes against the majority; where the Länder can only object, the no votes. */
function Votes({ votes, passed, objection }: { votes: { yes: number; no: number; required: number; total: number }; passed: boolean; objection: boolean }) {
  const count = objection ? votes.no : votes.yes;
  return (
    <span className="mt-1.5 block">
      <span className="relative block h-2 overflow-hidden rounded-sm bg-foreground/10" aria-hidden="true">
        <span className={cn('room-fill absolute inset-y-0 left-0', objection ? 'bg-destructive' : passed ? 'bg-primary' : 'bg-warning')} style={{ width: `${(count / votes.total) * 100}%` }} />
        <span className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `${(votes.required / votes.total) * 100}%` }} />
      </span>
      <span className="mt-1 block text-xs text-muted-foreground"><b className="font-numeric text-foreground">{count}</b> {objection ? `Nein, für einen Einspruch nötig ${votes.required}` : `Ja, nötig ${votes.required}`}</span>
    </span>
  );
}

function Row({ world, entry, doors }: { world: World | null; entry: CalendarEntry; doors: CalendarDoors }) {
  const bill = billOf(world, entry);
  // A stage ahead as it would go today; one behind as it went.
  const record = useMemo(() => entry.record ?? (world && bill?.status === 'pending' ? previewProcedure(world, bill).find(item => item.stage === entry.stage) : undefined), [world, bill, entry]);
  const word = !bill ? null
    : entry.result ? (entry.result === 'passed' ? 'durch' : 'gescheitert')
      : record ? (record.passed ? 'Mehrheit' : billOutlook(world!, bill, record).word) : null;
  const tone = entry.result === 'failed' ? 'text-destructive' : record && !record.passed ? 'text-warning' : 'text-primary';
  const open = bill && world && isPlan(world, bill) ? () => doors.onOpenBill(bill.id) : entry.kind === 'media' && !entry.result ? doors.onOpenPress : null;
  const inside = (
    <>
      <span className="flex w-7 shrink-0 justify-center pt-0.5"><Mark world={world} entry={entry} size="large" /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-sm font-semibold leading-snug">{entry.title}</span>
          {word && <span className={cn('shrink-0 text-xs font-semibold', tone)}>{word}</span>}
        </span>
        <span className="block text-xs text-muted-foreground">
          {[entry.own && bill ? 'dein Vorhaben' : null, entry.note, entry.expected ? 'falls alles davor durchgeht' : null].filter(Boolean).join(' · ')}
        </span>
        {bill && record?.votes && (record.kind === 'bundestag' || record.kind === 'bundesrat')
          ? <Votes votes={record.votes} passed={record.passed} objection={world?.procedures?.[bill.procedure]?.stages[record.stage]?.rule === 'objection'} />
          : bill && record && !record.passed && <span className="mt-1 block text-xs text-warning"><GlossaryText text={record.note} /></span>}
      </span>
      {open && <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
    </>
  );
  return (
    <li>
      {open
        ? <button type="button" onClick={open} className="flex w-full items-start gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-primary">{inside}</button>
        : <div className="flex items-start gap-3 px-2 py-2.5">{inside}</div>}
    </li>
  );
}

export function DayCards({ world, days, selected, onSelect, doors }: {
  world: World | null;
  days: { key: string; entries: CalendarEntry[] }[];
  selected: string | null;
  onSelect: (key: string) => void;
  doors: CalendarDoors;
}) {
  const row = useRef<HTMLOListElement>(null);
  const settle = useRef(0);
  const single = () => !!row.current && row.current.clientWidth < 640;
  // The chosen day's card comes to the middle; on a wide screen all of them stand in view already.
  useEffect(() => {
    const box = row.current;
    const card = selected && box?.querySelector<HTMLElement>(`[data-card="${selected}"]`);
    if (!box || !card || typeof box.scrollTo !== 'function') return;
    box.scrollTo({ left: card.offsetLeft - box.offsetLeft - (box.clientWidth - card.offsetWidth) / 2, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [selected]);
  useEffect(() => () => window.clearTimeout(settle.current), []);
  // A swipe through the cards moves the day on the sheet, once it has come to rest.
  const onScroll = () => {
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const box = row.current;
      if (!box || !single()) return;
      const middle = box.scrollLeft + box.clientWidth / 2;
      const nearest = [...box.querySelectorAll<HTMLElement>('[data-card]')].map(card => ({ key: card.dataset.card!, away: Math.abs(card.offsetLeft - box.offsetLeft + card.offsetWidth / 2 - middle) })).sort((a, b) => a.away - b.away)[0];
      if (nearest && nearest.key !== selected) onSelect(nearest.key);
    }, 140);
  };
  return (
    <ol ref={row} onScroll={onScroll} aria-label="Tage des Monats"
      className="decision-hand -mx-4 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto px-4 pb-1 sm:-mx-0 sm:px-0 xl:flex-col xl:items-stretch xl:overflow-visible">
      {days.map(({ key, entries }) => {
        const kinds = [...new Set(entries.map(entry => KIND[entry.kind].label))];
        return (
          <li key={key} data-card={key} className={cn('shrink-0 snap-center rounded-2xl border bg-card p-3 transition-colors duration-300 sm:w-80 xl:w-auto', days.length > 1 ? 'w-[88%]' : 'w-full', key === selected ? 'border-primary/60' : 'border-border')}>
            <div className="flex items-baseline justify-between gap-3 px-2 pt-1">
              <h2 className="font-serif text-xl leading-tight">{key === NO_DAY ? 'Im Lauf des Monats' : longDay(key)}</h2>
              <span className="shrink-0 text-xs text-muted-foreground">{kinds.length === 1 && kinds[0]}</span>
            </div>
            <ul className="mt-1 divide-y divide-border">{entries.map((entry, index) => <Row key={index} world={world} entry={entry} doors={doors} />)}</ul>
          </li>
        );
      })}
    </ol>
  );
}
