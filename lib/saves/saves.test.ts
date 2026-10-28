import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import type { GameState } from '../types/game-state';
import { governmentState } from '../game-engine/test-helpers';
import { GameLoop } from '../game-engine/GameLoop';
import { createInitialState } from '../game-engine/GameState';
import { useGameStore } from '../store/gameStore';
import { useNarrationStore } from '../store/narrationStore';
import {
  closeLibrary, deleteGame, describeState, listSaves, putSave, readSave, readSaveFile, saveFileName, saveFileText, type SaveMeta,
} from './library';
import { autosaveNow, leaveGame, listGames, loadSave, setSavePoint, useResumeStore } from './session';

/*
 * Save games (owner, October 28): every game in the browser's library under
 * its own id, kept current by itself; save points beside it; loading never
 * loses the game in play; files to take a game along.
 */

const loop = new GameLoop();
const playing = (gameId: string, months = 0): GameState => {
  let state: GameState = { ...governmentState(2, 42), gameId, startedAt: Date.UTC(2026, 9, 28) };
  for (let month = 0; month < months; month++) state = { ...loop.advanceRound(state), campaign: { ...state.campaign, pendingDilemma: null } };
  return state;
};

afterEach(() => { vi.restoreAllMocks(); });

beforeEach(() => {
  closeLibrary();
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  useGameStore.setState({ state: createInitialState() });
  useNarrationStore.setState({ entries: {}, pending: null });
  useResumeStore.setState({ open: false });
});

describe('the library of saves', () => {
  it('describes a game by its party, month, role, polls and goals', () => {
    const meta = describeState(playing('a'));
    expect(meta).toMatchObject({ party: 'SPD', partyName: 'SPD', month: 'März 2025', term: 1, role: 'Regierung', seed: 42 });
    expect(meta.poll).toBeGreaterThan(10);
  });

  it('keeps each game current under its id, beside save points, and lists the most recent first', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(1_000);
    useGameStore.setState({ state: playing('game-1') });
    await autosaveNow();
    const point = await setSavePoint('Vor der Abstimmung');
    clock.mockReturnValue(2_000);
    useGameStore.setState({ state: playing('game-2') });
    await autosaveNow();
    const saves = await listSaves();
    expect(saves.map(save => [save.gameId, save.kind])).toEqual(expect.arrayContaining([['game-1', 'auto'], ['game-1', 'manual'], ['game-2', 'auto']]));
    expect(point).toMatchObject({ gameId: 'game-1', kind: 'manual', name: 'Vor der Abstimmung' });
    expect((await listGames()).map(game => game.gameId)).toEqual(['game-2', 'game-1']);
    expect((await readSave('game-1'))!.payload.state.gameId).toBe('game-1');
  });

  it('loads a game without losing the one in play, brings its narration back and greets the player with a recap', async () => {
    useGameStore.setState({ state: playing('first', 2) });
    useNarrationStore.setState({ entries: { 'first:3': { aside: 'Weiter so.', headlines: [], by: 'test' } } });
    await autosaveNow();
    const second = playing('second');
    useGameStore.setState({ state: second });
    useNarrationStore.setState({ entries: {} });
    expect(await loadSave('first')).toBe(true);
    const state = useGameStore.getState().state;
    expect(state.gameId).toBe('first');
    expect(state.round.number).toBe(playing('first', 2).round.number);
    expect(useNarrationStore.getState().entries['first:3']?.aside).toBe('Weiter so.');
    expect(useResumeStore.getState().open).toBe(true);
    // The game that was in play is in the library too.
    expect((await readSave('second'))!.payload.state.round.number).toBe(second.round.number);
  });

  it('leaves for the start page without deleting anything, and deletes a game with all its save points only on request', async () => {
    useGameStore.setState({ state: playing('kept') });
    await setSavePoint('Punkt');
    await leaveGame();
    expect(useGameStore.getState().state.gameStarted).toBe(false);
    expect((await listSaves()).filter(save => save.gameId === 'kept')).toHaveLength(2);
    await deleteGame('kept');
    expect(await listSaves()).toEqual([]);
  });

  it('carries a game in a file and refuses files that are not saves of this game', async () => {
    const state = playing('file', 1);
    const meta: SaveMeta = { id: 'file', gameId: 'file', kind: 'auto', name: 'SPD · Spiel', ...describeState(state), schemaVersion: 5, createdAt: 1, updatedAt: 2 };
    await putSave(meta, { state });
    const text = saveFileText(meta, { state }, new Date(Date.UTC(2026, 9, 28)));
    const read = readSaveFile(text);
    expect('file' in read && read.file.state).toEqual(JSON.parse(JSON.stringify(state)));
    expect(saveFileName(meta)).toBe('mehrheiten-spd-april-2025.json');
    expect(readSaveFile('{"format":"etwas"}')).toEqual({ error: 'Die Datei ist kein Spielstand von „Mehrheiten“.' });
    expect(readSaveFile('kein json')).toEqual({ error: 'Die Datei ist kein Spielstand (kein gültiges JSON).' });
    expect(readSaveFile(JSON.stringify({ ...JSON.parse(text), formatVersion: 99 }))).toEqual({ error: 'Der Spielstand stammt aus einer neueren Version des Spiels.' });
    // A loaded file goes through the store's migration: the world and its log arrive intact.
    expect(useGameStore.getState().loadState(JSON.parse(text).state)).toBe(true);
    expect(useGameStore.getState().state.world!.log).toEqual(JSON.parse(JSON.stringify(state.world!.log)));
  }, 30_000);
});
