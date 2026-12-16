import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { applyActs } from '@/lib/game-engine/world/engine';
import type { World } from '@/lib/types/world';
import { AtlasCard, BudgetCard, EconomyCard, GainsCard } from './Overview';

/** A bill of the SPD's, introduced and pending. */
function withBill(world: World, institution: string, parameter: string, value: number, title: string): World {
  return applyActs(world, 'SPD', [{ kind: 'propose', changes: [{ kind: 'set_parameter', institution, parameter, value }], title }], { id: 'test', title: 'Test' }).world;
}
/** 10 bn € a year for public housing: costs money, changes no household's income directly. */
const withHousingBill = (world: World) => withBill(world, 'public_housing', 'bnPerYear', 10, 'Wohnungsbaugesetz');

describe('Analyse › Übersicht (concept board 2e)', () => {
  it('shows the economy with its course since the start and leads to the tab', () => {
    const onOpen = vi.fn();
    renderWithI18n(<EconomyCard world={governmentState(5).world!} onOpen={onOpen} />);
    const rows = screen.getByRole('list', { name: 'Wirtschaft in Zahlen' });
    expect(rows).toHaveTextContent(/Wachstum, aufs Jahr-?[\d,]+ %/);
    expect(rows).toHaveTextContent('Arbeitslosenquote');
    expect(rows).toHaveTextContent('Bundesanleihe, 10 Jahre');
    expect(screen.getByText(/^seit /)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Wirtschaft/ }));
    expect(onOpen).toHaveBeenCalledWith('wirtschaft');
  });

  it('shows who gains from the player\'s bill, in euros per household and month', () => {
    const world = withBill(governmentState(4).world!, 'minimum_wage', 'hourlyEur', 15, 'Mindestlohngesetz');
    renderWithI18n(<GainsCard world={world} onSettings={vi.fn()} />);
    expect(screen.getByText('Wer gewinnt durch dein Gesetz?')).toBeInTheDocument();
    expect(screen.getByText('„Mindestlohngesetz“, Euro im Monat je Haushalt')).toBeInTheDocument();
    const bars = screen.getByRole('list', { name: 'Euro im Monat je Haushalt' });
    expect(within(bars).getAllByRole('listitem').length).toBeGreaterThan(3);
    expect(bars).toHaveTextContent(/\+\d+ €/);
    expect(screen.getByText(/Modellrechnung; sie hängt an Annahmen/)).toBeInTheDocument();
  });

  it('says what a bill does that changes no household\'s income', () => {
    renderWithI18n(<GainsCard world={withHousingBill(governmentState(4).world!)} />);
    expect(screen.getByText('Direkt im Geldbeutel ändert es für keine Gruppe etwas.')).toBeInTheDocument();
    expect(screen.getByText('Es lindert das Problem „Mietbelastung und Wohnungsmangel“, voll erst rund 18 Monate nach dem Inkrafttreten.')).toBeInTheDocument();
  });

  it('without a bill, says who has gained since the start, and that no rule has moved incomes yet', () => {
    const world = governmentState(4).world!;
    renderWithI18n(<GainsCard world={{ ...world, proposals: [] }} />);
    expect(screen.getByText('Wer gewonnen hat')).toBeInTheDocument();
    expect(screen.getByText('Noch hat keine Regel die Einkommen einer Gruppe spürbar verändert.')).toBeInTheDocument();
  });

  it('shows the room under the debt brake, what the bill takes from it and what is left', () => {
    const world = withHousingBill(governmentState(4).world!);
    renderWithI18n(<BudgetCard world={world} />);
    const chart = screen.getByRole('img', { name: /^Spielraum: -?[\d,]+ Mrd\. €, dein Gesetz: −[\d,]+ Mrd\. €, bleibt: -?−?[\d,]+ Mrd\. €$/ });
    expect(chart).toBeInTheDocument();
    expect(screen.getByText(/Schuldenbremse|fehlen/)).toHaveTextContent(/dein(em)? Gesetz/);
  });

  it('without a bill, shows the room this year and next', () => {
    const world = governmentState(4).world!;
    renderWithI18n(<BudgetCard world={{ ...world, proposals: [] }} />);
    expect(screen.getByRole('img', { name: /^2025: .+, nächstes Jahr: .+$/ })).toBeInTheDocument();
    expect(screen.getByText(/^(Die Schuldenbremse (hält|reißt)|Dieses Jahr (hält|reißt) die Schuldenbremse)/)).toBeInTheDocument();
  });

  it('shows today\'s count in the Bundesrat and opens the Atlas', () => {
    const onOpen = vi.fn();
    renderWithI18n(<AtlasCard world={withHousingBill(governmentState(4).world!)} onOpen={onOpen} />);
    expect(screen.getByText('nötig')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Atlas öffnen/ }));
    expect(onOpen).toHaveBeenCalledWith('atlas');
  });
});
