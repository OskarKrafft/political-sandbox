/**
 * Playtest notes leave the browser (owner, December 15): right after a note is
 * kept in the library, it is sent to `/api/feedback/notes`, which files it as
 * a GitHub issue; the issue's number stays on the note. A note that could not
 * be sent, or whose transcript arrived after it was sent, goes again the next
 * time the notes open. The library stays the first copy, so a note is never
 * lost when the network or the server is not there.
 */
import { listNotes, putNote, type PlaytestNote } from './notes';

/** Whether a note still has to go (never sent, or the transcript came later). */
export const needsSync = (note: PlaytestNote) => !note.synced || (!!note.transcript && !note.synced.transcript);

let available: Promise<boolean> | null = null;
/** Whether the server can file notes (asked once per page). */
export function syncAvailable(): Promise<boolean> {
  available ??= fetch('/api/feedback/notes').then(response => response.json()).then(body => !!body?.available).catch(() => false);
  return available;
}
/** For tests. */
export const resetSyncAvailability = () => { available = null; };

/** Sends one note; returns it with its issue, or null if it did not go. */
export async function syncNote(note: PlaytestNote): Promise<PlaytestNote | null> {
  const { audio, synced, ...rest } = note;
  void audio;
  try {
    const response = await fetch('/api/feedback/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...rest, ...(synced ? { issue: synced.issue } : {}) }),
    });
    const answer = await response.json().catch(() => null) as { ok?: boolean; issue?: number; url?: string } | null;
    if (!response.ok || !answer?.ok || typeof answer.issue !== 'number') return null;
    const done: PlaytestNote = { ...note, synced: { issue: answer.issue, url: answer.url ?? '', at: Date.now(), transcript: !!note.transcript } };
    await putNote(done);
    return done;
  } catch {
    return null;
  }
}

let running: Promise<number> | null = null;
/** Sends every note that still has to go, oldest first; returns how many went. One run at a time. */
export function syncPending(): Promise<number> {
  running ??= (async () => {
    try {
      // Ask the server only when a note waits: a game without notes makes no request.
      const pending = (await listNotes()).filter(needsSync).reverse();
      if (!pending.length || !(await syncAvailable())) return 0;
      let sent = 0;
      for (const note of pending) if (await syncNote(note)) sent += 1;
      return sent;
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Asks the browser to keep the library (Safari may otherwise clear a site's storage after days without a visit). */
export function keepStorage(): void {
  if (typeof navigator !== 'undefined' && navigator.storage?.persist) void navigator.storage.persist().catch(() => undefined);
}
