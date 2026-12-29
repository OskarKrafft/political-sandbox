"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, FilePen, Flame, Handshake, Megaphone, ScrollText, Sparkles, Users } from 'lucide-react';
import type { ActionCard, GameState } from '@/lib/types/game-state';
import type { World } from '@/lib/types/world';
import type { BillDraft } from '@/lib/game-engine/bills';
import { draftOf, monthAims, moveChance, type Aim, type AimId, type AimMove } from '@/lib/game-engine/aims';
import type { Recommendation } from '@/lib/game-engine/briefing';
import { forecastAlternatives, type ForecastItem } from '@/lib/game-engine/world/forecast';
import { capacityWords } from '@/lib/game-engine/plain-words';
import { adviceFor } from '@/lib/advisers-client';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ForecastView } from './ForecastChips';
import { GlossaryText } from './GlossaryText';

const ICON: Record<AimId, typeof Flame> = { law: ScrollText, bold: Flame, coalition: Handshake, party: Users, public: Megaphone };

/**
 * The month's move as a question (gap G67; the opposition's own moves ask it since December 28, 2026): first what the
 * player wants, each aim with where it stands today, then the moves that lead there, then one move with what happens,
 * whether it carries and what the advisers expect. Only the button in there plays it. Three short lists instead of one
 * of fifteen cards sorted by office. Everything here is a projection (`aims.ts`); a move is played through the same
 * `onPlay` as anywhere else.
 */
export function MonthAims({ state, onPlay, onDraft, onOwnWords, workshopBlocked, onInside }: {
  state: GameState;
  onPlay: (card: ActionCard) => void;
  /** Opens the workshop, empty or with a draft. */
  onDraft: (draft?: BillDraft) => void;
  /** Opens the field for the player's own words. */
  onOwnWords: () => void;
  workshopBlocked: string | null;
  /** Whether an aim is open: the screen then sets aside what stands beside the aims. */
  onInside?: (inside: boolean) => void;
}) {
  const world = state.world;
  const aims = useMemo(() => (state.actionPlayed ? [] : monthAims(state)), [state]);
  const [aimId, setAimId] = useState<AimId | null>(null);
  const setAim = (id: AimId | null) => { setAimId(id); onInside?.(id !== null); };
  const [cardId, setCard] = useState<string | null>(null);
  const [advice, setAdvice] = useState<{ state: GameState; list: Recommendation[] } | null>(null);
  useEffect(() => {
    if (state.actionPlayed) return;
    let alive = true;
    void adviceFor(state).then(list => { if (alive) setAdvice({ state, list }); });
    return () => { alive = false; };
  }, [state]);
  // A step in or out replaces the list in its place: its top comes back into view where the tap was further down.
  const top = useRef<HTMLDivElement>(null);
  const stepped = useRef(false);
  useEffect(() => {
    if (!stepped.current) { stepped.current = true; return; }
    const element = top.current;
    if (element && element.getBoundingClientRect().top < 64) element.scrollIntoView?.({ block: 'start' });
  }, [aimId, cardId]);
  if (!world) return null;
  const advised = advice?.state === state ? advice.list : [];
  const picks = new Set(advised.filter(entry => entry.kind === 'card' && entry.promising).map(entry => entry.id));
  const drafts = advised.filter(entry => entry.kind === 'draft' && entry.draft);
  const aim = aims.find(entry => entry.id === aimId);
  const move = aim?.moves.find(entry => entry.card.id === cardId && !entry.closed);

  const step = (content: React.ReactNode) => <div ref={top} className="scroll-mt-20">{content}</div>;
  if (aim && move) {
    return step(<MovePreview key={move.card.id} world={world} move={move} advice={advised.find(entry => entry.id === move.card.id)}
      back={aim.title} onBack={() => setCard(null)} onPlay={() => onPlay(move.card)}
      onAdapt={workshopBlocked ? undefined : () => onDraft(draftOf(world, move.card) ?? undefined)} />);
  }
  if (aim) {
    const open = aim.moves.filter(entry => !entry.closed);
    const closed = aim.moves.filter(entry => entry.closed);
    return step(
      <div className="space-y-3">
        <Back onClick={() => setAim(null)}>Alle Ziele</Back>
        <AimHead aim={aim} />
        <ul className="space-y-2" aria-label={`Züge: ${aim.title}`}>
          {open.map(entry => {
            const chance = entry.preview && aim.id !== 'law' && aim.id !== 'bold' ? moveChance(entry.preview) : null;
            return (
              <li key={entry.card.id}>
                <RowButton onClick={() => setCard(entry.card.id)} title={entry.card.name} text={entry.card.description}>
                  {chance && <span className={cn('mt-1 block text-xs font-medium', chance.passes ? 'text-success' : 'text-warning')}>{chance.short}</span>}
                  {entry.goals.length > 0 && <span className="mt-1 block text-xs font-medium text-primary">Berührt dein Ziel: {entry.goals[0]}</span>}
                  {picks.has(entry.card.id) && <Advised />}
                </RowButton>
              </li>
            );
          })}
          {aim.id === 'law' && drafts.map(entry => (
            <li key={entry.id}><RowButton onClick={() => onDraft(entry.draft!)} title={entry.title} text="Ein Entwurf deiner Berater. Du kannst ihn noch ändern, und er kostet dich keinen Zug."><Advised /></RowButton></li>
          ))}
        </ul>
        {closed.length > 0 && (
          <details className="rounded-xl border border-border px-3.5 py-2.5 text-sm">
            <summary className="cursor-pointer text-muted-foreground">Gerade nicht möglich ({closed.length})</summary>
            <ul className="mt-2 space-y-2">{closed.map(entry => <li key={entry.card.id}><span className="font-medium">{entry.card.name}</span><span className="block text-xs text-muted-foreground">{entry.closed}</span></li>)}</ul>
          </details>
        )}
      </div>,
    );
  }
  return step(
    <ul className="space-y-2" aria-label="Was du erreichen kannst">
      {aims.map(entry => {
        const Icon = ICON[entry.id];
        const recommended = entry.moves.some(option => !option.closed && picks.has(option.card.id)) || (entry.id === 'law' && drafts.length > 0);
        return (
          <li key={entry.id}>
            <RowButton icon={<Icon className="h-5 w-5" aria-hidden="true" />} onClick={() => { setAim(entry.id); setCard(null); }} title={entry.title} text={entry.standing} urgent={entry.urgent}>
              {recommended && <Advised />}
            </RowButton>
          </li>
        );
      })}
      <li>
        <RowButton icon={<Sparkles className="h-5 w-5" aria-hidden="true" />} onClick={onOwnWords} title="Etwas ganz Eigenes" text="Sag deiner Büroleiterin in deinen Worten, was du vorhast. Sie macht daraus einen Zug." />
      </li>
      <li>
        <RowButton icon={<FilePen className="h-5 w-5" aria-hidden="true" />} onClick={() => onDraft()} disabled={!!workshopBlocked} title="Selbst ein Gesetz schreiben"
          text={workshopBlocked ?? `Das kostet keinen Zug. ${capacityWords(world)}`} />
      </li>
    </ul>,
  );
}

