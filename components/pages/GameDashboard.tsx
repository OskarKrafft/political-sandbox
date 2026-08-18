"use client";

import { useState } from 'react';
import { useGameStore } from '@/lib/store/gameStore';
import { MetricsSidebar } from '@/components/game/MetricsSidebar';
import { ActionDeck, deckConfig } from '@/components/game/ActionDeck';
import { HandPanel } from '@/components/game/HandPanel';
import { EventFeed } from '@/components/game/EventFeed';
import { NewsTicker } from '@/components/game/NewsTicker';
import { PollTrendChart } from '@/components/game/PollTrendChart';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import type { ActionDeckId } from '@/lib/game-data/action-cards';
import { Button } from '@/components/ui/button';
import { Settings, HelpCircle, Volume2, RotateCcw } from 'lucide-react';
import type {
  ActionCard as ActionCardType,
  ActionOutcome,
  GameEffect,
} from '@/lib/types/game-state';
import type { DashboardViewModel } from '@/lib/types/ui-view-models';
import type { Party, SPDFaction } from '@/lib/types/enums';
import { PARTY_IDS } from '@/lib/types/enums';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useTranslations, useFormatter } from 'next-intl';
import { PressReleaseModule } from '@/components/game/PressReleaseModule';
import { ArrowRight } from 'lucide-react';
import type { MediaSimulationOutput } from '@/lib/types/ai-contracts';

