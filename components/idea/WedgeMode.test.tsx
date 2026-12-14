import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { useWedgeStore } from '@/lib/store/wedgeStore';
import { wedgeChallenge } from '@/lib/game-engine/wedge-daily';
import { WedgeMode } from './WedgeMode';

describe('the Keil des Tages on screen', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useWedgeStore.setState({ open: false, challenge: null, state: null, busy: null, plan: null, play: null });
  });

  it('builds the wedge, lets two talks tip the SPD, tables the motion and scores the real vote', async () => {
    const onContinue = vi.fn();
    await useWedgeStore.getState().start(wedgeChallenge(1));
    renderWithI18n(<WedgeMode onLeave={vi.fn()} onContinue={onContinue} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Treib einen Keil in Schwarz-Rot');
    expect(screen.getByRole('meter', { name: /SPD: \d+ % der Bruchkante/ })).toBeInTheDocument();
    expect(screen.getAllByText('Koalitionszwang').length).toBeGreaterThan(0);
    const talks = screen.getAllByRole('button', { name: /Gespräch mit der SPD-Fraktion/ });
    fireEvent.click(talks[0]);
    fireEvent.click(talks[1]);
    expect(screen.getAllByText('Wechselnde Mehrheit').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Antrag stellen' }));
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Wechselnde Mehrheit: Die SPD stimmt mit den Grünen'), { timeout: 15_000 });
    expect(screen.getByRole('region', { name: 'Deine Punkte' })).toHaveTextContent('Gespräch: Franziska Brantner');
    expect(JSON.parse(window.localStorage.getItem('mehrheiten-wedge-v1')!)[1].outcome).toBe('split');
    fireEvent.click(screen.getByRole('button', { name: /Weiterspielen/ }));
    expect(onContinue.mock.calls[0][0].world.meta.player).toBe('GRUNE');
  }, 30_000);
});
