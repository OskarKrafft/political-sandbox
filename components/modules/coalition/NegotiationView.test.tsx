import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import type { CoalitionAgreement } from '@/lib/types/game-state';
import type { NegotiationPrepData } from '@/lib/types/negotiation';
import { CLUSTERS } from '@/lib/game-engine/negotiation';
import { NegotiationView } from './NegotiationView';

const PREP: NegotiationPrepData = {
  ministryPriority: ['Arbeit & Soziales', 'Umwelt', 'Gesundheit'],
  clusterPositions: Object.fromEntries(CLUSTERS.map(cluster => [cluster, { ambition: 70, guideline: '' }])) as NegotiationPrepData['clusterPositions'],
  leadNegotiators: {} as NegotiationPrepData['leadNegotiators'],
  generalStrategy: '',
  stance: 50,
};
const MOODS = { jusos: 70, seeheimer: 60, parlamentarische_linke: 65 };

describe('interactive coalition talks', () => {
  it('shows the partner counteroffer with its reasons and the member vote forecast', () => {
    renderWithI18n(<NegotiationView prepData={PREP} moods={MOODS} onNegotiationComplete={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Runde 1');
    const offer = screen.getByRole('region', { name: 'Angebot der CDU/CSU' });
    expect(within(offer).getByText(/Die CDU\/CSU legt ein Gegenangebot vor\. Ihre wichtigsten Änderungen:/)).toBeInTheDocument();
    expect(within(offer).getByRole('group', { name: 'Mitgliedervotum (Prognose)' })).toHaveTextContent(/\d+ % Ja/);
    expect(within(offer).getByText(/Arbeit & Soziales ★/)).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Verhandlungsverlauf' }).children).toHaveLength(2);
  });

  it('lets the player edit and send a counteroffer, then sign a ratified agreement', () => {
    const complete = vi.fn<(agreement: CoalitionAgreement) => void>();
    renderWithI18n(<NegotiationView prepData={PREP} moods={MOODS} onNegotiationComplete={complete} onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Gegenangebot erstellen/ }));
    const editor = screen.getByRole('region', { name: 'Dein Gegenangebot' });
    // Ask for a portfolio the partner holds: a greedier offer the partner will not take as it is.
    const held = within(editor).getAllByRole('button', { pressed: false })[0];
    fireEvent.click(held);
    expect(held).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('group', { name: 'Mitgliedervotum (Prognose für dein Gegenangebot)' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Gegenangebot senden/ }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Runde 2');
    expect(complete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Angebot annehmen/ }));
    expect(complete).toHaveBeenCalledOnce();
    const agreement = complete.mock.calls[0][0];
    expect(agreement.memberVote?.passed).toBe(true);
    expect(agreement.negotiationRounds).toBe(2);
    expect(agreement.protocol?.map(turn => turn.move)).toEqual(['offer', 'counter', 'offer', 'counter', 'accept']);
    expect(agreement.assessment?.stability).toBeGreaterThan(0);
  });

  it('closes the talks after the final offer: only accepting or leaving remains', () => {
    renderWithI18n(<NegotiationView prepData={PREP} moods={MOODS} onNegotiationComplete={vi.fn()} onBack={vi.fn()} />);
    for (let round = 2; round <= 5; round++) {
      fireEvent.click(screen.getByRole('button', { name: /Gegenangebot erstellen/ }));
      const editor = screen.getByRole('region', { name: 'Dein Gegenangebot' });
      for (const button of within(editor).getAllByRole('button', { pressed: false })) fireEvent.click(button);
      fireEvent.click(screen.getByRole('button', { name: /Gegenangebot senden/ }));
    }
    expect(screen.getByText(/verhandelt nicht weiter/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gegenangebot erstellen/ })).toBeDisabled();
  });
});
