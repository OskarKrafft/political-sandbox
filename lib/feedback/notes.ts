/**
 * Playtest notes (owner, October 28: "a channel ... that I can directly do in
 * the playthroughs"). A note is taken in the game, in words or by voice, and
 * keeps its moment: the game, the month, the screen, what had just happened,
 * and — if the player wants — a save point of that very moment, so whoever
 * reads the note can load the world as the player saw it. Notes stay in the
 * browser's library until exported as one file.
 */

import type { GameState } from '../types/game-state';
import { FEEDBACK_STORE, describeState, openLibrary, readSave, type SaveFile, FILE_FORMAT, FILE_VERSION } from '../saves/library';

/** Quick labels for a note: what kind of moment it was. */
export const NOTE_TAGS = ['Verwirrend', 'Fehler', 'Zäh', 'Unrealistisch', 'Stark', 'Idee'] as const;

export interface NoteContext {
  gameId?: string;
  party?: string;
  month?: string;
  round?: number;
  term?: number;
  role?: string;
  seed?: number | null;
  /** Where in the game the note was taken ("Cockpit: Gesetzgebung", "Regierungsbildung"). */
  screen: string;
  /** The detail level the player played at. */
  detail?: string;
  /** What had just happened: the last entries of the world's log. */
  recent: string[];
  url: string;
}

export interface PlaytestNote {
  id: string;
  createdAt: number;
  text: string;
  tags: string[];
  audio?: Blob;
  audioType?: string;
  audioMs?: number;
  transcript?: string;
  /** The model that transcribed the voice note. */
  transcriptBy?: string;
  context: NoteContext;
  /** A save point of the moment, in the library. */
  savePointId?: string;
}

/** The moment of a note: the game, the month, the screen and what had just happened. */
export function noteContext(state: GameState, screen: string, detail?: string, url = typeof location !== 'undefined' ? location.href : ''): NoteContext {
  const recent = (state.world?.log ?? []).slice(-5).flatMap(entry => ('title' in entry && typeof entry.title === 'string' ? [entry.title] : []));
  if (!state.gameStarted) return { screen, ...(detail ? { detail } : {}), recent: [], url };
  const meta = describeState(state);
  return {
    gameId: state.gameId, party: meta.partyName, month: meta.month, round: meta.round, term: meta.term, role: meta.role, seed: meta.seed,
    screen, ...(detail ? { detail } : {}), recent, url,
  };
}

const request = <T,>(value: IDBRequest<T>) => new Promise<T>((resolve, reject) => { value.onsuccess = () => resolve(value.result); value.onerror = () => reject(value.error); });

export async function putNote(note: PlaytestNote): Promise<void> {
  const db = await openLibrary();
  await request(db.transaction(FEEDBACK_STORE, 'readwrite').objectStore(FEEDBACK_STORE).put(note));
}

/** All notes, the newest first. */
export async function listNotes(): Promise<PlaytestNote[]> {
  const db = await openLibrary();
  const notes = await request(db.transaction(FEEDBACK_STORE, 'readonly').objectStore(FEEDBACK_STORE).getAll() as IDBRequest<PlaytestNote[]>);
  return notes.sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
}

export async function deleteNote(id: string): Promise<void> {
  const db = await openLibrary();
  await request(db.transaction(FEEDBACK_STORE, 'readwrite').objectStore(FEEDBACK_STORE).delete(id));
}

const dataUrl = (blob: Blob): Promise<string> => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

export const NOTES_FORMAT = 'mehrheiten-playtest-notizen';

export interface NotesFile {
  format: typeof NOTES_FORMAT;
  formatVersion: 1;
  exportedAt: string;
  notes: (Omit<PlaytestNote, 'audio'> & { audio?: string })[];
  /** The save points the notes name, as save files: load one to see the moment. */
  saves: Record<string, SaveFile>;
}

/** All notes as one file's text: voice notes as data URLs if wanted, and the moments' save points if wanted. */
export async function notesFileText(notes: PlaytestNote[], options: { audio: boolean; saves: boolean }, now = new Date()): Promise<string> {
  const exported: NotesFile['notes'] = [];
  for (const { audio, ...note } of notes) exported.push({ ...note, ...(audio && options.audio ? { audio: await dataUrl(audio) } : {}) });
  const saves: Record<string, SaveFile> = {};
  if (options.saves) {
    for (const id of new Set(notes.flatMap(note => (note.savePointId ? [note.savePointId] : [])))) {
      const save = await readSave(id).catch(() => null);
      if (save) saves[id] = { format: FILE_FORMAT, formatVersion: FILE_VERSION, exportedAt: now.toISOString(), meta: save.meta, state: save.payload.state, ...(save.payload.narration ? { narration: save.payload.narration } : {}) };
    }
  }
  const file: NotesFile = { format: NOTES_FORMAT, formatVersion: 1, exportedAt: now.toISOString(), notes: exported, saves };
  return JSON.stringify(file);
}
