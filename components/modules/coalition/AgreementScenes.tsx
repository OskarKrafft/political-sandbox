"use client";

import { subjectName, verbFor, withArticle } from '@/lib/game-engine/world/party-names';
import { ChevronRight, Pencil } from 'lucide-react';
import { Portrait, type PortraitPerson } from '@/components/people/Portrait';
import type { CoalitionAgreement } from '@/lib/types/game-state';
import type { NegotiationSession } from '@/lib/types/negotiation';
import { CLUSTERS, clusterLabel, partyColour, partyName, turnStatement, type NegotiationContext } from '@/lib/game-engine/negotiation';
import { Narrator } from '@/components/press/PressReview';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LEVEL_LABEL, NegotiationProtocol, VoteSummary } from './NegotiationParts';
import { Fold, Panel, SceneHead } from './CoalitionFrame';
import { moodWord } from '@/lib/game-engine/cockpit';
import { useDetailLevel } from '@/lib/store/uiPreferences';

const LEVEL_WIDTH = { high: '100%', medium: '62%', low: '30%' } as const;

/**
 * The delegation at work (quick mode): the computed protocol replayed turn by
 * turn as a feed, with the round and the members' forecast. Nothing here is
 * decided by the animation; it only shows what `runDelegation` computed.
 */
export function DelegationReplay({ ctx, session, progress }: { ctx: NegotiationContext; session: NegotiationSession | null; progress: number }) {
  const turns = session?.turns ?? [];
  const shownCount = turns.length ? Math.min(turns.length, Math.max(1, Math.ceil((progress / 100) * turns.length))) : 0;
  const shown = turns.slice(0, shownCount);
  const latest = shown.at(-1);
  const maxRounds = session?.maxRounds ?? ctx.scenario.params.rounds;
  return (
    <div className="space-y-8">
      <SceneHead kicker="Sondierung und Koalitionsverhandlungen" title="Die Delegation verhandelt"
        lead={`Deine Delegation verhandelt nach deinem Mandat mit der ${partyName(ctx, ctx.partner)}. Jeder Schritt ist gerechnet: Angebote, Antworten und die Prognose für das Mitgliedervotum.`} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="Verlauf" label="Verlauf der Verhandlungen">
          <ol className="space-y-3" aria-live="polite">
            {shown.map((turn, index) => (
              <li key={index} className={cn('animate-fade-in rounded-xl border-l-4 bg-background px-4 py-3', index === shown.length - 1 ? 'shadow-sm' : 'opacity-80')} style={{ borderLeftColor: partyColour(turn.by) }}>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Runde {turn.round} · {partyName(ctx, turn.by)}</p>
                <p className={cn('mt-1', index === shown.length - 1 ? 'text-base' : 'text-sm')}>{turnStatement(ctx, turn)}</p>
              </li>
            ))}
          </ol>
          {session?.status === 'vote_failed' && progress >= 100 && (
            <p className="mt-4 rounded-lg border border-destructive/40 bg-nein-surface p-3 text-sm">Die Mitglieder lehnen jeden erreichbaren Vertrag ab. Bereite die Verhandlungen neu vor.</p>
          )}
        </Panel>
        <div className="space-y-4">
          <Panel title="Runde">
            <ol className="flex gap-1.5" aria-label={`Runde ${latest?.round ?? 1} von ${maxRounds}`}>
              {Array.from({ length: maxRounds }, (_, index) => (
                <li key={index} className={cn('h-2 flex-1 rounded-full', index < (latest?.round ?? 1) ? 'bg-primary' : 'bg-muted')} />
              ))}
            </ol>
            <p className="mt-2 font-numeric text-sm text-muted-foreground">Runde {latest?.round ?? 1} von {maxRounds}</p>
          </Panel>
          {latest && <VoteSummary ctx={ctx} vote={latest.vote} title="Mitgliedervotum (Prognose)" />}
          <Narrator text="Die ersten Angebote sind Theater. Interessant wird es ab der dritten Runde." />
        </div>
      </div>
    </div>
  );
}

/** "Die Große Koalition steht. Die CDU/CSU stellt den Kanzler, die SPD den Vizekanzler" — or, in a later term, any coalition. */
function coalitionLead(ctx: NegotiationContext, parties?: string[]): string {
  const members = parties?.length ? parties : [ctx.leading, ctx.leading === ctx.player ? ctx.partner : ctx.player];
  if (members.length === 2 && members.includes('CDU') && members.includes('SPD') && ctx.leading === 'CDU') {
    return `Die Große Koalition steht. Die ${partyName(ctx, 'CDU')} stellt den Kanzler, die ${partyName(ctx, 'SPD')} den Vizekanzler`;
  }
  const names = members.map(party => partyName(ctx, party)).join(', ').replace(/, ([^,]+)$/, ' und $1');
  const own = partyName(ctx, ctx.player);
  return ctx.leading === ctx.player
    ? `Die Koalition steht: ${names}. ${subjectName(own)} ${verbFor(own, 'stellt', 'stellen')} die Kanzlerschaft`
    : `Die Koalition steht: ${names}. Das Kanzleramt geht an ${withArticle(partyName(ctx, ctx.leading), 'accusative')}, ${withArticle(own, 'nominative')} ${verbFor(own, 'stellt', 'stellen')} die Vizekanzlerschaft`;
}

