import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { bundesratPreview, landsView } from '@/lib/game-engine/laender-view';
import { GermanyMap } from './GermanyMap';

describe('the map of Germany', () => {
  const world = governmentState(2, 4).world!;

  it('names each Land with its votes and government, and shows its details on focus', () => {
    render(<GermanyMap lands={landsView(world)} mode="bloc" label="Bundesrat nach Regierungen" />);
    const map = screen.getByRole('group', { name: 'Bundesrat nach Regierungen' });
    const lands = within(map).getAllByRole('img');
    expect(lands).toHaveLength(16);
    expect(within(map).getByRole('img', { name: 'Hessen: 5 Stimmen, CDU/CSU, SPD – nur Koalitionsparteien' })).toBeInTheDocument();
    // The legend sums the votes of each group; focusing a Land replaces it with the Land's details.
    expect(screen.getByText('Nur Koalition 22')).toBeInTheDocument();
    fireEvent.focus(within(map).getByRole('img', { name: /^Niedersachsen/ }));
    expect(screen.getByText('Niedersachsen').closest('figcaption')).toHaveTextContent('Niedersachsen · 6 Stimmen · SPD, Grüne');
  });

  it('colours a vote by Ja, Nein and Enthaltung and gives the reason', () => {
    const record = bundesratPreview(world, [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }])!;
    render(<GermanyMap lands={landsView(world, record)} mode="vote" label="Bundesrat heute" />);
    const yes = record.votes!.yes;
    expect(screen.getByText(`Ja ${yes}`)).toBeInTheDocument();
    const bavaria = screen.getByRole('img', { name: /^Bayern: 6 Stimmen, CDU\/CSU – (Ja|Nein|Enthaltung) \(/ });
    fireEvent.mouseEnter(bavaria);
    expect(screen.getByText('Bayern').closest('figcaption')?.textContent).toMatch(/Bayern · 6 Stimmen · CDU\/CSU · (Ja|Nein|Enthaltung)/);
  });
});
