"use client";

import { useMemo, useState } from 'react';
import type { World } from '@/lib/types/world';
import { bundesratBlocs, landsView } from '@/lib/game-engine/laender-view';
import { previewEveryStage } from '@/lib/game-engine/world/legislation';
import { landElectionToday, upcomingLandElections } from '@/lib/game-engine/world/laender';
import { partyAccusative } from '@/lib/game-engine/world/parties';
import { monthLabel } from '@/lib/game-engine/world/fiscal';
import { GermanyMap, type MapMode } from '@/components/map/GermanyMap';
import { cn } from '@/lib/utils';

/**
 * The Länder (design system: maps answer questions): who governs where, what
 * that means for the Bundesrat, and how the Länder would vote today on each
 * of the player's bills that still has to pass it.
 */
export function LaenderPanel({ world }: { world: World }) {
  const [mode, setMode] = useState<Exclude<MapMode, 'vote'>>('bloc');
  const lands = useMemo(() => landsView(world), [world]);
  const blocs = bundesratBlocs(world);
  const elections = useMemo(() => upcomingLandElections(world), [world]);
  const bills = useMemo(() => (world.proposals ?? [])
    .filter(proposal => proposal.author === world.meta.player && proposal.status === 'pending')
    .map(proposal => ({ proposal, record: previewEveryStage(world, proposal).find(entry => entry.kind === 'bundesrat') ?? null }))
    .filter(entry => entry.record), [world]);
  return (
    <section aria-label="Länder" className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold">Die Länder</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Sechzehn Landesregierungen, {blocs.total} Stimmen im Bundesrat. Zustimmungsgesetze brauchen {blocs.majority} Ja-Stimmen; ein Land stimmt einheitlich ab, eine uneinige Landeskoalition enthält sich. Jedes Land wählt nach seinem Kalender; die neue Regierung stimmt von da an im Bundesrat.
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <div className="rounded-2xl border border-border bg-card p-4">
          <div role="group" aria-label="Kartenansicht" className="mb-3 inline-flex rounded-lg border border-border p-0.5">
            {([['bloc', 'Bundesrat-Arithmetik'], ['government', 'Regierungen']] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}
                className={cn('rounded-md px-3 py-1 text-sm', mode === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>{label}</button>
            ))}
          </div>
          <GermanyMap lands={lands} mode={mode} label={mode === 'bloc' ? 'Bundesrat nach Regierungen' : 'Landesregierungen'} />
        </div>
        <div className="space-y-4">
          <dl className="grid grid-cols-3 gap-3">
            {([['Nur Koalition', blocs.coalition], ['Gemischt', blocs.mixed], ['Ohne Koalition', blocs.opposition]] as const).map(([label, value]) => (
              <div key={label} className="rounded-xl border border-border bg-card p-3">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="font-numeric text-2xl font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          {elections.length > 0 && (
            <section aria-label="Nächste Landtagswahlen" className="rounded-2xl border border-border bg-card p-4">
              <h3 className="font-display font-semibold">Nächste Landtagswahlen</h3>
              <p className="text-xs text-muted-foreground">Wahl heute: das Ergebnis der Bundestagswahl 2025 im Land, bewegt mit den bundesweiten Umfragen – dazu die persönlichen Stimmen der Regierungschefin oder des Regierungschefs (je beliebter, desto mehr) und, wenn eine Partei vorn liegt, mit der niemand regieren will, Wähler anderer Parteien, die sich hinter der Regierungspartei sammeln.</p>
              <ul className="mt-3 space-y-2 text-sm">
                {elections.slice(0, 4).map(entry => {
                  const today = landElectionToday(world, entry.land);
                  const top = Object.entries(today.shares).sort((a, b) => b[1] - a[1]).slice(0, 3);
                  const head = today.campaign.campaigner;
                  const party = head ? world.actors[head.party]?.displayName ?? head.party : '';
                  return (
                    <li key={entry.land}>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span><span className="font-medium">{entry.name}</span> · {monthLabel(world, entry.round)} · {entry.votes} Stimmen</span>
                        <span className="text-xs text-muted-foreground">{top.map(([id, share]) => `${world.actors[id]?.displayName ?? id} ${Math.round(share)} %`).join(' · ')}</span>
                      </div>
                      {head && (
                        <p className="text-xs text-muted-foreground">
                          {head.name ? `${head.role === 'successor' ? 'Nachfolge: ' : ''}${head.name} (${party}), Zustimmung ${Math.round(head.standing)} %` : `Ein neues Gesicht (${party})`}
                          {today.campaign.personal >= 0.5 ? ` · +${Math.round(today.campaign.personal)} Punkte persönlich` : ''}
                          {today.campaign.rally && today.campaign.rally.points >= 0.5 ? ` · +${Math.round(today.campaign.rally.points)} von Wählern, die ${partyAccusative(world, today.campaign.rally.against)} verhindern wollen` : ''}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          <section aria-label="Deine Entwürfe im Bundesrat" className="rounded-2xl border border-border bg-card p-4">
            <h3 className="font-display font-semibold">Deine Entwürfe im Bundesrat</h3>
            <p className="text-xs text-muted-foreground">Wie die Länder heute stimmen würden, wenn der Entwurf dort ankäme.</p>
            {bills.length ? (
              <ul className="mt-3 space-y-4">
                {bills.map(({ proposal, record }) => (
                  <li key={proposal.id} className="grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
                    <GermanyMap lands={landsView(world, record)} mode="vote" label={`Bundesrat heute: ${proposal.title}`} legend={false} />
                    <div>
                      <p className="font-medium">{proposal.title}</p>
                      <p className={cn('text-sm', record!.passed ? 'text-success' : 'text-warning')}>{record!.passed ? 'Mehrheit im Bundesrat' : 'Keine Mehrheit im Bundesrat'}: {record!.note}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-muted-foreground">Kein eigener Entwurf, der noch durch den Bundesrat muss.</p>}
          </section>
        </div>
      </div>
    </section>
  );
}
