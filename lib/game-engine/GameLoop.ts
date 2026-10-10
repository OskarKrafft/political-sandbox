import type {
  ActionCard,
  ActionOutcome,
  GameEffect,
  GameState,
} from '../types/game-state';
import { CAMPAIGN_END_ROUND, concludeCampaign, nextDilemma } from './Campaign';
import { DILEMMAS_BY_ID } from '../game-data/campaign-events';
import { getCardBlockReason } from './action-availability';

const clamp = (value: number, min = 0, max = 100): number =>
  Math.min(max, Math.max(min, value));

export class GameLoop {
  private applyEffect(state: GameState, effect: GameEffect): GameState {
    switch (effect.type) {
      case 'adjust_public_approval':
        return {
          ...state,
          publicApproval: clamp(state.publicApproval + effect.delta),
        };
      case 'adjust_member_approval':
        return {
          ...state,
          memberApproval: clamp(state.memberApproval + effect.delta),
        };
      case 'adjust_faction_approval':
        return {
          ...state,
          factionApproval: {
            ...state.factionApproval,
            [effect.faction]: clamp(state.factionApproval[effect.faction] + effect.delta),
          },
        };
      case 'adjust_party_relationship':
        return {
          ...state,
          partyRelationships: {
            ...state.partyRelationships,
            [effect.party]: clamp(state.partyRelationships[effect.party] + effect.delta),
          },
        };
      case 'adjust_coalition_stability':
        if (!state.coalition) return state;
        return {
          ...state,
          coalition: {
            ...state.coalition,
            stability: clamp(state.coalition.stability + effect.delta),
          },
        };
      case 'adjust_poll':
        return {
          ...state,
          polls: {
            ...state.polls,
            [effect.party]: clamp(state.polls[effect.party] + effect.delta),
          },
        };
    }
  }

  /**
   * Resolves one card into canonical effects and an auditable event.
   * Module-backed cards must supply their dynamic outcome after the module
   * finishes; immediate cards carry their outcome in static game data.
   */
  resolveAction(
    state: GameState,
    action: ActionCard,
    moduleOutcome?: ActionOutcome,
  ): GameState {
    const heldAction = state.hand.find((card) => card.id === action.id);
    if (state.actionPlayed || !heldAction || getCardBlockReason(state, heldAction)) return state;
    action = heldAction;

    const outcome = action.execution.kind === 'immediate'
      ? action.execution.outcome
      : moduleOutcome;

    if (!outcome) return state;

    const resolvedState = outcome.effects.reduce(
      (currentState, effect) => this.applyEffect(currentState, effect),
      state,
    );

    const eventId = `${action.id}-round-${state.round.number}`;
    const narrative = outcome.mediaNarrative
      ? {
        ...outcome.mediaNarrative,
        id: `media-${eventId}`,
        round: state.round.number,
      }
      : null;

    return concludeCampaign({
      ...resolvedState,
      actionPlayed: true,
      hand: resolvedState.hand.filter((card) => card.id !== action.id),
      discardedActionIds: [...(resolvedState.discardedActionIds ?? []), action.id],
      events: [
        ...resolvedState.events,
        {
          ...outcome.event,
          id: eventId,
          round: state.round.number,
          sourceActionId: action.id,
          effects: outcome.effects,
        },
      ],
      mediaNarratives: narrative
        ? [...resolvedState.mediaNarratives, narrative]
        : resolvedState.mediaNarratives,
    });
  }

  resolveDilemma(state: GameState, instanceId: string, choiceId: string): GameState {
    const pending = state.campaign.pendingDilemma;
    if (state.campaign.result || !pending || pending.instanceId !== instanceId) return state;
    const dilemma = DILEMMAS_BY_ID[pending.dilemmaId];
    const choice = dilemma?.choices.find(option => option.id === choiceId);
    if (!choice || state.campaign.decisions.some(decision => decision.instanceId === instanceId)) return state;
    const resolved = choice.effects.reduce((current, effect) => this.applyEffect(current, effect), state);
    return concludeCampaign({
      ...resolved,
      campaign: {
        ...resolved.campaign,
        pendingDilemma: null,
        decisions: [...resolved.campaign.decisions, { instanceId, dilemmaId: dilemma.id, choiceId, round: state.round.number, title: dilemma.title, choiceTitle: choice.title }],
        scheduledConsequences: choice.delayed ? [...resolved.campaign.scheduledConsequences, {
          id: `${instanceId}:${choice.id}`, dueRound: state.round.number + choice.delayed.afterRounds,
          title: choice.delayed.title, description: choice.delayed.description, effects: choice.delayed.effects,
        }] : resolved.campaign.scheduledConsequences,
      },
      events: [...resolved.events, { id: `decision:${instanceId}`, round: state.round.number, title: choice.title, description: `${dilemma.title} — ${choice.description}`, type: 'neutral', effects: choice.effects }],
    });
  }

  /**
   * Advances the game state to the next round (month).
   * Pure function — returns a new state object.
   */
  advanceRound(state: GameState): GameState {
    if (state.campaign.result || state.campaign.pendingDilemma) return state;
    const checked = concludeCampaign(state);
    if (checked.campaign.result) return checked;
    if (state.round.number >= CAMPAIGN_END_ROUND) return state;
    const nextMonth = state.round.month === 12 ? 1 : state.round.month + 1;
    const nextYear = state.round.month === 12 ? state.round.year + 1 : state.round.year;

    const nextRound = {
      number: state.round.number + 1,
      month: nextMonth,
      year: nextYear,
    };

    let nextState: GameState = {
      ...state,
      round: nextRound,
      actionPlayed: false, // Reset action for new round
    };

    if (state.coalition && state.round.number >= 2) {
      const pressure: GameEffect[] = [
        { type: 'adjust_public_approval', delta: -1 },
        { type: 'adjust_member_approval', delta: -1 },
        { type: 'adjust_coalition_stability', delta: -1 },
      ];
      nextState = pressure.reduce((current, effect) => this.applyEffect(current, effect), nextState);
      nextState = { ...nextState, events: [...nextState.events, {
        id: `pressure:${nextRound.number}`, round: nextRound.number,
        title: 'Der Regierungsalltag fordert seinen Preis',
        description: 'Ein Monat ist vergangen: Ohne neue Erfolge verlieren Öffentlichkeit, Parteibasis und Koalition jeweils einen Punkt Vertrauen.',
        type: 'neutral', effects: pressure,
      }] };
    }

    const due = nextState.campaign.scheduledConsequences.filter(consequence => consequence.dueRound <= nextRound.number);
    for (const consequence of due) {
      nextState = consequence.effects.reduce((current, effect) => this.applyEffect(current, effect), nextState);
      nextState = { ...nextState, events: [...nextState.events, {
        id: `consequence:${consequence.id}`, round: nextRound.number, title: consequence.title,
        description: consequence.description, type: 'neutral', effects: consequence.effects,
      }] };
    }
    nextState = {
      ...nextState,
      campaign: { ...nextState.campaign, scheduledConsequences: nextState.campaign.scheduledConsequences.filter(consequence => consequence.dueRound > nextRound.number) },
      pollHistory: [
        ...nextState.pollHistory,
        {
          round: nextRound.number,
          date: `${nextYear}-${String(nextMonth).padStart(2, '0')}`,
          results: { ...nextState.polls },
        },
      ],
    };
    nextState = concludeCampaign(nextState);
    return { ...nextState, campaign: { ...nextState.campaign, pendingDilemma: nextDilemma(nextState) } };
  }
}
