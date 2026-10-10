import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { createInitialState } from '@/lib/game-engine/GameState';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { concludeCampaign, roundDate } from '@/lib/game-engine/Campaign';
import { CampaignPanel } from './CampaignPanel';
import { CampaignSummary } from '../pages/CampaignSummary';
import type { GameState } from '@/lib/types/game-state';

function government(): GameState {
  return { ...createInitialState(), gameStarted: true, round: roundDate(4), coalition: {
    isActive: true, partners: ['SPD', 'CDU'], leadingParty: 'CDU', playerRole: 'vice-chancellor', ministryAllocation: { Finanzen: 'SPD' }, stability: 70,
  } };
}

describe('campaign decisions and review', () => {
  it('explains immediate and delayed effects and submits the exact pending choice', () => {
    const state = government();
    state.campaign.pendingDilemma = { instanceId: 'first-hundred-days:4', dilemmaId: 'first-hundred-days', round: 4 };
    const choose = vi.fn();
    renderWithI18n(<CampaignPanel state={state} onChoose={choose} onDrawReform={vi.fn()} />);
    const choice = screen.getByRole('button', { name: 'Wählen: Mitgliederforen im ganzen Land starten' });
    expect(within(choice).getByText('Zustimmung −2')).toBeInTheDocument();
    expect(within(choice).getByText('Mitglieder +5')).toBeInTheDocument();
    expect(within(choice).getByText(/In 2 Monaten/)).toBeInTheDocument();
    fireEvent.click(choice);
    expect(choose).toHaveBeenCalledWith('first-hundred-days:4', 'listen');
  });

  it('draws an unlocked reform while explaining a locked one and shows upcoming consequences', () => {
    const state = government();
    state.campaign.scheduledConsequences = [{ id: 'test', dueRound: 6, title: 'Investition wirkt', description: '', effects: [{ type: 'adjust_public_approval', delta: 5 }] }];
    const draw = vi.fn();
    renderWithI18n(<CampaignPanel state={state} onChoose={vi.fn()} onDrawReform={draw} />);
    fireEvent.click(screen.getByText(/Regierungsauftrag & Reformen/));
    const finance = screen.getByRole('button', { name: 'Steuergerechtigkeitsreform auf die Hand nehmen' });
    expect(finance).toBeEnabled();
    fireEvent.click(finance);
    expect(draw).toHaveBeenCalledWith('reform-fair-tax');
    expect(screen.getByRole('button', { name: 'Gemeinnütziger Wohnungsbau auf die Hand nehmen' })).toBeDisabled();
    expect(screen.getByRole('region', { name: 'Anstehende Folgen' })).toHaveTextContent('Investition wirkt');
  });

  it.each(['coalition_collapse', 'party_revolt', 'election'] as const)('shows a concrete %s ending and offers a restart', reason => {
    let state = government();
    if (reason === 'coalition_collapse') state.coalition!.stability = 0;
    if (reason === 'party_revolt') state.memberApproval = 10;
    if (reason === 'election') state.round = roundDate(56);
    state = concludeCampaign(state);
    const restart = vi.fn();
    renderWithI18n(<CampaignSummary state={state} onRestart={restart} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(reason === 'coalition_collapse' ? 'zerbrochen' : reason === 'party_revolt' ? 'Mandat' : 'verfehlt');
    fireEvent.click(screen.getByRole('button', { name: 'Neue Kampagne starten' }));
    expect(restart).toHaveBeenCalledOnce();
  });

  it('shows a winning election with reforms and the decision history', () => {
    const state = government();
    state.hand = [{ id: 'record', name: 'Record', category: 'legislative', description: '', preview: [], execution: { kind: 'immediate', outcome: { effects: [], event: { title: 'Reform', description: '', type: 'opportunity' } } } }];
    const resolved = new GameLoop().resolveAction(state, state.hand[0]);
    resolved.discardedActionIds.push('reform-fair-tax');
    resolved.campaign.decisions.push({ instanceId: 'test:4', dilemmaId: 'tax', choiceId: 'wealth', round: 4, title: 'Verteilungskonflikt', choiceTitle: 'Beiträge großer Vermögen' });
    resolved.round = roundDate(56);
    resolved.polls.SPD = 45;
    renderWithI18n(<CampaignSummary state={concludeCampaign(resolved)} onRestart={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Regierungsauftrag erneuert');
    expect(screen.getByText('Steuergerechtigkeitsreform')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Ihr Entscheidungsweg'));
    expect(screen.getByText('Beiträge großer Vermögen')).toBeInTheDocument();
  });
});
