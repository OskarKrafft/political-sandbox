import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { DEFAULT_MANDATE } from '@/lib/game-data/scenario-2025/negotiation';
import { NegotiationPrepView } from './NegotiationPrepView';

describe('the mandate: two decisions first, the rest delegated (vision 11.5, criterion 1)', () => {
  it('asks for the ministry to insist on and the line, and leaves the rest to the delegation', () => {
    const start = vi.fn();
    renderWithI18n(<NegotiationPrepView onStartNegotiation={start} onBack={vi.fn()} />);
    // The delegation's proposal comes first (owner's ballot c06); the two decisions are one tap away.
    expect(screen.getByRole('heading', { name: /^Wir bestehen auf dem Ressort Finanzen und verhandeln/ })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Selbst festlegen' }));
    // Two decisions with their stakes, no form.
    const first = screen.getByRole('radiogroup', { name: 'Das Ressort, auf das du bestehst' });
    expect(within(first).getByRole('radio', { name: /^Finanzen/ })).toHaveAttribute('aria-checked', 'true');
    expect(within(first).getByRole('radio', { name: /^Inneres/ })).toHaveTextContent('Sicherheit & Migration · großes Gewicht');
    expect(screen.getByRole('radiogroup', { name: 'Verhandlungslinie' })).toBeDefined();
    expect(screen.queryAllByRole('slider')).toHaveLength(0);
    expect(screen.getByRole('region', { name: 'Der Rest des Mandats' })).toHaveTextContent(`weitere Ressorts in dieser Reihenfolge – ${DEFAULT_MANDATE.ministryPriority.slice(1).join(', ')} – und in allen Politikfeldern ein klares Profil`);
    // Insisting on Arbeit & Soziales puts it first; the rest keeps its order.
    fireEvent.click(within(first).getByRole('radio', { name: /^Arbeit & Soziales/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Basis mitnehmen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Verhandlungen starten' }));
    expect(start).toHaveBeenCalledWith(expect.objectContaining({
      ministryPriority: ['Arbeit & Soziales', 'Finanzen', 'Verteidigung', 'Wohnen', 'Umwelt'],
      stance: 100,
      leadNegotiators: DEFAULT_MANDATE.leadNegotiators,
    }));
  });

  it('opens the full mandate on request, and folds it again', () => {
    renderWithI18n(<NegotiationPrepView onStartNegotiation={vi.fn()} onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Selbst festlegen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mandat im Detail anpassen' }));
    expect(screen.getAllByRole('slider')).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Finanzen höher priorisieren' })).toBeDisabled();
    expect(screen.getByLabelText('Übergeordnete Strategie')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Nur das Wichtigste zeigen' }));
    expect(screen.queryAllByRole('slider')).toHaveLength(0);
  });
});