/** An office as it reads under a face: the ministry's field, long titles with a place to break. */
const officeLabel = (office: string) => office.replace(/^Ministerium /, '').replace('Generalsekretariat', 'General\u00ADsekretariat').replace('Fraktionsvorsitz', 'Fraktions\u00ADvorsitz').replace('Verteidigung', 'Vertei\u00ADdigung').replace('Landwirtschaft', 'Land\u00ADwirtschaft');
const TONE = { good: 'text-success', ok: 'text-foreground', warn: 'text-warning', bad: 'text-destructive' } as const;
const listed = (items: string[]) => items.join(', ').replace(/, ([^,]+)$/, ' und $1');

/**
 * The signed agreement (design: the start of a government as a result, not a form). It answers what a player asks
 * after the talks, in this order: was it worth it, what do we get and who does it, what did the others get, does it
 * hold. Who shapes which field and the course of the talks wait behind one line each (review of December 29, 2026,
 * finding 11: the contract was 3.6 phone screens long before the first month).
 */
export function AgreementScene({ ctx, agreement, onContinue, kicker = 'Berlin, März 2025', parties, team, onSwearIn }: {
  ctx: NegotiationContext; agreement: CoalitionAgreement;
  /** Without `onSwearIn`: on to the team screen. With it: the second way, to change the proposed team. */
  onContinue: () => void;
  /** The team the leadership proposes (December 16): shown here and sworn in with one tap, so the team screen is optional. */
  team?: { office: string; person: PortraitPerson }[];
  onSwearIn?: () => void;
  /** Where and when (a later term: its month). */
  kicker?: string;
  /** All the coalition's parties when there are more than the two at the table (a later term). */
  parties?: string[];
}) {
  const plain = useDetailLevel() === 'simple';
  const allocation = agreement.ministryAllocation as Record<string, string>;
  // The Chancellery goes with the chancellor; the ministries are what was negotiated.
  const ministries = Object.keys(allocation).filter(ministry => ministry !== 'Kanzleramt');
  const ours = ministries.filter(ministry => allocation[ministry] === ctx.player);
  const others = (parties?.length ? parties : [ctx.partner]).filter(party => party !== ctx.player)
    .map(party => ({ party, held: [...(party === ctx.leading ? ['Kanzleramt'] : []), ...ministries.filter(ministry => allocation[ministry] === party)] }))
    .filter(entry => entry.held.length > 0);
  const assessment = agreement.assessment;
  const better = assessment ? assessment.playerUtility >= assessment.playerFairUtility : null;
  const own = partyName(ctx, ctx.player);
  const partner = partyName(ctx, ctx.partner);
  const shaped = CLUSTERS.filter(cluster => agreement.policyPriorities[cluster]);
  const ourFields = shaped.filter(cluster => agreement.policyPriorities[cluster]!.owningParty === ctx.player).map(cluster => clusterLabel(ctx, cluster));
  const insisted = ctx.declaredMinistry && allocation[ctx.declaredMinistry] === ctx.player ? ctx.declaredMinistry : null;
  const moods = assessment ? [
    { label: `Stimmung bei ${withArticle(partner, 'dative')}`, value: assessment.partnerSatisfaction, said: moodWord('partner', assessment.partnerSatisfaction) },
    { label: 'Deine Mitglieder', value: assessment.memberApproval, said: moodWord('members', assessment.memberApproval) },
    { label: 'Die Koalition', value: agreement.stabilityAtSigning, said: moodWord('coalition', agreement.stabilityAtSigning) },
  ] : [];
  return (
    <div className="space-y-5">
      <SceneHead kicker={kicker} title="Koalitionsvertrag unterzeichnet"
        lead={`${coalitionLead(ctx, parties)} und ${ours.length} von ${ministries.length} Ministerien.${insisted ? ` Das Ressort, auf das du bestanden hast, gehört dir: ${insisted}.` : ''}`} />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-6">
          <section aria-label="Dein Team" className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <h2 className="font-display text-lg font-semibold">Das bekommt {withArticle(own, 'nominative')}</h2>
            {team && team.length > 0 ? (
              <ul className="mt-3 grid grid-cols-4 gap-x-1.5 gap-y-3 sm:grid-cols-5">
                {team.map(seat => (
                  <li key={seat.office} title={`${seat.person.name}, ${seat.office}`} className="flex min-w-0 flex-col items-center text-center">
                    <Portrait person={seat.person} size="lg" />
                    <span className="mt-1.5 block w-full text-xs font-semibold leading-tight">{officeLabel(seat.office)}</span>
                    <span className="block w-full truncate text-[11px] text-muted-foreground"><span className="sr-only">{seat.person.name.split(' ').slice(0, -1).join(' ')} </span>{seat.person.name.split(' ').at(-1)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {ours.map(ministry => <li key={ministry} className="rounded-full border border-border bg-background px-3 py-1 text-sm">{ministry}</li>)}
              </ul>
            )}
            {others.map(({ party, held }) => (
              <p key={party} className="mt-4 border-l-[3px] pl-3 text-sm text-muted-foreground" style={{ borderLeftColor: partyColour(party) }}>
                <strong className="font-semibold text-foreground">Das geht an {withArticle(partyName(ctx, party), 'accusative')}:</strong> {listed(held)}.
              </p>
            ))}
          </section>

        <div className="space-y-4">
          <Narrator text={better === null ? 'Unterschrieben ist unterschrieben. Ab jetzt zählt, was daraus wird.'
            : better ? `Mehr herausgeholt, als uns nach Sitzen zusteht. ${partner} wird sich das merken – im Guten wie im Schlechten.`
            : 'Nicht alles, was wir wollten. Aber es trägt, und die Basis zieht mit. Fürs Erste.'} />
          {assessment && (
            <section aria-label="Startbedingungen" className="space-y-3">
              {agreement.memberVote && <VoteSummary ctx={ctx} vote={agreement.memberVote} title="Mitgliedervotum" brief />}
              <dl className="divide-y divide-border rounded-2xl border border-border bg-card px-4 text-sm">
                {moods.map(mood => (
                  <div key={mood.label} className="flex items-baseline justify-between gap-3 py-2.5">
                    <dt className="text-muted-foreground">{mood.label}</dt>
                    <dd className={cn('font-semibold', TONE[mood.said.tone])}>{mood.said.word}{!plain && <span className="ml-2 font-numeric text-foreground">{Math.round(mood.value)}</span>}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <Fold title="Wer welches Thema prägt" point={ourFields.length ? `Eure Handschrift: ${ourFields.join(' · ')}` : `Alle Schwerpunkte setzt ${withArticle(partner, 'nominative')}`}>
            <ul className="space-y-2.5">
              {shaped.map(cluster => {
                const priority = agreement.policyPriorities[cluster]!;
                return (
                  <li key={cluster} className="text-sm">
                    <div className="flex items-baseline justify-between gap-2">
                      <span>{clusterLabel(ctx, cluster)}</span>
                      <span className={cn('shrink-0 text-xs font-semibold', priority.owningParty === ctx.player ? 'text-primary' : 'text-foreground')}>{partyName(ctx, priority.owningParty)} · {LEVEL_LABEL[priority.level]}</span>
                    </div>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <span className="block h-full rounded-full" style={{ width: LEVEL_WIDTH[priority.level], background: partyColour(priority.owningParty) }} />
                    </span>
                  </li>
                );
              })}
            </ul>
          </Fold>
          {agreement.protocol && (
            <Fold title="Wie es dazu kam" point={`${agreement.negotiationRounds} ${agreement.negotiationRounds === 1 ? 'Verhandlungsrunde' : 'Verhandlungsrunden'}, Zug um Zug`}>
              <NegotiationProtocol ctx={ctx} turns={agreement.protocol} />
            </Fold>
          )}
        </div>
      </div>

      {/* The way on stays in reach at the foot of the screen: on a phone the contract is long. */}
      <div className="sticky bottom-0 z-20 -mx-4 flex items-center justify-end gap-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:gap-3 sm:px-0 sm:pt-5">
        {onSwearIn ? (
          <>
            <Button variant="outline" className="h-12 gap-2 px-3 sm:px-4" onClick={onContinue}><Pencil className="h-4 w-4" aria-hidden="true" />Team ändern</Button>
            <Button size="lg" className="group h-12 gap-1 px-4 sm:px-6" onClick={onSwearIn}>Regierung vereidigen<ChevronRight className="hidden h-5 w-5 transition-transform group-hover:translate-x-1 sm:block" aria-hidden="true" /></Button>
          </>
        ) : (
          <Button size="lg" className="group h-12 gap-1" onClick={onContinue}>Kabinett bilden<ChevronRight className="h-5 w-5 transition-transform group-hover:translate-x-1" aria-hidden="true" /></Button>
        )}
      </div>
    </div>
  );
}
