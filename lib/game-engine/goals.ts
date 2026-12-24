/**
 * The player's own goals (data model 2.8): which quantities a goal can be set
 * on, how a translated goal is validated against the world, and how it is
 * evaluated. Pure functions; the store dispatches them and the API route only
 * proposes translations.
 */

import { subjectName, verbFor } from './world/party-names';
import type { GameState } from '../types/game-state';
import type { Goal, GoalCondition, GoalEvaluation, GoalMeasure, World } from '../types/world';
import { HOME_OWNERS, OWNER_LABELS } from './world/housing';
import { actorsOfKind, courseLean, definitionFor, issueIds, partyIds, wingsOf } from './world/model';
import { compatibleBy } from './world/coalition-mood';
import { householdSegments } from './world/distribution';
import { calendarYear } from './world/fiscal';
import { levelWord } from './world/changes';
import { numbers } from '../text/model-numbers';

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

/** The groups with members of their own (L10, T1). */
const organised = (world: World) => actorsOfKind(world, 'interest_group').filter(group => group.organisation);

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
    // The conditions of later majorities (L10, T6): who owns, who is organised, what the country depends on.
    ...HOME_OWNERS.map(owner => variableOption(world, `housing.homes.${owner}`, `Mietwohnungen, Eigentümer ${OWNER_LABELS[owner]}`)),
    variableOption(world, 'housing.bound', 'Mietwohnungen mit bezahlbarer Bindung'),
    ...organised(world).map(group => variableOption(world, `organisation.members.${group.id}`, `Mitglieder ${group.displayName}`)),
    variableOption(world, 'geo.suppliers', 'Kritische Rohstoffe, die nicht aus China kommen müssen'),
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

/** A measure that is either the case or not ("ja/nein", "0/1"). */
export const isYesNo = (unit: string) => unit === 'ja/nein' || unit === '0/1';

export function formatMeasureValue(option: Pick<GoalMeasureOption, 'unit'>, value: number): string {
  if (!Number.isFinite(value)) return '–';
  if (isYesNo(option.unit)) return value >= 0.5 ? 'ja' : 'nein';
  if (option.unit === 'Anteil') return `${Math.round(value * 100).toLocaleString('de-DE')} %`;
  if (option.unit.startsWith('Tsd.')) return `${Math.round(value).toLocaleString('de-DE')} ${option.unit}`;
  const decimals = /0–1$/.test(option.unit) ? 2
    : option.unit.startsWith('%') || option.unit.startsWith('Mrd.') ? 1 : /0–100$/.test(option.unit) ? 0 : 2;
  const number = (Math.round(value * 10 ** decimals) / 10 ** decimals).toLocaleString('de-DE');
  return option.unit === '%' ? `${number} %` : option.unit.startsWith('Index') || option.unit.startsWith('Position') ? number : `${number} ${option.unit}`;
}

/** "Gesetzlicher Mindestlohn", not "Gesetzlicher Mindestlohn: Mindestlohn": the rule's name once when it already says what is set. */
function ruleLabel(institution: string, parameter: string): string {
  return institution.toLowerCase().includes(parameter.toLowerCase()) ? institution : `${institution}: ${parameter}`;
}

// ------------------------------------------------------------------
// Goals in words (owner's ballot, December 3, 2026: model values in words,
// numbers on tap). A scale without a natural unit (problem pressure 0–1, a
// course between two poles, an index 0–100) is said in words or "von 100";
// the model's number stays one tap away (`numbers`, text/model-numbers).
// Percent, euros and years read as they are.
// ------------------------------------------------------------------

/**
 * How heavily a problem weighs, in words. Bands are upper-inclusive, so
 * "höchstens spürbar" is exactly a pressure of at most 0.55; the 2025 start
 * lies between 0.45 (spürbar) and 0.65 (hoch).
 */
export function pressureWord(value: number): string {
  if (value <= 0.25) return 'gering';
  if (value <= 0.4) return 'mäßig';
  if (value <= 0.55) return 'spürbar';
  if (value <= 0.7) return 'hoch';
  return 'sehr hoch';
}

/** Problem pressure and courses on the 0–100 scale the Lagebild uses. */
const points = (value: number) => Math.round(value * 100);
const decimal = (value: number) => (Math.round(value * 100) / 100).toLocaleString('de-DE');

