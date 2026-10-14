"use client";

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { GameState } from '../types/game-state';
import type { GmReading, WorldChange } from '../types/world';
import { GameLoop } from '../game-engine/GameLoop';
import { quickGovernment } from '../game-engine/quick-start';
import { draftChanges } from '../game-engine/bills';
import { resolveReading } from '../game-engine/game-master';
import { nextIntentId } from '../game-engine/world/gm-records';
import { choose, nextFork, startIdea, stepMonth, withWords, type IdeaRun } from '../game-engine/idea';
import { askGameMaster, decidePersons, gameMasterAvailable, judgeDueBills } from '../game-master-client';
import { chooseSeed } from './gameStore';

const loop = new GameLoop();

export type IdeaPhase = 'idea' | 'routes' | 'play' | 'debrief';

export interface IdeaReading {
  text: string;
  summary: string;
  note?: string;
  level?: string;
  gaps: string[];
  source: 'model' | 'local';
  /** Why the keyword search answered instead of the model. */
  fallback?: string;
}

interface IdeaStore {
  open: boolean;
  phase: IdeaPhase;
  run: IdeaRun | null;
  reading: IdeaReading | null;
  /** What the game is waiting for ("Der Game Master liest Ihre Idee …"), or null. */
  busy: string | null;
  /** A message when the idea could not be turned into a bill. */
  problem: string | null;
  paused: boolean;
  openIdea: () => void;
  closeIdea: () => void;
  reset: () => void;
  /** Reads the player's words (the Game Master or the keyword search) and offers the routes. */
  submitIdea: (text: string, preset?: WorldChange[]) => Promise<void>;
  /** Takes an option at the current fork; a route starts the play. */
  chooseOption: (optionId: string) => void;
  /** One month on autopilot (with the Game Master's decisions when a model answers), or the next fork. */
  advance: () => Promise<void>;
  /** The player's own words at a fork: the Game Master turns them into moves. */
  answerInWords: (text: string) => Promise<void>;
  setPaused: (paused: boolean) => void;
  showDebrief: () => void;
}

const INITIAL = { open: false, phase: 'idea' as IdeaPhase, run: null, reading: null, busy: null, problem: null, paused: false };

/**
 * The idea mode's state (vision Section 10). The run holds two game states
 * (with and without the idea); the game master's answers are recorded into
 * the run's state as logged inputs, exactly as in the full game.
 */
export const useIdeaStore = create<IdeaStore>()(
  persist(
    (set, get) => ({
      ...INITIAL,
      openIdea: () => set({ open: true }),
      closeIdea: () => set({ open: false }),
      reset: () => set({ ...INITIAL, open: true }),
      setPaused: (paused) => set({ paused }),
      showDebrief: () => set({ phase: 'debrief' }),

      submitIdea: async (text, preset) => {
        const words = text.trim();
        if (!words || get().busy) return;
        set({ busy: 'Die Regierung wird gebildet und der Game Master liest Ihre Idee …', problem: null });
        // Let the busy state paint before the world is built.
        await new Promise(resolve => setTimeout(resolve, 20));
        let state: GameState = quickGovernment(chooseSeed());
        // The Game Master reads the words; an example's own rule stands in when only the keyword search answers.
        const answer = await askGameMaster(state, words);
        const id = nextIntentId(state.world!);
        state = loop.recordIntent(state, words, answer.reading, answer.provenance);
        const intent = { id, text: words };
        const reading: IdeaReading = { text: words, summary: answer.reading.summary, note: answer.reading.note, level: answer.reading.level, gaps: answer.reading.gaps ?? [], source: answer.source, ...(answer.fallback ? { fallback: answer.fallback } : {}) };
        const bill = resolveReading(state, answer.reading).find(move => move.move.kind === 'bill' && move.draft);
        const read = bill?.draft ? draftChanges(state.world!, bill.draft) : [];
        const changes: WorldChange[] = preset && (answer.source === 'local' || !read.length) ? preset : read;
        if (!changes.length) {
          set({ busy: null, reading, problem: noBill(answer.reading) });
          return;
        }
        const run = startIdea(state, words, changes, intent);
        set({ run, reading, phase: 'routes', busy: null, paused: false });
      },

      chooseOption: (optionId) => {
        const run = get().run;
        if (!run?.fork) return;
        const wasRoute = run.fork.kind === 'route';
        const next = choose(run, optionId);
        set({ run: next, ...(wasRoute ? { phase: 'play' as IdeaPhase } : {}), ...(next.outcome !== 'running' ? { phase: 'debrief' as IdeaPhase } : {}) });
      },

      advance: async () => {
        const start = get().run;
        if (!start || get().busy || start.fork || start.outcome !== 'running') return;
        const fork = nextFork(start);
        if (fork) { set({ run: { ...start, fork } }); return; }
        let run = start;
        if (gameMasterAvailable() && run.state.world) {
          set({ busy: 'Der Game Master entscheidet, was die anderen tun …' });
          const world = run.state.world;
          try {
            await Promise.all([
              judgeDueBills(world, (proposalId, lines, ruleFirmness, provenance) => { run = { ...run, state: loop.recordJudgements(run.state, proposalId, lines, ruleFirmness, provenance) }; }),
              decidePersons(world, (choices, convictions, provenance, parties) => { run = { ...run, state: loop.recordPersons(run.state, choices, convictions, provenance, parties) }; }),
            ]);
          } catch {
            // Without an answer the rules decide, as in the full game.
          }
        }
        // The player may have reset or closed the mode while the model answered.
        if (get().run !== start) { set({ busy: null }); return; }
        const next = stepMonth(run);
        set({ run: next, busy: null, ...(next.outcome !== 'running' ? { phase: 'debrief' as IdeaPhase } : {}) });
      },

      answerInWords: async (text) => {
        const run = get().run;
        const words = text.trim();
        if (!run?.fork || !words || get().busy) return;
        set({ busy: 'Der Game Master liest Ihre Antwort …' });
        const answer = await askGameMaster(run.state, words);
        const current = get().run;
        if (current !== run) { set({ busy: null }); return; }
        const state = loop.recordIntent(run.state, words, answer.reading, answer.provenance);
        set({ run: withWords({ ...run, state }, answer.reading), busy: null });
      },
    }),
    {
      name: 'mehrheiten-idea-v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (store) => ({ open: store.open, phase: store.phase, run: store.run, reading: store.reading }),
    },
  ),
);

function noBill(reading: GmReading): string {
  const gaps = reading.gaps?.length ? ` Was diese Welt noch nicht kennt: ${reading.gaps.join('; ')}.` : '';
  return `Der Game Master hat daraus keinen Gesetzentwurf gemacht: „${reading.summary}“.${gaps} Der Ideen-Modus spielt Gesetze durch; versuchen Sie es mit einer Regel, die sich ändern lässt, oder wählen Sie ein Beispiel.`;
}
