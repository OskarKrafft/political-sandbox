"use client";

import { Vote } from 'lucide-react';
import type { PartyLine, World } from '@/lib/types/world';
import { Button } from '@/components/ui/button';
import { motionView, pendingMotions } from '@/lib/game-engine/motions';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { GlossaryText } from './GlossaryText';

/**
 * The opposition's motions before their vote in the Bundestag (M3, third
 * slice; owner: "Sie, als Entscheidung"). Without a decision the SPD rejects
 * them with the coalition; the manager can let the group vote freely or
 * vote with the opposition. Each option shows how the vote would go today
 * and who would remember it, before choosing.
 */
export function MotionsCard({ world, onLine, blocked }: { world: World; onLine: (proposalId: string, vote: PartyLine) => void; blocked: string | null }) {
  const level = useDetailLevel();
  const motions = pendingMotions(world);
  if (!motions.length) return null;
  return (
    <section aria-label="Anträge der Opposition" className="rounded-2xl border border-border bg-card p-4 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-base font-semibold flex items-center gap-2"><Vote className="w-4 h-4" aria-hidden="true" /><GlossaryText text="Anträge der Opposition" /></h3>
        <span className="text-xs text-muted-foreground">Ohne Ihre Entscheidung lehnt die SPD mit der Koalition ab.</span>
      </div>
      {motions.map(proposal => {
        const view = motionView(world, proposal);
        const current = view.line ?? 'no';
        return (
          <article key={proposal.id} aria-label={proposal.title} className="space-y-2">
            <div>
              <p className="text-sm font-medium">{proposal.title}</p>
              <p className="text-xs text-muted-foreground">{view.changes} · Abstimmung {view.decides}</p>
              {level !== 'simple' && (view.wingsFor.length > 0 || view.wingsAgainst.length > 0) && (
                <p className="text-xs text-muted-foreground">
                  In der SPD {view.wingsFor.length ? `dafür: ${view.wingsFor.join(', ')}` : 'niemand dafür'}{view.wingsAgainst.length ? `; dagegen: ${view.wingsAgainst.join(', ')}` : ''}.
                </p>
              )}
            </div>
            {view.firewall && <p className="text-xs text-muted-foreground">{view.firewall}</p>}
            <ul className={`grid gap-2 ${view.options.length > 1 ? 'sm:grid-cols-3' : 'sm:grid-cols-1 sm:max-w-sm'}`} aria-label={`Linie der SPD zu ${proposal.title}`}>
              {view.options.map(option => {
                const chosen = option.vote === current;
                return (
                  <li key={option.vote} className={`rounded-lg border p-3 flex flex-col gap-2 ${chosen ? 'border-primary bg-primary/5' : 'border-border bg-background'}`}>
                    <Button size="sm" variant={chosen ? 'default' : 'outline'} aria-pressed={chosen} disabled={!!blocked || chosen} className={chosen ? 'disabled:opacity-100' : undefined} onClick={() => onLine(proposal.id, option.vote)}>
                      {option.label}
                    </Button>
                    <p className="text-xs"><span className={option.passes ? 'text-success' : 'text-muted-foreground'}>Heute: {option.outcome}</span></p>
                    <p className="text-xs text-muted-foreground">{option.consequence}</p>
                  </li>
                );
              })}
            </ul>
          </article>
        );
      })}
      {blocked && <p className="text-xs text-warning">{blocked}</p>}
    </section>
  );
}
