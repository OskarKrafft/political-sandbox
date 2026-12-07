import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import type { GameState } from '@/lib/types/game-state';
import { createInitialState } from '@/lib/game-engine/GameState';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { openingState } from '@/lib/game-engine/government';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { findCard } from '@/lib/game-engine/action-availability';
import { OppositionMoves } from './OppositionMoves';
import { DecidedCard } from './CampaignPanel';

const opposition = (): GameState => {
  const state = new GameLoop().formOpposition(openingState(createInitialState(), 'GRUNE', 42));
  return { ...state, campaign: { ...state.campaign, pendingDilemma: null } };
};

describe('the opposition\'s moves at the top of the month\'s move (persona run 12)', () => {
  it('shows the chain to a coalition break and the three moves as big buttons, each with its lever', () => {
    const state = opposition();
    const onPlay = vi.fn();
    renderWithI18n(<OppositionMoves state={state} onPlay={onPlay} />);
    const panel = screen.getByRole('region', { name: 'Druck auf die Koalition' });
    const chain = within(panel).getByRole('list', { name: 'Der Weg zum Koalitionsbruch' });
    expect(chain).toHaveTextContent('SPD zufrieden');
    expect(chain).toHaveTextContent('Unter 45 kommt die CDU/CSU der SPD im Koalitionsausschuss entgegen.');
    expect(chain).toHaveTextContent(/Unter \d+ steigt die SPD aus: Die Regierung verliert ihre Mehrheit, es gibt Neuwahlen\./);
    const moves = within(panel).getByRole('list', { name: 'Deine Oppositionszüge' });
    expect(within(moves).getAllByRole('button')).toHaveLength(3);
    const offer = within(moves).getByRole('button', { name: 'Spielen: Gesprächsangebot an die SPD' });
    expect(offer).toHaveTextContent('Hebel: Angebote der Opposition');
    fireEvent.click(offer);
    expect(onPlay).toHaveBeenCalledWith(expect.objectContaining({ id: 'opposition-offer' }));
  });

  it('closes the moves while a decision waits, says it once, and folds them away once the month\'s card is played', () => {
    const state = opposition();
    const { rerender } = renderWithI18n(<OppositionMoves state={{ ...state, campaign: { ...state.campaign, pendingDilemma: { instanceId: 'x', dilemmaId: 'y', round: 1 } as never } }} onPlay={vi.fn()} />);
    expect(screen.getByText('Erst die Entscheidung oben, dann dein Zug.')).toBeInTheDocument();
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();
    rerender(<OppositionMoves state={{ ...state, actionPlayed: true }} onPlay={vi.fn()} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByRole('region', { name: 'Druck auf die Koalition' })).toHaveTextContent('Dein Zug für diesen Monat ist gespielt.');
  });

  it('says right after a move what it sets off in the coalition: the vote today and the Koalitionszwang (quick checks 9–13)', () => {
    const base = opposition();
    const played = new GameLoop().resolveAction(base, findCard('opposition-wedge', base.world)!);
    renderWithI18n(<OppositionMoves state={played} onPlay={vi.fn()} />);
    const list = screen.getByRole('list', { name: 'Was dein Zug auslöst' });
    expect(list).toHaveTextContent(/Abstimmung (Ende dieses Monats|im \w+ \d{4}): heute abgelehnt/);
    expect(list).toHaveTextContent('Die SPD will den Antrag. Stimmt die SPD trotzdem mit der CDU/CSU dagegen (Koalitionszwang), merkt sie sich das');
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('puts the advisers\' forecast on the moves before they are played (December 7)', async () => {
    renderWithI18n(<OppositionMoves state={opposition()} onPlay={vi.fn()} />);
    expect((await screen.findAllByText(/^Gewinn und Preis für \d+ Monate/, {}, { timeout: 15_000 })).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('region', { name: 'Druck auf die Koalition' })).toHaveTextContent(/Druck auf die Koalition \+/);
  }, 20_000);

  it('is not there for a government', () => {
    const { container } = renderWithI18n(<OppositionMoves state={governmentState(4, 4)} onPlay={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('says after a situation decision where the coalition stands and leads to the open move (quick check 15)', () => {
    const state = opposition();
    const onToMove = vi.fn();
    const decided = { round: state.round.number, title: 'Die Linke beantragt: Vermögensteuer', choiceTitle: 'Gemeinsam mit der Linken zustimmen', outlook: [], estimate: [] };
    renderWithI18n(<DecidedCard decided={decided} world={state.world} onToMove={onToMove} />);
    const now = screen.getByLabelText('Die Koalition jetzt');
    expect(now).toHaveTextContent(/Sie hält mit \d+ von 100, unter \d+ steigt die SPD aus\. SPD zufrieden: \d+ von 100\./);
    expect(screen.getByText(/Eine einzelne Abstimmung bewegt die Koalition wenig/)).toBeInTheDocument();
    fireEvent.click(within(now).getByRole('button', { name: /Jetzt Druck machen/ }));
    expect(onToMove).toHaveBeenCalled();
  });

  it('adds no coalition line for a government', () => {
    const decided = { round: 1, title: 'x', choiceTitle: 'y', outlook: [], estimate: [] };
    renderWithI18n(<DecidedCard decided={decided} world={governmentState(4, 4).world} />);
    expect(screen.queryByLabelText('Die Koalition jetzt')).toBeNull();
    expect(screen.getByText('Kaum messbare Wirkung erwartet.')).toBeInTheDocument();
  });
});
