"use client";

import { Gavel } from 'lucide-react';
import type { World } from '@/lib/types/world';
import { Button } from '@/components/ui/button';
import { contestView } from '@/lib/game-engine/team';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { ToneIcon } from '../ReportList';
import { GlossaryText } from '../GlossaryText';
import { Monogram } from './PersonCard';

const sign = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${Math.abs(value).toLocaleString('de-DE', { maximumFractionDigits: 2 })}`;

/**
 * A challenge for the party chair (owner, October 14: the player manages the
 * party; the squad has a life of its own). Who challenges whom, when the
 * party conference decides, how it would go today and why, and the
 * manager's three options with their consequences before choosing. An
 * office offered to the challenger works too (through "Umbesetzen").
 */
export function ContestCard({ world, onBack, blocked }: { world: World; onBack: (person: string | null) => void; blocked: string | null }) {
  const level = useDetailLevel();
  const view = contestView(world);
  if (!view) return null;
  const { holder, challenger, forecast } = view;
  const decided = view.backing !== undefined;
  const backed = view.backing ? (view.backing === holder.id ? holder : challenger) : null;
  return (
    <section aria-label="Kampfkandidatur um den Parteivorsitz" className="rounded-2xl border border-warning/50 bg-warning/5 p-4 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-base font-semibold flex items-center gap-2"><Gavel className="w-4 h-4" aria-hidden="true" /><GlossaryText text="Kampfkandidatur um den Parteivorsitz" /></h3>
        <span className="text-xs text-muted-foreground">Parteitag im {view.decides}</span>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="flex items-center gap-2"><Monogram person={holder} size="sm" /><span><span className="font-medium">{holder.name}</span><span className="block text-xs text-muted-foreground">Vorsitz · Beliebtheit {Math.round(holder.popularity)}</span></span></span>
        <span className="text-muted-foreground" aria-hidden="true">gegen</span>
        <span className="flex items-center gap-2"><Monogram person={challenger} size="sm" /><span><span className="font-medium">{challenger.name}</span><span className="block text-xs text-muted-foreground">fordert heraus · Beliebtheit {Math.round(challenger.popularity)}</span></span></span>
      </div>
      <p className="text-sm font-medium" role="status">{view.verdict}</p>
      {level !== 'simple' && forecast.factors.length > 0 && (
        <ul className="space-y-0.5 text-xs text-muted-foreground" aria-label="Was die Delegierten bewegt">
          {forecast.factors.map(factor => (
            <li key={factor.label}>{factor.label}: <span className="tabular-nums">{sign(factor.value)}</span> {factor.value > 0 ? `für ${holder.name}` : factor.value < 0 ? `für ${challenger.name}` : ''}</li>
          ))}
        </ul>
      )}
      {decided ? (
        <p className="flex items-start gap-2 text-sm"><ToneIcon tone="neutral" className="mt-0.5" />{backed ? `Sie stehen hinter ${backed.name}.` : 'Sie bleiben neutral.'} Der Parteitag entscheidet im {view.decides}.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-3" aria-label="Ihre Haltung">
          {view.choices.map(choice => (
            <li key={choice.person ?? 'neutral'} className="rounded-lg border border-border bg-background p-3 flex flex-col gap-2">
              <Button size="sm" variant={choice.person ? 'default' : 'outline'} disabled={!!blocked} onClick={() => onBack(choice.person)}>{choice.label}</Button>
              <p className="text-xs text-muted-foreground">{choice.consequence}</p>
            </li>
          ))}
        </ul>
      )}
      {blocked && !decided && <p className="text-xs text-warning">{blocked}</p>}
      {!forecast.withdraws && <p className="text-xs text-muted-foreground">{view.hint}</p>}
    </section>
  );
}
