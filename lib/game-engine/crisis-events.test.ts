// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { GameState } from '../types/game-state';
import type { World } from '../types/world';
import { dilemmaFor } from '@/lib/game-data/campaign-events';
import { crisisDue, natoSummitDue } from '@/lib/game-data/crisis-events';
import { calendarMonth } from './world/fiscal';
import { GameLoop } from './GameLoop';
import { governmentState } from './test-helpers';

/*
 * Situations from the world outside (December 14, 2026): a foreign crisis asks
 * the player what Germany does the month after; the NATO summit asks in June.
 */

const loop = new GameLoop();
const CRISES = ['russia-offensive', 'sabotage', 'us-tariffs', 'us-aid-halt', 'rare-earths', 'china-surge', 'ceasefire'];

/** The world with a crisis logged this month, as the geopolitics mechanic logs it. */
function withCrisis(world: World, crisis: string): World {
  const template = world.crises!.find(entry => entry.id === crisis)!;
  const round = world.meta.round;
  return {
    ...world,
    log: [...world.log, { id: `crisis:${crisis}:${round}`, round, kind: 'shock', issue: template.issue, title: template.title, description: template.description, magnitude: 0.2, crisis, power: template.power }],
  };
}
const inOpposition = (world: World): World => ({ ...world, meta: { ...world.meta, governingParties: world.meta.governingParties.filter(party => party !== world.meta.player) } });

describe('crises from the world outside as the player\'s decisions (vision pillar 6, L6)', () => {
  it('asks about a crisis once, the month it happened or the month after', () => {
    const world = withCrisis(governmentState(4).world!, 'sabotage');
    const round = world.meta.round;
    const pending = crisisDue(world, [], round)!;
    expect(pending.dilemmaId).toBe(`crisis:sabotage:${round}`);
    expect(crisisDue(world, [], round + 1)?.dilemmaId).toBe(pending.dilemmaId);
    expect(crisisDue(world, [], round + 2)).toBeNull();
    const answered = [{ instanceId: pending.instanceId, dilemmaId: pending.dilemmaId, choiceId: 'calm', round, title: '', choiceTitle: '' }];
    expect(crisisDue(world, answered, round)).toBeNull();
  });

  it('offers every crisis as real trade-offs, in government and in opposition, with rules that exist and values in range', () => {
    for (const crisis of CRISES) {
      for (const world of [withCrisis(governmentState(4).world!, crisis), inOpposition(withCrisis(governmentState(4).world!, crisis))]) {
        const dilemma = dilemmaFor(crisisDue(world, [], world.meta.round)!, world)!;
        expect(dilemma, crisis).not.toBeNull();
        expect(dilemma.choices.length).toBeGreaterThanOrEqual(2);
        expect(new Set(dilemma.choices.map(choice => choice.id)).size).toBe(dilemma.choices.length);
        for (const choice of dilemma.choices) {
          expect(choice.description.length).toBeGreaterThan(40);
          for (const act of choice.acts) {
            if (act.kind !== 'propose') continue;
            for (const change of act.changes) {
              if (change.kind !== 'set_parameter') continue;
              const definition = world.institutions[change.institution].parameterDefinitions[change.parameter];
              expect(change.value).toBeGreaterThanOrEqual(definition.min);
              expect(change.value).toBeLessThanOrEqual(definition.max);
            }
          }
        }
      }
    }
  });

  it('turns the choice to send Taurus into a federal government decision on Ukraine aid (multi-round)', () => {
    let state: GameState = governmentState(4);
    state = { ...state, world: withCrisis(state.world!, 'russia-offensive') };
    const pending = crisisDue(state.world!, state.campaign.decisions, state.world!.meta.round)!;
    state = { ...state, campaign: { ...state.campaign, pendingDilemma: pending } };
    state = loop.resolveDilemma(state, pending.instanceId, 'taurus');
    expect(state.campaign.decisions.at(-1)).toMatchObject({ dilemmaId: pending.dilemmaId, choiceId: 'taurus' });
    for (let month = 0; month < 6; month++) {
      const waiting = state.campaign.pendingDilemma;
      if (waiting) state = loop.resolveDilemma(state, waiting.instanceId, dilemmaFor(waiting, state.world!)!.choices.at(-1)!.id);
      state = loop.advanceRound(state);
    }
    const aid = state.world!.institutions.ukraine_aid;
    const proposed = (state.world!.proposals ?? []).some(proposal => proposal.changes.some(change => change.kind === 'set_parameter' && change.institution === 'ukraine_aid'));
    expect(aid.parameters.longRange === 1 || proposed).toBe(true);
    expect(Object.values(state.world!.variables).every(Number.isFinite)).toBe(true);
  }, 120_000);

  it('calls the NATO summit in June (or July) while Germany spends less than the alliance asks, once a year', () => {
    const state = governmentState(4);
    let june = state.world!.meta.round;
    while (calendarMonth(june) !== 6) june++;
    const world = state.world!;
    expect(natoSummitDue(world, [], june - 1)).toBeNull();
    expect(natoSummitDue(world, [], june + 2)).toBeNull();
    const pending = natoSummitDue(world, [], june)!;
    expect(pending).not.toBeNull();
    const dilemma = dilemmaFor(pending, world)!;
    expect(dilemma.choices.map(choice => choice.id)).toEqual(['commit', 'step', 'hold']);
    expect(natoSummitDue(world, [{ instanceId: pending.instanceId, dilemmaId: pending.dilemmaId, choiceId: 'hold', round: june, title: '', choiceTitle: '' }], june + 6)).toBeNull();
    // Met the demand: no summit dilemma.
    const defence = world.institutions.defence_budget;
    const armed: World = { ...world, institutions: { ...world.institutions, defence_budget: { ...defence, parameters: { ...defence.parameters, pctGdp: 3.5 } } } };
    expect(natoSummitDue(armed, [], june)).toBeNull();
    // In opposition the summit is the government's affair.
    expect(natoSummitDue(inOpposition(world), [], june)).toBeNull();
  });
});