/** Where a government's course on an issue stands between its two poles. */
function courseWords(low: string, high: string, value: number): string {
  if (value >= 0.8) return `klar bei „${high}“`;
  if (value >= 0.6) return `eher bei „${high}“`;
  if (value > 0.4) return 'in der Mitte';
  if (value > 0.2) return `eher bei „${low}“`;
  return `klar bei „${low}“`;
}

/** The value a measure had at the start of the game, where the world keeps it. */
function startValue(world: World, measure: GoalMeasure): number | null {
  if (measure.kind === 'variable') {
    const id = measure.variable;
    if (id.startsWith('problem.') || id.startsWith('policy.')) return world.variables[`reference.${id}`] ?? world.history[id]?.[0] ?? null;
    if (id.startsWith('organisation.members.')) return world.actors[id.slice('organisation.members.'.length)]?.organisation?.members ?? null;
    return world.history[id]?.[0] ?? world.variables[`reference.${id}`] ?? null;
  }
  if (measure.kind === 'parameter') {
    const institution = world.institutions[measure.institution];
    if (!institution) return null;
    return institution.history.find(change => change.parameter === measure.parameter)?.from ?? institution.parameters[measure.parameter] ?? null;
  }
  return null;
}

const isScale = (unit: string) => /\d\s*[–-]\s*\d/.test(unit);

/**
 * A measure's value as players read it: a problem's pressure and a course in
 * words, an index as "x von 100", everything with a unit as it is. Model
 * numbers are wrapped for a tap (`GlossaryText`, `ModelText`).
 */
export function measureWords(world: World, option: Pick<GoalMeasureOption, 'ref' | 'unit'>, value: number): string {
  if (!Number.isFinite(value)) return '–';
  if (option.ref.startsWith('problem.')) return `${pressureWord(value)} ${numbers(`${points(value)} von 100`)}`;
  if (option.ref.startsWith('policy.')) {
    const issue = world.issues[option.ref.slice('policy.'.length)];
    if (issue) return `${courseWords(issue.lowPole, issue.highPole, value)} ${numbers(`${decimal(value)} zwischen 0 und 1`)}`;
  }
  if (option.unit === 'Index 0–100') return `${Math.round(value)} von 100`;
  if (/0–1$/.test(option.unit) && !isYesNo(option.unit)) return `${levelWord(value)} ${numbers(decimal(value))}`;
  if (option.ref.startsWith('income.')) {
    const amount = Math.round(value);
    return `${amount > 0 ? '+' : amount < 0 ? '−' : '±'}${Math.abs(amount).toLocaleString('de-DE')} € im Monat`;
  }
  return formatMeasureValue(option, value);
}

/** How far a target lies from the start, said as a change: "deutlich geringer als zu Beginn". */
function fromStart(move: number | null, scale: number, more: string, less: string): string | null {
  if (move === null) return null;
  const share = Math.abs(move) / (scale || 1);
  if (share < 0.02) return move >= 0 ? `nicht ${less} als zu Beginn` : null;
  if (move < 0) return null;
  return `${share >= 0.3 ? 'viel ' : share >= 0.1 ? 'deutlich ' : ''}${more} als zu Beginn`;
}

/**
 * The name a condition goes by: a problem by its own words, a course by its
 * issue, a household group's income by the group. The unit hints the model
 * needs ("(% des BIP)") stay in the vocabulary; the target says the unit.
 */
function conditionLabel(world: World, option: GoalMeasureOption): string {
  if (option.ref.startsWith('problem.')) return world.issues[option.ref.slice('problem.'.length)]?.problemLabel ?? option.label;
  if (option.ref.startsWith('policy.')) {
    const issue = world.issues[option.ref.slice('policy.'.length)];
    if (issue) return `Regierungskurs ${issue.label}`;
  }
  return option.label.replace(/: Veränderung seit Regierungsbeginn.*$/, '').replace(/\s*\([^()]*\)$/, '');
}

/** "Die Regierung ist bei der Wahl noch im Amt", "EU-Defizitverfahren gegen Deutschland: läuft nicht". */
function yesNoText(option: GoalMeasureOption, condition: GoalCondition): string {
  const wantsYes = condition.op === '>=' && condition.target > 0;
  const wantsNo = condition.op === '<=' && condition.target < 1;
  const match = option.label.match(/^(.*?)\s*\(1 = ([^)]+)\)$/);
  const base = match ? match[1] : option.label;
  if (option.ref === TERM_COMPLETED) return wantsNo ? 'Die Regierung ist bei der Wahl nicht mehr im Amt' : base;
  const word = match?.[2] ?? 'ja';
  if (wantsYes) return word === 'ja' ? base : `${base}: ${word}`;
  if (wantsNo) return word === 'ja' ? `${base}: nein` : `${base}: ${word} nicht`;
  return base;
}

