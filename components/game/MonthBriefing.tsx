"use client";

import { useMemo } from 'react';
import { History } from 'lucide-react';
import type { GameState } from '@/lib/types/game-state';
import { briefing, goalLines } from '@/lib/game-engine/briefing';
import { Button } from '@/components/ui/button';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { ReportList } from './ReportList';

/**
 * The month's briefing ("Lagevortrag", vision 9.2): where the government
 * stands, what is on its desk in order of urgency, what deserves watching and
 * how the player's own goals are doing. It opens every month, before the
 * statistics (vision 9.1: decisions before detail).
 */
export function MonthBriefing({ state, onShowReport }: { state: GameState; onShowReport?: () => void }) {
  const level = useDetailLevel();
  const brief = useMemo(() => briefing(state), [state]);
  const goals = useMemo(() => goalLines(state, false), [state]);
  if (!brief) return null;
  // What leads the month above ("Jetzt entscheiden") is not repeated here.
  const led = brief.agenda.some(line => line.lead);
  const agenda = brief.agenda.filter(line => !line.lead);
  return (
    <section aria-label="Lagevortrag" className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-wrap items-end justify-between gap-4 px-5 pt-5 pb-3 sm:px-6">
        <div>
          {/* The month's name is the page's title already; the briefing keeps it for screen readers only. */}
          <h2 className="sr-only">{brief.month}</h2>
          <p className="eyebrow">Lagevortrag · {brief.clock}</p>
          <p className="mt-1 font-serif text-xl leading-snug">{brief.title}</p>
        </div>
        {onShowReport && state.world && state.world.meta.round > state.world.meta.startRound && (
          <Button variant="outline" size="sm" className="gap-2" onClick={onShowReport}>
            <History className="w-4 h-4" aria-hidden="true" />Bilanz des Vormonats
          </Button>
        )}
      </div>
      <div className="grid gap-x-8 gap-y-6 px-5 pb-5 pt-2 sm:px-6 sm:pb-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{led ? 'Auch auf dem Tisch' : 'Auf dem Tisch'}</h3>
          <ReportList lines={agenda} numbered label="Auf dem Tisch" showDetail={level !== 'simple' || agenda.length <= 3}
            empty={led ? 'Sonst nichts Dringendes.' : 'Nichts Dringendes. Ein guter Monat, um eigene Vorhaben anzustoßen.'} />
        </div>
        <div className="space-y-6">
          <div>
            <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Im Blick</h3>
            <ReportList lines={brief.watch} label="Im Blick" showDetail={level !== 'simple'} />
          </div>
          <div>
            <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Deine Ziele</h3>
            <ReportList lines={goals} label="Deine Ziele" empty="Keine eigenen Ziele erfasst." />
          </div>
        </div>
      </div>
    </section>
  );
}
