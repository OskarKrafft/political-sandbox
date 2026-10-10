'use client';

import { useGameStore } from '@/lib/store/gameStore';
import { useState, useSyncExternalStore } from 'react';
import { CoalitionFormationLoveable } from '@/components/modules/coalition/CoalitionFormationLoveable';
import { LandingPage } from '@/components/pages/LandingPage';
import { GameDashboard } from '@/components/pages/GameDashboard';
import { Documentation } from '@/components/pages/Documentation';
import { GoalSetup } from '@/components/pages/GoalSetup';

type View = 'landing' | 'docs' | 'game';

export default function Home() {
  const { state, startGame, advanceRound, formGovernment, setGoals } = useGameStore();
  const isClient = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  const [view, setView] = useState<View>('landing');

  if (!isClient) return <div className="p-8 text-white bg-slate-900 min-h-screen">Loading Game Engine...</div>;

  // Documentation view
  if (view === 'docs') {
    return <Documentation onBack={() => setView('landing')} />;
  }

  // STATE 1: New Game - Show Landing Page
  if (!state.gameStarted) {
    return <LandingPage onStartGame={startGame} onShowDocs={() => setView('docs')} />;
  }

  // STATE 2: Round 1 - Coalition Formation
  if (state.round.number === 1 && !state.coalition && state.election) {
    return (
      <CoalitionFormationLoveable
        election={state.election}
        moods={state.factionApproval}
        onCoalitionFormed={(coalition, agreement, cabinet) => {
          formGovernment(coalition, agreement, cabinet);
          advanceRound();
        }}
      />
    );
  }

  // STATE 3: Government formed - the player sets their own goals for the legislative period
  if (state.world && !state.world.goals && !state.campaign.result) {
    return <GoalSetup world={state.world} onConfirm={setGoals} />;
  }

  // STATE 4: Round 2+ - Game Dashboard
  return <GameDashboard />;
}
