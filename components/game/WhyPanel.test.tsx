import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { WhyPanel } from './WhyPanel';

const loop = new GameLoop();

describe('Why panel', () => {
  it('names the assumptions behind drivers and replays the game under every alternative assumption', () => {
    let state = governmentState(2, 5);
    for (let month = 0; month < 3; month++) state = loop.advanceRound({ ...state, campaign: { ...state.campaign, pendingDilemma: null } });
    vi.useFakeTimers();
    try {
      renderWithI18n(<WhyPanel world={state.world!} />);
      expect(screen.getAllByText(/Beruht auf der Annahme:/).length).toBeGreaterThan(0);
      const region = screen.getByRole('region', { name: 'Welche Annahme macht den Unterschied?' });
      fireEvent.click(within(region).getByRole('button', { name: /nachspielen/ }));
      act(() => { vi.runAllTimers(); });
      const rows = within(region).getAllByRole('listitem');
      expect(rows.length).toBeGreaterThan(0);
      expect(rows[0]).toHaveTextContent(/heute .* statt/);
      expect(within(region).getByRole('button', { name: 'Erneut prüfen' })).toBeEnabled();
    } finally {
      vi.useRealTimers();
    }
  }, 15_000);

  it('explains that old saves cannot be replayed', () => {
    const world = governmentState(2).world!;
    const { start: _start, ...meta } = world.meta;
    void _start;
    renderWithI18n(<WhyPanel world={{ ...world, meta }} />);
    expect(screen.getByText(/älteren Versionen nicht verfügbar/)).toBeInTheDocument();
  });
});
