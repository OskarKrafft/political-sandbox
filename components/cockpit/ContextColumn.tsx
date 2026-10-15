"use client";

import { useMemo } from 'react';
import { BarChart3, Map as MapIcon } from 'lucide-react';
import type { GameState } from '@/lib/types/game-state';
import type { Party } from '@/lib/types/enums';
import { PARTY_COLORS } from '@/lib/types/enums';
import { bundesratBlocs, landsView } from '@/lib/game-engine/laender-view';
import { teamOnDuty } from '@/lib/game-engine/team';
import { GermanyMap } from '@/components/map/GermanyMap';
import { Portrait } from '@/components/people/Portrait';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const de = (value: number, digits = 1) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

function Card({ title, action, children, label }: { title: string; action?: React.ReactNode; children: React.ReactNode; label?: string }) {
  return (
    <section aria-label={label ?? title} className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Every party in the polls, with its change since last month; the history one click away. */
export function PollsCard({ state, onHistory }: { state: GameState; onHistory: () => void }) {
  const previous = state.pollHistory.length > 1 ? state.pollHistory.at(-2)!.results : null;
  const rows = (Object.entries(state.polls) as [Party, number][]).filter(([, value]) => value > 0.4).sort((a, b) => b[1] - a[1]);
  const top = Math.max(...rows.map(([, value]) => value), 1);
  const names = (party: string) => state.world?.actors[party]?.displayName ?? party;
  return (
    <Card title="Umfragen" action={<Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={onHistory}><BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />Verlauf</Button>}>
      <ul className="space-y-1.5">
        {rows.map(([party, value]) => {
          const change = previous ? value - (previous[party] ?? value) : 0;
          return (
            <li key={party} className="grid grid-cols-[5.5rem_minmax(0,1fr)_3rem_2.4rem] items-center gap-2 text-sm">
              <span className={cn('truncate', party === state.world?.meta.player && 'font-semibold')}>{names(party)}</span>
              <span className="h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: `${(value / top) * 100}%`, background: (PARTY_COLORS as Record<string, string>)[party] ?? 'var(--color-muted-foreground)' }} /></span>
              <span className="font-numeric text-right">{de(value)} %</span>
              <span className={cn('font-numeric text-right text-xs', Math.abs(change) < 0.05 ? 'text-muted-foreground' : change > 0 ? 'text-success' : 'text-destructive')}>{Math.abs(change) < 0.05 ? '±0' : `${change > 0 ? '+' : '−'}${de(Math.abs(change))}`}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** The Bundesrat in one glance: which Länder the coalition governs alone, and the majority. */
export function BundesratCard({ state, onOpen }: { state: GameState; onOpen: () => void }) {
  const world = state.world;
  const lands = useMemo(() => (world ? landsView(world) : []), [world]);
  if (!world || !lands.length) return null;
  const blocs = bundesratBlocs(world);
  return (
    <Card title="Bundesrat" action={<Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={onOpen}><MapIcon className="h-3.5 w-3.5" aria-hidden="true" />Länder</Button>}>
      <p className="text-sm"><span className="font-numeric font-semibold">{blocs.coalition}</span> von {blocs.total} Stimmen aus Ländern, die nur Ihre Koalition regiert; nötig sind <span className="font-numeric font-semibold">{blocs.majority}</span>.</p>
      <GermanyMap className="mx-auto mt-2 max-w-[220px]" lands={lands} mode="bloc" label="Bundesrat nach Regierungen" numbers={false} />
    </Card>
  );
}

/** Who holds an office and how many assignments they can still take this month. */
export function TeamOnDuty({ state, onAssign }: { state: GameState; onAssign: (person: string) => void }) {
  const world = state.world;
  if (!world?.people) return null;
  // One line per person: a chair who also runs a ministry has one diary for both offices.
  const offices = teamOnDuty(world).map(entry => ({ ...entry, id: entry.person.id }));
  return (
    <Card title="Ihr Team im Dienst" label="Ihr Team im Dienst">
      <ul className="space-y-1">
        {offices.map(({ id, person, title, free, slots }) => (
          <li key={id}>
            <button type="button" onClick={() => onAssign(person.id)} disabled={!free} aria-label={`${person.name}, ${title}: ${free} ${free === 1 ? 'Auftrag' : 'Aufträge'} frei`}
              className="flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1 text-left hover:bg-muted disabled:opacity-60 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-primary">
              <Portrait person={person} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium leading-tight">{person.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{title}</span>
              </span>
              <span className="flex gap-0.5" aria-hidden="true">
                {Array.from({ length: slots }, (_, index) => <span key={index} className={cn('h-2 w-2 rounded-full', index < free ? 'bg-primary' : 'bg-muted-foreground/30')} />)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
