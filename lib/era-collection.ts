"use client";

/**
 * The player's collection across games, kept in the browser (UI layer, never
 * read by the engine; like `daily-results.ts`): every milestone ever reached,
 * the milestones already celebrated in each game, and the eras behind the
 * player. The start page shows it; the cockpit celebrates what is new.
 */
import type { EraBalance } from './game-engine/legacy';

const KEY = 'mehrheiten-collection-v1';

export interface EraRecord {
  gameId: string;
  party: string;
  partyName: string;
  from: number;
  to: number;
  title: string;
  rank: string;
  points: number;
  milestones: number;
  /** When it ended, in the player's time (ms). */
  at: number;
}

export interface Collection {
  /** Milestone id → when it was first reached (ms) and with which party. */
  milestones: Record<string, { at: number; party: string }>;
  /** Game id → milestones already celebrated in that game. */
  seen: Record<string, string[]>;
  /** The eras behind the player, best first (at most 12). */
  eras: EraRecord[];
}

const EMPTY: Collection = { milestones: {}, seen: {}, eras: [] };

/** The stored collection as text (a stable snapshot for `useSyncExternalStore`); null on the server or when empty. */
export function collectionSnapshot(): string | null {
  if (typeof window === 'undefined') return null;
  try { return window.localStorage.getItem(KEY); } catch { return null; }
}

export function parseCollection(raw: string | null): Collection {
  try {
    const parsed = JSON.parse(raw ?? 'null') as Partial<Collection> | null;
    return { milestones: parsed?.milestones ?? {}, seen: parsed?.seen ?? {}, eras: parsed?.eras ?? [] };
  } catch {
    return EMPTY;
  }
}

export function loadCollection(): Collection {
  return parseCollection(collectionSnapshot());
}

const listeners = new Set<() => void>();
/** For `useSyncExternalStore`: called whenever this tab changes the collection. */
export function subscribeCollection(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function store(collection: Collection): Collection {
  try { window.localStorage.setItem(KEY, JSON.stringify(collection)); } catch { /* private mode: shown, not kept */ }
  for (const listener of listeners) listener();
  return collection;
}

/**
 * Milestones reached in a game that it has not celebrated yet; none for a
 * game the collection does not know yet (see `adoptGame`).
 */
export function unseenMilestones(collection: Collection, gameId: string, reached: string[]): string[] {
  const seen = collection.seen[gameId];
  return seen ? reached.filter(id => !seen.includes(id)) : [];
}

/**
 * The first look at a game (a new game, an old save, a loaded file): what it
 * has already reached counts as seen without a celebration, so that loading a
 * game is no fireworks. Does nothing for a game the collection knows.
 */
export function adoptGame(gameId: string, reached: string[]): void {
  const collection = loadCollection();
  if (collection.seen[gameId]) return;
  store({ ...collection, seen: { ...collection.seen, [gameId]: [...reached] } });
}

/** Marks milestones as celebrated in a game and adds them to the collection. */
export function markMilestones(gameId: string, ids: string[], party: string, now = Date.now()): Collection {
  const collection = loadCollection();
  const seen = new Set([...(collection.seen[gameId] ?? []), ...ids]);
  const milestones = { ...collection.milestones };
  for (const id of ids) if (!milestones[id]) milestones[id] = { at: now, party };
  return store({ ...collection, milestones, seen: { ...collection.seen, [gameId]: [...seen] } });
}

/** Keeps a finished era (one per game, the latest wins) and every milestone it reached. */
export function recordEra(gameId: string, era: EraBalance, now = Date.now()): Collection {
  const reached = era.milestones.filter(status => status.done).map(status => status.id);
  const collection = markMilestones(gameId, reached, era.party, now);
  const record: EraRecord = {
    gameId, party: era.party, partyName: era.partyName, from: era.from, to: era.to, title: era.archetype.title,
    rank: era.rank.title, points: era.points, milestones: reached.length, at: now,
  };
  const eras = [record, ...collection.eras.filter(entry => entry.gameId !== gameId)].sort((a, b) => b.points - a.points || b.at - a.at).slice(0, 12);
  return store({ ...collection, eras });
}
