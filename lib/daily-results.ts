"use client";

/**
 * The player's daily-challenge results, kept in the browser (UI layer, never
 * read by the engine): which days were played, with what score, for the
 * streak and the start page.
 */
import type { DailyResult } from './game-engine/daily';
import type { WedgeResult } from './game-engine/wedge-daily';

const KEY = 'mehrheiten-daily-v1';

/** The opposition's daily ("Antrag des Tages"): its own results and its own streak. */
const WEDGE_KEY = 'mehrheiten-wedge-v1';

function loadResults<T>(key: string): Record<number, T> {
  if (typeof window === 'undefined') return {};
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) ?? '{}') as Record<string, T>;
    return Object.fromEntries(Object.entries(parsed).map(([day, result]) => [Number(day), result]));
  } catch {
    return {};
  }
}

/** Keeps the first result of a day (the one that counts), like any daily puzzle. */
function saveResult<T extends { number: number }>(key: string, result: T): Record<number, T> {
  const results = loadResults<T>(key);
  if (!results[result.number]) results[result.number] = result;
  try { window.localStorage.setItem(key, JSON.stringify(results)); } catch { /* private mode: the result shows, it is not kept */ }
  return results;
}

export const loadDailyResults = (): Record<number, DailyResult> => loadResults<DailyResult>(KEY);
export const saveDailyResult = (result: DailyResult): Record<number, DailyResult> => saveResult(KEY, result);
export const loadWedgeResults = (): Record<number, WedgeResult> => loadResults<WedgeResult>(WEDGE_KEY);
export const saveWedgeResult = (result: WedgeResult): Record<number, WedgeResult> => saveResult(WEDGE_KEY, result);

/** Today's number from the player's local calendar date. */
export function todayParts(now = new Date()): [number, number, number] {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()];
}
