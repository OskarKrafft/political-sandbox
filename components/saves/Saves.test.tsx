import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { createInitialState } from '@/lib/game-engine/GameState';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { useGameStore } from '@/lib/store/gameStore';
import { closeLibrary } from '@/lib/saves/library';
import { autosaveNow, useResumeStore } from '@/lib/saves/session';
import { SavesDialog } from './SavesDialog';
import { ContinuePanel, OpenSaves } from './ContinuePanel';
import { ResumeRecap } from './ResumeRecap';

const playing = (gameId: string) => ({ ...governmentState(2, 42), gameId, startedAt: Date.UTC(2026, 9, 28) });

beforeEach(() => {
  closeLibrary();
  globalThis.indexedDB = new IDBFactory();
  useGameStore.setState({ state: createInitialState() });
  useResumeStore.setState({ open: false });
});

describe('save games on screen', () => {
  it('lets a first-time visitor load a playtest file without starting a campaign', async () => {
    renderWithI18n(<OpenSaves />);
    fireEvent.click(screen.getByRole('button', { name: 'Load a saved game' }));
    expect(await screen.findByRole('button', { name: 'Spielstand aus Datei laden' })).toBeEnabled();
  });

  it('sets a save point in the game and lists the other games of this browser to continue', async () => {
    useGameStore.setState({ state: playing('other') });
    await autosaveNow();
    useGameStore.setState({ state: playing('current') });
    renderWithI18n(<SavesDialog open onOpenChange={() => undefined} inGame />);
    const others = await screen.findByRole('region', { name: 'Spiele in diesem Browser' });
    await waitFor(() => expect(within(others).getByRole('button', { name: 'Weiterspielen' })).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText('Name des Speicherpunkts'), { target: { value: 'Vor der Abstimmung' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speicherpunkt setzen' }));
    const game = screen.getByRole('region', { name: 'Dieses Spiel' });
    await waitFor(() => expect(within(game).getByLabelText('Spielstand: Vor der Abstimmung')).toBeInTheDocument());
    expect(within(game).getByRole('button', { name: 'Zurückkehren' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dieses Spiel exportieren' })).toBeInTheDocument();
  });

  it('offers the latest game on the landing page', async () => {
    useGameStore.setState({ state: playing('kept') });
    await autosaveNow();
    useGameStore.setState({ state: createInitialState() });
    renderWithI18n(<ContinuePanel />);
    // The landing page speaks the player's language (the test renders English); the game's own words stay German.
    const panel = await screen.findByRole('region', { name: 'Continue playing' });
    expect(panel).toHaveTextContent('SPD · Spiel vom 28.10.2026');
    expect(panel).toHaveTextContent('März 2025 · 1. term · Regierung');
    fireEvent.click(within(panel).getByRole('button', { name: /^Continue: SPD · Spiel vom/ }));
    await waitFor(() => expect(useGameStore.getState().state.gameId).toBe('kept'));
  });

  it('greets a returning player with where they stand: the last month, their goals, what waits', () => {
    const loop = new GameLoop();
    const state = { ...loop.advanceRound(playing('back')), campaign: { ...playing('back').campaign, pendingDilemma: null } };
    useResumeStore.setState({ open: true });
    renderWithI18n(<ResumeRecap state={state} />);
    expect(screen.getByRole('heading', { name: 'Wo du stehst' })).toBeInTheDocument();
    expect(screen.getByText(/^SPD · April 2025 · Regierung · 1\. Legislatur/)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /^Zuletzt/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Weiterspielen' }));
    expect(useResumeStore.getState().open).toBe(false);
  });
});
