/**
 * The player's own goals (data model 2.8): which quantities a goal can be set
 * on, how a translated goal is validated against the world, and how it is
 * evaluated. Pure functions; the store dispatches them and the API route only
 * proposes translations.
 */

import { subjectName, verbFor } from './world/party-names';
import type { GameState } from '../types/game-state';
import type { Goal, GoalCondition, GoalEvaluation, GoalMeasure, World } from '../types/world';
import { definitionFor, issueIds, partyIds, wingsOf } from './world/model';
import { householdSegments } from './world/distribution';
import { calendarYear } from './world/fiscal';

/** One quantity a goal can be set on, with its current value. */
export interface GoalMeasureOption {
  /** Stable reference used in model output: a variable id, `institution.parameter`, or `term_completed`. */
  ref: string;
  measure: GoalMeasure;
  label: string;
  unit: string;
  min: number;
  max: number;
  current: number;
}

/** A goal before it is stored (as proposed by the model or a suggestion). */
export type GoalDraft = Pick<Goal, 'text' | 'summary' | 'conditions'> & Partial<Pick<Goal, 'interpretation'>>;

export type { GoalEvaluation };

export const TERM_COMPLETED = 'term_completed';

export function measureRef(measure: GoalMeasure): string {
  if (measure.kind === 'variable') return measure.variable;
  if (measure.kind === 'parameter') return `${measure.institution}.${measure.parameter}`;
  return TERM_COMPLETED;
}

function variableOption(world: World, id: string, label: string): GoalMeasureOption | null {
  const definition = definitionFor(world, id);
  const current = world.variables[id];
  if (!definition || current === undefined) return null;
  return { ref: id, measure: { kind: 'variable', variable: id }, label, unit: definition.unit, min: definition.min, max: definition.max, current };
}

