import { describe, expect, it, vi } from 'vitest';
import { screen, within, fireEvent, act } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import type { DelegatedMonth, DelegationDigest } from '@/lib/game-engine/delegation';
import { DelegationDialog, type RunAdvisers } from './DelegationDialog';

const april: DelegatedMonth = {
  round: 4, label: 'April 2025',
  moves: ['Karte: Mindestlohn-Paket einbringen', 'Matthias Miersch: Gespräch mit CDU/CSU zu „Gesetz zur Erhöhung des Mindestlohns“'],
  lines: [{ tone: 'positive', text: 'Gesetz zur Erhöhung des Mindestlohns: Koalitionsausschuss passiert' }],
};
const may: DelegatedMonth = { round: 5, label: 'Mai 2025', moves: [], lines: [] };
const digest: DelegationDigest = {
  months: [april, may],
  stop: { reason: 'decision', text: 'Eine politische Entscheidung wartet; die trifft niemand für Sie.' },
  numbers: [{ label: 'Zustimmung zur Regierung', before: 40, after: 43.5, unit: '' }, { label: 'Koalition', before: 70, after: 68, unit: '' }],
};

describe('handing the routine to the advisers (vision pillar 8, 9.1)', () => {
  it('asks how long and whether own bills may go in, shows the months as they are played, and stops on request', async () => {
    let finish: (value: DelegationDigest) => void = () => {};
    let progress: (months: DelegatedMonth[]) => void = () => {};
    let stopped: () => boolean = () => false;
    const onRun = vi.fn<RunAdvisers>((_limit, _policy, onMonth, isStopped) => { progress = onMonth; stopped = isStopped; return new Promise(resolve => { finish = resolve; }); });
    const onOpenChange = vi.fn();
    renderWithI18n(<DelegationDialog state={governmentState(4)} open onOpenChange={onOpenChange} onRun={onRun} onReport={vi.fn()} />);

    const dialog = screen.getByRole('dialog', { name: 'Den Beratern übergeben' });
    // When they hand back is said before anything is handed over.
    expect(dialog).toHaveTextContent('Sie bekommen den Schreibtisch zurück, sobald …');
    expect(dialog).toHaveTextContent('eine politische Entscheidung wartet');
    fireEvent.click(within(dialog).getByRole('radio', { name: '6 Monate' }));
    fireEvent.click(within(dialog).getByRole('checkbox', { name: /Eigene Gesetzentwürfe/ }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Übergeben' }));
    expect(onRun).toHaveBeenCalledWith(6, { bills: false }, expect.any(Function), expect.any(Function));

    // Under way: the months as they come, and no way out but "Anhalten".
    const running = screen.getByRole('dialog', { name: 'Die Berater sind am Zug' });
    act(() => progress([april]));
    expect(within(running).getByRole('status')).toHaveTextContent('1 von höchstens 6 Monaten gespielt');
    expect(running).toHaveTextContent('Karte: Mindestlohn-Paket einbringen');
    expect(within(running).queryByRole('button', { name: 'Close' })).toBeNull();
    fireEvent.keyDown(running, { key: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(stopped()).toBe(false);
    fireEvent.click(within(running).getByRole('button', { name: 'Anhalten' }));
    expect(stopped()).toBe(true);

    // Done: why they hand back, the numbers, the months.
    await act(async () => finish(digest));
    const done = screen.getByRole('dialog', { name: 'Während Sie delegiert haben' });
    expect(done).toHaveTextContent('2 Monate, April 2025 bis Mai 2025.');
    expect(within(done).getByRole('complementary', { name: 'Warum die Berater zurückgeben' })).toHaveTextContent('Eine politische Entscheidung wartet');
    expect(within(done).getByRole('region', { name: 'Die Zahlen' })).toHaveTextContent(/Zustimmung zur Regierung43,5\+3,5/);
    expect(within(done).getByRole('region', { name: 'Die Zahlen' })).toHaveTextContent(/Koalition68−2/);
    expect(done).toHaveTextContent('kein Zug, der mehr nützt als schadet.');
    fireEvent.click(within(done).getByRole('button', { name: 'Zurück an den Schreibtisch' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
