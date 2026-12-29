import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { createInitialState } from '@/lib/game-engine/GameState';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { openingState } from '@/lib/game-engine/government';
import { GoalSetup, type Translate, type TranslationResponse } from './GoalSetup';

const world = governmentState(2).world!;

describe('goal setup', () => {
  it('takes the first suggestion already in opposition, so the start is one tap (quick check 14)', () => {
    const opposition = new GameLoop().formOpposition(openingState(createInitialState(), 'GRUNE', 42)).world!;
    renderWithI18n(<GoalSetup world={opposition} onConfirm={vi.fn()} translate={vi.fn()} />);
    expect(within(screen.getByRole('region', { name: 'Deine Ziele' })).getAllByRole('button', { name: /^Ziel entfernen: / })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Oppositionsarbeit beginnen' })).toBeEnabled();
    // The opposition's first month, not a government's (walk as the Greens, December 23, 2026).
    expect(screen.getByText('Vor dem ersten Monat in der Opposition')).toBeInTheDocument();
    expect(screen.queryByText('Vor dem ersten Regierungsmonat')).toBeNull();
  });

  it('takes the first suggestion in government too and says it beside the start (December 23)', () => {
    const confirm = vi.fn();
    renderWithI18n(<GoalSetup world={world} onConfirm={confirm} translate={vi.fn()} />);
    const start = screen.getByRole('button', { name: 'Regierungsarbeit beginnen' });
    expect(start).toBeEnabled();
    expect(start.parentElement).toHaveTextContent('Dein Ziel: Die SPD wird bei der Wahl 2029 deutlich stärker.');
    expect(screen.queryByRole('button', { name: 'Vorschlag übernehmen: Die SPD wird bei der Wahl 2029 deutlich stärker.' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ziel entfernen: Die SPD wird bei der Wahl 2029 deutlich stärker.' }));
    expect(start).toBeDisabled();
    expect(start.parentElement).toHaveTextContent('Übernimm ein Ziel, dann geht es los.');
    fireEvent.click(screen.getByRole('button', { name: 'Vorschlag übernehmen: Die SPD wird bei der Wahl 2029 deutlich stärker.' }));
    fireEvent.click(start);
    expect(confirm).toHaveBeenCalledWith([expect.objectContaining({ text: 'Die SPD wird bei der Wahl 2029 deutlich stärker.' })]);
  });

  it('adopts a suggestion, lets the player adjust its target and confirms the goals', () => {
    const confirm = vi.fn();
    renderWithI18n(<GoalSetup world={world} onConfirm={confirm} translate={vi.fn()} />);
    const start = screen.getByRole('button', { name: 'Regierungsarbeit beginnen' });
    fireEvent.click(screen.getByRole('button', { name: 'Vorschlag übernehmen: Ein Mindestlohn von 15 Euro.' }));
    expect(start.parentElement).toHaveTextContent('2 Ziele');
    const goals = screen.getByRole('region', { name: 'Deine Ziele' });
    fireEvent.change(within(goals).getByLabelText('Zielwert: Gesetzlicher Mindestlohn'), { target: { value: '16' } });
    fireEvent.click(start);
    expect(confirm).toHaveBeenCalledWith([expect.objectContaining({ text: 'Die SPD wird bei der Wahl 2029 deutlich stärker.' }), expect.objectContaining({
      text: 'Ein Mindestlohn von 15 Euro.',
      conditions: [{ measure: { kind: 'parameter', institution: 'minimum_wage', parameter: 'hourlyEur' }, op: '>=', target: 16 }],
    })]);
  });

  it('puts the goal first, says its yardstick in a sentence and follows a changed target (review of December 29, 2026)', () => {
    renderWithI18n(<GoalSetup world={world} onConfirm={vi.fn()} translate={vi.fn()} />);
    const goals = screen.getByRole('region', { name: 'Deine Ziele' });
    expect(goals.compareDocumentPosition(screen.getByRole('region', { name: 'Ziel formulieren' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(goals).toHaveTextContent(/Erreicht, wenn: SPD bei der Wahl mindestens \d+ %/);
    fireEvent.change(within(goals).getByLabelText(/^Zielwert: /), { target: { value: '30' } });
    expect(goals).toHaveTextContent(/Erreicht, wenn: .*mindestens 30 %/);
    // Nothing to press before there are words.
    expect(screen.queryByRole('button', { name: /Ziel messbar machen/ })).toBeNull();
  });

  it('shows the model translation of a free-text goal before it is adopted, with the raw answer kept', async () => {
    const translate: Translate = vi.fn(async () => ({
      ok: true as const, summary: 'Mietdruck höchstens 0,5', note: '',
      conditions: [{ measure: { kind: 'variable' as const, variable: 'problem.housing' }, op: '<=' as const, target: 0.5 }],
      interpretation: { model: 'test-model', raw: '{"understood":true}' },
    }));
    const confirm = vi.fn();
    renderWithI18n(<GoalSetup world={world} onConfirm={confirm} translate={translate} />);
    fireEvent.change(screen.getByLabelText('Eigenes Ziel'), { target: { value: 'Mieten müssen bezahlbar werden' } });
    fireEvent.click(screen.getByRole('button', { name: /Ziel messbar machen/ }));
    const proposal = await screen.findByRole('region', { name: 'Übersetzung der KI' });
    expect(within(proposal).getByText('Mietdruck höchstens 0,5')).toBeInTheDocument();
    expect(translate).toHaveBeenCalledWith('Mieten müssen bezahlbar werden', expect.arrayContaining([expect.objectContaining({ ref: 'problem.housing' })]), expect.stringMatching(/^Die Spielerin führt die SPD/));
    // The pressure is set on the Lagebild's scale from 0 to 100, with its word beside it; the world keeps a share.
    const target = within(proposal).getByLabelText('Zielwert: Druck bei Mietbelastung und Wohnungsmangel');
    expect(target).toHaveValue(50);
    expect(within(proposal).getByText(/^\(spürbar; heute \d+, (?:spürbar|hoch|sehr hoch)\)$/)).toBeInTheDocument();
    fireEvent.change(target, { target: { value: '40' } });
    expect(within(proposal).getByText(/^\(mäßig; heute/)).toBeInTheDocument();
    fireEvent.click(within(proposal).getByRole('button', { name: 'Ziel übernehmen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Regierungsarbeit beginnen' }));
    expect(confirm).toHaveBeenCalledWith([expect.objectContaining({ text: 'Die SPD wird bei der Wahl 2029 deutlich stärker.' }), expect.objectContaining({
      text: 'Mieten müssen bezahlbar werden', interpretation: { model: 'test-model', raw: '{"understood":true}' },
      conditions: [{ measure: { kind: 'variable', variable: 'problem.housing' }, op: '<=', target: 0.4 }],
    })]);
  });

  it('says what happens while the model reads a goal, instead of a grey button (persona quick check, December 23, 2026)', async () => {
    let answer: (value: TranslationResponse) => void = () => {};
    const translate = vi.fn<Translate>(() => new Promise(resolve => { answer = resolve; }));
    renderWithI18n(<GoalSetup world={world} onConfirm={vi.fn()} translate={translate} />);
    fireEvent.change(screen.getByLabelText('Eigenes Ziel'), { target: { value: 'Wohnen soll bezahlbar werden' } });
    fireEvent.click(screen.getByRole('button', { name: /Ziel messbar machen/ }));
    expect(screen.getByRole('progressbar', { name: 'Dein Ziel wird übersetzt' })).toBeInTheDocument();
    expect(screen.getByText('Die KI liest dein Ziel …')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ziel messbar machen/ })).toBeNull();
    answer({ ok: false, note: 'Das lässt sich so nicht messen.' });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Das lässt sich so nicht messen.'));
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByRole('button', { name: /Ziel messbar machen/ })).toBeEnabled();
  });

  it('explains when the model is not available or cannot measure the goal', async () => {
    const translate = vi.fn<Translate>()
      .mockResolvedValueOnce({ error: 'no_model' })
      .mockResolvedValueOnce({ ok: false, note: 'Glück lässt sich hier nicht messen.' });
    renderWithI18n(<GoalSetup world={world} onConfirm={vi.fn()} translate={translate} />);
    fireEvent.change(screen.getByLabelText('Eigenes Ziel'), { target: { value: 'Alle sollen glücklich sein' } });
    fireEvent.click(screen.getByRole('button', { name: /Ziel messbar machen/ }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('nicht verfügbar'));
    fireEvent.click(screen.getByRole('button', { name: /Ziel messbar machen/ }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Glück lässt sich hier nicht messen.'));
  });

  it('reports a failed call, lets the player discard a translation and remove a goal', async () => {
    const translate = vi.fn<Translate>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ error: 'model_failed' })
      .mockResolvedValueOnce({ ok: true, summary: 'SPD mindestens 25 %', note: 'ehrgeizig', conditions: [{ measure: { kind: 'variable', variable: 'poll.SPD' }, op: '>=', target: 25 }], interpretation: { model: 'm', raw: '{}' } });
    const confirm = vi.fn();
    renderWithI18n(<GoalSetup world={world} onConfirm={confirm} translate={translate} />);
    const input = screen.getByLabelText('Eigenes Ziel');
    // The button stands again once the reading is over (while it runs, the reading's progress stands in its place).
    const submit = () => screen.getByRole('button', { name: /Ziel messbar machen/ });
    fireEvent.change(input, { target: { value: 'Die SPD soll groß werden' } });
    fireEvent.click(submit());
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('fehlgeschlagen'));
    fireEvent.click(submit());
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('fehlgeschlagen'));
    fireEvent.click(submit());
    const proposal = await screen.findByRole('region', { name: 'Übersetzung der KI' });
    expect(proposal).toHaveTextContent('ehrgeizig');
    fireEvent.click(within(proposal).getByRole('button', { name: 'Verwerfen' }));
    expect(screen.queryByRole('region', { name: 'Übersetzung der KI' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Vorschlag übernehmen: Die Koalition hält bis zur Wahl.' }));
    expect(screen.getByRole('region', { name: 'Deine Ziele' })).toHaveTextContent('Die Regierung ist bei der Wahl noch im Amt');
    fireEvent.click(screen.getByRole('button', { name: 'Ziel entfernen: Die Koalition hält bis zur Wahl.' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ziel entfernen: Die SPD wird bei der Wahl 2029 deutlich stärker.' }));
    expect(screen.getByRole('button', { name: 'Regierungsarbeit beginnen' })).toBeDisabled();
    expect(confirm).not.toHaveBeenCalled();
  });
});
