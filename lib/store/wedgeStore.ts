"use client";

import { create } from 'zustand';
import type { GameState } from '../types/game-state';
import { bestWedge, wedgeMenu, type WedgeBoard, type WedgeTalk } from '../game-engine/wedge';
import { playWedge, wedgeWorld, type WedgeChallenge, type WedgePlay } from '../game-engine/wedge-daily';

/**
 * The opposition's daily ("Antrag des Tages", December 14, 2026): the day's
 * world, the board the player tabled and the vote the world held. Kept in
 * memory only: the day's world is rebuilt from its number in a moment, and
 * the result that counts is kept by `saveWedgeResult`.
 */
interface WedgeStore {
  open: boolean;
  challenge: WedgeChallenge | null;
  /** The day's world before the motion. */
  state: GameState | null;
  busy: string | null;
  /** The motion as tabled (its forecast) and the best the board knew. */
  plan: { board: WedgeBoard; best: { score: number; outcome: WedgeBoard['outcome']; motion: string; talks: number } | null } | null;
  play: WedgePlay | null;
  start: (challenge: WedgeChallenge) => Promise<void>;
  table: (board: WedgeBoard, talks: WedgeTalk[]) => Promise<void>;
  close: () => void;
}

const INITIAL = { open: false, challenge: null, state: null, busy: null, plan: null, play: null };

/** Lets the busy line paint before the engine works (the world runs months in one go). */
const paint = () => new Promise(resolve => setTimeout(resolve, 20));

export const useWedgeStore = create<WedgeStore>()((set, get) => ({
  ...INITIAL,
  start: async (challenge) => {
    set({ ...INITIAL, open: true, challenge, busy: 'Die Welt läuft bis zum Tag deines Antrags …' });
    await paint();
    const state = wedgeWorld(challenge);
    if (get().challenge !== challenge) return;
    set({ state, busy: null });
  },
  table: async (board, talks) => {
    const state = get().state;
    if (!state?.world || get().busy || get().play) return;
    set({ busy: 'Der Bundestag stimmt ab …' });
    await paint();
    const best = bestWedge(state.world, wedgeMenu(state.world), talks);
    const play = playWedge(state, board, talks);
    if (get().state !== state) return;
    set({ busy: null, play, plan: { board, best: best ? { score: best.score.total, outcome: best.outcome, motion: best.motion, talks: best.talks.length } : null } });
  },
  close: () => set({ ...INITIAL }),
}));
