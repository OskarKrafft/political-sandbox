"use client";

import { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { GameState } from '@/lib/types/game-state';
import { withArticle } from '@/lib/game-engine/world/party-names';
import { WedgeBuilder } from '@/components/idea/WedgeBuilder';

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * The wedge builder in the full game (December 14, 2026): the opposition's
 * wedge card opens it over the cockpit. The player picks the motion, how far
 * and whom to send to the junior partner's group; „Antrag stellen“ plays the
 * month's card with that motion (`GameLoop.tableWedge`). The vote follows in
 * the month, as for any motion; nothing is scored here.
 */
export function WedgeOverlay({ state, onTable, onClose }: {
  state: GameState;
  onTable: (motion: { institution: string; parameter: string; value: number }, talkPersons: string[]) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; };
  }, [onClose]);
  const world = state.world;
  if (!world) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label="Antrag auswählen" className="fixed inset-0 z-[60] overflow-y-auto bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-[860px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:max-w-[1200px]">
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={onClose}><ArrowLeft className="h-4 w-4" aria-hidden="true" />Zurück zum Cockpit</Button>
          <p className="text-sm font-semibold text-muted-foreground">Dein Zug im {state.round.number}. Monat</p>
        </div>
      </header>
      <main className="mx-auto max-w-[860px] px-4 py-6 sm:px-6 lg:max-w-[1200px]">
        <WedgeBuilder world={world} kicker="Dein Antrag im Bundestag" title={(board => `${cap(withArticle(board.juniorName, 'accusative'))} unter Druck setzen`)} actionLabel="Antrag stellen" scored={false}
          onTable={(board, talks) => {
            const change = board.changes[0];
            if (change?.kind !== 'set_parameter') return;
            onTable({ institution: change.institution, parameter: change.parameter, value: change.value }, talks.map(talk => talk.person));
            onClose();
          }}
          intro={board => (
            <>Stell einen Antrag, den {withArticle(board.juniorName, 'nominative')} will und {withArticle(board.chancellorName, 'nominative')} nicht. Er ist dein Zug für diesen Monat; der Bundestag stimmt im nächsten ab. Stimmt {withArticle(board.juniorName, 'nominative')} mit dir, gibt es Streit in der Regierung. Stimmt sie gegen den eigenen Wunsch, trägt sie das der Koalition nach.</>
          )} />
      </main>
    </div>
  );
}