/**
 * What a condition asks for, without the measure's name: "Druck deutlich
 * geringer als zu Beginn" with the numbers on tap, "mindestens 50 von 100",
 * "mindestens 20 %".
 */
export function describeTarget(world: World, condition: GoalCondition): string {
  const option = goalVocabulary(world).find(candidate => candidate.ref === measureRef(condition.measure));
  if (!option) return '';
  if (isYesNo(option.unit)) return condition.op === '<=' && condition.target < 1 ? 'nein' : 'ja';
  const bound = condition.op === '>=' ? 'mindestens' : 'höchstens';
  const start = startValue(world, condition.measure);
  const up = condition.op === '>=';
  if (option.ref.startsWith('income.')) {
    // The measure is the change since the government took office: "50 € mehr", "20 € weniger".
    const amount = Math.round(condition.target);
    if (amount === 0) return `nicht ${up ? 'weniger' : 'mehr'} im Monat als bei Regierungsbeginn`;
    return `${up !== amount < 0 ? 'mindestens' : 'höchstens'} ${Math.abs(amount).toLocaleString('de-DE')} € ${amount > 0 ? 'mehr' : 'weniger'} im Monat als bei Regierungsbeginn`;
  }
  if (option.ref.startsWith('problem.')) {
    const change = fromStart(start === null ? null : up ? condition.target - start : start - condition.target, 1, up ? 'höher' : 'geringer', up ? 'geringer' : 'höher');
    const detail = numbers(`Problemdruck ${bound} ${points(condition.target)} von 100${start !== null ? `, zu Beginn ${points(start)}` : ''}`);
    return `Druck ${change ?? `${bound} ${pressureWord(condition.target)}`} ${detail}`;
  }
  if (option.ref.startsWith('policy.')) {
    const issue = world.issues[option.ref.slice('policy.'.length)];
    if (issue) {
      const pole = up ? issue.highPole : issue.lowPole;
      const move = start === null ? null : up ? condition.target - start : start - condition.target;
      const change = move === null || move < -0.02 ? null : move < 0.02 ? `nicht weiter weg von „${pole}“ als zu Beginn` : `${move >= 0.15 ? 'deutlich ' : ''}näher an „${pole}“ als zu Beginn`;
      const detail = numbers(`${bound} ${decimal(condition.target)} zwischen 0 = ${issue.lowPole} und 1 = ${issue.highPole}${start !== null ? `, zu Beginn ${decimal(start)}` : ''}`);
      return `${change ?? `${bound} ${courseWords(issue.lowPole, issue.highPole, condition.target)}`} ${detail}`;
    }
  }
  if (option.unit === 'Index 0–100') return `${bound} ${Math.round(condition.target)} von 100`;
  if (condition.measure.kind === 'parameter' && isScale(option.unit)) {
    const change = fromStart(start === null ? null : up ? condition.target - start : start - condition.target, option.max - option.min, up ? 'höher' : 'niedriger', up ? 'niedriger' : 'höher');
    if (change) return `${change} ${numbers(`${bound} ${formatMeasureValue(option, condition.target)}${start !== null ? `, zu Beginn ${formatMeasureValue(option, start)}` : ''}`)}`;
  }
  return `${bound} ${formatMeasureValue(option, condition.target)}`;
}

/**
 * "Mietbelastung und Wohnungsmangel: Druck deutlich geringer als zu Beginn"
 * with the numbers on tap; "Umfrage bzw. Wahlergebnis SPD: mindestens 20 %".
 */
