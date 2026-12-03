import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { createInitialState } from '@/lib/game-engine/GameState';
import { useGameStore } from '@/lib/store/gameStore';
import { useUiPreferences } from '@/lib/store/uiPreferences';
import { useScreenStore } from '@/lib/feedback/screen';
import { listNotes } from '@/lib/feedback/notes';
import { closeLibrary, readSave } from '@/lib/saves/library';
import { PlaytestNotes } from './PlaytestNotes';

beforeEach(() => {
  closeLibrary();
  globalThis.indexedDB = new IDBFactory();
  useGameStore.setState({ state: { ...governmentState(2, 42), gameId: 'noted', startedAt: Date.UTC(2026, 9, 28) } });
  useScreenStore.setState({ screen: 'Cockpit: Gesetzgebung' });
  useUiPreferences.setState({ playtestNotes: true });
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ available: false }))));
});

afterEach(() => { vi.unstubAllGlobals(); });

describe('playtest notes in the game', () => {
  it('takes a note with its moment and a save point of it', async () => {
    renderWithI18n(<PlaytestNotes />);
    fireEvent.click(screen.getByRole('button', { name: 'Notiz' }));
    const dialog = await screen.findByRole('dialog', { name: 'Playtest-Notiz' });
    expect(within(dialog).getByText(/Moment: März 2025 · Cockpit: Gesetzgebung · SPD/)).toBeInTheDocument();
    // jsdom does not record: the voice note is offered but unavailable.
    expect(within(dialog).getByRole('button', { name: 'Sprachnotiz aufnehmen' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Notiz speichern' })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('Notiz'), { target: { value: 'Warum stimmt die Union hier zu?' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Unrealistisch' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Notiz speichern' }));
    await waitFor(() => expect(within(dialog).getByRole('status')).toHaveTextContent('Notiz gespeichert.'));
    const [saved] = await listNotes();
    expect(saved).toMatchObject({ text: 'Warum stimmt die Union hier zu?', tags: ['Unrealistisch'], context: { gameId: 'noted', party: 'SPD', screen: 'Cockpit: Gesetzgebung' } });
    expect((await readSave(saved.savePointId!))!.meta).toMatchObject({ kind: 'manual', gameId: 'noted', name: 'Notiz: Warum stimmt die Union hier zu?' });
    fireEvent.click(within(dialog).getByRole('tab', { name: 'Alle Notizen (1)' }));
    expect(within(dialog).getByText('Warum stimmt die Union hier zu?')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Alle 1 exportieren' })).toBeInTheDocument();
  });

  it('opens with Alt+N even when the button is hidden, outside a game too', async () => {
    useUiPreferences.setState({ playtestNotes: false });
    useGameStore.setState({ state: createInitialState() });
    useScreenStore.setState({ screen: 'Startseite' });
    renderWithI18n(<PlaytestNotes />);
    expect(screen.queryByRole('button', { name: 'Notiz' })).not.toBeInTheDocument();
    fireEvent.keyDown(window, { altKey: true, code: 'KeyN' });
    const dialog = await screen.findByRole('dialog', { name: 'Playtest-Notiz' });
    expect(within(dialog).queryByText(/Speicherpunkt dieses Moments/)).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Knopf wieder einblenden' }));
    expect(useUiPreferences.getState().playtestNotes).toBe(true);
  });

  it('exports the notes as a file that stays to save, says when it fails, and copies them as text (October 31)', async () => {
    const { putNote } = await import('@/lib/feedback/notes');
    await putNote({ id: 'n1', createdAt: Date.UTC(2026, 9, 30, 9), text: 'Der Monat ist zu voll.', tags: ['Zäh'], context: { party: 'SPD', month: 'Mai 2025', screen: 'Cockpit: dein Monat', recent: [], url: '' } });
    const clicked = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(clicked);
    const created = vi.fn(() => 'blob:notes');
    Object.assign(URL, { createObjectURL: created, revokeObjectURL: vi.fn() });
    renderWithI18n(<PlaytestNotes />);
    fireEvent.click(screen.getByRole('button', { name: 'Notiz' }));
    const dialog = await screen.findByRole('dialog', { name: 'Playtest-Notiz' });
    fireEvent.click(await within(dialog).findByRole('tab', { name: 'Alle Notizen (1)' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Alle 1 exportieren' }));
    expect(await within(dialog).findByRole('status')).toHaveTextContent(/^mehrheiten-notizen-\d{4}-\d{2}-\d{2}\.json \(\d+,\d MB\) ist erstellt und sollte in deinen Downloads liegen\. Falls nicht: „Datei speichern“\.$/);
    expect(clicked).toHaveBeenCalledOnce();
    // The file stays as a link the player can click (a click the browser always honours).
    expect(within(dialog).getByRole('link', { name: 'Datei speichern' })).toHaveAttribute('href', 'blob:notes');
    // A failure says so.
    created.mockImplementationOnce(() => { throw new Error('Speicher voll'); });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Alle 1 exportieren' }));
    await waitFor(() => expect(within(dialog).getByRole('status')).toHaveTextContent('Der Export ist fehlgeschlagen (Speicher voll).'));
    // As text, for the chat.
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Als Text kopieren' }));
    await waitFor(() => expect(within(dialog).getByRole('status')).toHaveTextContent('1 Notiz als Text kopiert'));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Der Monat ist zu voll.'));
    // Without clipboard access, the text to copy by hand.
    writeText.mockRejectedValueOnce(new Error('denied'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Als Text kopieren' }));
    expect(((await within(dialog).findByLabelText('Notizen als Text')) as HTMLTextAreaElement).value).toContain('Der Monat ist zu voll.');
  });
});

