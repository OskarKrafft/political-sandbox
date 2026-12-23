import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { monthCalendar } from '@/lib/game-engine/calendar';
import type { GameState } from '@/lib/types/game-state';
import { CalendarScreen } from './CalendarScreen';

const loop = new GameLoop();
/** October 2025 with an own bill on its way, and the same game some months on. */
function playing(months: number): GameState {
  let state = loop.introduceBill(governmentState(9, 4), { changes: [{ institution: 'minimum_wage', parameter: 'hourlyEur', value: 14 }] });
  for (let at = 0; at < months; at++) state = loop.advanceRound({ ...state, campaign: { ...state.campaign, pendingDilemma: null } });
  return state;
}
const doors = () => ({ onGameMaster: vi.fn(), onOpenLage: vi.fn(), onOpenPress: vi.fn(), onOpenBill: vi.fn() });
const sheet = () => screen.getByRole('group', { name: /^Kalender / });

describe('the Kalender to handle (December 23, 2026)', () => {
  beforeEach(() => { window.HTMLElement.prototype.scrollTo = vi.fn() as never; });

  it('leafs through the term with the handle, the arrows and a swipe, and comes back to today', () => {
    renderWithI18n(<CalendarScreen state={governmentState(9, 4)} {...doors()} />);
    expect(sheet()).toHaveAccessibleName('Kalender Oktober 2025');
    expect(screen.queryByRole('button', { name: 'Heute' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Nächster Monat' }));
    expect(sheet()).toHaveAccessibleName('Kalender November 2025');
    fireEvent.touchStart(sheet(), { touches: [{ clientX: 40, clientY: 300 }] });
    fireEvent.touchEnd(sheet(), { changedTouches: [{ clientX: 200, clientY: 310 }] });
    expect(sheet()).toHaveAccessibleName('Kalender Oktober 2025');
    fireEvent.change(screen.getByRole('slider', { name: 'Durch die Wahlperiode blättern' }), { target: { value: '14' } });
    expect(sheet()).toHaveAccessibleName('Kalender März 2026');
    // The day of a Landtag election is known: it stands on the sheet.
    expect(within(sheet()).getByRole('button', { name: /8\. März: Landtagswahl Baden-Württemberg/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Heute' }));
    expect(sheet()).toHaveAccessibleName('Kalender Oktober 2025');
  });

  it('opens a day as a card, and a bill on it in Vorhaben', () => {
    const state = playing(0);
    const bill = state.world!.proposals!.at(-1)!;
    const actions = doors();
    renderWithI18n(<CalendarScreen state={state} {...actions} />);
    const entry = monthCalendar(state, 9).entries.find(item => item.proposal === bill.id)!;
    fireEvent.click(sheet().querySelector(`[data-day="${entry.date}"]`)!);
    const card = screen.getByRole('list', { name: 'Tage des Monats' }).querySelector<HTMLElement>(`[data-card="${entry.date}"]`)!;
    fireEvent.click(within(card).getByRole('button', { name: new RegExp(bill.title) }));
    expect(actions.onOpenBill).toHaveBeenCalledWith(bill.id);
  });

  it('shows the term as a wall of months, and takes one off it', () => {
    renderWithI18n(<CalendarScreen state={playing(0)} {...doors()} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Wahlperiode' }));
    expect(screen.getByRole('button', { name: /^Oktober 2025, heute/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^März 2026: Landtagswahl/ }));
    expect(sheet()).toHaveAccessibleName('Kalender März 2026');
  });
});