export const GameDashboard = () => {
  const t = useTranslations('GameDashboard');
  const tDecks = useTranslations('ActionDecks');
  const format = useFormatter();
  const { state, resetGame, setHand, playAction, advanceRound } = useGameStore();
  const handCards = state.hand || [];
  const discardedActionIds = state.discardedActionIds || [];
  const [showPolls, setShowPolls] = useState(false);
  const [activeModuleCard, setActiveModuleCard] = useState<ActionCardType | null>(null);

  // Convert game state to UI model
  const currentDate = new Date(state.round.year, state.round.month - 1); // JS months are 0-indexed

  // Build latest polls from engine state
  const comparisonSnapshot = state.pollHistory.length > 1
    ? state.pollHistory[state.pollHistory.length - 2]
    : state.pollHistory[0];
  const latestPolls: { party: Party; percentage: number; change: number }[] = PARTY_IDS
    .filter(p => state.polls[p] > 0)
    .map(p => ({
      party: p,
      percentage: state.polls[p],
      change: Number((state.polls[p] - (comparisonSnapshot?.results[p] ?? state.polls[p])).toFixed(1)),
    }))
    .sort((a, b) => b.percentage - a.percentage);

  // Transform engine GameState to DashboardViewModel
  const gameState: DashboardViewModel = {
    currentRound: state.round.number,
    maxRounds: 55,
    formattedDate: format.dateTime(currentDate, { month: 'long', year: 'numeric' }),
    phase: state.coalition ? 'governance' as const : 'coalition' as const,
    publicApproval: state.publicApproval,
    latestPolls,
    factionApproval: state.factionApproval,
    memberApproval: state.memberApproval,
    coalitionStability: state.coalition?.stability ?? null,
    partnerTrust: null,
    hand: state.hand || [],
    recentEvents: (state.events || []).slice(-5),
  };

  const handleDrawCard = (deckType: ActionDeckId) => {
    const nextCard = ACTION_DECKS[deckType].find(
      (candidate) => (
        !handCards.some((card) => card.id === candidate.id)
        && !discardedActionIds.includes(candidate.id)
      ),
    );
    if (nextCard) {
      setHand([...handCards, nextCard]);
    }
  };

  const handlePlayCard = (action: ActionCardType) => {
    if (action.execution.kind === 'module' && action.execution.moduleId === 'press_release') {
      setActiveModuleCard(action);
      return;
    }

    playAction(action);
  };

  const handlePressReleaseComplete = (result: MediaSimulationOutput) => {
    if (!activeModuleCard) return;

    const factionEffects: GameEffect[] = Object.entries(result.impacts.factionImpacts)
      .map(([faction, delta]) => ({
        type: 'adjust_faction_approval' as const,
        faction: faction as SPDFaction,
        delta: delta ?? 0,
      }));
    const pollEffects: GameEffect[] = Object.entries(result.impacts.pollImpacts)
      .map(([party, delta]) => ({
        type: 'adjust_poll' as const,
        party: party as Party,
        delta: delta ?? 0,
      }));

    const outcome: ActionOutcome = {
      effects: [
        { type: 'adjust_public_approval', delta: result.impacts.publicApproval },
        ...factionEffects,
        ...pollEffects,
      ],
      event: {
        title: 'Medienecho auf die Pressemitteilung',
        description: result.analyst.summary,
        type: result.impacts.publicApproval > 0
          ? 'opportunity'
          : result.impacts.publicApproval < 0
            ? 'crisis'
            : 'neutral',
      },
      mediaNarrative: {
        topic: activeModuleCard.name,
        trigger: activeModuleCard.id,
        reactions: {
          bild: {
            headline: result.bild.headline,
            summary: result.bild.text,
            sentiment: result.bild.sentiment,
          },
          taz: {
            headline: result.taz.headline,
            summary: result.taz.text,
            sentiment: result.taz.sentiment,
          },
          faz: {
            headline: result.faz.headline,
            summary: result.faz.text,
            sentiment: result.faz.sentiment,
          },
        },
        analystAssessment: {
          summary: result.analyst.summary,
          publicImpact: result.impacts.publicApproval,
          factionImpacts: result.impacts.factionImpacts,
        },
      },
    };

    playAction(activeModuleCard, outcome);
    setActiveModuleCard(null);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top bar with party accent */}
      <header className="border-b border-border bg-card/80 backdrop-blur-lg sticky top-0 z-50">
        <div className="absolute top-0 left-0 right-0 h-1 bg-party-spd" />
        <div className="max-w-[1800px] mx-auto w-full px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-party-spd flex items-center justify-center shadow-md">
              <span className="font-display text-lg font-bold text-white">S</span>
            </div>
            <div>
              <h1 className="font-display text-lg font-semibold">{t('title')}</h1>
              <p className="text-xs text-muted-foreground">{t('sub')}</p>
            </div>
          </div>

          <div className="flex items-center gap-4">




            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" className="rounded-lg" onClick={resetGame} title={t('reset')}>
                <RotateCcw className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="icon" className="rounded-lg" title={t('sound')}>
                <Volume2 className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="icon" className="rounded-lg" title={t('help')}>
                <HelpCircle className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="icon" className="rounded-lg" title={t('settings')}>
                <Settings className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* News ticker */}
      <NewsTicker />

      {/* Main content */}
      <main className="flex-1 w-full px-6 py-6">
        <div className="max-w-[1800px] mx-auto flex gap-6">
          {/* Left sidebar - Metrics */}
          <MetricsSidebar
            gameState={gameState}
            className="w-64 xl:w-72 shrink-0 hidden lg:flex"
            onNavigateToPolls={() => setShowPolls(true)}
          />

          {/* Center - Main game area */}
          <div className="flex-1 min-w-0 space-y-6">
            {/* Story / Narrative section */}
            <section className="glass-card rounded-xl p-6 border-l-4 border-l-party-spd">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-2xl font-semibold">
                  {/* Dynamic Phase Title - could be from state or i18n */}
                  {gameState.phase === 'coalition' ? 'Koalitionsbildung' : 'Die ersten 100 Tage'}
                </h2>
                <Button
                  onClick={advanceRound}
                  variant="outline"
                  size="sm"
                  className="gap-2 hover:bg-primary hover:text-primary-foreground transition-all"
                >
                  {t('next_round')} <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                {t('narrative_text')}
              </p>
            </section>

            {/* Decks - Draw cards */}
            <section>
              <div className="flex items-center gap-2 mb-4">
                <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('decks')}
                </h3>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {(Object.entries(deckConfig) as [keyof typeof deckConfig, typeof deckConfig[keyof typeof deckConfig]][]).map(([key, config]) => (
                  <ActionDeck
                    key={key}
                    label={tDecks(`${key}.label`)}
                    description={tDecks(`${key}.description`)}
                    icon={config.icon}
                    color={config.color}
                    cardsCount={ACTION_DECKS[key as ActionDeckId]?.length || 0}
                    onClick={() => handleDrawCard(key as ActionDeckId)}
                  />
                ))}
              </div>
            </section>

            {/* Hand - Your cards */}
            <section>
              <HandPanel
                actions={handCards}
                onPlayCard={handlePlayCard}
              />
            </section>

            {/* Events */}
            <section className="glass-card rounded-xl p-6">
              <EventFeed events={gameState.recentEvents} />
            </section>
          </div>

        </div>
      </main>

      {/* Polls Modal */}
      <Dialog open={showPolls} onOpenChange={setShowPolls}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">{t('polling_trends')}</DialogTitle>
            <DialogDescription className="sr-only">
              Entwicklung der Parteiumfragen über die bisherigen Spielrunden.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <PollTrendChart
              pollHistory={state.pollHistory}
              currentPolls={latestPolls}
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Press Release Modal */}
      <Dialog
        open={activeModuleCard !== null}
        onOpenChange={(open) => {
          if (!open) setActiveModuleCard(null);
        }}
      >
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              {/* Hardcoded title or add to i18n later */}
              Press Office / Pressestelle
            </DialogTitle>
            <DialogDescription className="sr-only">
              Pressemitteilung verfassen und das simulierte Medienecho auswerten.
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto py-2">
            <PressReleaseModule
              onClose={() => setActiveModuleCard(null)}
              onComplete={handlePressReleaseComplete}
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Footer */}
      <footer className="border-t border-border bg-card/50 py-4">
        <div className="max-w-[1800px] mx-auto w-full px-6 flex items-center justify-between text-xs text-muted-foreground">
          <span>Progressive Politics Sandbox v0.1</span>
          <span>Powered by Agent-Based Simulation</span>
        </div>
      </footer>
    </div>
  );
};
