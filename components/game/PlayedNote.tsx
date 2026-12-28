"use client";

import type { GameEvent } from '@/lib/types/game-state';
import type { Proposal, World } from '@/lib/types/world';
import { plainFacts } from '@/lib/game-engine/plain-words';
import { billVerdict } from '@/lib/game-engine/bill-outlook';
import { ToneIcon } from '@/components/game/ReportList';
import { GlossaryText } from '@/components/game/GlossaryText';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { cn } from '@/lib/utils';

/**
 * The note under „Dein Zug“ once the month's card is played. A card that introduced a bill answers first what the player
 * asks next, whether it carries and when it is decided, and then what it contains; the bill's stages wait on Lage's card,
 * one tap up (month walk, December 23, 2026, and persona finding „zu wenig unmittelbare Rückmeldung nach einer
 * Entscheidung“: the note listed the bill's parameters, and whether it would pass stood 1,500 pixels higher).
 */
export function PlayedNote({ event, bills, world, onShowBill }: {
  event: GameEvent;
  /** The bills the card introduced. */
  bills: Proposal[];
  world: World | null;
  /** Scrolls to the bill's card on Lage, where it is the one shown there. */
  onShowBill?: (() => void) | null;
}) {
  const verdicts = world ? bills.map(bill => ({ bill, ...billVerdict(world, bill) })) : [];
  const failing = verdicts.some(entry => !entry.passes);
  // What the card contains; with the bill's verdict above, its parameters need no „Vorschlag (Zustimmungsgesetz):“ each.
  // At „Einfach“ how a message is framed and measured is the model's bookkeeping.
  const level = useDetailLevel();
  const contents = (level === 'simple' ? plainFacts(event.facts ?? []) : event.facts ?? []).map(fact => (verdicts.length ? fact.replace(/^Vorschlag \([^)]*\): /, '') : fact));
  const facts = contents.length ? `${contents.join(' · ')}.` : '';
  return (
    <div className={cn('flex items-start gap-2.5 rounded-lg border p-3', failing ? 'border-warning/40 bg-warning/5' : 'border-success/40 bg-success/5')} role="status" aria-label="Gespielt">
      <ToneIcon tone={failing ? 'warning' : 'positive'} className="mt-0.5" />
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-medium">Gespielt: {event.title}</p>
        {verdicts.map(entry => (
          <p key={entry.bill.id} className={cn('text-sm', !entry.passes && 'text-warning')}>
            <GlossaryText text={verdicts.length > 1 ? `„${entry.bill.title}“: ${entry.text}` : entry.text} />
          </p>
        ))}
        <p className="text-xs text-muted-foreground"><GlossaryText text={verdicts.length ? facts : `${facts}${facts ? ' ' : ''}Was daraus wird, zeigt die Monatsbilanz.`} /></p>
        {onShowBill && (
          <button type="button" onClick={onShowBill} className="text-xs font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            Zum Gesetz
          </button>
        )}
      </div>
    </div>
  );
}
