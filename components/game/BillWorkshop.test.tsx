import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { createInitialState } from '@/lib/game-engine/GameState';
import { openingState } from '@/lib/game-engine/government';
import { findCard } from '@/lib/game-engine/action-availability';
import { useUiPreferences } from '@/lib/store/uiPreferences';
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
    // A rule just added stands at today's values: the rule and the line beside the grey button say what to do
    // (persona quick check, December 23, 2026: the grey button read as a broken one).
    expect(rule).toHaveTextContent('Noch wie heute: Schieb einen Regler, dann ändert dein Entwurf diese Regel.');
    expect(screen.getByText('Noch gilt überall der heutige Wert: Schieb oben einen Regler, dann kannst du den Entwurf einbringen.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gesetzentwurf einbringen' })).toBeDisabled();
    fireEvent.change(within(rule).getByLabelText('Vermögensteuer: Steuersatz'), { target: { value: '1' } });
    expect(rule).toHaveTextContent('1 % (gilt: 0)');
    expect(rule).not.toHaveTextContent('Noch wie heute');
    // The Union's red line stops it today; the lobbies line up; the wealthy pay.
    expect(preview).toHaveTextContent(/Zustimmungsgesetz: scheitert nach heutigem Stand im Koalitionsausschuss – CDU\/CSU blockiert: Rote Linie: Keine Wiedereinführung der Vermögensteuer/);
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

  it('leads to a waiting decision instead of offering a button that cannot be sent', () => {
    vi.useFakeTimers();
    const state = governmentState(4);
    const waiting = { ...state, campaign: { ...state.campaign, pendingDilemma: { instanceId: 'x', dilemmaId: 'x', round: 4 } } };
    const close = vi.fn();
    renderWithI18n(<BillWorkshop state={waiting} open onOpenChange={close} onIntroduce={vi.fn()} />);
    expect(screen.getByText(/^Erst entscheidest du: „.+“ – die Karte steht oben im Monat\.$/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gesetzentwurf einbringen' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Zur Entscheidung' }));
    expect(close).toHaveBeenCalledWith(false);
    vi.runAllTimers();
    vi.useRealTimers();
  });

  it('warns when a tax cut takes more from the Länder than their debt brake lets them borrow', () => {
    renderWithI18n(<BillWorkshop state={governmentState(4)} open onOpenChange={vi.fn()} onIntroduce={vi.fn()} />);
    const preview = screen.getByRole('region', { name: 'Vorschau des Entwurfs' });
    fireEvent.change(screen.getByLabelText('Regel hinzufügen'), { target: { value: 'corporate_tax' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    const rule = screen.getByRole('group', { name: 'Regel: Unternehmenssteuern' });
    fireEvent.change(within(rule).getByLabelText('Unternehmenssteuern: Steuerbelastung'), { target: { value: '29' } });
    expect(preview).not.toHaveTextContent('Schuldenbremse leihen dürfen');
    fireEvent.change(within(rule).getByLabelText('Unternehmenssteuern: Steuerbelastung'), { target: { value: '25' } });
    expect(preview).toHaveTextContent(/Mehr, als die Länder unter ihrer Schuldenbremse leihen dürfen: Sie müssten \d+,\d Mrd\. € im Jahr kürzen/);
  });

  it('warns before a draft breaks the party\'s own promise', () => {
    renderWithI18n(<BillWorkshop state={governmentState(4)} open onOpenChange={vi.fn()} onIntroduce={vi.fn()} />);
    const preview = screen.getByRole('region', { name: 'Vorschau des Entwurfs' });
    fireEvent.change(screen.getByLabelText('Regel hinzufügen'), { target: { value: 'pension_level' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    const rule = screen.getByRole('group', { name: /^Regel: / });
    fireEvent.change(within(rule).getAllByRole('slider')[0] ?? within(rule).getAllByRole('spinbutton')[0], { target: { value: '43' } });
    expect(preview).toHaveTextContent('Bricht dein Versprechen „Kein Abbau der sozialen Sicherung“');
  });

  it('shows what the government can carry and explains why a draft is too much for it now', () => {
    const loop = new GameLoop();
    const busy = loop.introduceBill(loop.introduceBill(governmentState(4), { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] }),
      { changes: [{ institution: 'minimum_wage', parameter: 'hourlyEur', value: 14 }] });
    renderWithI18n(<BillWorkshop state={busy} open onOpenChange={vi.fn()} onIntroduce={vi.fn()} />);
    const status = screen.getByRole('status', { name: 'Gestaltungskraft' });
    expect(status).toHaveTextContent(/\d+ von \d+ frei/);
    expect(status).toHaveTextContent('2 laufende Verfahren binden');
    // Where the capacity comes from is shown, not hidden in a tooltip.
    expect(status).toHaveTextContent(/: 100 × \d+ % der Ministerien ×[\d,]+/);
    fireEvent.change(screen.getByLabelText('Regel hinzufügen'), { target: { value: 'ecb_mandate' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    fireEvent.change(screen.getByRole('slider', { name: /^Mandat und Unabhängigkeit der EZB: Gewicht von Wachstum/ }), { target: { value: '1' } });
    expect(status).toHaveTextContent(/dieser Entwurf bindet \d+/);
    expect(screen.getByRole('button', { name: 'Gesetzentwurf einbringen' })).toBeDisabled();
    expect(screen.getByRole('dialog')).toHaveTextContent(/Dafür reicht die Gestaltungskraft gerade nicht.*: 2 laufende Verfahren binden sie, bis darüber entschieden ist\./);
    fireEvent.click(screen.getByRole('button', { name: /^Zahlen zeigen: der Entwurf bindet \d+, frei sind \d+ von \d+$/ }));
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

  it('names the player\'s own pending motion on a rule and offers to take the rule out (quick check 13)', () => {
    const loop = new GameLoop();
    let state = loop.formOpposition(openingState(createInitialState(), 'GRUNE', 42));
    state = { ...state, campaign: { ...state.campaign, pendingDilemma: null } };
    state = loop.resolveAction(state, findCard('opposition-wedge', state.world)!);
    const motion = state.world!.proposals!.find(proposal => proposal.author === 'GRUNE' && proposal.status === 'pending')!;
    const { institution, parameter } = motion.changes[0];
    const label = state.world!.institutions[institution].label;
    renderWithI18n(<BillWorkshop state={state} open onOpenChange={vi.fn()} onIntroduce={vi.fn()} />);
    expect(screen.getByRole('option', { name: `${label} (im Verfahren)` })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Regel hinzufügen'), { target: { value: institution } });
    fireEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    const rule = screen.getByRole('group', { name: `Regel: ${label}` });
    const definition = state.world!.institutions[institution].parameterDefinitions[parameter];
    const current = state.world!.institutions[institution].parameters[parameter];
    fireEvent.change(within(rule).getByLabelText(`${label}: ${definition.label}`), { target: { value: String(current + (definition.max !== undefined && current + 1 > definition.max ? -1 : 1)) } });
    expect(within(rule).getByRole('note')).toHaveTextContent(`Dein Antrag „${motion.title}“ ändert diese Regel schon und ist im Verfahren`);
    expect(screen.getByRole('button', { name: 'Gesetzentwurf einbringen' })).toBeDisabled();
    fireEvent.click(within(rule).getByRole('button', { name: 'Regel herausnehmen' }));
    expect(screen.queryByRole('group', { name: `Regel: ${label}` })).toBeNull();
  });

  describe('at the simple level (words before numbers, December 28, 2026)', () => {
    const open = (rule: string) => {
      useUiPreferences.setState({ detailLevel: 'simple' });
      renderWithI18n(<BillWorkshop state={governmentState(4)} open onOpenChange={vi.fn()} onIntroduce={vi.fn()} />);
      fireEvent.change(screen.getByLabelText('Regel hinzufügen'), { target: { value: rule } });
      fireEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
      return screen.getByRole('group', { name: /^Regel: / });
    };

    it('says whether the bill carries, what it costs and what follows, without the model\'s own values', () => {
      const rule = open('wealth_tax');
      fireEvent.change(within(rule).getByRole('slider', { name: 'Vermögensteuer: Steuersatz' }), { target: { value: '1' } });
      expect(rule).toHaveTextContent('1 % (heute: 0)');
      const preview = screen.getByRole('region', { name: 'Vorschau des Entwurfs' });
      expect(preview).toHaveTextContent('Kommt das durch?');
      expect(preview).toHaveTextContent('Nach heutigem Stand scheitert der Entwurf im Koalitionsausschuss. CDU/CSU sagt Nein: „Keine Wiedereinführung der Vermögensteuer“ ist für sie eine rote Linie.');
      expect(preview).toHaveTextContent('Sein Weg: Koalitionsausschuss, Kabinett, Bundestag, Bundesrat.');
      expect(preview).toHaveTextContent(/Länder und Gemeinden nehmen [\d,]+ Mrd\. € mehr ein\./);
      expect(preview).toHaveTextContent('Was deine Berater für das nächste halbe Jahr erwarten');
      expect(preview).not.toHaveTextContent(/Stabilität [+−]|Parteibasis [+−]|Zustimmungsgesetz|Art\. \d+/);
      // The outcome stands beside the button too: on a phone the preview lies below the fold.
      expect(screen.getByText(/^Heute würde der Entwurf im Koalitionsausschuss scheitern\./)).toBeInTheDocument();
      const strength = screen.getByRole('status', { name: 'Gestaltungskraft' });
      expect(strength).toHaveTextContent('davon, bis er entschieden ist.');
      expect(strength).not.toHaveTextContent(/\d/);
    });

    it('sets an index in words and a switch with two answers', () => {
      const rule = open('migration_policy');
      fireEvent.change(within(rule).getByRole('slider'), { target: { value: '0.75' } });
      expect(rule).toHaveTextContent('hoch (deutlich höher als heute)');
      expect(within(rule).queryByRole('spinbutton')).toBeNull();
      expect(rule).not.toHaveTextContent('Index');
    });

    it('asks a yes-or-no rule as a question with two answers', () => {
      const rule = open('constitutional_court');
      const asked = within(rule).getByRole('group', { name: /Wahl mit Zweidrittelmehrheit statt einfacher Mehrheit$/ });
      expect(within(asked).getByRole('button', { name: 'ja (gilt heute)' })).toHaveAttribute('aria-pressed', 'true');
      fireEvent.click(within(asked).getByRole('button', { name: 'nein' }));
      expect(within(asked).getByRole('button', { name: 'nein' })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByRole('region', { name: 'Vorschau des Entwurfs' })).toHaveTextContent('Kommt das durch?');
    });
  });
});
