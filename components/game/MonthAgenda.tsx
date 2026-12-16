"use client";

import { GlossaryText } from './GlossaryText';
import { useMemo } from 'react';
import { Circle } from 'lucide-react';
import type { GameState } from '@/lib/types/game-state';
import { monthDecisions, type MonthDecision } from '@/lib/game-engine/decisions';

const STATUS: Record<MonthDecision['status'], { label: string }> = {
  decided: { label: 'entschieden' },
  open: { label: 'offen' },
  default: { label: 'Standard gilt' },
};

/**
 * The month as decisions (vision 9.1, pillar 10; owner, October 27): what
 * waits for the player this month, in order, with what happens without a
 * choice — one line each, a link to where it is decided. Decisions first, the
 * statistics behind them. Since December 16 (concept art board 2) only the open
 * ones are listed; the count says how many are done.
 */
export function MonthAgenda({ state, month }: { state: GameState; month: string }) {
  const decisions = useMemo(() => monthDecisions(state), [state]);
  const decided = decisions.filter(decision => decision.status === 'decided').length;
  const openOnes = decisions.filter(decision => decision.status === 'open');
  const open = openOnes.length;
  const go = (anchor: string) => (event: React.MouseEvent) => {
    const target = document.getElementById(anchor);
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    target.querySelector<HTMLElement>('button:not([disabled]), [href], input, textarea')?.focus({ preventScroll: true });
  };
  return (
    <nav aria-label="Deine Entscheidungen" data-tour="agenda" className="rounded-2xl border border-border bg-card px-3 py-3 sm:px-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-2">
        <h2 className="eyebrow">Jetzt entscheiden</h2>
        <span className="text-xs text-muted-foreground">{open ? `${open} ${open === 1 ? 'Sache braucht' : 'Dinge brauchen'} dich im ${month}` : `Alles entschieden im ${month}`}</span>
        <span className="ml-auto text-xs text-muted-foreground tabular-nums">{decided} von {decisions.length} entschieden</span>
      </div>
      {/* Only what is still open, one line each (concept art board 2): the cards below are the decisions themselves. */}
      {openOnes.length > 0 && (
        <ol className="mt-1.5 space-y-0.5">
          {openOnes.map(decision => {
            const body = (
              <>
                <Circle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="text-sm font-medium">{decision.title}</span>
                  <span className="block text-xs text-muted-foreground"><GlossaryText text={decision.note} /></span>
                </span>
                <span className="shrink-0 text-xs font-medium text-warning">{decision.blocking ? 'offen – hält den Monat an' : STATUS.open.label}</span>
              </>
            );
            return (
              <li key={decision.kind}>
                {decision.anchor
                  ? <a href={`#${decision.anchor}`} onClick={go(decision.anchor)} className="flex items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{body}</a>
                  : <div className="flex items-start gap-2.5 px-2 py-1.5">{body}</div>}
              </li>
            );
          })}
        </ol>
      )}
    </nav>
  );
}
