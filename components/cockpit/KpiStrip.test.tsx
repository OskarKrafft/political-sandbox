import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { createInitialState } from '@/lib/game-engine/GameState';
import { openingState } from '@/lib/game-engine/government';
import { cockpitKpis } from '@/lib/game-engine/cockpit';
import { useUiPreferences } from '@/lib/store/uiPreferences';
import { KpiStrip } from './KpiStrip';

describe('the key numbers (owner\'s playtest, December 27, 2026)', () => {
  const kpis = cockpitKpis(new GameLoop().formOpposition(openingState(createInitialState(), 'LINKE', 42)));
  beforeEach(() => useUiPreferences.setState({ detailLevel: 'simple' }));
  afterEach(() => useUiPreferences.setState({ detailLevel: 'advanced' }));

  it('at „Einfach“ keeps the poll as a number and says every index of the model as its word', () => {
    render(<KpiStrip kpis={kpis} />);
    const tiles = screen.getAllByRole('button');
    expect(tiles[0]).toHaveTextContent(/\d,\d %/);
    for (const tile of tiles.slice(1)) expect(tile.textContent).not.toMatch(/\d/);
    // A label whose word would repeat it gets another one.
    fireEvent.click(screen.getByRole('button', { name: /^Regierung: hält, unverändert/ }));
    const card = screen.getByRole('dialog');
    expect(card).toHaveTextContent('Wie fest die Koalition aus CDU/CSU und SPD zusammensteht.');
    expect(card).toHaveTextContent('Wird der Streit zu groß, verlässt die SPD die Regierung. Dann wird neu gewählt.');
    expect(card.textContent).not.toMatch(/\d/);
  });

  it('shows the numbers from „Fortgeschritten“ on', () => {
    useUiPreferences.setState({ detailLevel: 'advanced' });
    render(<KpiStrip kpis={kpis} />);
    expect(screen.getByRole('button', { name: /^Regierung hält: \d+, hält/ })).toBeInTheDocument();
  });
});
