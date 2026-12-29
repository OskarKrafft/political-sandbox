"use client";

import { useMemo, useState } from 'react';
import { BarChart3, Coins, FileText, Landmark, Lock, Play, Radio, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ActionCard, GameState } from '@/lib/types/game-state';
import type { ActionDeckId } from '@/lib/game-data/action-cards';
import { actionMenu, type MenuEntry } from '@/lib/game-engine/action-availability';
import { forecastAlternatives, type ForecastItem } from '@/lib/game-engine/world/forecast';
import { asSentence, formatPreview } from '@/lib/game-engine/world/legislation';
import { previewPlay } from '@/lib/game-engine/play-preview';
import { formatDistribution } from '@/lib/game-engine/world/distribution';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { cn } from '@/lib/utils';
import { ForecastView } from './ForecastChips';
import { GlossaryText } from './GlossaryText';

const DECKS: { id: ActionDeckId; icon: typeof FileText }[] = [
  { id: 'government', icon: FileText },
  { id: 'party', icon: Users },
  { id: 'media', icon: Radio },
  { id: 'economy', icon: Coins },
];

const REFORM_LABEL: Record<string, string> = { enacted: 'Beschlossen', pending: 'Im Verfahren', failed: 'Zuletzt gescheitert', open: 'Reform aus dem Koalitionsvertrag' };

/**
 * Every action the player has this month, by theme (owner, October 2026: a
 * menu instead of drawing cards). Each shows what it does, the procedure it
 * starts and how that would fare today; the adviser forecast is computed on
 * request, because it runs the world six months ahead.
 */
export function ActionMenu({ state, onPlay }: { state: GameState; onPlay: (card: ActionCard) => void }) {
  const t = useTranslations('ActionDecks');
  const menu = useMemo(() => actionMenu(state), [state]);
  const [deck, setDeck] = useState<ActionDeckId>('government');
  // In opposition the first deck is the parliament's, and what only a government can start is folded away (persona playtest, December 4).
  const opposition = !!state.world && !state.world.meta.governingParties.includes(state.world.meta.player);
  const label = (id: ActionDeckId, key: 'label' | 'description') => (opposition && id === 'government' ? t(`government.${key === 'label' ? 'oppositionLabel' : 'oppositionDescription'}`) : t(`${id}.${key}`));
  return (
    <Tabs value={deck} onValueChange={value => setDeck(value as ActionDeckId)} aria-label="Aktionen">
      <TabsList className="flex h-auto flex-wrap justify-start gap-1 bg-muted/60 p-1">
        {DECKS.map(({ id, icon: Icon }) => {
          const open = menu[id].filter(entry => !entry.blocked).length;
          return (
            <TabsTrigger key={id} value={id} className="gap-1.5">
              <Icon className="w-4 h-4" aria-hidden="true" />{label(id, 'label')}
              <span className="text-xs text-muted-foreground tabular-nums" aria-label={`${open} verfügbar`}>{open}</span>
            </TabsTrigger>
          );
        })}
      </TabsList>
      {DECKS.map(({ id }) => (
        <TabsContent key={id} value={id} className="mt-3">
          <p className="text-xs text-muted-foreground mb-3">{label(id, 'description')}</p>
          {deck === id && <ul className="divide-y divide-border rounded-xl border border-border bg-background">
            {menu[id].filter(entry => !entry.governmentOnly).map(entry => <ActionRow key={entry.card.id} entry={entry} state={state} onPlay={onPlay} />)}
          </ul>}
          {deck === id && menu[id].some(entry => entry.governmentOnly) && (
            <details className="mt-3 rounded-xl border border-border bg-background">
              <summary className="cursor-pointer px-4 py-3 text-sm text-muted-foreground">{t('governmentOnly', { count: menu[id].filter(entry => entry.governmentOnly).length })}</summary>
              <ul className="divide-y divide-border border-t border-border">
                {menu[id].filter(entry => entry.governmentOnly).map(entry => <ActionRow key={entry.card.id} entry={entry} state={state} onPlay={onPlay} />)}
              </ul>
            </details>
          )}
        </TabsContent>
      ))}
    </Tabs>
  );
}

