import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import type { GameState } from '@/lib/types/game-state';
import { createInitialState } from '@/lib/game-engine/GameState';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { openingState } from '@/lib/game-engine/government';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { OppositionMoves } from './OppositionMoves';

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

  it('is not there for a government', () => {
    const { container } = renderWithI18n(<OppositionMoves state={governmentState(4, 4)} onPlay={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});
