import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { DEFAULT_MANDATE } from '@/lib/game-data/scenario-2025/negotiation';
import { NEGOTIATION_SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { NegotiationPrepView } from './NegotiationPrepView';

describe('the mandate: two decisions first, the rest delegated (vision 11.5, criterion 1)', () => {
  it('asks for the ministry to insist on and the line, and leaves the rest to the delegation', () => {
    const start = vi.fn();
    renderWithI18n(<NegotiationPrepView onStartNegotiation={start} onBack={vi.fn()} />);
    // The delegation's proposal comes first (owner's ballot c06), with the two decisions right under it as chips (c12).
    expect(screen.getByRole('heading', { name: /^Wir bestehen auf dem Ressort Finanzen und verhandeln/ })).toBeDefined();
    const first = screen.getByRole('radiogroup', { name: 'Das Ressort, auf das du bestehst' });
    expect(within(first).getByRole('radio', { name: 'Finanzen' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radiogroup', { name: 'Wie hart verhandelt wird' })).toBeDefined();
    expect(screen.queryAllByRole('slider')).toHaveLength(0);
    expect(screen.getByRole('region', { name: /^Wir bestehen/ })).toHaveTextContent(`Den Rest holt deine Delegation nach Gewicht: ${DEFAULT_MANDATE.ministryPriority.slice(1, 3).join(', ')}`);
    // Insisting on Arbeit & Soziales puts it first and the sentence follows; the rest keeps its order.
    fireEvent.click(within(first).getByRole('radio', { name: 'Arbeit & Soziales' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Basis mitnehmen' }));
    expect(screen.getByRole('heading', { name: 'Wir bestehen auf dem Ressort Arbeit & Soziales und verhandeln so, dass die Basis mitgeht.' })).toBeDefined();
    // Who talks is the button itself (no dialog in between, December 16).
    fireEvent.click(screen.getByRole('button', { name: /Delegation schicken/ }));
    expect(start).toHaveBeenCalledWith(expect.objectContaining({
      ministryPriority: ['Arbeit & Soziales', 'Finanzen', 'Verteidigung', 'Wohnen', 'Umwelt'],
      stance: 100,
      leadNegotiators: DEFAULT_MANDATE.leadNegotiators,
    }), 'simulated');
    fireEvent.click(screen.getByRole('button', { name: 'Selbst verhandeln' }));
    expect(start).toHaveBeenLastCalledWith(expect.anything(), 'interactive');
  });

  it('offers only the ministries still on the table: in a coalition of three or four the others took theirs beforehand', () => {
    const start = vi.fn();
    const taken = ['Arbeit & Soziales', 'Wohnen', 'Umwelt'];
    const scenario = { ...NEGOTIATION_SCENARIO_2025, offices: NEGOTIATION_SCENARIO_2025.offices.filter(office => !taken.includes(office.ministry)) };
    renderWithI18n(<NegotiationPrepView onStartNegotiation={start} onBack={vi.fn()} scenario={scenario} />);
    const first = screen.getByRole('radiogroup', { name: 'Das Ressort, auf das du bestehst' });
    for (const ministry of taken) expect(within(first).queryByRole('radio', { name: ministry })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Mandat im Detail anpassen' }));
    for (const ministry of taken) expect(screen.queryByRole('button', { name: `+ ${ministry}` })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Delegation schicken/ }));
    // The mandate keeps three ministries: the heaviest left on the table fill in.
    const sent = start.mock.calls[0][0].ministryPriority as string[];
    expect(sent.length).toBeGreaterThanOrEqual(3);
    expect(sent.some(ministry => taken.includes(ministry))).toBe(false);
    expect(sent.slice(0, 2)).toEqual(['Finanzen', 'Verteidigung']);
  });

  it('opens the full mandate on request, and folds it again', () => {
    renderWithI18n(<NegotiationPrepView onStartNegotiation={vi.fn()} onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Mandat im Detail anpassen' }));
    expect(screen.getAllByRole('slider')).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Finanzen höher priorisieren' })).toBeDisabled();
    expect(screen.getByLabelText('Übergeordnete Strategie')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Nur das Wichtigste zeigen' }));
    expect(screen.queryAllByRole('slider')).toHaveLength(0);
  });
});