function ActionRow({ entry, state, onPlay }: { entry: MenuEntry; state: GameState; onPlay: (card: ActionCard) => void }) {
  const level = useDetailLevel();
  const world = state.world;
  const { card, blocked, reform } = entry;
  const acts = useMemo(() => (card.execution.kind === 'immediate' ? card.execution.outcome.acts : []), [card]);
  const procedures = useMemo(() => (world && !blocked ? previewPlay(world, acts) : []), [world, blocked, acts]);
  const [forecast, setForecast] = useState<ForecastItem[] | null>(null);
  // What a move binds of the player's capacity and which lever it pulls is the model's own bookkeeping.
  const facts = level === 'simple' ? card.preview.filter(fact => !/^Hebel: |Gestaltungskraft/.test(fact)) : card.preview;
  const done = reform === 'enacted' || reform === 'pending';
  // Why it is closed, right under its name (persona quick check, December 23, 2026: the reason stood below the card's facts,
  // off a phone's screen, and the player tapped the grey button twice); a bill in its procedure says where and when it is
  // voted; a waiting card's button says it all.
  const why = blocked && reform !== 'enacted' && !entry.waiting ? blocked : null;
  return (
    <li className={cn('flex flex-col gap-2 p-4 sm:flex-row sm:items-start', blocked && 'bg-muted/30')} aria-label={`Aktion: ${card.name}`}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h4 className={cn('font-semibold', blocked && 'text-muted-foreground')}>{card.name}</h4>
          {reform && <span className="text-xs text-muted-foreground">{REFORM_LABEL[reform]}</span>}
        </div>
        {why && <p className={cn('text-xs font-medium mt-0.5', done ? 'text-muted-foreground' : 'text-warning')}>{why}</p>}
        <p className="text-sm text-muted-foreground mt-0.5">{card.description}</p>
        {facts.length > 0 && !done && (
          <div className="mt-2 flex flex-wrap gap-1.5">{facts.map(fact => <span key={fact} className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{fact}</span>)}</div>
        )}
        {procedures.map(preview => {
          const distribution = level !== 'simple' ? formatDistribution(preview.distribution) : '';
          return (
            <p key={preview.title} className={cn('mt-2 flex items-start gap-1.5 text-xs', preview.passes && !preview.risks.length ? 'text-muted-foreground' : 'text-warning')}>
              <Landmark className="w-3.5 h-3.5 mt-px shrink-0" aria-hidden="true" />
              <span><GlossaryText text={level === 'simple' ? formatPreview(preview, true) : `${asSentence(formatPreview(preview))}${distribution ? ` ${distribution}.` : ''}`} /></span>
            </p>
          );
        })}
        {forecast && world && <ForecastView items={forecast} world={world} className="mt-3" />}
      </div>
      {!done && (
        <div className="flex shrink-0 gap-2 sm:flex-col sm:items-stretch">
          {/* A closed card's button never says „Spielen“: once the month's card is played it says when it opens again (persona
              run, December 22: a greyed „Spielen“ without a word read as broken), otherwise that it is locked, its reason
              under its name (quick check, December 23). */}
          <Button size="sm" className="gap-1.5" disabled={!!blocked} onClick={() => onPlay(card)}
            aria-label={entry.waiting ? `${card.name}: nächsten Monat wieder` : blocked ? `${card.name}: gesperrt` : `${card.name} spielen`}>
            {entry.waiting ? 'Nächsten Monat' : blocked ? <><Lock className="w-3.5 h-3.5" aria-hidden="true" />Gesperrt</> : <><Play className="w-3.5 h-3.5" aria-hidden="true" />Spielen</>}
          </Button>
          {!blocked && !forecast && card.execution.kind === 'immediate' && world && (
            <Button size="sm" variant="ghost" className="gap-1.5" onClick={() => setForecast(forecastAlternatives(world, world.meta.player, [acts])[0])} aria-label={`Prognose für ${card.name}`}>
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />{level === 'simple' ? 'Was bringt das?' : 'Prognose'}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
