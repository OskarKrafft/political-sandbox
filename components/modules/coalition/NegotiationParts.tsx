import type { Ministry } from '@/lib/types/enums';
import type { CoalitionPackage, MemberVote, NegotiationTurn, PriorityLevel } from '@/lib/types/negotiation';
import { CLUSTERS, clusterLabel, partyName, turnStatement, type NegotiationContext } from '@/lib/game-engine/negotiation';
import { cn } from '@/lib/utils';

export const LEVEL_LABEL: Record<PriorityLevel, string> = { high: 'Hoch', medium: 'Mittel', low: 'Niedrig' };

const percent = (share: number) => `${Math.round(share * 100)} %`;

const partyColour = (party: string) => (party === 'SPD' ? 'var(--color-party-spd)' : party === 'CDU' ? 'var(--color-party-cdu)' : 'var(--color-muted-foreground)');

/** Portfolios and cluster leadership of a package, side by side. */
export function PackageSummary({ ctx, pkg, declared }: { ctx: NegotiationContext; pkg: CoalitionPackage; declared?: Ministry | null }) {
  const sides = [ctx.player, ctx.partner];
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ministerien</h3>
        {sides.map(party => {
          const held = ctx.ministries.filter(ministry => pkg.ministryAllocation[ministry] === party);
          return (
            <div key={party} className="rounded-xl border border-border bg-background p-3" style={{ boxShadow: `inset 3px 0 0 ${partyColour(party)}` }}>
              <p className="mb-2 text-sm font-semibold">{partyName(ctx, party)} <span className="font-normal text-muted-foreground">· {held.length}{party === ctx.leading ? ' und das Kanzleramt' : ''}</span></p>
              <div className="flex flex-wrap gap-1.5">
                {held.map(ministry => (
                  <span key={ministry} className={cn('rounded-md border px-2 py-1 text-xs', declared === ministry ? 'border-primary bg-primary/10 font-semibold' : 'border-border bg-card')}>
                    {ministry}{declared === ministry ? ' ★' : ''}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Schwerpunkte im Vertrag</h3>
        <ul className="space-y-1.5">
          {CLUSTERS.map(cluster => {
            const priority = pkg.policyPriorities[cluster];
            return (
              <li key={cluster} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm" style={{ boxShadow: `inset 3px 0 0 ${partyColour(priority.owningParty)}` }}>
                <span>{clusterLabel(ctx, cluster)}</span>
                <span className={cn('shrink-0 text-xs font-semibold', priority.owningParty === ctx.player ? 'text-party-spd' : 'text-foreground')}>
                  {partyName(ctx, priority.owningParty)} · {LEVEL_LABEL[priority.level]}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** Member vote (forecast or result): the yes share against the threshold, and each wing. */
export function VoteSummary({ ctx, vote, title }: { ctx: NegotiationContext; vote: MemberVote; title: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 text-sm" aria-label={title} role="group">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs text-muted-foreground">{title}</span>
        <span className={cn('font-numeric text-2xl font-semibold', vote.passed ? 'text-success' : 'text-destructive')}>{percent(vote.yes)} Ja</span>
      </div>
      <div className="relative mt-2 h-2 rounded-full bg-muted" aria-hidden="true">
        <span className={cn('block h-full rounded-full', vote.passed ? 'bg-success' : 'bg-destructive')} style={{ width: `${Math.min(100, vote.yes * 100)}%` }} />
        <span className="absolute -top-1 h-4 w-0.5 bg-foreground" style={{ left: `${vote.threshold * 100}%` }} />
      </div>
      <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
        {ctx.wings.map(wing => (
          <li key={wing.actor.id} className="flex justify-between gap-2">
            <span className="truncate">{wing.actor.displayName}</span>
            <span className="font-numeric">{percent(vote.byWing[wing.actor.id] ?? 0)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">Nötig: mehr als {percent(vote.threshold)}. {ctx.scenario.params.memberVote.source}.</p>
    </div>
  );
}

const MOVE_LABEL: Record<NegotiationTurn['move'], string> = {
  offer: 'Angebot', counter: 'Gegenangebot', final: 'Letztes Angebot', accept: 'Annahme', renegotiate: 'Nachverhandlung',
};

/** The course of the talks, turn by turn, with the computed reasons. */
export function NegotiationProtocol({ ctx, turns }: { ctx: NegotiationContext; turns: NegotiationTurn[] }) {
  return (
    <ol className="space-y-2" aria-label="Verhandlungsverlauf">
      {turns.map((turn, index) => (
        <li key={index} className="rounded-lg bg-background px-3 py-2 text-sm" style={{ boxShadow: `inset 3px 0 0 ${partyColour(turn.by)}` }}>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Runde {turn.round} · {partyName(ctx, turn.by)} · {MOVE_LABEL[turn.move]} · Mitgliedervotum {percent(turn.vote.yes)}
          </p>
          <p className="mt-1">{turnStatement(ctx, turn)}</p>
        </li>
      ))}
    </ol>
  );
}
