import { beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { IDBFactory } from 'fake-indexeddb';
import type { GameState } from '../types/game-state';
import { governmentState } from '../game-engine/test-helpers';
import { GameLoop } from '../game-engine/GameLoop';
import { createInitialState } from '../game-engine/GameState';
import { useGameStore } from '../store/gameStore';
import { closeLibrary, readSaveFile } from '../saves/library';
import { setSavePoint } from '../saves/session';
import { deleteNote, listNotes, noteContext, notesAsText, notesFileText, putNote, type NotesFile, type PlaytestNote } from './notes';

/*
 * Playtest notes (owner, October 28): a note keeps its moment, stays in the
 * browser until exported, and the export turns into a report to evaluate.
 */

const loop = new GameLoop();
const playing = (): GameState => {
  const start: GameState = { ...governmentState(2, 42), gameId: 'notes', startedAt: Date.UTC(2026, 9, 28) };
  return { ...loop.advanceRound(start), campaign: { ...start.campaign, pendingDilemma: null } };
};
const note = (id: string, createdAt: number, extra: Partial<PlaytestNote> = {}): PlaytestNote => ({
  id, createdAt, text: `Notiz ${id}`, tags: [], context: { screen: 'Startseite', recent: [], url: '' }, ...extra,
});

beforeEach(() => {
  closeLibrary();
  globalThis.indexedDB = new IDBFactory();
  useGameStore.setState({ state: createInitialState() });
});

describe('playtest notes', () => {
  it('keep their moment: the game, the month, the role, the screen and what had just happened', () => {
    expect(noteContext(createInitialState(), 'Startseite', 'standard', 'http://x/de')).toEqual({ screen: 'Startseite', detail: 'standard', recent: [], url: 'http://x/de' });
    const state = playing();
    const context = noteContext(state, 'Cockpit: Gesetzgebung', 'expert', 'http://x/de?seed=42');
    expect(context).toMatchObject({ gameId: 'notes', party: 'SPD', month: 'April 2025', role: 'Regierung', term: 1, seed: 42, screen: 'Cockpit: Gesetzgebung', detail: 'expert' });
    expect(context.round).toBe(state.round.number);
    expect(context.recent.length).toBeGreaterThan(0);
    expect(context.recent.length).toBeLessThanOrEqual(5);
  });

  it('read as plain text to paste anywhere, oldest first, with their moment', () => {
    const text = notesAsText([
      note('b', Date.UTC(2026, 9, 30, 10), { text: 'Zu viele Zahlen.', tags: ['Zäh'], audio: new Blob(['x']), context: { party: 'SPD', month: 'Mai 2025', screen: 'Cockpit: dein Monat', detail: 'simple', recent: ['Haushalt 2026'], url: '', seed: 42 } }),
      note('a', Date.UTC(2026, 9, 30, 9), { text: '', tags: ['Verwirrend'], transcript: 'Was heißt Gestaltungskraft?', context: { screen: 'Regierungsbildung', recent: [], url: '' } }),
    ]);
    expect(text.split('\n')[0]).toBe('Playtest-Notizen (2)');
    expect(text.indexOf('Gestaltungskraft')).toBeLessThan(text.indexOf('Zu viele Zahlen'));
    expect(text).toMatch(/## 1\. .+ · Regierungsbildung · Verwirrend\nSprachnotiz: „Was heißt Gestaltungskraft\?“/);
    expect(text).toMatch(/## 2\. .+ · SPD · Mai 2025 · Cockpit: dein Monat · simple · Zäh\nZu viele Zahlen\.\n\(Sprachnotiz ohne Transkript – nur in der Datei\)\nZuletzt im Spiel: Haushalt 2026\nSaat: 42/);
  });

  it('stay in the library, the newest first, until deleted', async () => {
    await putNote(note('a', 1));
    await putNote(note('b', 3));
    await putNote(note('c', 2));
    expect((await listNotes()).map(entry => entry.id)).toEqual(['b', 'c', 'a']);
    await deleteNote('c');
    expect((await listNotes()).map(entry => entry.id)).toEqual(['b', 'a']);
  });

  it('export as one file with the voice notes and the save points of their moments, which a report script unpacks', async () => {
    useGameStore.setState({ state: playing() });
    const point = await setSavePoint('Notiz: Haushalt');
    const voice = new Blob(['RIFF'], { type: 'audio/webm' });
    const notes = [
      note('spoken', Date.UTC(2026, 9, 28, 18), {
        text: '', tags: ['Verwirrend'], audio: voice, audioType: voice.type, audioMs: 4200, transcript: 'Warum fällt die Umfrage?', transcriptBy: 'gpt-4o-mini-transcribe',
        context: { ...noteContext(useGameStore.getState().state, 'Cockpit: Haushalt'), url: '' }, savePointId: point!.id,
      }),
      note('written', Date.UTC(2026, 9, 28, 17), { tags: ['Idee'] }),
    ];
    const text = await notesFileText(notes, { audio: true, saves: true }, new Date(Date.UTC(2026, 9, 28, 19)));
    const file = JSON.parse(text) as NotesFile;
    expect(file).toMatchObject({ format: 'mehrheiten-playtest-notizen', formatVersion: 1, exportedAt: '2026-10-28T19:00:00.000Z' });
    expect(file.notes[0].audio).toMatch(/^data:audio\/webm;base64,/);
    // Every save point the notes name travels along as a save file the game loads.
    const save = readSaveFile(JSON.stringify(file.saves[point!.id]));
    expect('file' in save && save.file.state.gameId).toBe('notes');
    const lean = JSON.parse(await notesFileText(notes, { audio: false, saves: false })) as NotesFile;
    expect(lean.notes[0].audio).toBeUndefined();
    expect(lean.saves).toEqual({});

    const folder = mkdtempSync(join(tmpdir(), 'mehrheiten-notes-'));
    writeFileSync(join(folder, 'export.json'), text);
    execFileSync('node', ['scripts/feedback-report.mjs', join(folder, 'export.json'), join(folder, 'bericht')]);
    expect(readdirSync(join(folder, 'bericht')).sort()).toEqual(['bericht.md', 'notiz-02.webm', 'spielstand-02.json']);
    const report = readFileSync(join(folder, 'bericht', 'bericht.md'), 'utf8');
    expect(report).toContain('2 Notizen · Idee 1 · Verwirrend 1');
    // In order of play: the written note (17:00) first, then the spoken one with its moment.
    expect(report.indexOf('Notiz written')).toBeLessThan(report.indexOf('Warum fällt die Umfrage?'));
    expect(report).toContain('SPD · April 2025 · Regierung · Cockpit: Haushalt');
    expect(report).toContain('Moment zum Laden: [spielstand-02.json](spielstand-02.json)');
  }, 30_000);
});
