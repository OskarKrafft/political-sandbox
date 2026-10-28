"use client";

/**
 * The game in play and the library (October 28: save games). The store keeps
 * the game in play in the browser's storage as before; here it is mirrored,
 * a moment after every change, into the library under the game's id, so
 * every game the player ever started can be continued. Save points are
 * copies under their own id; loading one first saves the game in play, so
 * nothing is lost by loading.
 */

import { useEffect } from 'react';
import { create } from 'zustand';
import type { GameState } from '../types/game-state';
import { useGameStore } from '../store/gameStore';
import { useNarrationStore } from '../store/narrationStore';
import { describeState, listSaves, newSaveId, putSave, readSave, savesAvailable, type SaveMeta } from './library';
import { SCHEMA_VERSION } from '../store/gameStore';

const AUTOSAVE_DELAY = 800;
const ACTIVITY_KEY = 'mehrheiten-last-activity';
/** After this long away, the game greets the player with a recap (vision 9.1: resume after a break). */
export const RECAP_AFTER_MS = 3 * 60 * 60 * 1000;

/** "SPD · Spiel vom 28.10.2026" */
export function gameName(state: GameState): string {
  const meta = describeState(state);
  return `${meta.partyName} · Spiel vom ${new Date(state.startedAt ?? Date.now()).toLocaleDateString('de-DE')}`;
}

function metaFor(state: GameState, id: string, kind: SaveMeta['kind'], name: string, createdAt: number, now: number): SaveMeta {
  return { id, gameId: state.gameId!, kind, name, ...describeState(state), schemaVersion: SCHEMA_VERSION, createdAt, updatedAt: now };
}

let pending: ReturnType<typeof setTimeout> | null = null;
let writing: Promise<void> = Promise.resolve();
const created = new Map<string, number>();

/** Writes the game in play to its autosave now. */
export async function autosaveNow(state: GameState = useGameStore.getState().state): Promise<void> {
  if (pending) { clearTimeout(pending); pending = null; }
  if (!state.gameStarted || !state.gameId || !savesAvailable()) return;
  const now = Date.now();
  if (!created.has(state.gameId)) {
    const existing = await readSave(state.gameId).catch(() => null);
    created.set(state.gameId, existing?.meta.createdAt ?? state.startedAt ?? now);
  }
  const meta = metaFor(state, state.gameId, 'auto', gameName(state), created.get(state.gameId)!, now);
  writing = writing.then(() => putSave(meta, { state, narration: useNarrationStore.getState().entries })).catch(error => { console.warn('Autosave fehlgeschlagen', error); });
  await writing;
}

/** Waits for the latest change to be in the library (before leaving the game, loading another, exporting). */
export const flushAutosave = (): Promise<void> => autosaveNow();

/** A save point of the game in play, under its own id. */
export async function setSavePoint(name: string, state: GameState = useGameStore.getState().state): Promise<SaveMeta | null> {
  if (!state.gameStarted || !state.gameId) return null;
  const now = Date.now();
  const meta = metaFor(state, newSaveId(), 'manual', name.trim() || describeState(state).month, now, now);
  await putSave(meta, { state, narration: useNarrationStore.getState().entries });
  return meta;
}

/** Loads a save into play (the game in play is saved first). Returns false if it could not be read. */
export async function loadSave(id: string): Promise<boolean> {
  await flushAutosave();
  const save = await readSave(id);
  if (!save) return false;
  const loaded = useGameStore.getState().loadState(save.payload.state);
  if (!loaded) return false;
  useNarrationStore.setState({ entries: save.payload.narration ?? {}, pending: null });
  useResumeStore.getState().show();
  return true;
}

/** Leaves the game in play for the landing page; it stays in the library (no game is lost by starting another). */
export async function leaveGame(): Promise<void> {
  await flushAutosave();
  useResumeStore.getState().close();
  useGameStore.getState().resetGame();
}

/** The games in the library: each game's autosave, the most recent first. */
export async function listGames(): Promise<SaveMeta[]> {
  return (await listSaves()).filter(save => save.kind === 'auto');
}

/** Whether the recap is shown (after loading, or on returning after a break). */
export const useResumeStore = create<{ open: boolean; show: () => void; close: () => void }>(set => ({
  open: false,
  show: () => set({ open: true }),
  close: () => set({ open: false }),
}));

/**
 * Keeps the library current while a game is played: gives older games an id,
 * mirrors every change into the game's autosave a moment later and at once
 * when the page is hidden, and greets a player returning after a break.
 */
export function useAutosave(): void {
  useEffect(() => {
    const store = useGameStore;
    store.getState().ensureGameId();
    try {
      const last = Number(localStorage.getItem(ACTIVITY_KEY));
      if (store.getState().state.gameStarted && last && Date.now() - last > RECAP_AFTER_MS) useResumeStore.getState().show();
    } catch { /* storage blocked: no recap */ }
    const schedule = (state: GameState) => {
      if (!state.gameStarted) return;
      if (!state.gameId) { store.getState().ensureGameId(); return; }
      try { localStorage.setItem(ACTIVITY_KEY, String(Date.now())); } catch { /* ignore */ }
      if (pending) clearTimeout(pending);
      pending = setTimeout(() => { void autosaveNow(state); }, AUTOSAVE_DELAY);
    };
    schedule(store.getState().state);
    const unsubscribe = store.subscribe((current, previous) => { if (current.state !== previous.state) schedule(current.state); });
    const hide = () => { if (document.visibilityState === 'hidden') void autosaveNow(); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', hide);
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', hide);
    };
  }, []);
}
