/**
 * Save games (owner, October 28: "having some save games is quite crucial";
 * vision 9.1: saves and continuity). The browser keeps a library of games in
 * IndexedDB: each game has one save the game keeps current by itself (its
 * autosave, under the game's id) and any number of save points the player
 * sets. A save is the whole game state — the world with its start, its log
 * and every record of the AI — so it replays exactly and loads in later
 * versions through the same migration as the browser's own save.
 *
 * The library lives in the UI layer (randomness and the clock are allowed
 * here, never in the engine). Saves stay in this browser; a file carries a
 * game to another device until accounts exist.
 */

import type { GameState } from '../types/game-state';
import type { MonthNarration } from '../store/narrationStore';
import { monthLabel } from '../game-engine/world/fiscal';
import { evaluateGoal } from '../game-engine/goals';
import { playerGoverns } from '../game-engine/Campaign';

const DB_NAME = 'mehrheiten';
const DB_VERSION = 1;
const META = 'saves';
const DATA = 'states';
export const FEEDBACK_STORE = 'feedback';

export interface SaveMeta {
  /** The save's id; a game's autosave carries the game's id. */
  id: string;
  /** The game the save belongs to. */
  gameId: string;
  kind: 'auto' | 'manual';
  /** What the player sees: the game's name, or the save point's. */
  name: string;
  party: string;
  partyName: string;
  round: number;
  /** "Juni 2026" — the month the game stands in. */
  month: string;
  term: number;
  role: 'Regierung' | 'Opposition' | 'Wahlabend' | 'Regierungsbildung' | 'Spielende';
  /** The player's party in the polls (percent). */
  poll: number | null;
  goals: { reached: number; total: number };
  seed: number | null;
  schemaVersion: number;
  createdAt: number;
  updatedAt: number;
}

export interface SavePayload {
  id: string;
  state: GameState;
  /** The narrator's words on the game's months (kept beside the world, never in it). */
  narration?: Record<string, MonthNarration>;
}

let opening: Promise<IDBDatabase> | null = null;

/** Whether this browser offers IndexedDB at all (not in private modes of some browsers, not on the server). */
export const savesAvailable = (): boolean => typeof indexedDB !== 'undefined';

function open(): Promise<IDBDatabase> {
  if (!savesAvailable()) return Promise.reject(new Error('Dieser Browser speichert keine Spielstände (kein IndexedDB).'));
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(DATA)) db.createObjectStore(DATA, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(FEEDBACK_STORE)) db.createObjectStore(FEEDBACK_STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { opening = null; reject(request.error ?? new Error('IndexedDB nicht verfügbar')); };
  });
  return opening;
}

/**
 * Whether the browser keeps the library through storage pressure. Without a
 * grant, browsers may clear a site's data when the disk runs full; `ask`
 * requests the grant (Firefox asks the player, Chrome decides by itself).
 * null: the browser cannot say.
 */
export async function libraryKept(ask = false): Promise<boolean | null> {
  try {
    const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
    if (!storage?.persisted) return null;
    if (await storage.persisted()) return true;
    return ask && storage.persist ? await storage.persist() : false;
  } catch {
    return null;
  }
}

/** The library's database (the playtest notes share it). */
export const openLibrary = (): Promise<IDBDatabase> => open();

/** Forgets the open connection (tests delete the database between cases). */
export function closeLibrary(): void {
  if (opening) void opening.then(db => db.close()).catch(() => undefined);
  opening = null;
}

const done = (transaction: IDBTransaction) => new Promise<void>((resolve, reject) => {
  transaction.oncomplete = () => resolve();
  transaction.onerror = () => reject(transaction.error);
  transaction.onabort = () => reject(transaction.error ?? new Error('Speichern abgebrochen'));
});
const result = <T,>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

/** All saves, the most recent first. */
export async function listSaves(): Promise<SaveMeta[]> {
  const db = await open();
  const saves = await result(db.transaction(META, 'readonly').objectStore(META).getAll() as IDBRequest<SaveMeta[]>);
  return saves.sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id));
}

/** Writes a save (its description and its state together, or neither). */
export async function putSave(meta: SaveMeta, payload: Omit<SavePayload, 'id'>): Promise<void> {
  const db = await open();
  const transaction = db.transaction([META, DATA], 'readwrite');
  transaction.objectStore(META).put(meta);
  transaction.objectStore(DATA).put({ id: meta.id, ...payload });
  await done(transaction);
}

