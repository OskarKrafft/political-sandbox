"use client";

import { ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Mark } from '@/components/common/Mark';
import { ThemeSwitch } from '@/components/ThemeSwitch';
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
      {/* The same frame as the idea mode and the formation: the mark, where the player is, the theme, the way home. */}
      <header className="sticky top-0 z-20 border-b border-border bg-card/80 backdrop-blur-lg">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Mark className="h-6 w-9" />
            <span className="font-display text-lg font-semibold">Mehrheiten</span>
            <span className="hidden rounded-md border border-border bg-muted px-2.5 py-1 text-xs text-muted-foreground sm:inline">Keil des Tages · Opposition</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeSwitch />
            <Button variant="ghost" size="sm" className="gap-1.5" onClick={onLeave}><ArrowLeft className="h-4 w-4" aria-hidden="true" />Startseite</Button>
          </div>
        </div>
      </header>
      {/* The builder spreads over two columns on a desktop; the result stays a readable single column. */}
      <main className={cn('mx-auto max-w-[860px] px-4 py-6 sm:px-6', !(challenge && play && plan) && 'lg:max-w-[1200px]')}>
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
