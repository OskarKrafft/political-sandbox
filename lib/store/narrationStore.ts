"use client";

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { NarrationOutlet } from '../modules/game-master';

export interface MonthNarration {
  aside: string | null;
  headlines: { outlet: NarrationOutlet; text: string }[];
  /** The model that wrote it. */
  by: string;
}

/**
 * The narrator's words on the full game's months (owner: "Yes" to an AI
 * narrator): the chief of staff's line and the papers' headlines, written by
 * the Game Master after a month ends. Text beside the game, never part of the
 * world, so it is kept apart from the save; the key names the world and the
 * month, so another game never shows them.
 */
interface NarrationStore {
  entries: Record<string, MonthNarration>;
  pending: string | null;
  put: (key: string, entry: MonthNarration) => void;
  setPending: (key: string | null) => void;
}

export const useNarrationStore = create<NarrationStore>()(
  persist(
    (set) => ({
      entries: {},
      pending: null,
      // Only the latest months are kept.
      put: (key, entry) => set(store => ({ entries: Object.fromEntries([...Object.entries(store.entries), [key, entry]].slice(-12)) })),
      setPending: (pending) => set({ pending }),
    }),
    { name: 'mehrheiten-narration-v1', version: 1, storage: createJSONStorage(() => localStorage), partialize: store => ({ entries: store.entries }) },
  ),
);

/**
 * The key of a world's month: its seed, its round and how much had happened
 * before the month began. What happens within the month (a card played, the
 * Game Master's background answer on who acts) must not change it, or the
 * narrator's line for the month vanishes as soon as the month moves on.
 */
export const narrationKey = (world: { meta: { seed: number; round: number }; log: { round: number }[] }): string =>
  `${world.meta.seed}:${world.meta.round}:${world.log.filter(entry => entry.round < world.meta.round).length}`;
