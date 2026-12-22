"use client";

import { GlossaryText } from './GlossaryText';
import { useMemo } from 'react';
import { Circle, CircleDashed } from 'lucide-react';
import { cn } from '@/lib/utils';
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
 * statistics behind them. Since December 16 (concept art board 2) what is done is
 * left out and the count says how many are done; since December 22 a decision
 * with a default stays listed, muted, with what happens without a choice, so that
 * the lines and the count add up (a month-40 save said "1 von 3 entschieden"
 * beside a single line).
 */
export function MonthAgenda({ state, month }: { state: GameState; month: string }) {
  const decisions = useMemo(() => monthDecisions(state), [state]);
  const decided = decisions.filter(decision => decision.status === 'decided').length;
  const listed = decisions.filter(decision => decision.status !== 'decided');
  const open = listed.filter(decision => decision.status === 'open').length;
  const summary = open
    ? `${open} ${open === 1 ? 'Sache braucht' : 'Dinge brauchen'} dich im ${month}`
    : listed.length ? `Nichts mehr offen im ${month}` : `Alles entschieden im ${month}`;
  const go = (anchor: string) => (event: React.MouseEvent) => {
    const target = document.getElementById(anchor);
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    target.querySelector<HTMLElement>('button:not([disabled]), [href], input, textarea')?.focus({ preventScroll: true });
  };
  return (
    <nav aria-label="Deine Entscheidungen" data-tour="agenda" data-slot="agenda" className="rounded-2xl border border-border bg-card px-3 py-3 sm:px-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-2">
        <h2 className="eyebrow">Jetzt entscheiden</h2>
        <span className="text-xs text-muted-foreground">{summary}</span>
        <span className="ml-auto text-xs text-muted-foreground tabular-nums">{decided} von {decisions.length} entschieden</span>
      </div>
      {/* What is not yet decided, one line each, in the screen's order (concept art board 2): the cards below are the
          decisions themselves. An open one waits for the player; one with a default is muted and says what holds without a choice. */}
      {listed.length > 0 && (
        <ol className="mt-1.5 space-y-0.5">
          {listed.map(decision => {
            const waits = decision.status === 'open';
            const Icon = waits ? Circle : CircleDashed;
            const body = (
              <>
                <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', waits ? 'text-warning' : 'text-muted-foreground')} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-snug">{decision.title}</span>
                  <span className="block text-xs text-muted-foreground"><GlossaryText text={decision.note} /></span>
                </span>
                <span className={cn('shrink-0 text-xs font-medium', waits ? 'text-warning' : 'text-muted-foreground')}>
                  {waits ? (decision.blocking ? 'offen – hält den Monat an' : STATUS.open.label) : STATUS.default.label}
                </span>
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
