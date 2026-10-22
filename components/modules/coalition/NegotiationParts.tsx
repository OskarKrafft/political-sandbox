import type { Ministry } from '@/lib/types/enums';
import type { CoalitionPackage, MemberVote, NegotiationTurn, PriorityLevel } from '@/lib/types/negotiation';
import { CLUSTERS, clusterLabel, partyName, turnStatement, type NegotiationContext } from '@/lib/game-engine/negotiation';
import { cn } from '@/lib/utils';

export const LEVEL_LABEL: Record<PriorityLevel, string> = { high: 'Hoch', medium: 'Mittel', low: 'Niedrig' };

const percent = (share: number) => `${Math.round(share * 100)} %`;

/** Portfolios and cluster leadership of a package, side by side. */
export function PackageSummary({ ctx, pkg, declared }: { ctx: NegotiationContext; pkg: CoalitionPackage; declared?: Ministry | null }) {
  const sides = [ctx.player, ctx.partner];
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Ministerien</h3>
        {sides.map(party => {
          const held = ctx.ministries.filter(ministry => pkg.ministryAllocation[ministry] === party);
          return (
            <div key={party} className={cn('rounded-xl border p-3', party === ctx.player ? 'border-party-spd/30 bg-party-spd/10' : 'border-white/10 bg-secondary/20')}>
              <p className="mb-2 text-sm font-bold">{partyName(ctx, party)} ({held.length}{party === ctx.leading ? ' + Kanzleramt' : ''})</p>
              <div className="flex flex-wrap gap-1.5">
                {held.map(ministry => (
                  <span key={ministry} className="rounded-md border border-white/10 bg-background/60 px-2 py-1 text-xs">
                    {ministry}{declared === ministry ? ' ★' : ''}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Schwerpunkte im Vertrag</h3>
        <ul className="space-y-1.5">
          {CLUSTERS.map(cluster => {
            const priority = pkg.policyPriorities[cluster];
            return (
              <li key={cluster} className="flex items-center justify-between gap-2 rounded-lg border border-white/5 bg-secondary/10 px-3 py-2 text-sm">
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

/** Member vote (forecast or result) with the wings' yes shares. */
export function VoteSummary({ ctx, vote, title }: { ctx: NegotiationContext; vote: MemberVote; title: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-secondary/10 p-3 text-sm" aria-label={title} role="group">
      <div className="flex items-center justify-between">
        <span className="font-semibold">{title}</span>
        <span className={cn('font-display font-bold', vote.passed ? 'text-success' : 'text-destructive')}>{percent(vote.yes)} Ja</span>
      </div>
      <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">
        {ctx.wings.map(wing => (
          <li key={wing.actor.id} className="flex justify-between">
            <span>{wing.actor.displayName}</span>
            <span>{percent(vote.byWing[wing.actor.id] ?? 0)}</span>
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
        <li key={index} className="rounded-lg border border-white/5 bg-secondary/10 px-3 py-2 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Runde {turn.round} · {partyName(ctx, turn.by)} · {MOVE_LABEL[turn.move]} · Mitgliedervotum {percent(turn.vote.yes)}
          </p>
          <p className="mt-1">{turnStatement(ctx, turn)}</p>
        </li>
      ))}
    </ol>
  );
}

