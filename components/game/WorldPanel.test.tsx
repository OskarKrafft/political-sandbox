import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { WorldPanel } from './WorldPanel';

describe('the situation panel', () => {
  it('shows how the situation shapes behaviour: disposition, value now and the factors in between', () => {
    const world = governmentState(4).world!;
    renderWithI18n(<WorldPanel world={world} onAssumption={vi.fn()} />);
    fireEvent.click(screen.getByText('Verhalten nach Lage'));
    const discipline = screen.getByRole('region', { name: 'Haushaltsdisziplin' });
    expect(within(discipline).getByText('SPD').closest('li')).toHaveTextContent(/SPD0,4 → 0,\d+führt das Finanzministerium ×1,2/);
    const tax = screen.getByRole('region', { name: 'Toleranz für Steuererhöhungen' });
    expect(tax).toHaveTextContent(/CDU\/CSU0,2 % des BIP \([\d,]+ Mrd\. €\) → 0,\d+ % des BIP \([\d,]+ Mrd\. €\)Lücke unter der Schuldenbremse ×1,\d+/);
    expect(screen.getByRole('region', { name: 'Gestaltungskraft' })).toHaveTextContent(/Deine Regierung100 → \d+ \(frei \d+\)\d+ % der Ministerien ×1,13/);
    expect(screen.getByRole('region', { name: 'Reichweite des Koalitionsvertrags' })).toHaveTextContent(/Priorität, (SPD|CDU\/CSU)\)±\d+/);
    expect(within(screen.getByRole('region', { name: 'Gewicht des eigenen Geldbeutels' })).getAllByRole('listitem')).toHaveLength(8);
    expect(screen.getByRole('region', { name: 'Festigkeit roter Linien' })).toHaveTextContent(/CDU\/CSU: Keine Wiedereinführung der Vermögensteuer1 → 0,\d+Lücke unter der Schuldenbremse ×0,\d+/);
    // The red lines of the partner include rule-based ones.
    expect(screen.getByText(/^Rote Linie: Keine Wiedereinführung der Vermögensteuer · (hält fest daran|wackelt|unverrückbar|lässt mit sich reden)$/)).toBeInTheDocument();
  });

  it('shows the climate balance: the sectors, the year before and the projection for the next target', () => {
    renderWithI18n(<WorldPanel world={governmentState(2, 42).world!} onAssumption={vi.fn()} />);
    const climate = screen.getByRole('region', { name: 'Klimabilanz' });
    expect(climate).toHaveTextContent('Energiewirtschaft');
    expect(climate).toHaveTextContent('2024: 649 Mio. t (Umweltbundesamt, jeweils im März).');
    expect(climate).toHaveTextContent(/Projektion für 2030 mit den geltenden Regeln: 468 Mio\. t; das Klimaschutzgesetz erlaubt 438\. Es fehlen 30 Mio\. t\./);
  });

  it('shows per pressing issue whom voters trust: the own party against the rival trusted most', () => {
    renderWithI18n(<WorldPanel world={governmentState(2, 42).world!} onAssumption={vi.fn()} />);
    const trust = screen.getAllByRole('img', { name: /^Kompetenz bei diesem Thema: SPD 0,\d\d, .+ 0,\d\d – (.+ vorn|gleichauf)$/ });
    expect(trust).toHaveLength(5);
    expect(screen.getByText(/wem die Wählerinnen und Wähler das Thema zutrauen/)).toBeInTheDocument();
  });
});
