"use client";

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_WAIT_MINUTES, reasoningModel, type AiRequestOptions, type AiRole, type Effort } from '../modules/ai-settings';

/**
 * The player's AI settings, per browser (October 28: "make sure that I can
 * pick the model … in case I want to test different models"): per role a
 * model and a thinking effort (empty: the server's default), and how long a
 * model may answer. Not part of a save: what a model answered is in the
 * game's log with its name and is never asked again.
 */
export interface RoleChoice {
  /** Empty: the server's default (GM_MODEL, or the task's own, `lib/server/model.ts`). */
  model: string;
  /** Empty: the server's default (GM_REASONING or low); only for models that think. */
  effort: Effort | '';
}

interface AiSettings {
  roles: Partial<Record<AiRole, RoleChoice>>;
  /** How long a model may answer, in minutes. */
  waitMinutes: number;
  setRole: (role: AiRole, choice: Partial<RoleChoice>) => void;
  setWaitMinutes: (minutes: number) => void;
  reset: () => void;
}

export const useAiSettings = create<AiSettings>()(
  persist(
    (set) => ({
      roles: {},
      waitMinutes: DEFAULT_WAIT_MINUTES,
      setRole: (role, choice) => set(state => ({ roles: { ...state.roles, [role]: { model: '', effort: '', ...state.roles[role], ...choice } } })),
      setWaitMinutes: (waitMinutes) => set({ waitMinutes }),
      reset: () => set({ roles: {}, waitMinutes: DEFAULT_WAIT_MINUTES }),
    }),
    { name: 'mehrheiten-ai', version: 1 },
  ),
);

/** What a request for this role carries: the chosen model and effort (if any) and the waiting time. */
export function aiOptions(role: AiRole): AiRequestOptions {
  const { roles, waitMinutes } = useAiSettings.getState();
  const choice = roles[role];
  const model = choice?.model.trim() || undefined;
  // An effort only goes with a model that thinks (or the server's default, which may).
  const effort = choice?.effort && (!model || reasoningModel(model)) ? choice.effort : undefined;
  return { ...(model ? { model } : {}), ...(effort ? { effort } : {}), timeoutMs: waitMinutes * 60_000 };
}

/** How long the browser waits for an answer: the server's limit and half a minute more, so the server reports a timeout, not the browser. */
export const clientTimeoutMs = (calls = 1): number => calls * useAiSettings.getState().waitMinutes * 60_000 + 30_000;
