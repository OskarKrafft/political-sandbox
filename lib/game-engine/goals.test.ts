// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { concludeCampaign, roundDate, withResult } from './Campaign';
import {
  describeCondition, evaluateGoal, formatMeasureValue, goalSuggestions, goalVocabulary, legacyGoals, measureRef, measureWords, pressureWord, setGoals, validateGoal,
  type GoalDraft,
} from './goals';
import { governmentState } from './test-helpers';
import { numbers, splitNumbers, withoutNumbers } from '../text/model-numbers';
import type { GoalCondition } from '../types/world';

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
    expect(describeCondition(world, WAGE.conditions[0])).toBe('Gesetzlicher Mindestlohn: mindestens 15 €/h');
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

  it('says goals in words: pressure, course, index, income and yes or no, with the model numbers on tap (owner, December 3)', () => {
    const world = governmentState(2).world!;
    const vocabulary = goalVocabulary(world);
    // A problem's pressure has no unit of its own: said as a change from the start, the numbers on tap.
    const lower: GoalCondition = { measure: { kind: 'variable', variable: 'problem.housing' }, op: '<=', target: 0.5 };
    const text = describeCondition(world, lower);
    expect(withoutNumbers(text)).toBe('Mietbelastung und Wohnungsmangel: Druck deutlich geringer als zu Beginn');
    expect(splitNumbers(text).filter(part => part.kind === 'numbers').map(part => part.text)).toEqual([expect.stringMatching(/^Problemdruck höchstens 50 von 100, zu Beginn \d+$/)]);
    // A ceiling above the start is said as a level.
    expect(withoutNumbers(describeCondition(world, { ...lower, target: 0.9 }))).toBe('Mietbelastung und Wohnungsmangel: Druck höchstens sehr hoch');
    // A course moves toward the pole the player wants.
    expect(withoutNumbers(describeCondition(world, { measure: { kind: 'variable', variable: 'policy.housing' }, op: '>=', target: 0.95 })))
      .toBe('Regierungskurs Wohnen & Mieten: deutlich näher an „starker Mieterschutz, öffentlicher Wohnungsbau“ als zu Beginn');
    // An index reads "von 100"; percent and euros stay as they are; an income is the change since the government began.
    expect(describeCondition(world, { measure: { kind: 'variable', variable: 'members.SPD' }, op: '>=', target: 50 })).toBe('Parteibasis SPD: mindestens 50 von 100');
    expect(describeCondition(world, SPD_TWENTY.conditions[0])).toBe('Umfrage bzw. Wahlergebnis SPD: mindestens 20 %');
    expect(describeCondition(world, { measure: { kind: 'variable', variable: 'income.precarious' }, op: '>=', target: 50 }))
      .toBe('Nettoeinkommen Prekär Beschäftigte & Geringverdienende: mindestens 50 € mehr im Monat als bei Regierungsbeginn');
    expect(describeCondition(world, { measure: { kind: 'variable', variable: 'eu.excessiveDeficit' }, op: '<=', target: 0 })).toBe('EU-Defizitverfahren gegen Deutschland: läuft nicht');
    expect(describeCondition(world, { measure: { kind: 'term_completed' }, op: '<=', target: 0 })).toBe('Die Regierung ist bei der Wahl nicht mehr im Amt');
    // No suggestion leaves a unitless model value in its words.
    for (const suggestion of goalSuggestions(world)) {
      for (const condition of suggestion.conditions) expect(withoutNumbers(describeCondition(world, condition))).not.toMatch(/\b0,\d/);
    }
    // Values in words: pressure bands, a course between its poles, an income with its sign, a rule's setting.
    expect(measureWords(world, vocabulary.find(option => option.ref === 'problem.housing')!, 0.62)).toBe(`hoch ${numbers('62 von 100')}`);
    expect([0.2, 0.3, 0.5, 0.6, 0.8].map(pressureWord)).toEqual(['gering', 'mäßig', 'spürbar', 'hoch', 'sehr hoch']);
    const course = vocabulary.find(option => option.ref === 'policy.housing')!;
    expect(withoutNumbers(measureWords(world, course, 0.5))).toBe('in der Mitte');
    expect(withoutNumbers(measureWords(world, course, 0.85))).toBe('klar bei „starker Mieterschutz, öffentlicher Wohnungsbau“');
    expect(measureWords(world, vocabulary.find(option => option.ref === 'income.precarious')!, -12)).toBe('−12 € im Monat');
    expect(withoutNumbers(measureWords(world, vocabulary.find(option => option.ref === 'rent_regulation.strictness')!, 0.5))).toBe('mittel');
    expect(measureWords(world, vocabulary.find(option => option.ref === 'minimum_wage.hourlyEur')!, 12.82)).toBe('12,82 €/h');
  });

  it('suggests each party the goals of its own programme (walks as CDU/CSU, Greens, Linke and AfD, December 23, 2026)', () => {
    const world = governmentState(2).world!;
    const suggested = (party: string) => {
      const as = { ...world, meta: { ...world.meta, player: party as typeof world.meta.player } };
      const suggestions = goalSuggestions(as);
      for (const suggestion of suggestions) expect(validateGoal(as, suggestion)).toEqual([]);
      return suggestions.map(suggestion => suggestion.text);
    };
    // The SPD keeps its first four, then its programme.
    expect(suggested('SPD')).toEqual(['Die SPD wird bei der Wahl 2029 deutlich stärker.', 'Die Koalition hält bis zur Wahl.', 'Wohnen wird wieder bezahlbar.', 'Ein Mindestlohn von 15 Euro.',
      'Geringverdiener spürbar entlasten.', 'Weniger Angst vor Altersarmut.', 'Unsere Verbündeten wachsen: Gewerkschaften.', 'Die Partei steht geschlossen hinter der Führung.', 'Die AfD bleibt unter 20 Prozent.']);
    expect(suggested('CDU').slice(2)).toEqual(['Die Wirtschaft wächst wieder.', 'Die Staatsschulden sinken unter 60 Prozent.', 'Migration ordnen und begrenzen.', 'Deutschland wird sicherer.', 'Unsere Verbündeten wachsen: Wirtschaftsverbände.', 'Die AfD bleibt unter 20 Prozent.']);
    expect(suggested('GRUNE')).toEqual(['Die Grünen werden bei der Wahl 2029 deutlich stärker.', 'Wohnen wird wieder bezahlbar.', 'Integration gelingt besser.', 'Deutschland erreicht sein Klimaziel.', 'Die Gesellschaft rückt wieder zusammen.', 'Unsere Verbündeten wachsen: Deutscher Mieterbund.', 'Die AfD bleibt unter 20 Prozent.']);
    expect(suggested('LINKE').slice(1, 5)).toEqual(['Wohnen wird wieder bezahlbar.', 'Ein Mindestlohn von 15 Euro.', 'Geringverdiener spürbar entlasten.', 'Weniger Angst vor Altersarmut.']);
    // The AfD is not offered to keep itself small; no party outside the government is offered the coalition.
    expect(suggested('AFD')).toEqual(['Die AfD wird bei der Wahl 2029 deutlich stärker.', 'Die Staatsschulden sinken unter 60 Prozent.', 'Migration ordnen und begrenzen.', 'Strom und Heizen werden billiger.', 'Deutschland wird sicherer.', 'Unsere Verbündeten wachsen: Haus & Grund.']);
  });

  it('measures who owns, who is organised and what the country depends on (L10, T6)', () => {
    const world = governmentState(2).world!;
    const vocabulary = goalVocabulary(world);
    const option = (ref: string) => vocabulary.find(entry => entry.ref === ref)!;
    for (const ref of ['housing.homes.private', 'housing.homes.public', 'housing.homes.cooperative', 'housing.bound', 'organisation.members.gewerkschaften', 'geo.suppliers']) expect(option(ref)?.current, ref).toBe(world.variables[ref]);
    expect(formatMeasureValue(option('geo.suppliers'), 0.4)).toBe('40 %');
    expect(describeCondition(world, { measure: { kind: 'variable', variable: 'housing.homes.public' }, op: '>=', target: 3000 })).toBe('Mietwohnungen, Eigentümer Kommunen, Länder und Bund: mindestens 3.000 Tsd. Wohnungen');
    // A goal can also be to keep things as they are.
    expect(validateGoal(world, { text: 'Privat bleibt privat.', summary: 'Private behalten ihre Wohnungen', conditions: [{ measure: { kind: 'variable', variable: 'housing.homes.private' }, op: '>=', target: Math.floor(world.variables['housing.homes.private']) }] })).toEqual([]);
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
