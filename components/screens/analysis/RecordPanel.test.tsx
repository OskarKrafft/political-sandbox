import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState, housingTerm } from '@/lib/game-engine/test-helpers';
import { RecordPanel } from './RecordPanel';

describe('RecordPanel ("Deine Bilanz", G58)', () => {
  it('shows the issue, the player’s law and what the record is worth', () => {
    renderWithI18n(<RecordPanel world={housingTerm('SPD')} />);
    const panel = screen.getByRole('region', { name: 'Deine Bilanz' });
    expect(within(panel).getByText('Deine Umfrage')).toBeInTheDocument();
    const rows = within(panel).getByRole('list', { name: 'Bilanz nach Thema' });
    expect(rows).toHaveTextContent('Gemeinnütziger und kommunaler Wohnungsbau (dein Gesetz)');
    expect(rows).toHaveTextContent(/dir angerechnet: \d+ %/);
  });

  it('explains an empty record instead of showing zeros', () => {
    renderWithI18n(<RecordPanel world={governmentState(2, 4).world!} />);
    expect(screen.getByRole('region', { name: 'Deine Bilanz' })).toHaveTextContent('Noch wirkt kein Gesetz gegen ein Problem.');
  });
});
