import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState, stateWithMotion } from '@/lib/game-engine/test-helpers';
import { monthDecisions } from '@/lib/game-engine/decisions';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { MonthAgenda } from './MonthAgenda';
import { ForecastChips } from './ForecastChips';

describe('the month as decisions on screen', () => {
  it('lists the month\'s decisions with their state, what holds the month, and a link to each', () => {
    const pending = new GameLoop().advanceRound(governmentState(3));
    renderWithI18n(<MonthAgenda state={pending} month="Mai 2025" />);
    const agenda = screen.getByRole('navigation', { name: 'Deine Entscheidungen' });
    expect(within(agenda).getByRole('heading', { name: 'Jetzt entscheiden' })).toBeInTheDocument();
    expect(agenda).toHaveTextContent(/Dinge brauchen dich im Mai 2025|Sache braucht dich im Mai 2025/);
    expect(agenda).toHaveTextContent(/0 von \d entschieden/);
    const links = within(agenda).getAllByRole('link');
    expect(links[0]).toHaveAttribute('href', '#decision-dilemma');
    expect(links[0]).toHaveTextContent('Die ersten 100 Tage: Profil oder Kompromiss?');
    expect(links[0]).toHaveTextContent('offen – hält den Monat an');
    expect(links.at(-1)).toHaveAttribute('href', '#decision-move');
  });

  it('keeps a decision with a default in the list, muted, so that the lines and the count add up (multi-round)', () => {
    const state = stateWithMotion();
    const decisions = monthDecisions(state);
    const { unmount } = renderWithI18n(<MonthAgenda state={state} month="Juli 2025" />);
    let agenda = screen.getByRole('navigation', { name: 'Deine Entscheidungen' });
    const motions = within(agenda).getAllByRole('link').find(link => link.getAttribute('href') === '#decision-motions')!;
    expect(motions).toHaveTextContent('Standard gilt');
    expect(motions).toHaveTextContent('Ohne Entscheidung lehnt deine Partei mit der Koalition ab.');
    const decided = decisions.filter(decision => decision.status === 'decided').length;
    expect(agenda).toHaveTextContent(`${decided} von ${decisions.length} entschieden`);
    expect(within(agenda).getAllByRole('listitem')).toHaveLength(decisions.length - decided);
    unmount();
    // The card played, only the default is left: nothing waits any more, and the line says so.
    const card = ACTION_DECKS.government.find(entry => entry.id === 'gov-infrastructure-compromise')!;
    const played = new GameLoop().resolveAction({ ...state, hand: [card] }, card);
    renderWithI18n(<MonthAgenda state={played} month="Juli 2025" />);
    agenda = screen.getByRole('navigation', { name: 'Deine Entscheidungen' });
    expect(agenda).toHaveTextContent('Nichts mehr offen im Juli 2025');
    expect(within(agenda).getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(['#decision-motions']);
  });

  it('shows the trade-off of an option: its largest gain and its largest cost, not every forecast', () => {
    const items = ['Zustimmung +0,3', 'SPD-Umfrage +0,6', 'Mitglieder +1,3', 'Stabilität −5,4', 'Neuverschuldung +2,0 Mrd. €'];
    render(<ForecastChips items={items} tradeoff />);
    expect(screen.getByText('Mitglieder +1,3')).toBeInTheDocument();
    expect(screen.getByText('Stabilität −5,4')).toBeInTheDocument();
    expect(screen.queryByText('Zustimmung +0,3')).toBeNull();
    expect(screen.queryByText('Neuverschuldung +2,0 Mrd. €')).toBeNull();
    expect(screen.getByText(/^Gewinn und Preis für \d Monate \(Schätzung\)$/)).toBeInTheDocument();
  });
});
