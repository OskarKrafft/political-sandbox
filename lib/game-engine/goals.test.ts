// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { concludeCampaign, roundDate, withResult } from './Campaign';
import {
  describeCondition, evaluateGoal, formatMeasureValue, goalSuggestions, goalVocabulary, legacyGoals, measureRef, setGoals, validateGoal,
  type GoalDraft,
} from './goals';
import { governmentState } from './test-helpers';

const SPD_TWENTY: GoalDraft = {
  text: 'Die SPD wird wieder stark.', summary: 'SPD bei der Wahl mindestens 20 %',
  conditions: [{ measure: { kind: 'variable', variable: 'poll.SPD' }, op: '>=', target: 20 }],
};
const WAGE: GoalDraft = {
  text: 'Mindestlohn 15 Euro', summary: 'Mindestlohn mindestens 15 €/h',
  conditions: [{ measure: { kind: 'parameter', institution: 'minimum_wage', parameter: 'hourlyEur' }, op: '>=', target: 15 }],
  interpretation: { model: 'test', raw: '{}' },
};
const SURVIVE: GoalDraft = {
  text: 'Die Koalition hält.', summary: 'Bei der Wahl noch im Amt',
  conditions: [{ measure: { kind: 'term_completed' }, op: '>=', target: 1 }],
};

describe('player-defined goals', () => {
  it('offers polls, moods, problems, policy course, every institution parameter and the term as measures', () => {
    const world = governmentState(2).world!;
    const refs = goalVocabulary(world).map(option => option.ref);
    expect(refs).toEqual(expect.arrayContaining([
      'poll.SPD', 'poll.AFD', 'gov.approval', 'members.SPD', 'coalition.stability', 'satisfaction.CDU',
      'problem.housing', 'policy.labour', 'minimum_wage.hourlyEur', 'wealth_tax.ratePct', 'term_completed',
    ]));
    const wage = goalVocabulary(world).find(option => option.ref === 'minimum_wage.hourlyEur')!;
    expect(wage).toMatchObject({ unit: '€/h', current: 12.82 });
    expect(describeCondition(world, WAGE.conditions[0])).toBe('Gesetzlicher Mindestlohn: Mindestlohn: mindestens 15 €/h');
  });

  it('rejects conditions on unknown measures or outside their range, and empty goals', () => {
    const world = governmentState(2).world!;
    expect(validateGoal(world, SPD_TWENTY)).toEqual([]);
    expect(validateGoal(world, { ...SPD_TWENTY, conditions: [{ measure: { kind: 'variable', variable: 'poll.PIRATEN' }, op: '>=', target: 5 }] })).toHaveLength(1);
    expect(validateGoal(world, { ...SPD_TWENTY, conditions: [{ ...SPD_TWENTY.conditions[0], target: 140 }] })).toHaveLength(1);
    expect(validateGoal(world, { ...SPD_TWENTY, conditions: [] })).toHaveLength(1);
    expect(() => setGoals(world, [{ ...WAGE, conditions: [{ ...WAGE.conditions[0], target: 99 }] }], 2)).toThrow();
  });

  it('stores goals with their provenance and keeps the model answer for replay', () => {
    const world = setGoals(governmentState(2).world!, [SPD_TWENTY, WAGE], 2);
    expect(world.goals).toHaveLength(2);
    expect(world.goals![0]).toMatchObject({ id: 'goal-2-1', source: 'suggestion', deadline: 'term_end', createdRound: 2 });
    expect(world.goals![1]).toMatchObject({ source: 'model', interpretation: { model: 'test', raw: '{}' } });
  });

  it('evaluates goals now and at the end of the term, including whether the government survived', () => {
    const state = governmentState(10);
    state.world = setGoals(state.world!, [SPD_TWENTY, WAGE, SURVIVE], 10);
    state.world.institutions.minimum_wage.parameters.hourlyEur = 15;
    const [spd, wage, survive] = state.world.goals!.map(goal => evaluateGoal(state, goal));
    expect(spd.met).toBe(state.world.variables['poll.SPD'] >= 20);
    expect(spd.conditions[0].value).toBe(state.world.variables['poll.SPD']);
    expect(wage.met).toBe(true);
    expect(survive.met).toBe(true);

    // A broken coalition misses "in office at the election"; the game goes on to an early election.
    const collapsed = { ...state, world: { ...state.world, meta: { ...state.world.meta, coalitionEndedBy: 'CDU' as const } } };
    expect(concludeCampaign(collapsed).campaign.result).toBeNull();
    expect(collapsed.world.goals!.map(goal => evaluateGoal(collapsed, goal).met)).toEqual([spd.met, true, false]);
    // At a regular election the coalition held.
    const election = withResult({ ...state, round: roundDate(56) }, 'election');
    expect(election.campaign.result!.goals[2].met).toBe(true);
    expect(election.campaign.result).not.toHaveProperty('won');
  });

  it('formats values by unit for players', () => {
    expect(formatMeasureValue({ unit: '%' }, 18.26)).toBe('18,3 %');
    expect(formatMeasureValue({ unit: 'Index 0–1' }, 0.654)).toBe('0,65');
    expect(formatMeasureValue({ unit: 'Index 0–100' }, 63.4)).toBe('63');
    expect(formatMeasureValue({ unit: 'Position 0–1' }, 0.5)).toBe('0,5');
    expect(formatMeasureValue({ unit: '€/h' }, 12.82)).toBe('12,82 €/h');
    expect(formatMeasureValue({ unit: 'ja/nein' }, 1)).toBe('ja');
    expect(formatMeasureValue({ unit: 'ja/nein' }, 0)).toBe('nein');
    expect(formatMeasureValue({ unit: '%' }, NaN)).toBe('–');
    const world = governmentState(2).world!;
    expect(describeCondition(world, SURVIVE.conditions[0])).toBe('Die Regierung ist bei der Wahl noch im Amt');
    expect(describeCondition(world, { measure: { kind: 'variable', variable: 'nothing.here' }, op: '<=', target: 1 })).toBe('nothing.here');
  });

  it('offers valid suggestions and keeps the former win condition for old saves', () => {
    const world = governmentState(2).world!;
    const suggestions = goalSuggestions(world);
    expect(suggestions.length).toBeGreaterThanOrEqual(5);
    for (const suggestion of suggestions) expect(validateGoal(world, suggestion)).toEqual([]);
    // Who wins and who loses is measurable: a goal can name a household group's net income.
    expect(goalVocabulary(world).find(option => option.ref === 'income.precarious')).toMatchObject({ unit: '€ pro Monat', current: 0 });
    expect(suggestions.some(suggestion => suggestion.conditions.some(condition => measureRef(condition.measure) === 'income.precarious'))).toBe(true);
    const [legacy] = legacyGoals(world);
    expect(legacy.conditions.map(condition => [measureRef(condition.measure), condition.target])).toEqual([['poll.SPD', 22], ['coalition.stability', 35], ['members.SPD', 40]]);
  });
});
