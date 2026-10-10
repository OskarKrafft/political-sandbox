import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { concludeCampaign, roundDate } from '@/lib/game-engine/Campaign';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import { CampaignPanel } from './CampaignPanel';
import { CampaignSummary } from '../pages/CampaignSummary';
import { setGoals } from '@/lib/game-engine/goals';

const loop = new GameLoop();

describe('campaign decisions and review', () => {
  it('shows what each choice does and the adviser forecast, and submits the exact pending choice', () => {
    const state = governmentState(4);
    state.campaign.pendingDilemma = { instanceId: 'first-hundred-days:4', dilemmaId: 'first-hundred-days', round: 4 };
    const choose = vi.fn();
    renderWithI18n(<CampaignPanel state={state} onChoose={choose} onDrawReform={vi.fn()} />);
    const choice = screen.getByRole('button', { name: 'Wählen: Mitgliederforen im ganzen Land starten' });
    expect(within(choice).getByText('Einbindung gegenüber Parteiflügel')).toBeInTheDocument();
    expect(within(choice).getByText(/Beraterprognose/)).toBeInTheDocument();
    expect(within(choice).queryByText(/In 2 Monaten/)).toBeNull();
    fireEvent.click(choice);
    expect(choose).toHaveBeenCalledWith('first-hundred-days:4', 'listen');
  });

  it('presents a partner initiative as such', () => {
    const state = governmentState(6);
    state.campaign.pendingDilemma = { instanceId: 'initiative:cdu-migration:6', dilemmaId: 'initiative:cdu-migration', round: 6 };
    renderWithI18n(<CampaignPanel state={state} onChoose={vi.fn()} onDrawReform={vi.fn()} />);
    expect(screen.getByText(/Initiative des Koalitionspartners/)).toBeInTheDocument();
    const block = screen.getByRole('button', { name: 'Wählen: Blockieren' });
    expect(within(block).getByText('Öffentlicher Konflikt gegenüber CDU/CSU')).toBeInTheDocument();
  });

  it('draws an unlocked reform, explains a locked one and shows rules still being implemented', () => {
    const base = governmentState(4);
    const coalition = { ...base.coalition!, ministryAllocation: { ...base.coalition!.ministryAllocation, Wohnen: 'CDU' as const } };
    const reform = ACTION_DECKS.government.find(card => card.id === 'reform-education')!;
    const reformed = loop.advanceRound(loop.resolveAction({ ...base, coalition, hand: [reform] }, reform));
    const draw = vi.fn();
    renderWithI18n(<CampaignPanel state={{ ...reformed, campaign: { ...reformed.campaign, pendingDilemma: null } }} onChoose={vi.fn()} onDrawReform={draw} />);
    fireEvent.click(screen.getByText(/Regierungsauftrag & Reformen/));
    const finance = screen.getByRole('button', { name: 'Steuergerechtigkeitsreform auf die Hand nehmen' });
    expect(finance).toBeEnabled();
    fireEvent.click(finance);
    expect(draw).toHaveBeenCalledWith('reform-fair-tax');
    expect(screen.getByRole('button', { name: 'Gemeinnütziger Wohnungsbau auf die Hand nehmen' })).toBeDisabled();
    expect(screen.getByRole('region', { name: 'In Umsetzung' })).toHaveTextContent('Startchancen- und Bildungsprogramm');
  });

  it.each(['coalition_collapse', 'party_revolt', 'election'] as const)('shows a concrete %s ending and offers a restart', reason => {
    let state = governmentState(10);
    if (reason === 'coalition_collapse') state.world = { ...state.world!, meta: { ...state.world!.meta, coalitionEndedBy: 'CDU' } };
    if (reason === 'party_revolt') state.memberApproval = 20;
    if (reason === 'election') state = { ...state, round: roundDate(56), polls: { ...state.polls, SPD: 10 } };
    state = concludeCampaign(state);
    const restart = vi.fn();
    renderWithI18n(<CampaignSummary state={state} onRestart={restart} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(reason === 'coalition_collapse' ? 'zerbrochen' : reason === 'party_revolt' ? 'Mandat' : 'Bilanz der Legislatur');
    fireEvent.click(screen.getByRole('button', { name: 'Neue Kampagne starten' }));
    expect(restart).toHaveBeenCalledOnce();
  });

  it('shows the balance of the player\'s goals with reforms, changed rules and the decision history', () => {
    const state = governmentState(4);
    state.world = setGoals(state.world!, [
      { text: 'Vermögensteuer einführen', summary: 'Vermögensteuer mindestens 1 %', conditions: [{ measure: { kind: 'parameter', institution: 'wealth_tax', parameter: 'ratePct' }, op: '>=', target: 1 }] },
      { text: 'SPD über 45 %', summary: 'SPD mindestens 45 %', conditions: [{ measure: { kind: 'variable', variable: 'poll.SPD' }, op: '>=', target: 45 }] },
    ], 4);
    const reform = ACTION_DECKS.government.find(card => card.id === 'reform-fair-tax')!;
    const resolved = loop.resolveAction({ ...state, hand: [reform] }, reform);
    resolved.campaign.decisions.push({ instanceId: 'test:4', dilemmaId: 'tax', choiceId: 'wealth', round: 4, title: 'Verteilungskonflikt', choiceTitle: 'Beiträge großer Vermögen' });
    const final = { ...resolved, round: roundDate(56) };
    renderWithI18n(<CampaignSummary state={concludeCampaign(final)} onRestart={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Bilanz der Legislatur');
    expect(screen.getByText(/1 von 2 Zielen erreicht/)).toBeInTheDocument();
    const balance = screen.getByRole('region', { name: 'Bilanz Ihrer Ziele' });
    expect(within(balance).getByRole('listitem', { name: 'Ziel: Vermögensteuer einführen' })).toHaveTextContent('erreicht');
    expect(within(balance).getByRole('listitem', { name: 'Ziel: SPD über 45 %' })).toHaveTextContent('verfehlt');
    expect(screen.getByText('Steuergerechtigkeitsreform')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Veränderte Regeln' })).toHaveTextContent('Vermögensteuer');
    fireEvent.click(screen.getByText('Ihr Entscheidungsweg'));
    expect(screen.getByText('Beiträge großer Vermögen')).toBeInTheDocument();
  });
});
