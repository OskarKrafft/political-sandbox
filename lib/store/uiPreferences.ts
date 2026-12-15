"use client";

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * How much of the model the player wants to see (owner, October 2026: "the
 * player chooses the level of detail"; vision pillar 10: the same world for
 * every way of playing). Presentation only: the world computes the same in
 * every level, and switching never changes it or its history.
 *
 * - simple: decisions, verdicts and plain reasons; the advisers lead.
 * - advanced: every factor, vote and assumption the model shows today.
 * - expert: in addition, every model value can be inspected and changed.
 */
export type DetailLevel = 'simple' | 'advanced' | 'expert';

export const DETAIL_LEVELS: { id: DetailLevel; label: string; description: string }[] = [
  { id: 'simple', label: 'Einfach', description: 'Entscheidungen und klare Gründe; die Beraterinnen und Berater führen.' },
  { id: 'advanced', label: 'Fortgeschritten', description: 'Alle Faktoren, Abstimmungen und Annahmen hinter den Zahlen.' },
  { id: 'expert', label: 'Experte', description: 'Dazu jeder Modellwert zum Nachsehen und Ändern.' },
];

interface UiPreferences {
  detailLevel: DetailLevel;
  /** The player has chosen how to play (the welcome is shown once). */
  welcomed: boolean;
  /** The last month whose report the player has seen (so a report opens once per month). */
  reportSeenRound: number;
  /** The ended campaign whose election night the player has watched (so it plays once). */
  nightSeen: string | null;
  /** The chief of staff's lessons the player has dismissed (learning by playing; per browser, not per game). */
  lessonsSeen: string[];
  /** The month in which the player last dismissed a lesson: at most one new lesson a month. */
  lessonMonth: string | null;
  /** The player switched the lessons off. */
  lessonsOff: boolean;
  /** The button for playtest notes is shown (October 28; Alt+N opens the notes either way). */
  playtestNotes: boolean;
  /** The tour of the cockpit has been taken or skipped (October 28; per browser). */
  tourDone: boolean;
  /** The guided start through the tabs (concept art round 5): the steps taken, and whether all tabs are open. */
  introSteps: string[];
  introDone: boolean;
  /** The game the steps belong to: a new game starts the guided start afresh (unless the player opened all tabs). */
  introGame: string | null;
  setDetailLevel: (level: DetailLevel) => void;
  setWelcomed: (welcomed: boolean) => void;
  setReportSeen: (round: number) => void;
  setNightSeen: (key: string) => void;
  dismissLesson: (id: string, month: string) => void;
  setLessonsOff: (off: boolean) => void;
  setPlaytestNotes: (shown: boolean) => void;
  setTourDone: (done: boolean) => void;
  markIntroStep: (step: string, game: string | null) => void;
  setIntroDone: (done: boolean) => void;
}

export const useUiPreferences = create<UiPreferences>()(
  persist(
    (set) => ({
      detailLevel: 'advanced',
      welcomed: false,
      reportSeenRound: 0,
      nightSeen: null,
      lessonsSeen: [],
      lessonMonth: null,
      lessonsOff: false,
      playtestNotes: true,
      tourDone: false,
      introSteps: [],
      introDone: false,
      introGame: null,
      setDetailLevel: (detailLevel) => set({ detailLevel }),
      setWelcomed: (welcomed) => set({ welcomed }),
      setReportSeen: (reportSeenRound) => set({ reportSeenRound }),
      setNightSeen: (nightSeen) => set({ nightSeen }),
      dismissLesson: (id, month) => set(state => ({ lessonsSeen: state.lessonsSeen.includes(id) ? state.lessonsSeen : [...state.lessonsSeen, id], lessonMonth: month })),
      setLessonsOff: (lessonsOff) => set({ lessonsOff }),
      setPlaytestNotes: (playtestNotes) => set({ playtestNotes }),
      setTourDone: (tourDone) => set({ tourDone }),
      markIntroStep: (step, game) => set(state => {
        const steps = state.introGame === game ? state.introSteps : [];
        return steps.includes(step) ? { introGame: game, introSteps: steps } : { introGame: game, introSteps: [...steps, step] };
      }),
      setIntroDone: (introDone) => set(introDone ? { introDone } : { introDone, introSteps: [] }),
    }),
    { name: 'political-sandbox-ui', version: 1 },
  ),
);

/** Whether a piece of the interface is shown at the player's level. */
export const atLeast = (level: DetailLevel, required: DetailLevel): boolean =>
  DETAIL_LEVELS.findIndex(entry => entry.id === level) >= DETAIL_LEVELS.findIndex(entry => entry.id === required);

export const useDetailLevel = (): DetailLevel => useUiPreferences(state => state.detailLevel);