/** Everything a goal can be measured with in this world, labelled for players and for the model. */
export function goalVocabulary(world: World): GoalMeasureOption[] {
  const player = world.meta.player;
  const partner = world.meta.partner;
  const name = (id: string) => world.actors[id]?.displayName ?? id;
  const options: (GoalMeasureOption | null)[] = [
    ...partyIds(world).map(party => variableOption(world, `poll.${party}`, `Umfrage bzw. Wahlergebnis ${name(party)}`)),
    variableOption(world, 'gov.approval', 'Zustimmung zur Regierung'),
    variableOption(world, `members.${player}`, `Parteibasis ${name(player)}`),
    ...wingsOf(world, player).map(wing => variableOption(world, `wing.${wing.id}`, `Zufriedenheit: ${wing.displayName}`)),
    variableOption(world, 'coalition.stability', 'Koalitionsstabilität'),
    partner ? variableOption(world, `satisfaction.${partner}`, `Zufriedenheit der ${name(partner)}`) : null,
    variableOption(world, 'macro.growth', 'Wirtschaftswachstum (real, % pro Jahr)'),
    variableOption(world, 'macro.unemployment', 'Arbeitslosenquote'),
    variableOption(world, 'macro.inflation', 'Inflationsrate'),
    variableOption(world, 'debt.ratio', 'Schuldenquote des Bundes (% des BIP)'),
    variableOption(world, 'budget.borrowing', 'Neuverschuldung des Bundes (Mrd. € pro Jahr)'),
    variableOption(world, 'line.interest', 'Zinsausgaben des Bundes (Mrd. € pro Jahr)'),
    variableOption(world, 'line.investment', 'Investitionen im Bundeshaushalt (Mrd. € pro Jahr)'),
    variableOption(world, 'gg.deficitPct', 'Defizit des Staates nach EU-Regeln (% des BIP)'),
    variableOption(world, 'gg.debtRatio', 'Schuldenquote des Staates nach Maastricht (% des BIP)'),
    variableOption(world, 'eu.excessiveDeficit', 'EU-Defizitverfahren gegen Deutschland (1 = läuft)'),
    variableOption(world, 'pension.rate', 'Beitragssatz der Rentenversicherung (%)'),
    variableOption(world, 'health.rate', 'Beitragssatz der Krankenversicherung mit Zusatzbeitrag (%)'),
    variableOption(world, 'care.rate', 'Beitragssatz der Pflegeversicherung (%)'),
    variableOption(world, 'care.loans', 'Darlehen des Bundes an die Pflegeversicherung (Mrd. €)'),
    variableOption(world, 'social.contributionRate', 'Sozialversicherungsbeiträge zusammen (% des Bruttolohns)'),
    variableOption(world, 'emissions.total', 'Treibhausgasemissionen (Mio. t CO₂-Äquivalente im Jahr)'),
    variableOption(world, 'emissions.reductionPct', 'Minderung der Treibhausgase gegenüber 1990 (%)'),
    variableOption(world, 'emissions.gap', 'Lücke zum nächsten Klimaziel (Mio. t; 0 oder weniger = erreichbar)'),
    ...(world.emissions?.sectors ?? []).map(sector => variableOption(world, `emissions.${sector.id}`, `Treibhausgase: ${sector.label} (Mio. t im Jahr)`)),
    ...householdSegments(world).map(segment => variableOption(world, `income.${segment.id}`, `Nettoeinkommen ${segment.displayName}: Veränderung seit Regierungsbeginn (€ pro Haushalt und Monat)`)),
    ...issueIds(world).map(issue => variableOption(world, `problem.${issue}`, `Problemdruck: ${world.issues[issue].problemLabel}`)),
    ...issueIds(world).map(issue => {
      const definition = world.issues[issue];
      return variableOption(world, `policy.${issue}`, `Regierungskurs ${definition.label} (0 = ${definition.lowPole}, 1 = ${definition.highPole})`);
    }),
  ];
  for (const institution of Object.values(world.institutions)) {
    for (const [parameter, definition] of Object.entries(institution.parameterDefinitions)) {
      options.push({
        ref: `${institution.id}.${parameter}`, measure: { kind: 'parameter', institution: institution.id, parameter },
        label: ruleLabel(institution.label, definition.label), unit: definition.unit, min: definition.min, max: definition.max,
        current: institution.parameters[parameter],
      });
    }
  }
  options.push({ ref: TERM_COMPLETED, measure: { kind: 'term_completed' }, label: 'Die Regierung ist bei der Wahl noch im Amt (1 = ja)', unit: 'ja/nein', min: 0, max: 1, current: 1 });
  return options.filter((option): option is GoalMeasureOption => option !== null);
}

/** Current value of a measure; at the end of the term, its final value. */
export function measureValue(state: GameState, measure: GoalMeasure): number | null {
  const world = state.world;
  if (measure.kind === 'term_completed') {
    // The coalition held until a regular election: not broken, and not voted early (several terms).
    const result = state.campaign.result;
    const early = !!world?.meta.formationPending && !!world.meta.elections?.at(-1)?.early;
    if (result) return result.reason === 'election' && !early && !world?.meta.coalitionEndedBy ? 1 : 0;
    return world?.meta.coalitionEndedBy || early ? 0 : 1;
  }
  if (!world) return null;
  if (measure.kind === 'variable') return world.variables[measure.variable] ?? null;
  return world.institutions[measure.institution]?.parameters[measure.parameter] ?? null;
}

export function conditionMet(condition: GoalCondition, value: number | null): boolean {
  if (value === null) return false;
  return condition.op === '>=' ? value >= condition.target - 1e-9 : value <= condition.target + 1e-9;
}

export function evaluateGoal(state: GameState, goal: Goal): GoalEvaluation {
  const conditions = goal.conditions.map(condition => {
    const value = measureValue(state, condition.measure);
    return { value: value ?? NaN, met: conditionMet(condition, value) };
  });
  return { goalId: goal.id, met: conditions.every(condition => condition.met), conditions };
}