const Advised = () => <span className="mt-1 block text-xs font-medium text-primary">Deine Berater raten dazu</span>;

function Back({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className="-ml-1 inline-flex min-h-9 items-center gap-1.5 rounded px-1 text-sm font-medium text-primary focus-visible:outline-2 focus-visible:outline-primary"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{children}</button>;
}

function AimHead({ aim }: { aim: Aim }) {
  return (
    <div>
      <h3 className="font-serif text-xl leading-tight">{aim.title}</h3>
      <p className={cn('mt-1 text-sm', aim.urgent ? 'text-warning' : 'text-muted-foreground')}>{aim.standing}</p>
    </div>
  );
}

function RowButton({ icon, onClick, title, text, urgent = false, disabled = false, children }: {
  icon?: React.ReactNode; onClick: () => void; title: string; text: string; urgent?: boolean; disabled?: boolean; children?: React.ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className="flex w-full items-center gap-3 rounded-xl border border-border bg-card px-3.5 py-3 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-70">
      {icon && <span className="shrink-0 text-primary">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-snug">{title}</span>
        <span className={cn('mt-0.5 block text-sm leading-snug', urgent ? 'text-warning' : 'text-muted-foreground')}>{text}</span>
        {children}
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  );
}

/** One move before the player commits to it: what happens, whether it carries, what the advisers expect, and the way to change it. */
function MovePreview({ world, move, advice, back, onBack, onPlay, onAdapt }: {
  world: World; move: AimMove; advice?: Recommendation; back: string; onBack: () => void; onPlay: () => void; onAdapt?: () => void;
}) {
  const { card, preview } = move;
  const chance = preview ? moveChance(preview) : null;
  const [forecast, setForecast] = useState<ForecastItem[] | null>(advice?.effects ?? null);
  // The world half a year ahead: made once the preview has painted, unless the advisers have it already.
  useEffect(() => {
    if (forecast || card.execution.kind !== 'immediate') return;
    const { acts } = card.execution.outcome;
    const timer = setTimeout(() => setForecast(forecastAlternatives(world, world.meta.player, [acts])[0]), 30);
    return () => clearTimeout(timer);
  }, [forecast, card, world]);
  const facts = card.preview.filter(fact => !/^Hebel: |^Botschaft|^Kanal: |Gestaltungskraft/.test(fact));
  return (
    <div className="space-y-4">
      <Back onClick={onBack}>{back}</Back>
      <div>
        <h3 className="font-serif text-xl leading-tight">{card.name}</h3>
        <p className="mt-1 text-[15px] leading-relaxed">{card.description}</p>
        {facts.length > 0 && <p className="mt-1.5 text-sm text-muted-foreground"><GlossaryText text={facts.join(' · ')} /></p>}
      </div>
      {chance && (
        <div className={cn('rounded-xl border p-3 text-sm leading-relaxed', chance.passes ? 'border-success/40 bg-success/5' : 'border-warning/40 bg-warning/5')}>
          <p className="text-xs font-semibold text-muted-foreground">Kommt das durch?</p>
          <p className="mt-0.5"><GlossaryText text={chance.text} /></p>
          {!chance.passes && onAdapt && <Button variant="outline" size="sm" className="mt-2.5 h-auto min-h-9 gap-1.5 whitespace-normal" onClick={onAdapt}><FilePen className="h-4 w-4" aria-hidden="true" />So ändern, dass es durchkommt</Button>}
        </div>
      )}
      {forecast ? <ForecastView items={forecast} world={world} />
        : card.execution.kind === 'immediate' && <p className="text-sm text-muted-foreground" role="status">Deine Berater schätzen ab, was das bringt …</p>}
      {move.goals.length > 0 && <p className="text-sm font-medium text-primary">Berührt dein Ziel: {move.goals.join(' · ')}</p>}
      <Button className="h-auto min-h-12 w-full whitespace-normal text-base" onClick={onPlay}>
        {card.execution.kind === 'module' ? 'Text schreiben' : chance ? (chance.passes ? 'Gesetz einbringen' : 'Trotzdem einbringen') : 'So machen wir es'}
      </Button>
    </div>
  );
}
