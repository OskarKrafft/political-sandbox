import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { BillWorkshop } from './BillWorkshop';

describe('the bill workshop', () => {
  it('lets the player set a rule\'s parameters and shows what the world would do before the bill is introduced', () => {
    const state = governmentState(4);
    const introduce = vi.fn();
    const close = vi.fn();
    renderWithI18n(<BillWorkshop state={state} open onOpenChange={close} onIntroduce={introduce} />);
    const preview = screen.getByRole('region', { name: 'Vorschau des Entwurfs' });
    expect(preview).toHaveTextContent('Sobald der Entwurf eine Regel ändert');
    expect(screen.getByRole('button', { name: 'Gesetzentwurf einbringen' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Regel hinzufügen'), { target: { value: 'wealth_tax' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    const rule = screen.getByRole('group', { name: 'Regel: Vermögensteuer' });
    fireEvent.change(within(rule).getByLabelText('Vermögensteuer: Steuersatz'), { target: { value: '1' } });
    expect(rule).toHaveTextContent('1 % (gilt: 0)');
    // The Union's "no tax increases" stops it today; the lobbies line up; the wealthy pay.
    expect(preview).toHaveTextContent(/Zustimmungsgesetz: scheitert nach heutigem Stand im Koalitionsausschuss – CDU\/CSU blockiert: Rote Linie: keine Steuererhöhung dieser Größenordnung/);
    expect(preview).toHaveTextContent(/Länder und Gemeinden: \+[\d,]+ Mrd\. € Einnahmen/);
    expect(within(preview).getByLabelText('Erwartete Kampagnen')).toHaveTextContent(/Dagegen machen mobil: .*Haus & Grund/);
    expect(preview).toHaveTextContent(/Selbstständige & Mittelstand−\d+ €/);
    // Outdated valuations make it vulnerable in Karlsruhe.
    fireEvent.change(within(rule).getByLabelText('Vermögensteuer: Bewertung (0 = alte Einheitswerte, 1 = Verkehrswerte)'), { target: { value: '0' } });
    expect(preview).toHaveTextContent(/Verfassungsrisiko.*2 BvL 37\/91/);

    fireEvent.change(screen.getByLabelText('Titel des Entwurfs'), { target: { value: 'Vermögensteuergesetz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gesetzentwurf einbringen' }));
    expect(introduce).toHaveBeenCalledWith({
      title: 'Vermögensteuergesetz',
      changes: expect.arrayContaining([
        { institution: 'wealth_tax', parameter: 'ratePct', value: 1 },
        { institution: 'wealth_tax', parameter: 'valuation', value: 0 },
      ]),
    });
    expect(close).toHaveBeenCalledWith(false);
  });

  it('explains why no bill can be introduced this month', () => {
    renderWithI18n(<BillWorkshop state={{ ...governmentState(4), actionPlayed: true }} open onOpenChange={vi.fn()} onIntroduce={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Regel hinzufügen'), { target: { value: 'minimum_wage' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    fireEvent.change(screen.getByLabelText('Gesetzlicher Mindestlohn: Mindestlohn'), { target: { value: '14' } });
    expect(screen.getByRole('button', { name: 'Gesetzentwurf einbringen' })).toBeDisabled();
    expect(screen.getByText(/Diesen Monat haben Sie schon gehandelt/)).toBeInTheDocument();
  });

  it('resets a parameter, removes a rule and discards the draft', () => {
    renderWithI18n(<BillWorkshop state={governmentState(4)} open onOpenChange={vi.fn()} onIntroduce={vi.fn()} />);
    for (const id of ['minimum_wage', 'vat']) {
      fireEvent.change(screen.getByLabelText('Regel hinzufügen'), { target: { value: id } });
      fireEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    }
    fireEvent.change(screen.getByLabelText('Gesetzlicher Mindestlohn: Mindestlohn'), { target: { value: '14' } });
    fireEvent.change(screen.getByLabelText('Mehrwertsteuer: Regelsatz'), { target: { value: '20' } });
    expect(screen.getByPlaceholderText('Gesetz zur Änderung: Gesetzlicher Mindestlohn und Mehrwertsteuer')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Regelsatz zurücksetzen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mehrwertsteuer entfernen' }));
    expect(screen.queryByRole('group', { name: 'Regel: Mehrwertsteuer' })).toBeNull();
    expect(screen.getByPlaceholderText('Gesetz zur Änderung: Gesetzlicher Mindestlohn')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Verwerfen' }));
    expect(screen.queryByRole('group', { name: 'Regel: Gesetzlicher Mindestlohn' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Vorschau des Entwurfs' })).toHaveTextContent('Sobald der Entwurf eine Regel ändert');
  });
});
