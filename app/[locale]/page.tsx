'use client';

import { useGameStore } from '@/lib/store/gameStore';
import { useSyncExternalStore } from 'react';
import { CoalitionFormationLoveable } from '@/components/modules/coalition/CoalitionFormationLoveable';
import { LandingPage } from '@/components/pages/LandingPage';
import { GameDashboard } from '@/components/pages/GameDashboard';
import { GoalSetup } from '@/components/pages/GoalSetup';

export default function Home() {
  const { state, startGame, advanceRound, formGovernment, setGoals } = useGameStore();
  const isClient = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );

  // The saved game lives in the browser: render once it can be read (no flash of a dark screen).
  if (!isClient) return <div className="min-h-screen bg-background" aria-busy="true" />;

  // STATE 1: New Game - Show Landing Page
  if (!state.gameStarted) {
    return <LandingPage onStartGame={startGame} />;
  }

  // STATE 2: Round 1 - Coalition Formation
  if (state.round.number === 1 && !state.coalition && state.election) {
    return (
      <CoalitionFormationLoveable
        election={state.election}
        moods={state.factionApproval}
        onCoalitionFormed={(coalition, agreement, cabinet, partyOffices) => {
          formGovernment(coalition, agreement, cabinet, undefined, partyOffices);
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
