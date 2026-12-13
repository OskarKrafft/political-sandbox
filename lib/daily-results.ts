"use client";

/**
 * The player's daily-challenge results, kept in the browser (UI layer, never
 * read by the engine): which days were played, with what score, for the
 * streak and the start page.
 */
import type { DailyResult } from './game-engine/daily';

const KEY = 'mehrheiten-daily-v1';

export function loadDailyResults(): Record<number, DailyResult> {
  if (typeof window === 'undefined') return {};
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Record<string, DailyResult>;
    return Object.fromEntries(Object.entries(parsed).map(([day, result]) => [Number(day), result]));
  } catch {
    return {};
  }
}

/** Keeps the first result of a day (the one that counts), like any daily puzzle. */
export function saveDailyResult(result: DailyResult): Record<number, DailyResult> {
  const results = loadDailyResults();
  if (!results[result.number]) results[result.number] = result;
  try { window.localStorage.setItem(KEY, JSON.stringify(results)); } catch { /* private mode: the result shows, it is not kept */ }
  return results;
}

/** Today's number from the player's local calendar date. */
export function todayParts(now = new Date()): [number, number, number] {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()];
}
