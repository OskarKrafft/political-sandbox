import { describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import type { GameState } from '@/lib/types/game-state';
import { LegislationPanel } from './LegislationPanel';
import { ActionCard } from './ActionCard';
import { formatPreview, previewActs } from '@/lib/game-engine/world/legislation';

const loop = new GameLoop();
const month = (state: GameState): GameState => { const next = loop.advanceRound(state); return { ...next, campaign: { ...next.campaign, pendingDilemma: null } }; };
const card = (id: string) => ACTION_DECKS.government.find(entry => entry.id === id)!;

/** A coalition in which the Union leads economic, labour and fiscal policy. */
function unionLedEconomy(): GameState {
  const state = governmentState(2);
  state.world = { ...state.world!, meta: { ...state.world!.meta, agreement: { ...state.world!.meta.agreement, wirtschaft_arbeit_finanzen: { level: 'high', owningParty: 'CDU' } } } };
  return state;
}

describe('the legislation panel', () => {
  it('explains an empty legislature', () => {
    renderWithI18n(<LegislationPanel world={governmentState(2).world!} />);
    expect(screen.getByRole('region', { name: 'Gesetzgebung' })).toHaveTextContent('Noch keine Gesetzentwürfe');
  });

  it('shows a pending bill with its stages and an honest preview, then who blocked it and why', () => {
    const wage = card('gov-minimum-wage');
    const introduced = loop.resolveAction({ ...unionLedEconomy(), hand: [wage] }, wage);
    const { unmount } = renderWithI18n(<LegislationPanel world={introduced.world!} />);
    const bill = screen.getByRole('article', { name: 'Gesetzentwurf: Gesetz zur Erhöhung des Mindestlohns' });
    expect(bill).toHaveTextContent('Entwurf: SPD · Einspruchsgesetz');
    expect(within(bill).getByRole('listitem', { name: 'Koalitionsausschuss: in Beratung' })).toBeInTheDocument();
    expect(within(bill).getByRole('listitem', { name: 'Bundesrat (Einspruch): ausstehend' })).toBeInTheDocument();
    expect(bill).toHaveTextContent('Nach heutigem Stand scheitert der Entwurf im Koalitionsausschuss: CDU/CSU blockiert: gegen ihre Linie');
    unmount();

    const decided = month(introduced);
    renderWithI18n(<LegislationPanel world={decided.world!} />);
    const panel = screen.getByRole('region', { name: 'Gesetzgebung' });
    expect(panel).toHaveTextContent('0 im Verfahren · 0 beschlossen · 1 gescheitert');
    const failed = within(panel).getByRole('listitem', { name: 'Gescheitert: Gesetz zur Erhöhung des Mindestlohns' });
    expect(failed).toHaveTextContent('gescheitert im Koalitionsausschuss');
    fireEvent.click(within(failed).getByText('Abstimmungen'));
    expect(failed).toHaveTextContent(/CDU\/CSU\s*Nein\s*gegen ihre Linie/);
  });

  it('records the seats and reasons of the Bundestag vote and the Länder in the Bundesrat', () => {
    const infrastructure = card('gov-infrastructure-compromise');
    let state = loop.resolveAction({ ...governmentState(2), hand: [infrastructure] }, infrastructure);
    for (let step = 0; step < 5; step++) state = month(state);
    renderWithI18n(<LegislationPanel world={state.world!} />);
    const enacted = screen.getByRole('listitem', { name: 'Beschlossen: Infrastruktur-Investitionsgesetz' });
    fireEvent.click(within(enacted).getByText('Abstimmungen'));
    expect(enacted).toHaveTextContent(/CDU\/CSU \(208\)\s*Ja\s*Koalitionsdisziplin/);
    expect(enacted).toHaveTextContent('Bundesrat (Einspruch)');
    expect(enacted).toHaveTextContent(/Kein Einspruch/);
  });

  it('puts the procedure and today\'s verdict on a card', () => {
    const state = unionLedEconomy();
    const wage = card('gov-minimum-wage');
    const preview = previewActs(state.world!, 'SPD', wage.execution.kind === 'immediate' ? wage.execution.outcome.acts : []);
    expect(preview).toEqual([expect.objectContaining({ procedure: 'Einspruchsgesetz', passes: false, failsAt: 'Koalitionsausschuss' })]);
    renderWithI18n(<ActionCard action={wage} procedure={preview.map(entry => ({ short: formatPreview(entry, true), long: formatPreview(entry), passes: entry.passes }))} />);
    const line = within(screen.getByRole('list', { name: 'Gesetzgebungsverfahren' })).getByRole('listitem');
    expect(line).toHaveTextContent('Einspruchsgesetz: scheitert heute im Koalitionsausschuss');
    expect(line).toHaveAttribute('title', expect.stringContaining('CDU/CSU blockiert'));
  });
});
