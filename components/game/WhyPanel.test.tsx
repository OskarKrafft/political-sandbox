import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { leverFor } from '@/lib/game-engine/insights';
import { latestExplanation } from '@/lib/game-engine/world/explain';
import type { GameState } from '@/lib/types/game-state';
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

  it('ends in what moves the selected number now, and the moves lead into the game', () => {
    // A month in which something pulled the SPD's poll by more than 0.05 points: a quiet month has nothing to name, and which months are quiet moves with the model.
    const month = (current: GameState): GameState => loop.advanceRound({ ...current, campaign: { ...current.campaign, pendingDilemma: null } });
    let state = month(month(governmentState(2, 42)));
    while (state.world!.meta.round < 12 && !latestExplanation(state.world!, 'poll.SPD')?.drivers.some(driver => Math.abs(driver.value) > 0.05)) state = month(state);
    const onAction = vi.fn();
    renderWithI18n(<WhyPanel world={state.world!} findings={[]} lever={metric => leverFor(state, metric)} onAction={onAction} />);
    const region = screen.getByRole('region', { name: 'Was diese Zahl jetzt bewegt' });
    expect(region).toHaveTextContent(/Dafür wirkte zuletzt am stärksten|Dagegen/);
    fireEvent.click(within(region).getByRole('button', { name: 'Den Game Master fragen' }));
    expect(onAction).toHaveBeenCalledWith(expect.objectContaining({ kind: 'intent', text: '… in den Umfragen zulegen' }));
    // Another number, another lever.
    fireEvent.click(screen.getByRole('tab', { name: 'Stabilität' }));
    fireEvent.click(within(screen.getByRole('region', { name: 'Was diese Zahl jetzt bewegt' })).getByRole('button', { name: 'Den Game Master fragen' }));
    expect(onAction).toHaveBeenLastCalledWith(expect.objectContaining({ text: '… die Koalition stabilisieren' }));
  }, 30_000);
});
