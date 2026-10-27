'use client';

import { useGameStore } from '@/lib/store/gameStore';
import { useSyncExternalStore } from 'react';
import { CoalitionFormationLoveable } from '@/components/modules/coalition/CoalitionFormationLoveable';
import { LandingPage } from '@/components/pages/LandingPage';
import { GameDashboard } from '@/components/pages/GameDashboard';
import { GoalSetup } from '@/components/pages/GoalSetup';
import { IdeaMode } from '@/components/idea/IdeaMode';
import { NewTerm } from '@/components/pages/NewTerm';
import { needsGoals } from '@/lib/game-engine/formation';
import { useIdeaStore } from '@/lib/store/ideaStore';

export default function Home() {
  const { state, startGame, advanceRound, formGovernment, setGoals, adoptState, resetGame, formOpposition, formGovernmentAfterElection, endGame } = useGameStore();
  const ideaOpen = useIdeaStore(store => store.open);
  const openIdea = useIdeaStore(store => store.openIdea);
  const closeIdea = useIdeaStore(store => store.closeIdea);
  const isClient = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );

  // The saved game lives in the browser: render once it can be read (no flash of a dark screen).
  if (!isClient) return <div className="min-h-screen bg-background" aria-busy="true" />;

  // The idea mode (vision Section 10): one idea through the full world; afterwards the full game can take over its world.
  if (ideaOpen && !state.gameStarted) {
    return <IdeaMode onLeave={closeIdea} onContinue={world => { adoptState(world); closeIdea(); }} />;
  }

  // STATE 1: New Game - Show Landing Page
  if (!state.gameStarted) {
    return <LandingPage onStartGame={party => startGame(party)} onStartIdea={openIdea} />;
  }

  // An election was held (several terms), or a party other than the SPD opens on election day 2025 (Level 5):
  // the night, the term's balance if there is one, and who governs now. The opening's first month follows the formation.
  if (state.world?.meta.formationPending && !state.campaign.result) {
    const opening = !state.world.meta.elections?.length;
    return (
      <NewTerm state={state} onReset={resetGame} onEnd={endGame}
        onOpposition={() => { formOpposition(); if (opening) advanceRound(); }}
        onGovern={(coalition, agreement, cabinet, partyOffices) => { formGovernmentAfterElection(coalition, agreement, cabinet, partyOffices); if (opening) advanceRound(); }} />
    );
  }

  // STATE 2: Round 1 - Coalition Formation (the SPD, invited by the Union)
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

  // STATE 3: Government formed - the player sets their own goals for the legislative period (again in every new term)
  if (state.world && needsGoals(state.world) && !state.campaign.result) {
    return <GoalSetup world={state.world} onConfirm={setGoals} previous={state.campaign.terms?.at(-1)?.goals} />;
  }

  // STATE 4: Round 2+ - Game Dashboard
  return <GameDashboard />;
}
