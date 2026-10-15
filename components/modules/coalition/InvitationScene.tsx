"use client";

import { useMemo } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import type { ElectionResult } from '@/lib/types/static-data';
import { MajorityHemicycle, type HemicycleParty } from '@/components/landing/MajorityHemicycle';
import { Narrator } from '@/components/press/PressReview';
import { Button } from '@/components/ui/button';
import { negotiationContext, partyName } from '@/lib/game-engine/negotiation';
import { openingNight } from '@/lib/game-engine/election';
import { Panel, SceneHead } from './CoalitionFrame';

// The 2025 Bundestag as it sits, seen from the president's chair: left to right.
const SEATING: { id: string; label: string; color: string }[] = [
  { id: 'LINKE', label: 'Die Linke', color: 'var(--color-party-linke)' },
  { id: 'SPD', label: 'SPD', color: 'var(--color-party-spd)' },
  { id: 'GRUNE', label: 'Grüne', color: 'var(--color-party-greens)' },
  { id: 'SSW', label: 'SSW', color: 'var(--color-party-ssw)' },
  { id: 'CDU', label: 'CDU/CSU', color: 'var(--color-party-cdu)' },
  { id: 'AFD', label: 'AfD', color: 'var(--color-party-afd)' },
];

const WING_WORD = (mood: number) => (mood >= 65 ? 'zuversichtlich' : mood >= 50 ? 'abwartend' : mood >= 35 ? 'skeptisch' : 'aufgebracht');

/**
 * The morning after (replaces the old "options" and "invitation" screens, which
 * repeated the evening's arithmetic twice): the Union invites the SPD, the
 * only majority without the AfD. The chamber stays playable, so the player can
 * check every other combination; beside it what the Union brings to the table
 * and what the SPD's own wings expect — all from the scenario's actors.
 */
export function InvitationScene({ election, moods, onAccept, onBack }: {
  election: ElectionResult;
  moods: Record<string, number>;
  onAccept: () => void;
  onBack: () => void;
}) {
  const ctx = useMemo(() => negotiationContext(null), []);
  const night = useMemo(() => openingNight(election), [election]);
  const parties: HemicycleParty[] = SEATING.map(party => ({ ...party, seats: election.results[party.id]?.seats ?? 0 })).filter(party => party.seats > 0);
  const partner = ctx.scenario.actors.find(actor => actor.id === ctx.partner)!;
  const salience = partner.preferences.salience;
  const priorities = [...ctx.scenario.issues].sort((a, b) => (salience[b.id] ?? 0) - (salience[a.id] ?? 0)).slice(0, 3);
  const { seats, memberVote } = ctx.scenario.params;
  const together = (seats[ctx.player] ?? 0) + (seats[ctx.partner] ?? 0);
  // Majorities the parties would not form: the arithmetic the player might try, and why it does not count.
  const ruledOut = useMemo(() => {
    const names = Object.fromEntries(night.parties.map(party => [party.id, party.name]));
    const seatsOf = Object.fromEntries(night.parties.map(party => [party.id, party.seats]));
    const all = Object.keys(seatsOf).filter(id => seatsOf[id] > 0);
    const found: { names: string; seats: number }[] = [];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const sum = seatsOf[all[i]] + seatsOf[all[j]];
      const key = [all[i], all[j]];
      if (sum >= night.majority && !night.majorities.some(entry => entry.parties.length === 2 && key.every(id => entry.parties.includes(id)))) found.push({ names: `${names[all[i]]} + ${names[all[j]]}`, seats: sum });
    }
    return found;
  }, [night]);

  return (
    <div className="space-y-8">
      <SceneHead
        kicker="Berlin, am Morgen nach der Wahl"
        title="Die Union lädt ein"
        lead={<>Als stärkste Fraktion lädt die CDU/CSU die SPD zu Sondierungsgesprächen ein. Rechnerisch gibt es nur eine Mehrheit ohne die AfD: Union und SPD, zusammen {together} von {election.totalSeats} Sitzen.</>}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Panel title="Probieren Sie es aus" label="Mehrheiten im Bundestag" className="p-4 sm:p-6">
          <MajorityHemicycle parties={parties} majority={election.majorityThreshold} initialCoalition={['CDU', 'SPD']} />
          {ruledOut.length > 0 && (
            <p className="mt-4 border-t border-border pt-3 text-sm text-muted-foreground">
              Rechnerisch auch: {ruledOut.map(entry => `${entry.names} (${entry.seats})`).join(', ')} – aber keine der anderen Parteien regiert mit der AfD, und die Union schließt die Linke aus (Unvereinbarkeiten, unter „Modellwerte“ einstellbar).
            </p>
          )}
        </Panel>

        <div className="space-y-4">
          <Panel title={`Was die ${partyName(ctx, ctx.partner)} mitbringt`}>
            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-muted p-3">
                <dt className="text-xs text-muted-foreground">Sitze Union · SPD</dt>
                <dd className="font-numeric text-2xl font-semibold">{seats[ctx.partner]} · {seats[ctx.player]}</dd>
              </div>
              <div className="rounded-xl bg-muted p-3">
                <dt className="text-xs text-muted-foreground">Ihr Verhandlungsgewicht</dt>
                <dd className="font-numeric text-2xl font-semibold">{Math.round(ctx.weights.player * 100)} %</dd>
              </div>
            </dl>
            <p className="mt-3 text-sm font-medium">Am wichtigsten ist der Union</p>
            <ul className="mt-1 flex flex-wrap gap-1.5">
              {priorities.map(issue => <li key={issue.id} className="rounded-full border border-border bg-background px-2.5 py-1 text-sm">{issue.label}</li>)}
            </ul>
            <p className="mt-3 text-sm font-medium">Ihre roten Linien</p>
            <ul className="mt-1 space-y-1 text-sm">
              {(partner.redLines ?? []).map(line => (
                <li key={line.label} className="flex gap-2"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-sm bg-nein" aria-hidden="true" />{line.label}</li>
              ))}
            </ul>
          </Panel>

          <Panel title="Was Ihre Partei erwartet">
            <ul className="space-y-2">
              {ctx.wings.map(wing => {
                const mood = moods[wing.actor.id] ?? 50;
                return (
                  <li key={wing.actor.id} className="grid grid-cols-[minmax(0,1fr)_7rem_5.5rem] items-center gap-3 text-sm">
                    <span className="truncate font-medium">{wing.actor.displayName}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true"><span className="block h-full rounded-full bg-party-spd" style={{ width: `${mood}%` }} /></span>
                    <span className="text-right text-muted-foreground">{WING_WORD(mood)}</span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-sm text-muted-foreground">Über den Vertrag stimmen am Ende die Mitglieder ab – nötig ist mehr als {Math.round(memberVote.threshold * 100)} % (zum Vergleich: {memberVote.source}). Die Union kennt diese Hürde.</p>
          </Panel>

          <Narrator text={`Wir sind die einzige Mehrheit ohne die AfD. Das ist unser Verhandlungsgewicht – nicht die ${(election.results.SPD?.percentage ?? 0).toLocaleString('de-DE')} Prozent.`} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
        <Button variant="ghost" className="gap-1.5" onClick={onBack}><ArrowLeft className="h-4 w-4" aria-hidden="true" />Zurück zum Wahlabend</Button>
        <Button size="lg" className="group h-12 gap-1" onClick={onAccept}>Einladung annehmen<ChevronRight className="h-5 w-5 transition-transform group-hover:translate-x-1" aria-hidden="true" /></Button>
      </div>
    </div>
  );
}
