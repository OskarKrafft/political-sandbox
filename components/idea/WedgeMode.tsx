"use client";

import { ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { GameState } from '@/lib/types/game-state';
import { useWedgeStore } from '@/lib/store/wedgeStore';
import { WedgeBuilder } from './WedgeBuilder';
import { WedgeResultCard } from './WedgeResult';
import type { WedgeBoard } from '@/lib/game-engine/wedge';
import { withArticle } from '@/lib/game-engine/world/party-names';

/**
 * The opposition's daily as a screen of its own (December 14, 2026): the
 * builder, then the vote. No model is asked: the rules decide, the same for
 * everyone, so it starts at once and costs nothing.
 */
export function WedgeMode({ onLeave, onContinue }: { onLeave: () => void; onContinue: (state: GameState) => void }) {
  const { challenge, state, busy, plan, play, table } = useWedgeStore();
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-[860px] items-center justify-between gap-3 px-4 py-2.5">
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={onLeave}><ArrowLeft className="h-4 w-4" aria-hidden="true" />Startseite</Button>
          <p className="text-sm font-semibold text-muted-foreground">Opposition</p>
        </div>
      </header>
      <main className="mx-auto max-w-[860px] px-4 py-6">
        {busy && (
          <p role="status" className="mb-4 flex items-center gap-2 rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{busy}</p>
        )}
        {challenge && play && plan ? (
          <WedgeResultCard challenge={challenge} board={plan.board} play={play} best={plan.best} onContinue={onContinue} />
        ) : challenge && state ? (
          <WedgeBuilder world={state.world!} kicker={`Keil des Tages · Nr. ${challenge.number}`} title="Treib einen Keil in Schwarz-Rot" actionLabel="Antrag stellen"
            busy={!!busy} onTable={(board, talks) => void table(board, talks)}
            intro={board => <DailyIntro state={state} months={challenge.months} board={board} />} />
        ) : null}
      </main>
    </div>
  );
}

function DailyIntro({ state, months, board }: { state: GameState; months: number; board: WedgeBoard }) {
  const world = state.world!;
  const own = world.actors[world.meta.player]?.displayName ?? world.meta.player;
  return (
    <>
      Du führst {withArticle(own, 'accusative')} in der Opposition{months ? `, ${months} ${months === 1 ? 'Monat' : 'Monate'} nach der Wahl` : ', am Tag nach der Wahl'}.
      {' '}Stell einen Antrag, den {withArticle(board.juniorName, 'nominative')} will und {withArticle(board.chancellorName, 'nominative')} nicht. Dann muss {withArticle(board.juniorName, 'nominative')} Farbe bekennen: mit dir – oder gegen den eigenen Wunsch.
    </>
  );
}