export function formatMeasureValue(option: Pick<GoalMeasureOption, 'unit'>, value: number): string {
  if (!Number.isFinite(value)) return '–';
  if (option.unit === 'ja/nein') return value >= 0.5 ? 'ja' : 'nein';
  const decimals = /0–1$/.test(option.unit) || option.unit === 'Anteil' ? 2
    : option.unit.startsWith('%') || option.unit.startsWith('Mrd.') ? 1 : /0–100$/.test(option.unit) ? 0 : 2;
  const number = (Math.round(value * 10 ** decimals) / 10 ** decimals).toLocaleString('de-DE');
  return option.unit === '%' ? `${number} %` : option.unit.startsWith('Index') || option.unit.startsWith('Position') ? number : `${number} ${option.unit}`;
}

/** "Umfrage SPD: mindestens 20 %" */
/** "Gesetzlicher Mindestlohn", not "Gesetzlicher Mindestlohn: Mindestlohn": the rule's name once when it already says what is set. */
function ruleLabel(institution: string, parameter: string): string {
  return institution.toLowerCase().includes(parameter.toLowerCase()) ? institution : `${institution}: ${parameter}`;
}

export function describeCondition(world: World, condition: GoalCondition): string {
  const option = goalVocabulary(world).find(candidate => candidate.ref === measureRef(condition.measure));
  if (!option) return measureRef(condition.measure);
  if (option.unit === 'ja/nein') return option.label.replace(' (1 = ja)', '');
  return `${option.label}: ${condition.op === '>=' ? 'mindestens' : 'höchstens'} ${formatMeasureValue(option, condition.target)}`;
}

/** Checks a translated goal against the world; returns problems in plain language (empty = valid). */
export function validateGoal(world: World, draft: GoalDraft): string[] {
  const problems: string[] = [];
  if (!draft.text.trim()) problems.push('Das Ziel hat keinen Text.');
  if (!draft.conditions.length) problems.push('Das Ziel hat keine prüfbare Bedingung.');
  const vocabulary = new Map(goalVocabulary(world).map(option => [option.ref, option]));
  for (const condition of draft.conditions) {
    const option = vocabulary.get(measureRef(condition.measure));
    if (!option) { problems.push(`Unbekannte Messgröße: ${measureRef(condition.measure)}`); continue; }
    if (condition.op !== '>=' && condition.op !== '<=') problems.push(`Unbekannter Vergleich bei ${option.label}`);
    if (!Number.isFinite(condition.target) || condition.target < option.min || condition.target > option.max) {
      problems.push(`Zielwert für ${option.label} liegt außerhalb von ${option.min}–${option.max}.`);
    }
  }
  return problems;
}

