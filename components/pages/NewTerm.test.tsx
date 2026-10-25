import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { renderWithI18n } from '@/lib/test-utils';
import type { GameState } from '@/lib/types/game-state';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { formationPlan } from '@/lib/game-engine/formation';
import { NewTerm } from './NewTerm';

vi.mock('recharts', async (importOriginal) => {
  const Actual = await importOriginal<typeof import('recharts')>();
  return { ...Actual, ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{children}</div> };
});

const loop = new GameLoop();
/** The month after the 2029 election: the term is in the record, a government is to be formed. */
const elected = (): GameState => loop.advanceRound(governmentState(55, 42));

function throughNight() {
  fireEvent.click(screen.getByRole('button', { name: 'Zu den Zahlen' }));
  fireEvent.click(screen.getByRole('button', { name: 'Überspringen' }));
  fireEvent.click(screen.getByRole('button', { name: 'Zur Bilanz der Legislatur' }));
}

describe('a new term (vision Section 8: elections are milestones, not the end)', () => {
  it('tells the election night from the world\'s own result, then the term\'s balance, and lets the player stop there', () => {
    const state = elected();
    const onEnd = vi.fn();
    renderWithI18n(<NewTerm state={state} onOpposition={vi.fn()} onGovern={vi.fn()} onEnd={onEnd} onReset={vi.fn()} />);
    expect(screen.getAllByText(/Bundestagswahl 2029/).length).toBeGreaterThan(0);
    throughNight();
    expect(screen.getByRole('heading', { level: 1, name: 'Ihre Regierungsbilanz' })).toBeInTheDocument();
    const record = state.world!.meta.elections![0];
    expect(screen.getByText(new RegExp(`Die SPD erhält ${record.shares.SPD.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Das Spiel hier beenden' }));
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('shows who explores which coalition and offers talks or opposition, with what forms without the SPD', () => {
    const state = elected();
    const plan = formationPlan(state.world!);
    const onOpposition = vi.fn();
    renderWithI18n(<NewTerm state={state} onOpposition={onOpposition} onGovern={vi.fn()} onEnd={vi.fn()} onReset={vi.fn()} />);
    throughNight();
    fireEvent.click(screen.getByRole('button', { name: /Wer regiert jetzt\?/ }));
    const heading = screen.getByRole('heading', { level: 1 });
    if (plan.player.leads) expect(heading).toHaveTextContent('Sie haben den Auftrag');
    else if (plan.player.invited) expect(heading).toHaveTextContent(/lädt ein$/);
    else expect(heading).toHaveTextContent('Es geht ohne Sie');
    const opposition = screen.getByRole('region', { name: 'In die Opposition' });
    expect(opposition).toHaveTextContent(`(${plan.without.seats} Sitze)`);
    fireEvent.click(within(opposition).getByRole('button', { name: 'In die Opposition gehen' }));
    expect(onOpposition).toHaveBeenCalledOnce();
    if (plan.player.invited || plan.player.leads) {
      fireEvent.click(screen.getAllByRole('button', { name: /^(Sondierungen aufnehmen|Mit .+ sondieren)$/ })[0]);
      // The mandate for talks with today's partner.
      expect(screen.getByRole('heading', { level: 1, name: 'Ihr Mandat für die Delegation' })).toBeInTheDocument();
    }
  });
});
