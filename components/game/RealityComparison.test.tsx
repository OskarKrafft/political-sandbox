import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { stepWorld } from '@/lib/game-engine/world/engine';
import { RealityComparison } from './RealityComparison';

describe('the comparison with the real world (vision 9.2)', () => {
  it('shows the real points the world has reached, with their status, beside the world', () => {
    let world = governmentState(1).world!;
    for (let month = 0; month < 2; month++) world = stepWorld(world);
    renderWithI18n(<RealityComparison world={world} />);
    const region = screen.getByRole('region', { name: 'Zum Vergleich: die echte Welt' });
    expect(region).toHaveTextContent('Das Spiel sagt nichts voraus');
    const march = within(region).getByRole('table', { name: /Umfragen, März 2025/ });
    expect(within(march).getByRole('rowheader', { name: 'CDU/CSU' }).closest('tr')).toHaveTextContent(/CDU\/CSU27,8 %\d\d,\d %[+−]\d,\d/);
    expect(region).toHaveTextContent('Sekundärquelle · bundestagswahl-2029.com');
    expect(within(region).queryByText(/Oktober 2026/)).toBeNull();
  });
});
