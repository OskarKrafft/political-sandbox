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
import { Panel, SceneHead } from './CoalitionFrame';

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

/**
 * The signed agreement (design: the start of a government as a result, not a
 * form): the starting conditions it computes, the cabinet by party, the
 * priorities, the protocol, and the way on to the team.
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
  const allocation = agreement.ministryAllocation as Record<string, string>;
  // The Chancellery goes with the chancellor; the ministries are what was negotiated.
  const ministries = Object.keys(allocation).filter(ministry => ministry !== 'Kanzleramt');
  const ours = ministries.filter(ministry => allocation[ministry] === ctx.player);
  const assessment = agreement.assessment;
  const better = assessment ? assessment.playerUtility >= assessment.playerFairUtility : null;
  return (
    <div className="space-y-8">
      <SceneHead kicker={kicker} title="Koalitionsvertrag unterzeichnet"
        lead={`${coalitionLead(ctx, parties)} und ${ours.length} von ${ministries.length} Ministerien – ${agreement.negotiationRounds} ${agreement.negotiationRounds === 1 ? 'Verhandlungsrunde' : 'Verhandlungsrunden'}.`} />

      {assessment && (
        <section aria-label="Startbedingungen" className="grid grid-cols-3 items-start gap-2 sm:gap-3 xl:grid-cols-4 [&>*:last-child:nth-child(4)]:col-span-3 xl:[&>*:last-child:nth-child(4)]:col-span-1">
          <div className="rounded-2xl border border-border bg-card p-3 sm:p-4">
            <p className="text-xs text-muted-foreground">Zufriedenheit: {partyName(ctx, ctx.partner)}</p>
            <p className="font-numeric text-2xl font-semibold sm:text-3xl">{Math.round(assessment.partnerSatisfaction)}</p>
            <p className="hidden text-xs text-muted-foreground sm:block">{assessment.partnerUtility >= assessment.partnerFairUtility ? 'Besser' : 'Schlechter'} als ein fairer Kompromiss für {withArticle(partyName(ctx, ctx.partner), 'accusative')}.</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-3 sm:p-4">
            <p className="text-xs text-muted-foreground">Stimmung der Mitglieder: {partyName(ctx, ctx.player)}</p>
            <p className="font-numeric text-2xl font-semibold sm:text-3xl">{Math.round(assessment.memberApproval)}</p>
            <p className="hidden text-xs text-muted-foreground sm:block">{better ? 'Besser' : 'Schlechter'} als ein fairer Kompromiss für {withArticle(partyName(ctx, ctx.player), 'accusative')}.</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-3 sm:p-4">
            <p className="text-xs text-muted-foreground">Stabilität der Koalition</p>
            <p className="font-numeric text-2xl font-semibold sm:text-3xl">{agreement.stabilityAtSigning}</p>
            <p className="hidden text-xs text-muted-foreground sm:block">Bei null zerbricht die Koalition.</p>
          </div>
          {agreement.memberVote && <VoteSummary ctx={ctx} vote={agreement.memberVote} title="Mitgliedervotum" />}
        </section>
      )}

      {team && team.length > 0 && (
        <Panel title="Dein Team" label="Dein Team">
          <ul className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {team.map(seat => (
              <li key={seat.office} className="flex min-w-0 items-center gap-3">
                <Portrait person={seat.person} size="sm" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{seat.person.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{seat.office}</span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Panel title="Das Kabinett" label="Das Kabinett">
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <li className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm" style={{ boxShadow: `inset 3px 0 0 ${partyColour(ctx.leading)}` }}>
              <span className="min-w-0 truncate font-medium">Kanzleramt</span>
            </li>
            {ministries.map(ministry => {
              const party = allocation[ministry];
              const own = party === ctx.player;
              return (
                <li key={ministry} className={cn('flex items-center gap-2 rounded-lg border px-3 py-2 text-sm', own ? 'border-primary/40 bg-primary/10 font-semibold' : 'border-border bg-background')} style={{ boxShadow: `inset 3px 0 0 ${partyColour(party)}` }}>
                  <span className="min-w-0 truncate">{ministry}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-1 rounded-sm" style={{ backgroundColor: partyColour(ctx.player) }} aria-hidden="true" />{partyName(ctx, ctx.player)}: {ours.length}{ctx.leading === ctx.player ? ' und das Kanzleramt' : ''}</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-1 rounded-sm" style={{ backgroundColor: partyColour(ctx.partner) }} aria-hidden="true" />{partyName(ctx, ctx.partner)}: {ministries.length - ours.length}{ctx.leading === ctx.player ? '' : ' und das Kanzleramt'}</span>
          </p>
        </Panel>
        <div className="space-y-4">
          <Panel title="Schwerpunkte im Vertrag">
            <ul className="space-y-2.5">
              {CLUSTERS.filter(cluster => agreement.policyPriorities[cluster]).map(cluster => {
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
          </Panel>
          <Narrator text={better === null ? 'Unterschrieben ist unterschrieben. Ab jetzt zählt, was daraus wird.'
            : better ? `Mehr herausgeholt, als uns nach Sitzen zusteht. ${partyName(ctx, ctx.partner)} wird sich das merken – im Guten wie im Schlechten.`
            : 'Nicht alles, was wir wollten. Aber es trägt, und die Basis zieht mit. Fürs Erste.'} />
        </div>
      </div>

      {agreement.protocol && (
        <details className="rounded-2xl border border-border bg-card p-5">
          <summary className="cursor-pointer font-semibold">Verhandlungsverlauf ({agreement.negotiationRounds} {agreement.negotiationRounds === 1 ? 'Runde' : 'Runden'})</summary>
          <div className="mt-4"><NegotiationProtocol ctx={ctx} turns={agreement.protocol} /></div>
        </details>
      )}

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
