import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { LaenderPanel } from './LaenderPanel';

describe('the Länder area', () => {
  it('lists the next Landtag elections with the parties\' strength in the Land today (G32)', () => {
    renderWithI18n(<LaenderPanel world={governmentState(2, 42).world!} />);
    const list = screen.getByRole('region', { name: 'Nächste Landtagswahlen' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveTextContent(/^(Baden-Württemberg|Rheinland-Pfalz) · März 2026 · \d Stimmen/);
    expect(list).toHaveTextContent(/CDU\/CSU \d+ %/);
  });

  it('names who leads each Land into its election and what that brings (G38)', () => {
    renderWithI18n(<LaenderPanel world={governmentState(2, 42).world!} />);
    const list = screen.getByRole('region', { name: 'Nächste Landtagswahlen' });
    expect(list).toHaveTextContent(/Nachfolge: Cem Özdemir \(Grüne\), Zustimmung 55 % · \+\d+ Punkte persönlich/);
    expect(list).toHaveTextContent(/Alexander Schweitzer \(SPD\), Zustimmung 45 %/);
    expect(list).toHaveTextContent(/Manuela Schwesig \(SPD\), Zustimmung 51 % · \+\d+ Punkte persönlich/);
    expect(list).toHaveTextContent(/Kai Wegner \(CDU\/CSU\), Zustimmung 33 %/);
  });
});
