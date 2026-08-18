import type {
  ActionCard,
  ActionOutcome,
  GameEffect,
  GameState,
} from '../types/game-state';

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
    const actionIsInHand = state.hand.some((card) => card.id === action.id);
    if (state.actionPlayed || !actionIsInHand) return state;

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

    return {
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
    };
  }

  /**
   * Advances the game state to the next round (month).
   * Pure function — returns a new state object.
   */
  advanceRound(state: GameState): GameState {
    const nextMonth = state.round.month === 12 ? 1 : state.round.month + 1;
    const nextYear = state.round.month === 12 ? state.round.year + 1 : state.round.year;

    const nextRound = {
      number: state.round.number + 1,
      month: nextMonth,
      year: nextYear,
    };

    return {
      ...state,
      round: nextRound,
      actionPlayed: false, // Reset action for new round
      pollHistory: [
        ...state.pollHistory,
        {
          round: nextRound.number,
          date: `${nextYear}-${String(nextMonth).padStart(2, '0')}`,
          results: { ...state.polls },
        },
      ],
    };
  }
}
