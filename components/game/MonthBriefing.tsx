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
    <section aria-label="Lagevortrag" className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-4 border-l-[6px] border-l-party-spd px-6 pt-5 pb-4">
        <div>
          <p className="text-sm text-muted-foreground">{brief.clock}</p>
          <h2 className="font-display text-4xl font-semibold tracking-tight mt-1">{brief.month}</h2>
          <p className="text-base text-muted-foreground mt-1">{brief.title}</p>
        </div>
        {onShowReport && state.world && state.world.meta.round > state.world.meta.startRound && (
          <Button variant="outline" size="sm" className="gap-2" onClick={onShowReport}>
            <History className="w-4 h-4" aria-hidden="true" />Bilanz des Vormonats
          </Button>
        )}
      </div>
      <div className="grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-x-8 gap-y-6 px-6 pb-6 pt-2">
        <div>
          <h3 className="font-display text-base font-semibold mb-3">{led ? 'Auch auf dem Tisch' : 'Auf dem Tisch'}</h3>
          <ReportList lines={agenda} numbered label="Auf dem Tisch" showDetail={level !== 'simple' || agenda.length <= 3}
            empty={led ? 'Sonst nichts Dringendes.' : 'Nichts Dringendes. Ein guter Monat, um eigene Vorhaben anzustoßen.'} />
        </div>
        <div className="space-y-6">
          <div>
            <h3 className="font-display text-base font-semibold mb-3">Im Blick</h3>
            <ReportList lines={brief.watch} label="Im Blick" showDetail={level !== 'simple'} />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold mb-3">Deine Ziele</h3>
            <ReportList lines={goals} label="Deine Ziele" empty="Keine eigenen Ziele erfasst." />
          </div>
        </div>
      </div>
    </section>
  );
}