export async function readSave(id: string): Promise<{ meta: SaveMeta; payload: SavePayload } | null> {
  const db = await open();
  const transaction = db.transaction([META, DATA], 'readonly');
  const [meta, payload] = await Promise.all([
    result(transaction.objectStore(META).get(id) as IDBRequest<SaveMeta | undefined>),
    result(transaction.objectStore(DATA).get(id) as IDBRequest<SavePayload | undefined>),
  ]);
  return meta && payload ? { meta, payload } : null;
}

export async function deleteSave(id: string): Promise<void> {
  const db = await open();
  const transaction = db.transaction([META, DATA], 'readwrite');
  transaction.objectStore(META).delete(id);
  transaction.objectStore(DATA).delete(id);
  await done(transaction);
}

/** Deletes a game: its autosave and all its save points. */
export async function deleteGame(gameId: string): Promise<void> {
  for (const save of (await listSaves()).filter(entry => entry.gameId === gameId)) await deleteSave(save.id);
}

/** A fresh id for a game or a save point (the UI layer may draw randomness). */
export function newSaveId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `save-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const PARTY_NAMES: Record<string, string> = { SPD: 'SPD', CDU: 'CDU/CSU', GRUNE: 'Grüne', LINKE: 'Die Linke', AFD: 'AfD', FDP: 'FDP', BSW: 'BSW' };

/** What a state looks like in the library: party, month, role, polls, goals. */
export function describeState(state: GameState): Pick<SaveMeta, 'party' | 'partyName' | 'round' | 'month' | 'term' | 'role' | 'poll' | 'goals' | 'seed'> {
  const world = state.world;
  const party = world?.meta.player ?? state.party ?? 'SPD';
  const partyName = world?.actors[party]?.displayName ?? PARTY_NAMES[party] ?? party;
  const goals = world?.goals ?? [];
  const reached = goals.filter(goal => evaluateGoal(state, goal).met).length;
  const role: SaveMeta['role'] = state.campaign.result ? 'Spielende'
    : world?.meta.formationPending ? 'Wahlabend'
    : !world ? 'Regierungsbildung'
    : playerGoverns(world) ? 'Regierung' : 'Opposition';
  return {
    party, partyName,
    round: state.round.number,
    month: world ? monthLabel(world, world.meta.round) : `${['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][state.round.month - 1]} ${state.round.year}`,
    term: (world?.meta.elections?.length ?? 0) + 1,
    role,
    poll: world?.variables[`poll.${party}`] ?? state.polls?.[party as keyof GameState['polls']] ?? null,
    goals: { reached, total: goals.length },
    seed: world?.meta.seed ?? null,
  };
}

// ------------------------------------------------------------------
// Files: a game to take along (another browser, another device, a bug report)
// ------------------------------------------------------------------

export const FILE_FORMAT = 'mehrheiten-spielstand';
export const FILE_VERSION = 1;

export interface SaveFile {
  format: typeof FILE_FORMAT;
  formatVersion: number;
  exportedAt: string;
  meta: SaveMeta;
  state: GameState;
  narration?: Record<string, MonthNarration>;
}

/** The save as a file's text. */
export function saveFileText(meta: SaveMeta, payload: Omit<SavePayload, 'id'>, now = new Date()): string {
  const file: SaveFile = { format: FILE_FORMAT, formatVersion: FILE_VERSION, exportedAt: now.toISOString(), meta, state: payload.state, ...(payload.narration ? { narration: payload.narration } : {}) };
  return JSON.stringify(file);
}

/** "mehrheiten-spd-juni-2026.json" */
export function saveFileName(meta: Pick<SaveMeta, 'party' | 'month'>): string {
  const slug = (text: string) => text.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `mehrheiten-${slug(meta.party)}-${slug(meta.month)}.json`;
}

/** Reads a file the player chose: a save of this game, or why not. The state still goes through the store's migration. */
export function readSaveFile(text: string): { file: SaveFile } | { error: string } {
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { return { error: 'Die Datei ist kein Spielstand (kein gültiges JSON).' }; }
  if (!parsed || typeof parsed !== 'object') return { error: 'Die Datei ist kein Spielstand.' };
  const file = parsed as Partial<SaveFile>;
  if (file.format !== FILE_FORMAT) return { error: 'Die Datei ist kein Spielstand von „Mehrheiten“.' };
  if ((file.formatVersion ?? 0) > FILE_VERSION) return { error: 'Der Spielstand stammt aus einer neueren Version des Spiels.' };
  if (!file.state || typeof file.state !== 'object' || !file.meta) return { error: 'Der Spielstand ist unvollständig.' };
  return { file: file as SaveFile };
}
