"use client";

import { useMemo } from 'react';
import { BarChart3, Handshake, Map as MapIcon } from 'lucide-react';
import type { GameState } from '@/lib/types/game-state';
import type { Party } from '@/lib/types/enums';
import { PARTY_COLORS } from '@/lib/types/enums';
import { bundesratBlocs, landsView } from '@/lib/game-engine/laender-view';
import { freeAssignments, suggestedTalk, type SuggestedTalk } from '@/lib/game-engine/team';
import { withArticle } from '@/lib/game-engine/world/party-names';
import { officeTitle } from '@/lib/game-engine/world/people-core';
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
      {/* The 69 votes as one bar: sure (gold), shared with others (hatched), without the coalition's parties; the line marks the majority. */}
      <div className="relative pt-4" role="img" aria-label={`Bundesrat: ${blocs.coalition} sichere Stimmen, ${blocs.mixed} aus gemischt regierten Ländern, ${blocs.opposition} ohne deine Koalitionsparteien; Mehrheit ab ${blocs.majority} von ${blocs.total}.`}>
        <span className="absolute top-0 -translate-x-1/2 text-[10px] font-semibold text-[var(--color-majority-ink)]" style={{ left: `${(blocs.majority / blocs.total) * 100}%` }}>{blocs.majority}</span>
        <div className="flex h-3 overflow-hidden rounded-full bg-muted">
          <span className="kpi-fill h-full" style={{ width: `${(blocs.coalition / blocs.total) * 100}%`, background: 'var(--color-majority)' }} />
          <span className="bundesrat-mixed h-full" style={{ width: `${(blocs.mixed / blocs.total) * 100}%` }} />
        </div>
        <span className="absolute bottom-[-3px] top-3.5 w-0.5 -translate-x-1/2 rounded bg-[var(--color-majority-ink)]" style={{ left: `${(blocs.majority / blocs.total) * 100}%` }} aria-hidden="true" />
      </div>
      <p className="mt-2 text-sm">
        {blocs.coalition >= blocs.majority
          ? <>Deine Koalition hat <strong className="font-numeric">{blocs.coalition}</strong> sichere Stimmen – eine eigene Mehrheit.</>
          : <><strong className="font-numeric">{blocs.coalition}</strong> sichere Stimmen, <strong className="font-numeric">{blocs.majority}</strong> nötig. Für Zustimmungsgesetze brauchst du Länder, in denen andere mitregieren.</>}
      </p>
      <GermanyMap className="mx-auto mt-2 max-w-[220px]" lands={lands} mode="bloc" label="Bundesrat nach Regierungen" numbers={false} />
    </Card>
  );
}

/** Who holds an office and how many assignments they can still take this month. */
/**
 * "Vorschlag deines Teams" (concept art board 2, audit December 15): one
 * proposal instead of the whole team, namely the talk the team would hold
 * for a bill a decider rejects today, with who is free this month. Every
 * other assignment waits one tap away (the team and the Team tab).
 */
export function TeamProposal({ state, onTalk, onAssign, onTeam, embedded = false }: {
  state: GameState;
  /** On the desk (`Desk`) the row above is the card's head. */
  embedded?: boolean;
  /** Opens the assignment for the proposed talk. */
  onTalk: (talk: SuggestedTalk) => void;
  /** Opens the assignment dialog without a person. */
  onAssign: () => void;
  /** Opens the Team tab. */
  onTeam: () => void;
}) {
  const world = state.world;
  const talk = useMemo(() => (world?.people ? suggestedTalk(world) : null), [world]);
  if (!world?.people) return null;
  const open = freeAssignments(world);
  const wrap = (content: React.ReactNode) => (embedded ? <section aria-label="Vorschlag deines Teams">{content}</section> : (
    <Card title="Vorschlag deines Teams" label="Vorschlag deines Teams"
      action={<button type="button" onClick={onTeam} className="rounded text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Team ›</button>}>{content}</Card>
  ));
  return wrap(
    <>
      {talk ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <Portrait person={talk.person} size="sm" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold leading-tight">{talk.person.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{officeTitle(talk.office)}</span>
            </span>
          </div>
          <p className="text-sm leading-snug">Ich spreche mit {world.actors[talk.actor]?.kind === 'party' ? withArticle(talk.actorName, 'dative') : talk.actorName} über „{talk.proposal.title}“.</p>
          <p className="text-xs text-muted-foreground">{talk.reasons[0]}{talk.risk ? `. ${talk.risk}.` : '.'}</p>
          <Button variant="outline" size="sm" className="w-full gap-1.5" onClick={() => onTalk(talk)}><Handshake className="h-3.5 w-3.5" aria-hidden="true" />Ins Gespräch schicken</Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{!open ? 'Alle Aufträge dieses Monats sind vergeben.'
          : (world.meta.governingParties as string[]).includes(world.meta.player) ? 'Kein Gespräch drängt. Auftritte, Basisarbeit und Ressortarbeit vergibst du selbst.'
            : 'Kein Gespräch drängt. Auftritte, Basisarbeit und Kleine Anfragen vergibst du selbst.'}</p>
      )}
      {open > 0 && (
        <button type="button" onClick={onAssign} className="mt-3 flex w-full items-center justify-between rounded-lg border-t border-border pt-3 text-left text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span><span className="font-numeric font-semibold text-primary">{open}</span> {open === 1 ? 'Auftrag' : 'Aufträge'} frei in diesem Monat</span>
          <span className="font-medium text-primary">Aufträge vergeben ›</span>
        </button>
      )}
    </>,
  );
}
