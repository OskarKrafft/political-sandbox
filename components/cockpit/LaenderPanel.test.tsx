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
});
