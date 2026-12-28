"use client";

import { useEffect, useState } from 'react';
import { FilePen, Handshake, Lightbulb, Play } from 'lucide-react';
import type { ActionCard, GameState } from '@/lib/types/game-state';
import type { BillDraft } from '@/lib/game-engine/bills';
import type { Recommendation } from '@/lib/game-engine/briefing';
import { adviceFor } from '@/lib/advisers-client';
import { Button } from '@/components/ui/button';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { OPPOSITION_CARD_IDS } from '@/lib/game-data/opposition-cards';
import { ForecastChips, ForecastView } from './ForecastChips';
import { ToneIcon } from './ReportList';
import { GlossaryText } from './GlossaryText';

const isOppositionMove = (entry: Recommendation) => entry.kind === 'card' && (OPPOSITION_CARD_IDS as readonly string[]).includes(entry.id);

/**
 * What the advisers would do this month (vision 9.1: meaningful agency, with
 * stakes shown before commitment). Suggestions follow the player's own goals,
 * today's chances in the procedure and the model's forecast; they are advice,
 * never a promise, and the player is free to ignore them.
 */
export function AdviserPanel({ state, onPlay, onDraft, onTalk, without = [] }: {
  state: GameState;
  /** Kinds of advice shown elsewhere on the screen (Lage: the talk is the team's proposal beside the month). */
  without?: Recommendation['kind'][];
  onPlay: (card: ActionCard) => void;
  onDraft: (draft: BillDraft) => void;
  /** Opens the assignment for a talk the advisers suggest. */
  onTalk?: (talk: NonNullable<Recommendation['talk']>) => void;
}) {
  const level = useDetailLevel();
  // Forecasts step the world for each candidate (about thirty world steps): computed in a worker, the screen stays
  // responsive and the advice follows when it is ready.
  const [answer, setAnswer] = useState<{ state: GameState; advice: Recommendation[] } | null>(null);
  useEffect(() => {
    let current = true;
    void adviceFor(state).then(advice => { if (current) setAnswer({ state, advice }); });
    return () => { current = false; };
  }, [state]);
  const advice: Recommendation[] | null = answer?.state === state ? answer.advice.filter(entry => !without.includes(entry.kind) && !(level === 'simple' && isOppositionMove(entry))) : null;
  // At „Einfach“ the opposition's own moves stand above with the same forecast (`OppositionMoves` marks the advised ones):
  // once is enough, and with nothing else to say the panel stays away.
  if (level === 'simple' && answer?.state === state && advice?.length === 0 && answer.advice.some(isOppositionMove)) return null;

  return (
    <section aria-label="Empfehlungen der Berater" className="space-y-3">
      <h3 className="font-display text-base font-semibold flex items-center gap-2"><Lightbulb className="w-4 h-4 text-german-gold" aria-hidden="true" />Deine Beraterinnen und Berater empfehlen</h3>
      {advice === null ? (
        <p className="text-sm text-muted-foreground" role="status">Die Berater rechnen die Möglichkeiten durch …</p>
      ) : advice.length === 0 ? (
        <p className="text-sm text-muted-foreground">{state.actionPlayed ? 'Dein Monatszug steht. Für weitere Gesetzentwürfe haben die Berater gerade keinen Vorschlag.' : 'Keine Empfehlung für diesen Monat. Du kannst den Monat beenden oder selbst etwas vorschlagen.'}</p>
      ) : (
        <ol className={advice.length >= 3 ? 'grid md:grid-cols-3 gap-3' : 'grid md:grid-cols-2 gap-3'}>
          {advice.map(entry => (
            <li key={entry.id} className="lift flex flex-col rounded-xl border border-border bg-background p-4" aria-label={`Empfehlung: ${entry.title}`}>
              <p className="text-xs font-medium text-muted-foreground">{entry.kind === 'draft' ? 'Gesetzentwurf · kostet keinen Monatszug' : entry.kind === 'talk' ? 'Gespräch · ein Auftrag an dein Team' : 'Dein Monatszug'}</p>
              <h4 className="font-semibold leading-snug mt-1">{entry.title}</h4>
              {level === 'simple' && entry.card && <p className="mt-1.5 text-sm leading-snug text-muted-foreground">{entry.card.description}</p>}
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                {/* The chips below say what the forecast expects; a bare "hilft laut Prognose" would only repeat it vaguely. */}
                {entry.reasons.filter(reason => !(entry.forecast.length && /laut Prognose$/.test(reason))).slice(0, level === 'simple' ? 2 : 4).map(reason => <li key={reason} className="flex gap-1.5"><ToneIcon tone="positive" className="h-3.5 w-3.5 mt-px" /><span><GlossaryText text={reason} /></span></li>)}
                {entry.risk && <li className="flex gap-1.5 text-warning"><ToneIcon tone="warning" className="h-3.5 w-3.5 mt-px" /><span><GlossaryText text={entry.risk} /></span></li>}
              </ul>
              {/* Stakes before commitment at every level (vision 9.1): the simple level shows the trade-off, the others every forecast. */}
              {entry.kind === 'card' && (entry.effects && state.world
                ? <ForecastView items={entry.effects} world={state.world} tradeoff={level === 'simple'} className="mt-3" />
                : <ForecastChips items={entry.forecast} tradeoff={level === 'simple'} className="mt-3" />)}
              <div className="mt-auto pt-3">
                {entry.kind === 'card' && entry.card
                  ? <Button size="sm" className="gap-1.5 w-full" onClick={() => onPlay(entry.card!)}><Play className="w-3.5 h-3.5" aria-hidden="true" />Spielen</Button>
                  : entry.kind === 'talk' && entry.talk && onTalk
                    ? <Button size="sm" variant="outline" className="gap-1.5 w-full" onClick={() => onTalk(entry.talk!)}><Handshake className="w-3.5 h-3.5" aria-hidden="true" />Gespräch vorbereiten</Button>
                    : entry.draft && <Button size="sm" variant="outline" className="gap-1.5 w-full" onClick={() => onDraft(entry.draft!)}><FilePen className="w-3.5 h-3.5" aria-hidden="true" />In der Werkstatt öffnen</Button>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
