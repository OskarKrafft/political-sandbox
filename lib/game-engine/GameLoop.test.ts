import { describe, it, expect } from 'vitest';
import { GameLoop, syncProjections } from './GameLoop';
import { createInitialState } from './GameState';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import type { ActionCard } from '@/lib/types/game-state';
import { governmentState } from './test-helpers';
import { normalizeVoteShares } from './Campaign';

describe('GameLoop', () => {
  const gameLoop = new GameLoop();

  it('advances month and round number', () => {
    const nextState = gameLoop.advanceRound(createInitialState());
    expect(nextState.round).toEqual({ number: 2, month: 3, year: 2025 });
  });

  it('rolls over the year after December', () => {
    const state = createInitialState();
    state.round.month = 12;
    const nextState = gameLoop.advanceRound(state);
    expect(nextState.round.month).toBe(1);
    expect(nextState.round.year).toBe(2026);
  });

  it('resets actionPlayed each round', () => {
    const state = { ...createInitialState(), actionPlayed: true };
    expect(gameLoop.advanceRound(state).actionPlayed).toBe(false);
  });

  it('records a poll snapshot of the projected polls', () => {
    const state = governmentState(2);
    const next = gameLoop.advanceRound(state);
    expect(next.pollHistory.at(-1)).toMatchObject({ round: 3, date: '2025-04' });
    expect(next.pollHistory.at(-1)!.results).toEqual(next.polls);
    expect(next.world!.meta.round).toBe(3);
  });

  it('plays a card as facts in the world; metrics move only when the month runs', () => {
    const state = governmentState(2);
    const action = ACTION_DECKS.government[0];
    const resolved = gameLoop.resolveAction({ ...state, hand: [action] }, action);
    expect(resolved.world!.institutions.minimum_wage.parameters.hourlyEur).toBeCloseTo(13.82);
    expect(resolved.publicApproval).toBe(state.publicApproval);
    expect(resolved.polls).toEqual(state.polls);
    expect(resolved.actionPlayed).toBe(true);
    expect(resolved.hand).toHaveLength(0);
    expect(resolved.discardedActionIds).toContain(action.id);
    expect(resolved.events.at(-1)).toMatchObject({ sourceActionId: action.id, round: 2 });
    expect(resolved.events.at(-1)!.facts!.join(' ')).toContain('Mindestlohn');
    const month = gameLoop.advanceRound(resolved);
    expect(month.world!.variables['policy.labour']).toBeGreaterThan(state.world!.variables['policy.labour']);
    expect(month).toEqual(syncProjections(month));
  });

  it('does not resolve a second action in the same round', () => {
    const state = governmentState(2);
    const first = ACTION_DECKS.government[0];
    const second = ACTION_DECKS.party[0];
    const afterFirst = gameLoop.resolveAction({ ...state, hand: [first, second] }, first);
    expect(gameLoop.resolveAction(afterFirst, second)).toBe(afterFirst);
  });

  it('plays the held card, not a forged copy passed in by the caller', () => {
    const state = governmentState(2);
    const held = ACTION_DECKS.party[1];
    const forged: ActionCard = { ...held, execution: { kind: 'immediate', outcome: { acts: [{ kind: 'propose', changes: [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 3 }] }], event: { title: 'Forged', description: '', type: 'neutral' } } } };
    const resolved = gameLoop.resolveAction({ ...state, hand: [held] }, forged);
    expect(resolved.world!.institutions.wealth_tax.parameters.ratePct).toBe(0);
    expect(resolved.events.at(-1)!.title).toBe('SPD-Spitze vermittelt zwischen Parteiflügeln');
  });

  it('ignores a card that is not in the player hand and needs a world to act in', () => {
    const state = governmentState(2);
    expect(gameLoop.resolveAction(state, ACTION_DECKS.government[0])).toBe(state);
    const noWorld = { ...createInitialState(), hand: [ACTION_DECKS.government[0]] };
    expect(gameLoop.resolveAction(noWorld, noWorld.hand[0])).toBe(noWorld);
  });

  it('projects parties and wings the world knows, including ones that appear during play (open vocabulary)', () => {
    const state = governmentState(2);
    const world = structuredClone(state.world!);
    world.actors.NEU = { ...world.actors.BSW, id: 'NEU', displayName: 'Neue Partei' };
    world.variables['poll.NEU'] = 3.4;
    const synced = syncProjections({ ...state, world });
    expect(synced.polls.NEU).toBe(3.4);
    expect(Object.values(normalizeVoteShares(synced.polls)).reduce((sum, share) => sum + share, 0)).toBeCloseTo(100, 6);
    expect(normalizeVoteShares(synced.polls).NEU).toBeGreaterThan(0);
  });

  it('brings shocks and actor decisions of the month into the event feed', () => {
    let state = governmentState(2, 1);
    for (let month = 0; month < 54 && !state.campaign.result; month++) {
      if (state.campaign.pendingDilemma) {
        const pending = state.campaign.pendingDilemma;
        state = gameLoop.resolveDilemma(state, pending.instanceId, 'soften');
        if (state.campaign.pendingDilemma) state = gameLoop.resolveDilemma(state, pending.instanceId, state.campaign.pendingDilemma.dilemmaId === 'first-hundred-days' ? 'agreement' : 'unity');
        if (state.campaign.pendingDilemma) break;
      }
      state = gameLoop.advanceRound(state);
    }
    const shocks = state.world!.log.filter(entry => entry.kind === 'shock');
    expect(shocks.length).toBeGreaterThan(0);
    for (const shock of shocks) expect(state.events.some(event => event.id === shock.id && event.type === 'crisis')).toBe(true);
  });
});
