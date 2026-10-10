"use client";

import { useState } from 'react';
import { useGameStore } from '@/lib/store/gameStore';
import { MetricsSidebar } from '@/components/game/MetricsSidebar';
import { ActionDeck, deckConfig } from '@/components/game/ActionDeck';
import { HandPanel } from '@/components/game/HandPanel';
import { EventFeed } from '@/components/game/EventFeed';
import { NewsTicker } from '@/components/game/NewsTicker';
import { PollTrendChart } from '@/components/game/PollTrendChart';
import type { ActionDeckId } from '@/lib/game-data/action-cards';
import { CAMPAIGN_END_ROUND, campaignPhase } from '@/lib/game-engine/Campaign';
import { getAvailableCards, getCardBlockReason, HAND_LIMIT } from '@/lib/game-engine/action-availability';
import { CampaignPanel } from '@/components/game/CampaignPanel';
import { CampaignSummary } from './CampaignSummary';
import { Button } from '@/components/ui/button';
import { RotateCcw } from 'lucide-react';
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
  const { state, resetGame, drawCard, playAction, advanceRound, resolveDilemma } = useGameStore();
  const handCards = state.hand || [];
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
    maxRounds: CAMPAIGN_END_ROUND,
    formattedDate: format.dateTime(currentDate, { month: 'long', year: 'numeric' }),
    phase: campaignPhase(state),
    publicApproval: state.publicApproval,
    latestPolls,
    factionApproval: state.factionApproval,
    memberApproval: state.memberApproval,
    coalitionStability: state.coalition?.stability ?? null,
    partnerTrust: null,
    hand: state.hand || [],
    recentEvents: (state.events || []).slice(-5).reverse(),
  };

  const handleDrawCard = (deckType: ActionDeckId) => {
    drawCard(deckType);
  };

  const handlePlayCard = (action: ActionCardType) => {
    if (getCardBlockReason(state, action)) return;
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

  if (state.campaign.result) return <CampaignSummary state={state} onRestart={resetGame} />;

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
              <Button variant="ghost" size="icon" className="rounded-lg" onClick={resetGame} title={t('reset')} aria-label={t('reset')}>
                <RotateCcw className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* News ticker */}
      <NewsTicker headlines={state.events.length ? state.events.slice(-5).reverse().map(event => event.title) : ['Neue Regierung vereidigt · Ihr Koalitionsvertrag bestimmt die verfügbaren Reformen.']} />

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
                  {gameState.phase === 'campaign' ? 'Wahlkampf um die nächste Legislatur' : state.round.number <= 4 ? 'Die ersten 100 Tage' : state.round.number < 24 ? 'Regieren und Vertrauen gewinnen' : 'Ihre Reformbilanz wächst'}
                </h2>
                <Button
                  onClick={advanceRound}
                  disabled={!!state.campaign.pendingDilemma}
                  variant="outline"
                  size="sm"
                  className="gap-2 hover:bg-primary hover:text-primary-foreground transition-all"
                >
                  {t('next_round')} <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                {state.campaign.pendingDilemma ? 'Eine politische Entscheidung wartet auf Sie. Wählen Sie einen Kurs, bevor Sie diesen Monat eine Karte spielen oder verstreichen lassen.' : gameState.phase === 'campaign' ? 'Die Wahl rückt näher. Verbinden Sie ein glaubwürdiges SPD-Profil mit dem Rückhalt Ihrer Partei und einer handlungsfähigen Koalition.' : 'Ihre Regierung ist im Amt. Setzen Sie den Koalitionsvertrag um, halten Sie die Partei zusammen und reagieren Sie auf politische Konflikte. Jede Karte verbraucht einen Monat.'}
              </p>
            </section>

            <CampaignPanel state={state} onChoose={resolveDilemma} onDrawReform={(id) => drawCard('government', id)} />

            {/* Decks - Draw cards */}
            <section>
              <div className="flex items-center gap-2 mb-4">
                <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('decks')}
                </h3>
                <span className="text-xs text-muted-foreground ml-auto">{handCards.length}/{HAND_LIMIT} Karten auf der Hand</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {(Object.entries(deckConfig) as [keyof typeof deckConfig, typeof deckConfig[keyof typeof deckConfig]][]).map(([key, config]) => (
                  <ActionDeck
                    key={key}
                    label={tDecks(`${key}.label`)}
                    description={tDecks(`${key}.description`)}
                    icon={config.icon}
                    color={config.color}
                    cardsCount={getAvailableCards(state, key as ActionDeckId).length}
                    onClick={() => handleDrawCard(key as ActionDeckId)}
                  />
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-3">{state.campaign.pendingDilemma ? 'Zuerst die politische Entscheidung treffen.' : handCards.length >= HAND_LIMIT ? 'Ihre Hand ist voll. Spielen Sie eine Karte, um Platz zu schaffen.' : 'Die Zahl zeigt die aktuell verfügbaren Karten. Gespielte Standardkarten kehren nach vier Runden zurück.'}</p>
            </section>

            {/* Hand - Your cards */}
            <section>
              <HandPanel
                actions={handCards}
                onPlayCard={handlePlayCard}
                cardBlockReason={(card) => getCardBlockReason(state, card)}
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
          <span>Progressive Politics Sandbox · Kampagnen-Alpha</span>
          <span>Fiktive Szenarien · transparente Spielregeln</span>
        </div>
      </footer>
    </div>
  );
};