export function describeCondition(world: World, condition: GoalCondition): string {
  const option = goalVocabulary(world).find(candidate => candidate.ref === measureRef(condition.measure));
  if (!option) return measureRef(condition.measure);
  if (isYesNo(option.unit)) return yesNoText(option, condition);
  return `${conditionLabel(world, option)}: ${describeTarget(world, condition)}`;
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

/** A goal on an issue: what success would be at the next election for a party that wants to move it this way. */
type IssueGoal = (world: World, has: (ref: string) => GoalMeasureOption | undefined) => GoalDraft | null;

/** A problem's pressure clearly lower than today (the measure every side of an issue can claim as its success). */
const relief = (issue: string, text: string, summary: string): IssueGoal => (_world, has) => {
  const option = has(`problem.${issue}`);
  return option ? { text, summary, conditions: [{ measure: { kind: 'variable', variable: `problem.${issue}` }, op: '<=', target: round2(Math.max(0, option.current - 0.15)) }] } : null;
};

/** A quantity at or past a mark, if the world measures it and the mark lies in its range. */
const mark = (ref: string, op: '>=' | '<=', target: number | ((current: number) => number), text: string, summary: string): IssueGoal => (_world, has) => {
  const option = has(ref);
  if (!option) return null;
  const value = typeof target === 'number' ? target : target(option.current);
  if (value < option.min || value > option.max || (op === '>=' ? option.current >= value : option.current <= value)) return null;
  return { text, summary, conditions: [{ measure: option.measure, op, target: value }] };
};

/**
 * What a party that cares about an issue would set as its goal, by the way it wants to move the government's course
 * (its ideal against `policy.<issue>`): up, down, or either way. In the order the suggestions list them. Issues without
 * a measurable success on one side have none there.
 */
const ISSUE_GOALS: { issue: string; up?: IssueGoal; down?: IssueGoal }[] = [
  { issue: 'housing', up: relief('housing', 'Wohnen wird wieder bezahlbar.', 'Der Druck bei Mietbelastung und Wohnungsmangel sinkt deutlich'),
    down: relief('housing', 'Wohnen wird wieder bezahlbar.', 'Der Druck bei Mietbelastung und Wohnungsmangel sinkt deutlich') },
  { issue: 'labour', up: mark('minimum_wage.hourlyEur', '>=', 15, 'Ein Mindestlohn von 15 Euro.', 'Mindestlohn mindestens 15 €/h'),
    down: mark('macro.unemployment', '<=', 6, 'Weniger Arbeitslose als zum Start.', 'Arbeitslosenquote höchstens 6 %') },
  { issue: 'economy_industry', up: mark('macro.growth', '>=', 1, 'Die Wirtschaft wächst wieder.', 'Wirtschaftswachstum mindestens 1 % im Jahr'),
    down: mark('macro.growth', '>=', 1, 'Die Wirtschaft wächst wieder.', 'Wirtschaftswachstum mindestens 1 % im Jahr') },
  { issue: 'budget_taxes', up: mark('income.precarious', '>=', 50, 'Geringverdiener spürbar entlasten.', 'Prekär Beschäftigte & Geringverdienende: mindestens 50 € mehr netto pro Haushalt und Monat'),
    down: mark('gg.debtRatio', '<=', 60, 'Die Staatsschulden sinken unter 60 Prozent.', 'Schuldenquote des Staates nach Maastricht höchstens 60 % des BIP') },
  { issue: 'migration', up: relief('migration', 'Integration gelingt besser.', 'Der Druck bei Integration und gefühltem Kontrollverlust sinkt deutlich'),
    down: relief('migration', 'Migration ordnen und begrenzen.', 'Der Druck bei Integration und gefühltem Kontrollverlust sinkt deutlich') },
  { issue: 'pensions_social', up: relief('pensions_social', 'Weniger Angst vor Altersarmut.', 'Der Druck bei Altersarmut und sozialem Abstieg sinkt deutlich'),
    down: mark('social.contributionRate', '<=', current => Math.floor(current * 10) / 10, 'Die Sozialabgaben steigen nicht weiter.', 'Sozialversicherungsbeiträge nicht höher als heute') },
  { issue: 'climate_energy', up: mark('emissions.gap', '<=', 0, 'Deutschland erreicht sein Klimaziel.', 'Keine Lücke mehr zum nächsten Klimaziel'),
    down: mark('energy_relief.bnPerYear', '>=', 10, 'Strom und Heizen werden billiger.', 'Energiepreisentlastung mindestens 10 Mrd. € im Jahr') },
  { issue: 'security_defence', up: relief('security_defence', 'Deutschland wird sicherer.', 'Der Druck beim Bedrohungsgefühl nach innen und außen sinkt deutlich') },
  { issue: 'care_health', up: relief('care_health', 'Die Pflege wird besser.', 'Der Druck bei Pflegenotstand und Versorgungslücken sinkt deutlich') },
  { issue: 'education', up: relief('education', 'Gute Schulen, gleiche Chancen.', 'Der Druck bei Lehrkräftemangel und ungleichen Chancen sinkt deutlich') },
  { issue: 'infrastructure', up: relief('infrastructure', 'Brücken, Schienen und Netze werden saniert.', 'Der Druck bei maroder Infrastruktur sinkt deutlich') },
  { issue: 'democracy_society', up: relief('democracy_society', 'Die Gesellschaft rückt wieder zusammen.', 'Der Druck bei Polarisierung und Vertrauensverlust sinkt deutlich') },
];

/** How many of the party's issues the suggestions take up. */
const ISSUE_SUGGESTIONS = 4;

/**
 * Ready-made goals for players without a model connection (and as inspiration): the party's own strength, the term,
 * the members, and the issues it cares about most (its salience), each as a success in the direction it wants to move
 * the government's course. Walk of all five parties, December 23, 2026: every party was offered the SPD's goals, the
 * Union a minimum wage of 15 euros and the AfD a goal of staying under 20 %.
 */
export function goalSuggestions(world: World): GoalDraft[] {
  const player = world.meta.player;
  const vocabulary = new Map(goalVocabulary(world).map(option => [option.ref, option]));
  const has = (ref: string) => vocabulary.get(ref);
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
  // The party's own issues: the most salient ones with a goal in the direction it wants, listed in the catalogue's order.
  const preferences = world.actors[player]?.preferences;
  const chosen = ISSUE_GOALS
    .map((entry, order) => {
      const direction = courseLean(world, player, entry.issue);
      const draft = direction ? entry[direction]?.(world, has) ?? null : null;
      return { draft, order, salience: preferences?.salience[entry.issue] ?? 0 };
    })
    .filter((entry): entry is { draft: GoalDraft; order: number; salience: number } => !!entry.draft && entry.salience > 0)
    .sort((a, b) => b.salience - a.salience || a.order - b.order)
    .slice(0, ISSUE_SUGGESTIONS)
    .sort((a, b) => a.order - b.order);
  for (const { draft } of chosen) if (!drafts.some(entry => entry.text === draft.text)) drafts.push(draft);
  // Ground for later majorities (L10, T6): the organised group closest to the party grows, whichever that is.
  const ally = organised(world)
    .map(group => ({ group, tie: group.affinity?.[player as keyof NonNullable<typeof group.affinity>] ?? 0 }))
    .sort((a, b) => b.tie - a.tie || a.group.id.localeCompare(b.group.id))[0];
  const strength = ally && ally.tie > 0 ? has(`organisation.members.${ally.group.id}`) : undefined;
  if (strength) {
    const goal = Math.ceil(strength.current * 1.03 / 10) * 10;
    drafts.push({
      text: `Unsere Verbündeten wachsen: ${ally.group.displayName}.`, summary: `${ally.group.displayName}: mindestens ${formatMeasureValue(strength, goal)} Mitglieder`,
      conditions: [{ measure: strength.measure, op: '>=', target: goal }],
    });
  }
  if (has(`members.${player}`)) drafts.push({
    text: 'Die Partei steht geschlossen hinter der Führung.', summary: 'Zustimmung der Parteibasis mindestens 50 von 100',
    conditions: [{ measure: { kind: 'variable', variable: `members.${player}` }, op: '>=', target: 50 }],
  });
  // Keeping the AfD small is a goal of the parties that will not govern with it, never of the AfD itself.
  if (has('poll.AFD') && player !== 'AFD' && !compatibleBy(world.actors)(player, 'AFD')) drafts.push({
    text: 'Die AfD bleibt unter 20 Prozent.', summary: 'AfD bei der Wahl höchstens 20 %',
    conditions: [{ measure: { kind: 'variable', variable: 'poll.AFD' }, op: '<=', target: 20 }],
  });
  return drafts;
}

/** Goals for saves from before player-defined goals: the former fixed win condition. */
export function legacyGoals(world: World): GoalDraft[] {
  const player = world.meta.player;
  return [{
    text: 'Wahlziel der früheren Spielversion', summary: 'SPD mindestens 22 %, Koalitionsstabilität mindestens 35 von 100, Zustimmung der Mitglieder mindestens 40 von 100',
    conditions: [
      { measure: { kind: 'variable', variable: `poll.${player}` }, op: '>=', target: 22 },
      { measure: { kind: 'variable', variable: 'coalition.stability' }, op: '>=', target: 35 },
      { measure: { kind: 'variable', variable: `members.${player}` }, op: '>=', target: 40 },
    ],
  }];
}