/** Stores the player's goals in the world. Invalid goals are rejected as a whole. */
export function setGoals(world: World, drafts: (GoalDraft & Partial<Pick<Goal, 'source'>>)[], round: number): World {
  const problems = drafts.flatMap(draft => validateGoal(world, draft));
  if (problems.length) throw new Error(`Invalid goals: ${problems.join(' ')}`);
  const goals: Goal[] = drafts.map((draft, index) => ({
    id: `goal-${round}-${index + 1}`, text: draft.text.trim(), summary: draft.summary.trim() || draft.text.trim(),
    conditions: draft.conditions.map(condition => ({ ...condition, measure: { ...condition.measure } })),
    deadline: 'term_end', source: draft.source ?? (draft.interpretation ? 'model' : 'suggestion'), createdRound: round,
    ...(draft.interpretation ? { interpretation: { ...draft.interpretation } } : {}),
  }));
  return { ...world, goals };
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Ready-made goals for players without a model connection (and as inspiration). */
export function goalSuggestions(world: World): GoalDraft[] {
  const player = world.meta.player;
  const vocabulary = new Map(goalVocabulary(world).map(option => [option.ref, option]));
  const has = (ref: string) => vocabulary.has(ref);
  const drafts: GoalDraft[] = [];
  // The next election (several terms): its year, and a share worth reaching from where the party stands.
  const year = calendarYear(world, world.meta.electionRound ?? 56);
  const poll = vocabulary.get(`poll.${player}`)?.current ?? 0;
  // "Clearly stronger": three points or a fifth more, whichever is larger (the SPD's 16 % in 2025: 20 %).
  const target = Math.ceil(poll + Math.max(3, 0.2 * poll));
  const own = world.actors[player]?.displayName ?? player;
  if (has(`poll.${player}`)) drafts.push({
    text: `${subjectName(own)} ${verbFor(own, 'wird', 'werden')} bei der Wahl ${year} deutlich stärker.`, summary: `${own} bei der Wahl mindestens ${target} %`,
    conditions: [{ measure: { kind: 'variable', variable: `poll.${player}` }, op: '>=', target }],
  });
  if (world.meta.governingParties.includes(player)) drafts.push({
    text: 'Die Koalition hält bis zur Wahl.', summary: 'Die Regierung ist bei der Wahl noch im Amt',
    conditions: [{ measure: { kind: 'term_completed' }, op: '>=', target: 1 }],
  });
  if (has('problem.housing')) drafts.push({
    text: 'Wohnen wird wieder bezahlbar.', summary: 'Problemdruck bei Mieten und Wohnungsmangel sinkt deutlich',
    conditions: [{ measure: { kind: 'variable', variable: 'problem.housing' }, op: '<=', target: round2(Math.max(0, vocabulary.get('problem.housing')!.current - 0.15)) }],
  });
  if (has('minimum_wage.hourlyEur')) drafts.push({
    text: 'Ein Mindestlohn von 15 Euro.', summary: 'Mindestlohn mindestens 15 €/h',
    conditions: [{ measure: { kind: 'parameter', institution: 'minimum_wage', parameter: 'hourlyEur' }, op: '>=', target: 15 }],
  });
  if (has(`members.${player}`)) drafts.push({
    text: 'Die Partei steht geschlossen hinter der Führung.', summary: 'Parteibasis mindestens 50',
    conditions: [{ measure: { kind: 'variable', variable: `members.${player}` }, op: '>=', target: 50 }],
  });
  if (has('macro.unemployment')) drafts.push({
    text: 'Weniger Arbeitslose als zum Start.', summary: 'Arbeitslosenquote höchstens 6 %',
    conditions: [{ measure: { kind: 'variable', variable: 'macro.unemployment' }, op: '<=', target: 6 }],
  });
  if (has('income.precarious')) drafts.push({
    text: 'Geringverdiener spürbar entlasten.', summary: 'Prekär Beschäftigte & Geringverdienende: mindestens 50 € mehr netto pro Haushalt und Monat',
    conditions: [{ measure: { kind: 'variable', variable: 'income.precarious' }, op: '>=', target: 50 }],
  });
  if (has('poll.AFD')) drafts.push({
    text: 'Die AfD bleibt unter 20 Prozent.', summary: 'AfD bei der Wahl höchstens 20 %',
    conditions: [{ measure: { kind: 'variable', variable: 'poll.AFD' }, op: '<=', target: 20 }],
  });
  return drafts;
}

/** Goals for saves from before player-defined goals: the former fixed win condition. */
export function legacyGoals(world: World): GoalDraft[] {
  const player = world.meta.player;
  return [{
    text: 'Wahlziel der früheren Spielversion', summary: 'SPD mindestens 22 %, Koalitionsstabilität mindestens 35, Mitgliederzustimmung mindestens 40',
    conditions: [
      { measure: { kind: 'variable', variable: `poll.${player}` }, op: '>=', target: 22 },
      { measure: { kind: 'variable', variable: 'coalition.stability' }, op: '>=', target: 35 },
      { measure: { kind: 'variable', variable: `members.${player}` }, op: '>=', target: 40 },
    ],
  }];
}
