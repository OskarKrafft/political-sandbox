"use client";

import { useState } from 'react';
import { useGameStore } from '@/lib/store/gameStore';
import { MetricsSidebar } from '@/components/game/MetricsSidebar';
import { ActionDeck, deckConfig } from '@/components/game/ActionDeck';
import { HandPanel } from '@/components/game/HandPanel';
import { EventFeed } from '@/components/game/EventFeed';
import { NewsTicker } from '@/components/game/NewsTicker';
import { PollTrendChart } from '@/components/game/PollTrendChart';
import { mockDeckActions, mockActions, mockPolls } from '@/lib/data/mockData';
import { Button } from '@/components/ui/button';
import { Settings, HelpCircle, Volume2, RotateCcw } from 'lucide-react';
import { GameAction, PartyPoll, DashboardGameState } from '@/types/game';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useTranslations, useFormatter } from 'next-intl';
import { PressReleaseModule } from '@/components/game/PressReleaseModule';
import { ArrowRight } from 'lucide-react';

export const GameDashboard = () => {
  const t = useTranslations('GameDashboard');
  const tDecks = useTranslations('ActionDecks');
  const format = useFormatter();
  const { state, resetGame, setHand, advanceRound } = useGameStore();
  const handCards = state.hand || [];
  const [showPolls, setShowPolls] = useState(false);
  const [showPressRelease, setShowPressRelease] = useState(false);

  // Convert game state to UI model
  // We prioritize real state, fallback to empty/mock only if absolutely necessary for layout
  const currentDate = new Date(state.round.year, state.round.month - 1); // JS months are 0-indexed

  // Get latest poll data from history
  const latestPoll = state.pollHistory?.[state.pollHistory.length - 1];

  const currentPolls: PartyPoll[] = latestPoll ? [
    { party: 'cdu', percentage: latestPoll.cdu, change: 0 },
    { party: 'afd', percentage: latestPoll.afd, change: 0 },
    { party: 'spd', percentage: latestPoll.spd, change: 0 },
    { party: 'greens', percentage: latestPoll.greens, change: 0 },
    { party: 'linke', percentage: latestPoll.linke, change: 0 },
    { party: 'bsw', percentage: latestPoll.bsw, change: 0 },
    { party: 'fdp', percentage: latestPoll.fdp, change: 0 },
  ] : [];

  // Transform engine GameState to UI-friendly DashboardGameState
  const gameState: DashboardGameState = {
    currentRound: state.round.number,
    maxRounds: 55,
    date: format.dateTime(currentDate, { month: 'long', year: 'numeric' }),
    phase: state.coalition ? 'governance' as const : 'coalition' as const,
    resources: {
      politicalCapital: state.resources.politicalCapital,
      publicTrust: state.resources.publicApproval,  // Note: publicApproval → publicTrust rename
      mediaAttention: state.resources.mediaAttention,
      partyUnity: state.resources.partyUnity,
    },
    polls: currentPolls,
    pollHistory: state.pollHistory || [],
    cabinet: state.cabinet || [],
    events: state.events || [],
  };

  const handleDrawCard = (deckType: keyof typeof mockDeckActions) => {
    const deckCards = mockDeckActions[deckType];
    const randomCard = deckCards[Math.floor(Math.random() * deckCards.length)];
    // Add card if not already in hand
    if (!handCards.find(c => c.id === randomCard.id)) {
      setHand([...handCards, randomCard]);
    }
  };

  const handlePlayCard = (action: GameAction) => {
    // Special handling for Press Conference
    if (action.id === 'press_conference') {
      setShowPressRelease(true);
      return;
    }

    setHand(handCards.filter(c => c.id !== action.id));
    // TODO: Execute action effects
    console.log('Played card:', action.name);
    // Auto-advance round on play? Or just let user decide?
    // User requested "End Turn when action card played OR button pressed".
    // Let's advance round here for standard cards to meet requirement.
    advanceRound();
  };

  const handlePressReleaseClose = () => {
    setShowPressRelease(false);
    // Remove the card after using it
    setHand(handCards.filter(c => c.id !== 'press_conference'));
    advanceRound();
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top bar with party accent */}
      <header className="border-b border-border bg-card/80 backdrop-blur-lg sticky top-0 z-50">
        <div className="absolute top-0 left-0 right-0 h-1 bg-party-spd" />
        <div className="container px-6 py-3 flex items-center justify-between">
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
      <main className="flex-1 container px-6 py-6">
        <div className="flex gap-6">
          {/* Left sidebar - Metrics */}
          <MetricsSidebar
            gameState={gameState}
            className="w-72 shrink-0 hidden lg:flex"
            onNavigateToPolls={() => setShowPolls(true)}
          />

          {/* Center - Main game area */}
          <div className="flex-1 space-y-6">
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
                    category={key}
                    label={tDecks(`${key}.label`)}
                    description={tDecks(`${key}.description`)}
                    icon={config.icon}
                    color={config.color}
                    cardsCount={mockDeckActions[key as keyof typeof mockDeckActions]?.length || 0}
                    onClick={() => handleDrawCard(key as keyof typeof mockDeckActions)}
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
              <EventFeed events={gameState.events} />
            </section>
          </div>
        </div>
      </main>

      {/* Polls Modal */}
      <Dialog open={showPolls} onOpenChange={setShowPolls}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">{t('polling_trends')}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <PollTrendChart
              pollHistory={gameState.pollHistory}
              currentPolls={gameState.polls}
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Press Release Modal */}
      <Dialog open={showPressRelease} onOpenChange={setShowPressRelease}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              {/* Hardcoded title or add to i18n later */}
              Press Office / Pressestelle
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto py-2">
            <PressReleaseModule onClose={handlePressReleaseClose} />
          </div>
        </DialogContent>
      </Dialog>

      {/* Footer */}
      <footer className="border-t border-border bg-card/50 py-4">
        <div className="container flex items-center justify-between text-xs text-muted-foreground">
          <span>Progressive Politics Sandbox v0.1</span>
          <span>Powered by Agent-Based Simulation</span>
        </div>
      </footer>
    </div>
  );
};
