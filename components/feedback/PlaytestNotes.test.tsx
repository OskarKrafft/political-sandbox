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
});
