import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { leverFor } from '@/lib/game-engine/insights';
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
    // Four months: in the third nothing pulled the SPD's poll by more than 0.05 points, so there was nothing to name.
    let state = governmentState(2, 42);
    for (let month = 0; month < 4; month++) state = loop.advanceRound({ ...state, campaign: { ...state.campaign, pendingDilemma: null } });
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
