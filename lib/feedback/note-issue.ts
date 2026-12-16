/**
 * A playtest note as a GitHub issue: the fields the server accepts, the
 * issue's title and its body (the moment in words, then the raw note).
 * Used by `app/api/feedback/notes/route.ts`.
 */
export const NOTE_LABEL = 'playtest-note';
const MAX_TEXT = 8000;

const str = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : undefined);
const strings = (value: unknown, count: number, max: number) => (Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string').slice(0, count).map(entry => entry.slice(0, max)) : []);
const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);

export interface SyncedNote {
  id: string;
  createdAt: number;
  text: string;
  tags: string[];
  transcript?: string;
  audioMs?: number;
  savePointId?: string;
  context: { gameId?: string; party?: string; month?: string; round?: number; term?: number; role?: string; seed?: number | null; screen: string; detail?: string; recent: string[]; url?: string };
}

/** The note as sent, checked field by field; anything else is dropped. */
export function readNote(body: unknown): SyncedNote | null {
  if (!body || typeof body !== 'object') return null;
  const raw = body as Record<string, unknown>;
  const id = str(raw.id, 80);
  const createdAt = num(raw.createdAt);
  const context = (raw.context && typeof raw.context === 'object' ? raw.context : {}) as Record<string, unknown>;
  if (!id || !/^[\w-]+$/.test(id) || createdAt === undefined) return null;
  const note: SyncedNote = {
    id, createdAt,
    text: str(raw.text, MAX_TEXT) ?? '',
    tags: strings(raw.tags, 10, 40),
    ...(str(raw.transcript, MAX_TEXT) ? { transcript: str(raw.transcript, MAX_TEXT) } : {}),
    ...(num(raw.audioMs) !== undefined ? { audioMs: num(raw.audioMs) } : {}),
    ...(str(raw.savePointId, 80) ? { savePointId: str(raw.savePointId, 80) } : {}),
    context: {
      screen: str(context.screen, 120) ?? '',
      recent: strings(context.recent, 8, 200),
      ...Object.fromEntries((['gameId', 'party', 'month', 'role', 'detail', 'url'] as const).flatMap(key => (str(context[key], 300) ? [[key, str(context[key], 300)]] : []))),
      ...Object.fromEntries((['round', 'term', 'seed'] as const).flatMap(key => (num(context[key]) !== undefined ? [[key, num(context[key])]] : []))),
    },
  };
  if (!note.text && !note.transcript && !note.tags.length && !note.audioMs) return null;
  return note;
}

const berlin = (ms: number) => new Date(ms).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'short', timeStyle: 'short' });

export function issueTitle(note: SyncedNote): string {
  const words = (note.text || note.transcript || (note.audioMs ? 'Sprachnotiz' : note.tags.join(', '))).replace(/\s+/g, ' ').trim();
  const moment = [note.context.month, note.context.screen].filter(Boolean).join(' · ');
  const short = words.length > 70 ? `${words.slice(0, 69)}…` : words;
  return `Notiz${moment ? ` (${moment})` : ''}: ${short}`.slice(0, 200);
}

export function issueBody(note: SyncedNote): string {
  const c = note.context;
  const quote = (text: string) => text.split('\n').map(line => `> ${line}`).join('\n');
  return [
    `**${berlin(note.createdAt)}**${note.tags.length ? ` · ${note.tags.join(', ')}` : ''}`,
    note.text ? quote(note.text) : '',
    note.transcript ? `**Sprachnotiz** (${Math.round((note.audioMs ?? 0) / 1000)} s):\n${quote(note.transcript)}` : note.audioMs ? `_Sprachnotiz (${Math.round(note.audioMs / 1000)} s), Transkript folgt oder fehlt; die Aufnahme liegt nur auf dem Gerät._` : '',
    '### Moment',
    [
      c.party || c.role ? `- Rolle: ${[c.party, c.role].filter(Boolean).join(', ')}` : '',
      c.month ? `- Monat: ${c.month}${c.round !== undefined ? ` (Runde ${c.round}${c.term !== undefined ? `, Wahlperiode ${c.term}` : ''})` : ''}` : '',
      c.screen ? `- Bildschirm: ${c.screen}${c.detail ? ` · Detailstufe ${c.detail}` : ''}` : '',
      c.seed !== undefined && c.seed !== null ? `- Saat: ${c.seed}` : '',
      c.gameId ? `- Spiel: \`${c.gameId}\`${note.savePointId ? `, Speicherpunkt \`${note.savePointId}\` (im Browser; per Export als Datei)` : ''}` : '',
      c.recent.length ? `- Zuletzt im Spiel: ${c.recent.join(' | ')}` : '',
    ].filter(Boolean).join('\n'),
    '<details><summary>Rohdaten</summary>\n\n```json\n' + JSON.stringify(note, null, 1) + '\n```\n</details>',
    `<!-- playtest-note-id: ${note.id} -->`,
  ].filter(Boolean).join('\n\n');
}

