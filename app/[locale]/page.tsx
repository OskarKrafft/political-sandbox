'use client';

import { useGameStore } from '@/lib/store/gameStore';
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { CoalitionFormationLoveable } from '@/components/modules/coalition/CoalitionFormationLoveable';
import { LandingPage } from '@/components/pages/LandingPage';
import { GameDashboard } from '@/components/pages/GameDashboard';
import { GoalSetup } from '@/components/pages/GoalSetup';
import { IdeaMode } from '@/components/idea/IdeaMode';
import { NewTerm } from '@/components/pages/NewTerm';
import { needsGoals } from '@/lib/game-engine/formation';
import { useIdeaStore } from '@/lib/store/ideaStore';
import { useWedgeStore } from '@/lib/store/wedgeStore';
import { WedgeMode } from '@/components/idea/WedgeMode';
import { leaveGame, useAutosave } from '@/lib/saves/session';
import { PlaytestNotes } from '@/components/feedback/PlaytestNotes';
import { LookSwitch } from '@/components/look/LookSwitch';
import { useScreenStore } from '@/lib/feedback/screen';

export default function Home() {
  const { state, startGame, advanceRound, formGovernment, setGoals, adoptState, formOpposition, formGovernmentAfterElection, endGame } = useGameStore();
  const ideaOpen = useIdeaStore(store => store.open);
  const openIdea = useIdeaStore(store => store.openIdea);
  const closeIdea = useIdeaStore(store => store.closeIdea);
  const wedgeOpen = useWedgeStore(store => store.open);
  const closeWedge = useWedgeStore(store => store.close);
  const isClient = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );

  // Every game is kept in the browser's library of saves, a moment after each change (October 28).
  useAutosave();
  // Where the player is, for the moment a playtest note keeps (the cockpit names its own areas).
  const screen = !state.gameStarted ? (wedgeOpen ? 'Keil des Tages' : ideaOpen ? 'Ideen-Modus' : 'Startseite')
    : state.world?.meta.formationPending && !state.campaign.result ? 'Wahlabend und Regierungsbildung'
      : state.round.number === 1 && !state.coalition && state.election ? 'Koalitionsverhandlung'
        : state.world && needsGoals(state.world) && !state.campaign.result ? 'Ziele' : 'Cockpit';
  const setScreen = useScreenStore(store => store.setScreen);
  useEffect(() => { if (screen !== 'Cockpit') setScreen(screen); }, [screen, setScreen]);
  const withNotes = (view: ReactNode) => <>{view}<PlaytestNotes /><LookSwitch /></>;

  // The saved game lives in the browser: render once it can be read (no flash of a dark screen).
  if (!isClient) return <div className="min-h-screen bg-background" aria-busy="true" />;

  // The opposition's daily (December 14, 2026): the wedge builder, then the vote; the full game can take over its world.
  if (wedgeOpen && !state.gameStarted) {
    return withNotes(<WedgeMode onLeave={closeWedge} onContinue={world => { adoptState(world); closeWedge(); }} />);
  }

  // The idea mode (vision Section 10): one idea through the full world; afterwards the full game can take over its world.
  if (ideaOpen && !state.gameStarted) {
    return withNotes(<IdeaMode onLeave={closeIdea} onContinue={world => { adoptState(world); closeIdea(); }} />);
  }

  // STATE 1: New Game - Show Landing Page
  if (!state.gameStarted) {
    return withNotes(<LandingPage onStartGame={party => startGame(party)} onStartIdea={(text, preset) => {
      openIdea();
      if (text) void useIdeaStore.getState().submitIdea(text, preset);
    }} onStartDaily={challenge => useIdeaStore.getState().startDaily(challenge)} onStartWedge={challenge => void useWedgeStore.getState().start(challenge)} />);
  }

  // An election was held (several terms), or a party other than the SPD opens on election day 2025 (Level 5):
  // the night, the term's balance if there is one, and who governs now. The opening's first month follows the formation.
  if (state.world?.meta.formationPending && !state.campaign.result) {
    const opening = !state.world.meta.elections?.length;
    return withNotes(
      <NewTerm state={state} onReset={() => void leaveGame()} onEnd={endGame}
        onOpposition={() => { formOpposition(); if (opening) advanceRound(); }}
        onGovern={(coalition, agreement, cabinet, partyOffices) => { formGovernmentAfterElection(coalition, agreement, cabinet, partyOffices); if (opening) advanceRound(); }} />
    );
  }

  // STATE 2: Round 1 - Coalition Formation (the SPD, invited by the Union)
  if (state.round.number === 1 && !state.coalition && state.election) {
    return withNotes(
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
    return withNotes(<GoalSetup world={state.world} onConfirm={setGoals} previous={state.campaign.terms?.at(-1)?.goals} onReset={() => void leaveGame()} />);
  }

  // STATE 4: Round 2+ - Game Dashboard
  return withNotes(<GameDashboard />);
}
