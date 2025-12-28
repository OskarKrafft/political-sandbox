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
import { GameAction, PartyPoll } from '@/types/game';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export const GameDashboard = () => {
  const { state, resetGame, setHand } = useGameStore();
  const handCards = state.hand || [];
  const [showPolls, setShowPolls] = useState(false);

  function getMonthName(month: number): string {
    const months = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];
    return months[month - 1] || 'Unknown';
  }

  // Convert game state to UI model
  // We prioritize real state, fallback to empty/mock only if absolutely necessary for layout
  const gameState = {
    currentRound: state.round.number,
    maxRounds: 55,
    date: `${getMonthName(state.round.month)} ${state.round.year}`,
    phase: state.coalition ? 'governance' as const : 'coalition' as const,
    resources: {
      politicalCapital: state.resources.politicalCapital,
      publicTrust: state.resources.publicApproval,
      mediaAttention: state.resources.mediaAttention,
      partyUnity: state.resources.partyUnity,
    },
    // Convert Record<string, Party> to PartyPoll[]
    polls: Object.values(state.politics.parties).map(p => ({
      party: p.name.toLowerCase().includes('cdu') ? 'cdu' :
        p.name.toLowerCase().includes('spd') ? 'spd' :
          p.name.toLowerCase().includes('grünen') ? 'greens' :
            p.name.toLowerCase().includes('afd') ? 'afd' :
              p.name.toLowerCase().includes('linke') ? 'linke' :
                p.name.toLowerCase().includes('fdp') ? 'fdp' :
                  p.name.toLowerCase().includes('bsw') ? 'bsw' : 'cdu', // Fallback
      percentage: (p.seats / 630) * 100, // Roughly calculate percentage from seats if not stored directly
      change: 0 // TODO: Calculate change from previous month
    })) as PartyPoll[],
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
    setHand(handCards.filter(c => c.id !== action.id));
    // TODO: Execute action effects
    console.log('Played card:', action.name);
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
              <h1 className="font-display text-lg font-semibold">Progressive Politics Sandbox</h1>
              <p className="text-xs text-muted-foreground">SPD • Germany 2025–2029</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="rounded-lg" onClick={resetGame} title="Reset Game">
              <RotateCcw className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="icon" className="rounded-lg">
              <Volume2 className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="icon" className="rounded-lg">
              <HelpCircle className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="icon" className="rounded-lg">
              <Settings className="w-4 h-4" />
            </Button>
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
              <h2 className="font-display text-2xl font-semibold mb-3">{gameState.date}</h2>
              <p className="text-muted-foreground leading-relaxed">
                The Bundestag has convened following the general election. Coalition negotiations are underway,
                and as leader of the SPD, you must navigate complex political waters. The CDU/CSU leads in
                the polls, but opportunities remain for those who play their cards right.
              </p>
            </section>

            {/* Decks - Draw cards */}
            <section>
              <div className="flex items-center gap-2 mb-4">
                <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Decks — Click to draw a card
                </h3>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {(Object.entries(deckConfig) as [keyof typeof deckConfig, typeof deckConfig[keyof typeof deckConfig]][]).map(([key, config]) => (
                  <ActionDeck
                    key={key}
                    category={key}
                    label={config.label}
                    description={config.description}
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
            <DialogTitle className="font-display text-xl">Polling Trends</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <PollTrendChart
              pollHistory={gameState.pollHistory}
              currentPolls={gameState.polls}
            />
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
