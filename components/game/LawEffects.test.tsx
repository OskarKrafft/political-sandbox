import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { quickGovernment } from '@/lib/game-engine/quick-start';
import type { LawEffects } from '@/lib/game-engine/law-effects';
import { LawEffectsPanel } from './LawEffects';

const world = quickGovernment(42).world!;
const effects = (overrides: Partial<LawEffects> = {}): LawEffects => ({
  proposal: 'proposal:2:3', title: 'Gesetz zur Änderung: Vermögensteuer und weiterer Regeln',
  enactedRound: world.meta.round - 1, fullRound: world.meta.round + 11, progress: 0,
  rules: [
    { institution: 'wealth_tax', parameter: 'ratePct', from: 0, to: 0.5, progress: 0, fullRound: world.meta.round + 11, waiting: false },
    { institution: 'deutschland_ticket', parameter: 'priceEur', from: 58, to: 0, progress: 0, fullRound: world.meta.round + 3, waiting: true },
  ],
  households: [
    { segment: 'precarious', label: 'Prekär Beschäftigte & Geringverdienende', euros: 22.2, percent: 1 },
    { segment: 'self_employed', label: 'Selbstständige & Mittelstand', euros: -43.1, percent: -1 },
  ],
  federal: -94.6, laender: 5.6,
  problems: [{ issue: 'security_defence', label: 'Bedrohungsgefühl nach innen und außen', push: -2 }],
  climateMt: null,
  ...overrides,
});

describe('what a law does once it works, and from when (persona quick check, December 23, 2026)', () => {
  it('tells the debrief the timing, the money and the problems at full effect, gains and costs in their colours', () => {
    render(<LawEffectsPanel world={world} effects={effects()} electionRound={56} />);
    const panel = screen.getByRole('region', { name: 'Was dein Gesetz bewirkt' });
    expect(within(panel).getByRole('heading', { name: 'Was dein Gesetz bewirkt' })).toBeInTheDocument();
    expect(panel).toHaveTextContent(/Wirkt ab nächstem Monat, voll ab \S+ \d{4}/);
    expect(panel).toHaveTextContent('Deutschlandticket wartet auf einen Haushalt: Ohne beschlossenen Haushalt beginnen neue Ausgaben nicht (Art. 111 GG).');
    expect(within(panel).getByText('kostet 95 Mrd. € im Jahr')).toHaveClass('text-destructive');
    expect(within(panel).getByText('bringt 5,6 Mrd. € im Jahr')).toHaveClass('text-success');
    expect(within(panel).getByText('Prekär Beschäftigte & Geringverdienende').nextSibling).toHaveTextContent('+22 € im Monat');
    expect(within(panel).getByText('Selbstständige & Mittelstand').nextSibling).toHaveTextContent('−43 € im Monat');
    expect(within(panel).getByText('Bedrohungsgefühl nach innen und außen').nextSibling).toHaveTextContent('deutlich weniger Druck');
    expect(panel).not.toHaveTextContent('erst nach der Wahl');
  });

  it('keeps Lage short: the law, how far it works, one line each for the budget, the most affected households and a problem', () => {
    render(<LawEffectsPanel world={world} effects={effects({ progress: 0.25 })} electionRound={56} compact />);
    const panel = screen.getByRole('region', { name: 'Dein Gesetz wirkt: Gesetz zur Änderung: Vermögensteuer und weiterer Regeln' });
    expect(panel).toHaveTextContent('Dein Gesetz wirkt');
    expect(panel).toHaveTextContent(/Wirkt zu 25 %, voll ab/);
    const terms = within(panel).getAllByRole('term').map(term => term.textContent);
    expect(terms).toEqual(['Bundeshaushalt', 'Selbstständige & Mittelstand', 'Bedrohungsgefühl nach innen und außen']);
  });

  it('warns when a law works in full only after the election', () => {
    render(<LawEffectsPanel world={world} effects={effects({ fullRound: 60 })} electionRound={56} />);
    expect(screen.getByRole('region', { name: 'Was dein Gesetz bewirkt' })).toHaveTextContent('Voll wirkt es erst nach der Wahl: Bis dahin sehen die Wähler nur einen Teil.');
  });
});
