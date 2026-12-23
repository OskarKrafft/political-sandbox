/**
 * The rule smith's contract (vision Section 5, job 3; M4, first slice, data
 * level; owner, October 15: "Ja, mit Ideen-Modus").
 *
 * When the world cannot represent an idea, the Game Master drafts the missing
 * rule in the world's own grammar: parameters with a range and today's value,
 * the legal level and the procedure that changes it, and declarative effects —
 * how far the rule moves government policy on an issue (actors judge that
 * against their own ideals), what it does to the problem behind an issue, what
 * it costs or raises in the federal budget and what it does to household
 * incomes by channel (interest groups campaign on those). Never an effect on
 * polls, approval or any other derived number (vision 11.2).
 *
 * The answer is validated here against a catalog the client sends (issues,
 * channels, budget lines, assumptions, procedures) and held to the scale of the
 * scenario's own rules; the engine checks it again against the world before
 * the rule is added (`lib/game-engine/world/extensions.ts`).
 */

import { z } from 'zod';
import type { AssumptionOption, GeneratedMechanic, GrownBody, GrownIssue, LegalLevel, MechanicPort, ParticipationRight, RuleDraft } from '@/lib/types/world';
import { FormulaError, formulaNames, parseFormula } from '@/lib/game-engine/world/formula';
import { nameProblem, type NameScope } from '@/lib/game-engine/world/generated';

const text = (max: number) => z.string().max(max);

// ------------------------------------------------------------------
// What the model may refer to
// ------------------------------------------------------------------

export const ruleCatalogSchema = z.object({
  issues: z.array(z.object({ ref: text(120), label: text(160), low: text(240), high: text(240), problem: text(240), cluster: text(80).optional(), ministry: text(80).optional() })).max(40),
  channels: z.array(z.object({ ref: text(120), label: text(200) })).max(30),
  lines: z.array(z.object({ ref: text(120), label: text(160) })).max(30),
  assumptions: z.array(z.object({ ref: text(160), question: text(400) })).max(60),
  procedures: z.array(z.object({ ref: text(120), label: text(200), basis: text(300) })).max(12),
  /** The rules the world has, so that the draft does not duplicate one. */
  rules: z.array(z.object({ ref: text(160), label: text(300) })).max(200),
  /** A few of the scenario's rules in compact form: the scale to stay within. */
  examples: z.array(text(900)).max(8),
  /** For a new policy dimension: the parties whose positions it needs, the policy clusters and the ministries of the world. */
  // Salience weights are not normalised (a party's highest is often above 1).
  parties: z.array(z.object({ ref: text(60), label: text(120), salience: z.number().min(0).max(100), ideals: z.record(z.string(), z.number().min(0).max(1)).optional() })).max(20).default([]),
  clusters: z.array(z.object({ ref: text(80), label: text(120) })).max(12).default([]),
  ministries: z.array(z.object({ ref: text(80), label: text(120) })).max(30).default([]),
  /** The sectors of the emissions inventory (October 28). */
  sectors: z.array(z.object({ ref: text(80), label: text(120) })).max(12).default([]),
  /** The groups with members (L10, T5): who a right to take part can help to organise, how many they could reach (thousands), and the assumption such a right of theirs rests on already. */
  groups: z.array(z.object({ ref: text(80), label: text(120), eligible: z.number().min(0), unit: text(40), assumption: text(120).optional() })).max(20).default([]),
});
export type RuleCatalog = z.infer<typeof ruleCatalogSchema>;

export const gmExtendRequestSchema = z.object({
  task: z.literal('extend'),
  /** The idea in the player's words. */
  text: z.string().trim().min(3).max(1_500),
  /** What the reading said the world lacks. */
  gap: text(600).optional(),
  catalog: ruleCatalogSchema,
  model: z.string().optional(),
});
export type GmExtendRequest = z.infer<typeof gmExtendRequestSchema>;

// ------------------------------------------------------------------
// The bounds: the scale of the scenario's own rules
// ------------------------------------------------------------------

/**
 * The largest effect a generated rule may have over its whole range — about
 * the scale of the scenario's strongest rules (the minimum wage from 8 to 20 €
 * moves labour policy by 0.48; public housing at 20 bn € relieves the housing
 * problem by 0.024 a month). Larger answers are scaled down, with a note.
 */
export const RULE_LIMITS = {
  parameters: 3,
  effectsPerKind: 4,
  routes: 3,
  /** Shift of the government's position on an issue (0–1 scale). */
  position: 0.5,
  /** Monthly change of an issue's problem stock (0–1 scale). */
  problem: 0.025,
  /** Annual federal spending, € bn. */
  costBn: 60,
  /** Annual tax revenue, € bn. */
  revenueBn: 40,
  /** Annual income per average household, €. */
  incidenceEur: 3_000,
  /** A sector's emissions at full effect, as a share (the CO₂ price over its range: about 0.27; the coal exit about 0.38). */
  emissionsShare: 0.4,
  lagMonths: 48,
  /** A new body: its size, the months of its stage and the longest suspensive veto. */
  bodySize: [20, 1_000] as const,
  bodyMonths: 3,
  vetoMonths: 24,
  /** A new dimension's problem trend per month, at most the scenario's fastest (housing, 0.004). */
  issueTrend: 0.004,
  /** Options of a new assumption, and the largest factor one may put on the effects that name it. */
  assumptionOptions: 4,
  assumptionFactor: 2,
} as const;

/** How a draft names the policy dimension it opens ("issue": "new"). */
const NEW_ISSUE = /^(issue:)?(new|neu|neues thema|own|eigenes)$/i;
/** How an effect names the assumption its own draft brings ("assumption": "new"). */
const NEW_ASSUMPTION = /^(assumption:)?(new|neu|neue annahme|own|eigene)$/i;

const LEGAL_LEVELS: LegalLevel[] = ['party_statute', 'agreement', 'regulation', 'statute', 'constitution', 'eu_secondary_law', 'eu_treaty', 'convention'];

/** The id a drafted rule gets in the world: `gen_` and a readable slug of its name. */
export function ruleId(label: string): string {
  const slug = label.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40).replace(/_+$/, '');
  return `gen_${slug || 'regel'}`;
}

// ------------------------------------------------------------------
// The model's answer and its validation
// ------------------------------------------------------------------

/**
 * The model's answer as the rule smith reads it. Read leniently (owner's
 * first live run, October 15: a valid draft was lost as "nicht lesbar"):
 * numbers may come as strings, absent fields as null, texts too long are cut,
 * a draft wrapped in another object is unwrapped, and an effect that does not
 * fit is dropped on its own instead of failing the whole answer.
 */
/** A party's position on a new dimension as the model gives it. */
type PartyPosition = { party: string; ideal: number; salience?: number; reason: string };

export interface RuleAnswer {
  possible: boolean;
  reason: string;
  label: string;
  description: string;
  legalLevel: string;
  procedure: string;
  basis: string;
  issue: string;
  lag: number;
  parameters: { key: string; label: string; unit: string; min: number; max: number; reference: number }[];
  positions: { issue: string; parameter: string; perUnit: number }[];
  problems: { issue: string; parameter: string; perUnit: number; assumption?: string }[];
  costs: { parameter: string; bnPerUnit: number; line?: string; channel?: string }[];
  revenues: { parameter: string; bnPerUnit: number; level: 'federal' | 'laender'; channel?: string; assumption?: string }[];
  incidence: { parameter: string; channel: string; eurPerUnit: number; assumption?: string }[];
  emissions: { sector: string; parameter: string; perUnit: number; assumption?: string }[];
  routes: { label: string; values: Record<string, number> }[];
  uncertainty: string;
  /** A contested relationship the world does not have yet; effects name it with "new". */
  assumption?: { question: string; defaultOption?: string; options: { label: string; value: number; rationale: string; sources: string[] }[] };
  /** How much each party would support the idea as drafted (0–1), the model's estimate: the world checks the rule's issue against it. */
  support: { party: string; value: number }[];
  /** A mechanic in formulas, for what the rule does that linear effects cannot express. */
  mechanic?: {
    label: string; description: string;
    variables: { name: string; label: string; unit: string; min: number; max: number; start?: number }[];
    updates: { variable: string; formula: string }[];
    outputs: { port: string; issue: string; formula: string }[];
    checks: { port: string; issue: string; direction: string }[];
    sources: string[];
  };
  /** A body the rule creates, with a say in the procedures it names. */
  newBody?: { label: string; description: string; members: string; size?: number; procedures: string[]; rule: string; months?: number; activeParameter: string; delayParameter: string };
  /** A say the rule gives people, which makes it easier (or harder) for a group to organise them. */
  participation?: { parameter: string; group: string; against: string[]; people?: number; body: string; place: string; assumption?: string };
  /** A policy dimension the world does not have yet; the rule and its effects name it with "new". */
  newIssue?: {
    label: string; lowPole: string; highPole: string; problemLabel: string; cluster: string; ministry: string;
    course?: number; problem?: number; trend?: number;
    related: { issue: string; weight: number }[];
    parties: PartyPosition[];
  };
  approximation?: string;
  sources: string[];
}

const absent = (value: unknown) => (value === null ? undefined : value);
const num = z.preprocess(value => (typeof value === 'string' ? Number(value.replace(/[\s%€]/g, '').replace(',', '.')) : value), z.number().finite());
/**
 * A text the model wrote: numbers as text, an object by its obvious field
 * ({"type": "suspensive"} → "suspensive"; live eval, October 26: a reader that
 * expected text threw on one), anything else as absent.
 */
const asText = (value: unknown): unknown => {
  if (typeof value === 'number') return String(value);
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    const field = ['type', 'kind', 'value', 'label', 'name', 'id', 'text'].map(key => record[key]).find(entry => typeof entry === 'string' || typeof entry === 'number');
    return field === undefined ? undefined : String(field);
  }
  return typeof value === 'string' ? value : undefined;
};
const words = (max: number) => z.preprocess(asText, z.string().optional()).transform(value => (value ?? '').trim().slice(0, max));
const maybe = (max: number) => z.preprocess(asText, z.string().optional()).transform(value => value?.trim().slice(0, max) || undefined);

const itemSchemas = {
  parameters: z.object({ key: words(40), label: words(120), unit: words(40), min: num, max: num, reference: z.preprocess(absent, num.optional()) }),
  positions: z.object({ issue: words(160), parameter: words(120), perUnit: num }),
  problems: z.object({ issue: words(160), parameter: words(120), perUnit: num, assumption: maybe(160) }),
  costs: z.object({ parameter: words(120), bnPerUnit: num, line: maybe(120), channel: maybe(120) }),
  revenues: z.object({
    parameter: words(120), bnPerUnit: num, channel: maybe(120), assumption: maybe(160),
    level: z.preprocess(value => (typeof value === 'string' && /l(ä|ae|a)nder|land/i.test(value) ? 'laender' : 'federal'), z.enum(['federal', 'laender'])),
  }),
  incidence: z.object({ parameter: words(120), channel: words(120), eurPerUnit: num, assumption: maybe(160) }),
  emissions: z.object({ sector: words(80), parameter: words(120), perUnit: num, assumption: maybe(160) }),
  related: z.object({ issue: words(160), weight: num }),
  support: z.object({ party: words(60), value: num }),
  mechanicVariable: z.object({ name: words(40), label: words(80), unit: words(40), min: num, max: num, start: z.preprocess(absent, num.optional()) }),
  mechanicUpdate: z.object({ variable: words(40), formula: words(600) }),
  mechanicOutput: z.object({ port: words(20), issue: words(160), formula: words(600) }),
  mechanicCheck: z.object({ port: words(20), issue: words(160), direction: words(20) }),
  partyPositions: z.object({ party: words(60), ideal: num, salience: z.preprocess(absent, num.optional()), reason: words(240) }),
  options: z.object({
    label: words(60), value: num, rationale: words(400),
    sources: z.preprocess(value => (Array.isArray(value) ? value.filter(entry => typeof entry === 'string') : typeof value === 'string' ? [value] : []), z.array(z.string())),
  }),
  routes: z.object({
    label: words(60),
    // An object of values, or a list of { parameter | key, value }.
    values: z.preprocess(value => (Array.isArray(value)
      ? Object.fromEntries(value.flatMap(entry => (entry && typeof entry === 'object' ? [[String((entry as Record<string, unknown>).parameter ?? (entry as Record<string, unknown>).key ?? ''), (entry as Record<string, unknown>).value]] : [])))
      : value), z.record(z.string(), z.unknown())),
  }),
};

/** Items of a list that fit their schema; the others are dropped one by one. */
function items<T extends z.ZodTypeAny>(list: unknown, schema: T, max: number): z.infer<T>[] {
  if (!Array.isArray(list)) return [];
  return list.flatMap(entry => { const parsed = schema.safeParse(entry); return parsed.success ? [parsed.data] : []; }).slice(0, max);
}

/** Reads the model's JSON into an answer; null when it is no object at all. */
export function readRuleAnswer(raw: unknown): RuleAnswer | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  let source = raw as Record<string, unknown>;
  // A draft wrapped in another object ({"rule": {...}}) is unwrapped.
  if (!('label' in source) && !('possible' in source)) {
    const inner = Object.values(source).find(value => value && typeof value === 'object' && !Array.isArray(value) && ('label' in (value as object) || 'parameters' in (value as object)));
    if (inner) source = inner as Record<string, unknown>;
  }
  const text = (key: string, max: number) => words(max).parse(source[key]);
  const lag = num.safeParse(source.lag);
  return {
    possible: source.possible !== false && source.possible !== 'false',
    reason: text('reason', 800), label: text('label', 120), description: text('description', 600),
    legalLevel: text('legalLevel', 40) || 'statute', procedure: text('procedure', 120), basis: text('basis', 400), issue: text('issue', 160),
    lag: lag.success ? lag.data : 6,
    parameters: items(source.parameters, itemSchemas.parameters, 6).map(entry => ({ ...entry, reference: entry.reference ?? Math.min(entry.min, entry.max) })),
    positions: items(source.positions, itemSchemas.positions, 10),
    problems: items(source.problems, itemSchemas.problems, 10),
    costs: items(source.costs, itemSchemas.costs, 10),
    revenues: items(source.revenues, itemSchemas.revenues, 10),
    incidence: items(source.incidence, itemSchemas.incidence, 10),
    emissions: items(source.emissions, itemSchemas.emissions, 10),
    routes: items(source.routes, itemSchemas.routes, 6).map(route => ({
      label: route.label,
      values: Object.fromEntries(Object.entries(route.values).flatMap(([key, value]) => { const parsed = num.safeParse(value); return parsed.success ? [[key, parsed.data]] : []; })),
    })),
    uncertainty: text('uncertainty', 900),
    ...readAssumption(source.assumption),
    support: items(Array.isArray(source.support) ? source.support
      : source.support && typeof source.support === 'object' ? Object.entries(source.support as Record<string, unknown>).map(([party, value]) => ({ party, value })) : [], itemSchemas.support, 20),
    ...readIssue(source.newIssue),
    ...readBody(source.newBody),
    ...readMechanic(source.mechanic),
    ...readParticipation(source.participation),
    ...(maybe(600).parse(source.approximation) ? { approximation: maybe(600).parse(source.approximation) } : {}),
    sources: (Array.isArray(source.sources) ? source.sources : []).flatMap(entry => (typeof entry === 'string' && entry.trim() ? [entry.trim().slice(0, 240)] : [])).slice(0, 8),
  };
}

/** A new assumption as the model wrote it: a question and options; nothing when either is missing. */
function readAssumption(raw: unknown): Pick<RuleAnswer, 'assumption'> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const source = raw as Record<string, unknown>;
  const question = words(300).parse(source.question);
  const options = items(source.options, itemSchemas.options, 8).map(option => ({ ...option, sources: option.sources.map(entry => entry.trim().slice(0, 240)).filter(Boolean).slice(0, 4) }));
  if (!question || options.length < 2) return {};
  const defaultOption = maybe(60).parse(source.defaultOption);
  return { assumption: { question, options, ...(defaultOption ? { defaultOption } : {}) } };
}

/** A mechanic as the model wrote it; nothing without an update or an output. */
function readMechanic(raw: unknown): Pick<RuleAnswer, 'mechanic'> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const source = raw as Record<string, unknown>;
  const mechanic = {
    label: words(80).parse(source.label), description: words(400).parse(source.description),
    variables: items(source.variables, itemSchemas.mechanicVariable, 8),
    updates: items(source.updates, itemSchemas.mechanicUpdate, 10),
    outputs: items(source.outputs, itemSchemas.mechanicOutput, 6),
    checks: items(source.checks, itemSchemas.mechanicCheck, 6),
    sources: (Array.isArray(source.sources) ? source.sources : []).flatMap(entry => (typeof entry === 'string' && entry.trim() ? [entry.trim().slice(0, 240)] : [])).slice(0, 6),
  };
  return mechanic.updates.length || mechanic.outputs.length ? { mechanic } : {};
}

/** A new body as the model wrote it; nothing without a name. */
function readBody(raw: unknown): Pick<RuleAnswer, 'newBody'> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const source = raw as Record<string, unknown>;
  const text = (key: string, max: number) => words(max).parse(source[key]);
  const label = text('label', 80);
  if (!label) return {};
  const number = (key: string) => { const parsed = num.safeParse(source[key]); return parsed.success ? parsed.data : undefined; };
  const size = number('size');
  const months = number('months');
  const procedures = (Array.isArray(source.procedures) ? source.procedures : typeof source.procedures === 'string' ? [source.procedures] : []).flatMap(entry => (typeof entry === 'string' ? [entry.trim()] : []));
  return {
    newBody: {
      label, description: text('description', 400), members: text('members', 40), procedures, rule: text('rule', 40),
      activeParameter: text('activeParameter', 60), delayParameter: text('delayParameter', 60),
      ...(size !== undefined ? { size } : {}), ...(months !== undefined ? { months } : {}),
    },
  };
}

/** A right to take part as the model wrote it; nothing without a group. */
function readParticipation(raw: unknown): Pick<RuleAnswer, 'participation'> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const source = raw as Record<string, unknown>;
  const text = (key: string, max: number) => words(max).parse(source[key]);
  const group = text('group', 80);
  if (!group) return {};
  const people = num.safeParse(source.people);
  const against = (Array.isArray(source.against) ? source.against : [source.against]).flatMap(entry => (typeof entry === 'string' && entry.trim() ? [entry.trim()] : []));
  const assumption = maybe(160).parse(source.assumption);
  return { participation: { parameter: text('parameter', 120), group, against, body: text('body', 60), place: text('place', 80), ...(people.success ? { people: people.data } : {}), ...(assumption ? { assumption } : {}) } };
}

/** A new policy dimension as the model wrote it; nothing without a name. Parties may come as a list or as an object by party. */
function readIssue(raw: unknown): Pick<RuleAnswer, 'newIssue'> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const source = raw as Record<string, unknown>;
  const text = (key: string, max: number) => words(max).parse(source[key]);
  const label = text('label', 80);
  if (!label) return {};
  const number = (key: string) => { const parsed = num.safeParse(source[key]); return parsed.success ? parsed.data : undefined; };
  const parties = Array.isArray(source.parties) ? source.parties
    : source.parties && typeof source.parties === 'object' ? Object.entries(source.parties as Record<string, unknown>).map(([party, value]) => (value && typeof value === 'object' ? { party, ...(value as object) } : { party, ideal: value })) : [];
  const course = number('course');
  const problem = number('problem');
  const trend = number('trend');
  return {
    newIssue: {
      label, lowPole: text('lowPole', 160), highPole: text('highPole', 160), problemLabel: text('problemLabel', 160), cluster: text('cluster', 80), ministry: text('ministry', 80),
      ...(course !== undefined ? { course } : {}), ...(problem !== undefined ? { problem } : {}), ...(trend !== undefined ? { trend } : {}),
      related: items(source.related, itemSchemas.related, 6),
      parties: items(parties, itemSchemas.partyPositions, 20),
    },
  };
}

const strip = (ref: string | undefined, prefix: string): string => (ref ?? '').trim().replace(new RegExp(`^${prefix}:`), '');
const camel = (key: string): string => {
  const joined = key.trim().replace(/[^A-Za-z0-9]+(.)?/g, (_, next: string | undefined) => (next ? next.toUpperCase() : ''));
  return (joined.charAt(0).toLowerCase() + joined.slice(1)).replace(/^[0-9]+/, '').slice(0, 32);
};
const de = (value: number) => value.toLocaleString('de-DE', { maximumFractionDigits: 4 });

/**
 * The draft's own assumption, held to the grammar: two to four options with
 * distinct names, each a factor from 0 (no effect) to the bound on the
 * effects that name it, the default the one named or the one closest to the
 * effect as stated (1). It takes the rule's id.
 */
function ownAssumption(answer: RuleAnswer['assumption'], id: string, notes: string[]): RuleDraft['assumption'] {
  if (!answer) return undefined;
  const options: AssumptionOption[] = [];
  for (const candidate of answer.options) {
    if (options.length >= RULE_LIMITS.assumptionOptions) break;
    const label = candidate.label.trim();
    if (!label || !Number.isFinite(candidate.value) || options.some(option => option.label.toLowerCase() === label.toLowerCase())) continue;
    const value = Math.min(RULE_LIMITS.assumptionFactor, Math.max(0, candidate.value));
    if (value !== candidate.value) notes.push(`Die Option „${label}“ der neuen Annahme lag außerhalb von 0 bis ${RULE_LIMITS.assumptionFactor} und wurde auf ${de(value)} gesetzt.`);
    let optionId = ruleId(label).replace(/^gen_/, '') || `option${options.length + 1}`;
    for (let suffix = 2; options.some(option => option.id === optionId); suffix++) optionId = `${optionId}_${suffix}`;
    options.push({ id: optionId, label, value, rationale: candidate.rationale.trim(), sources: candidate.sources });
  }
  if (options.length < 2 || new Set(options.map(option => option.value)).size < 2) {
    notes.push('Die neue Annahme hatte keine zwei unterscheidbaren Optionen und wurde weggelassen.');
    return undefined;
  }
  const named = answer.defaultOption?.trim().toLowerCase();
  const chosen = (named ? options.find(option => option.label.toLowerCase() === named || option.id === named) : undefined)
    ?? [...options].sort((a, b) => Math.abs(a.value - 1) - Math.abs(b.value - 1))[0];
  return { id, question: answer.question.trim(), options, defaultOption: chosen.id };
}

/** What a say does for organising is contested: the options where the draft and the world have no reading of their own. */
const sayAssumption = (body: string, group: string): NonNullable<RuleAnswer['assumption']> => ({
  question: `Was bringt die Mitsprache (${body}) der Organisation: ${group}?`, defaultOption: 'Einiges',
  options: [
    { label: 'Nichts', value: 0, rationale: 'Mitsprache bindet Engagierte in die Verwaltung ein, statt sie zu organisieren.', sources: ['Autorenschätzung'] },
    { label: 'Einiges', value: 0.5, rationale: 'Wer mitredet, kennt die anderen und tritt eher ein; wie weit, hängt an den Aktiven vor Ort.', sources: ['Autorenschätzung'] },
    { label: 'Viel', value: 1, rationale: 'Rechte geben Verbänden Zugang, und wer mitentscheidet, erlebt, dass Organisation etwas bewirkt.', sources: ['Autorenschätzung'] },
  ],
});

/**
 * The draft's right to take part, held to the world: a group with members, no
 * more people than it could organise, and an assumption for how much it helps
 * (the draft's own, the one the group's rights rest on, or the usual three
 * readings), so that no draft can decide a contested question.
 */
function ownParticipation(answer: RuleAnswer['participation'], ownAssumptionId: string | undefined, parameterOf: (key: string) => string | null, catalog: RuleCatalog, notes: string[]): { right: Omit<ParticipationRight, 'owners'>; group: RuleCatalog['groups'][number]; open: boolean } | undefined {
  if (!answer) return undefined;
  const find = (value: string) => catalog.groups.find(entry => strip(entry.ref, 'group') === strip(value, 'group') || entry.label.toLowerCase() === value.trim().toLowerCase());
  const group = find(answer.group);
  const parameter = parameterOf(answer.parameter);
  if (!group || !parameter) {
    notes.push('Das Mitspracherecht nannte keinen Verband oder keine Stellschraube dieser Welt; es hilft deshalb niemandem, sich zu organisieren.');
    return undefined;
  }
  const people = Math.min(group.eligible, Math.max(0, answer.people ?? 0));
  if (people <= 0) {
    notes.push('Das Mitspracherecht sagte nicht, für wie viele Menschen es gilt; es hilft deshalb niemandem, sich zu organisieren.');
    return undefined;
  }
  if (answer.people! > group.eligible) notes.push(`Das Mitspracherecht galt für mehr Menschen, als ${group.label} organisieren können; es gilt für ${de(group.eligible)} Tausend.`);
  const id = strip(group.ref, 'group');
  const against = [...new Set(answer.against.flatMap(value => { const other = find(value); return other && other !== group ? [strip(other.ref, 'group')] : []; }))].slice(0, 2);
  const named = answer.assumption && ownAssumptionId && (NEW_ASSUMPTION.test(answer.assumption) || !group.assumption) ? ownAssumptionId : undefined;
  const assumption = named ?? group.assumption;
  return {
    right: { parameter, people, group: id, ...(against.length ? { against } : {}), ...(assumption ? { assumption } : {}), body: answer.body.trim() || 'Räte', place: answer.place.trim() || 'dort, wo Menschen mitreden' },
    group, open: !assumption,
  };
}

export const MECHANIC_LIMITS = { variables: 4, updates: 6, outputs: 4, checks: 4 } as const;

/**
 * The draft's own mechanic, held to the grammar: variables with a range and a
 * start inside it, updates and outputs whose formulas parse and name only
 * what a mechanic may read (its variables, the rule's parameters, the course
 * and problems of known issues, four macro values, factor assumptions — "new"
 * for the draft's own issue and assumption), outputs into the two ports, and
 * checks that refer to an output. Each item that does not hold is dropped
 * with a note; without an output nothing reaches the world and the mechanic
 * is dropped.
 */
function ownMechanic(answer: RuleAnswer['mechanic'], ruleId: string, parameters: RuleDraft['parameters'], issues: Set<string>, assumptions: Set<string>,
  grownIssue: string | undefined, ownAssumption: string | undefined, notes: string[]): GeneratedMechanic | undefined {
  if (!answer) return undefined;
  const label = answer.label.trim() || 'Mechanik';
  const variables: GeneratedMechanic['variables'] = [];
  for (const candidate of answer.variables) {
    const name = camel(candidate.name);
    if (!name || variables.length >= MECHANIC_LIMITS.variables || variables.some(variable => variable.name === name)) continue;
    const min = Math.min(candidate.min, candidate.max);
    const max = Math.max(candidate.min, candidate.max);
    if (!(max > min)) continue;
    variables.push({ name, label: candidate.label.trim() || name, unit: candidate.unit.trim(), min, max, start: Math.min(max, Math.max(min, candidate.start ?? min)) });
  }
  // "new" stands for the draft's own issue and assumption.
  const rewrite = (formula: string) => formula
    .replace(/\b(policy|problem)\.new\b/g, (_, head: string) => (grownIssue ? `${head}.${grownIssue}` : `${head}.new`))
    .replace(/\ba\.new\b/g, ownAssumption ? `a.${ownAssumption}` : 'a.new');
  const scope: NameScope = {
    variables: new Set(variables.map(variable => variable.name)), parameters: new Set(Object.keys(parameters)),
    issues, assumptions: new Set([...assumptions, ...(ownAssumption ? [ownAssumption] : [])]),
  };
  let dropped = 0;
  const holds = (formula: string): string | null => {
    try {
      const names = [...formulaNames(parseFormula(formula))];
      const problem = names.map(name => nameProblem(name, scope)).find(Boolean);
      if (problem) { notes.push(`Eine Formel der Mechanik „${label}“ wurde weggelassen: ${problem}.`); return null; }
      return formula;
    } catch (error) {
      if (!(error instanceof FormulaError)) throw error;
      notes.push(`Eine Formel der Mechanik „${label}“ wurde weggelassen: ${error.message}`);
      return null;
    }
  };
  const updates = answer.updates.flatMap(update => {
    const variable = camel(update.variable);
    const formula = rewrite(update.formula.trim());
    if (!scope.variables.has(variable)) { dropped++; return []; }
    return holds(formula) ? [{ variable, formula }] : [];
  }).slice(0, MECHANIC_LIMITS.updates);
  const portOf = (value: string): MechanicPort | null => (/problem/i.test(value) ? 'problem' : /course|kurs|policy|position/i.test(value) ? 'course' : null);
  const issueOf = (value: string) => {
    const id = strip(value, 'issue');
    return /^(new|neu)$/i.test(id) && grownIssue ? grownIssue : id;
  };
  const outputs = answer.outputs.flatMap(output => {
    const port = portOf(output.port);
    const issue = issueOf(output.issue);
    const formula = rewrite(output.formula.trim());
    if (!port || !issues.has(issue)) { dropped++; return []; }
    return holds(formula) ? [{ port, issue, formula }] : [];
  }).filter((output, index, all) => all.findIndex(other => other.port === output.port && other.issue === output.issue) === index).slice(0, MECHANIC_LIMITS.outputs);
  if (dropped) notes.push(`${dropped === 1 ? 'Ein Teil' : `${dropped} Teile`} der Mechanik „${label}“ bezog${dropped === 1 ? '' : 'en'} sich auf etwas, das sie nicht hat, und ${dropped === 1 ? 'wurde' : 'wurden'} weggelassen.`);
  if (!outputs.length) {
    notes.push(`Die Mechanik „${label}“ wirkte auf nichts in der Welt und wurde weggelassen.`);
    return undefined;
  }
  const checks = answer.checks.flatMap(check => {
    const port = portOf(check.port);
    const issue = issueOf(check.issue);
    const direction = /up|hoch|steig|mehr|rauf|erh/i.test(check.direction) ? 'up' as const : /down|runter|sink|weniger|senk/i.test(check.direction) ? 'down' as const : null;
    return port && direction && outputs.some(output => output.port === port && output.issue === issue) ? [{ port, issue, direction }] : [];
  }).slice(0, MECHANIC_LIMITS.checks);
  return { rule: ruleId, label, description: answer.description.trim(), variables, updates, outputs, checks, sources: answer.sources };
}

/** Procedures a body can join: those of legislation with a stage after the Bundestag. */
const BODY_PROCEDURES = ['federal_law', 'consent_law', 'constitutional_amendment'];

/**
 * The draft's own body, held to the grammar: members drawn by lot or
 * appointed by the parties, a size within bounds, the legislative procedures
 * of the world it joins (federal laws if none fits), a suspensive veto unless
 * the model names a full one, and the rule's parameters that put it in force
 * and set the delay (a parameter in months, at most two years).
 */
function ownBody(answer: RuleAnswer['newBody'], ruleId: string, parameters: RuleDraft['parameters'], catalog: RuleCatalog, notes: string[]): GrownBody | undefined {
  if (!answer) return undefined;
  const keys = Object.keys(parameters);
  const parameterOf = (value: string) => keys.find(key => key === value.trim() || camel(value) === key || parameters[key].label.toLowerCase() === value.trim().toLowerCase());
  const active = parameterOf(answer.activeParameter) ?? keys[0];
  const veto = /veto|blockier|majority|full|voll/i.test(answer.rule) && !/aufschieb|suspensi|delay/i.test(answer.rule);
  const delay = veto ? undefined : parameterOf(answer.delayParameter) ?? keys.find(key => /monat|month/i.test(parameters[key].unit));
  if (!veto && !delay) {
    notes.push(`„${answer.label}“ sollte Gesetze aufschieben, aber keine Stellschraube sagt, wie lange; das Gremium wurde nicht geschaffen.`);
    return undefined;
  }
  if (delay && parameters[delay].max > RULE_LIMITS.vetoMonths) {
    parameters[delay] = { ...parameters[delay], max: RULE_LIMITS.vetoMonths, reference: Math.min(parameters[delay].reference, RULE_LIMITS.vetoMonths) };
    notes.push(`Ein aufschiebendes Veto von mehr als ${RULE_LIMITS.vetoMonths} Monaten wäre ein Vetorecht; der Bereich endet bei ${RULE_LIMITS.vetoMonths} Monaten.`);
  }
  const known = new Set(catalog.procedures.map(procedure => strip(procedure.ref, 'procedure')));
  const wanted = answer.procedures.map(entry => strip(entry, 'procedure')).filter(entry => BODY_PROCEDURES.includes(entry) && known.has(entry));
  const procedures = wanted.length ? [...new Set(wanted)] : ['federal_law', 'consent_law'].filter(entry => known.has(entry));
  const [min, max] = RULE_LIMITS.bodySize;
  const size = Math.round(Math.max(min, Math.min(max, answer.size ?? 160)));
  return {
    id: ruleId, label: answer.label.trim(), description: answer.description.trim(),
    members: /part|fraktion|parlament|appoint|entsandt/i.test(answer.members) ? 'parties' : 'lot', size, procedures,
    rule: veto ? 'majority_cast' : 'suspensive',
    months: Math.round(Math.max(0, Math.min(RULE_LIMITS.bodyMonths, answer.months ?? 1))),
    activeParameter: active, ...(delay ? { delayParameter: delay } : {}),
  };
}

/**
 * The draft's own policy dimension, held to the world: a name no issue has
 * (else that issue is meant), two poles, how it lines up with the world's
 * issues (weights scaled to at most 1 together) and the parties' positions,
 * each bounded — salience at most the party's highest on any issue. Without
 * either a relation or a party's position nobody's stance could follow, and
 * it is not opened.
 */
function ownIssue(answer: RuleAnswer['newIssue'], support: RuleAnswer['support'], catalog: RuleCatalog, knownIssue: (value: string | undefined) => string, issues: Set<string>, notes: string[]):
  { issue: GrownIssue } | { existing: string } | undefined {
  if (!answer) return undefined;
  const label = answer.label.trim();
  const same = catalog.issues.find(entry => entry.label.trim().toLowerCase() === label.toLowerCase());
  if (same) {
    notes.push(`Das Thema „${label}“ gibt es schon; der Entwurf nutzt es.`);
    return { existing: strip(same.ref, 'issue') };
  }
  if (!answer.lowPole.trim() || !answer.highPole.trim()) {
    notes.push(`Das neue Thema „${label}“ hatte keine zwei Pole und wurde nicht eröffnet.`);
    return undefined;
  }
  const related: GrownIssue['related'] = [];
  for (const entry of answer.related) {
    const issue = knownIssue(entry.issue);
    if (!issues.has(issue) || !Number.isFinite(entry.weight) || entry.weight === 0) continue;
    const weight = Math.max(-1, Math.min(1, entry.weight));
    const known = related.find(item => item.issue === issue);
    if (known) known.weight = Math.max(-1, Math.min(1, known.weight + weight));
    else related.push({ issue, weight });
  }
  const total = related.reduce((sum, entry) => sum + Math.abs(entry.weight), 0);
  if (total > 1 + 1e-9) {
    for (const entry of related) entry.weight /= total;
    notes.push(`Die Bezüge des neuen Themas „${label}“ zu den Themen der Welt waren zusammen stärker als eins und wurden anteilig gekürzt.`);
  }
  const partyOf = (value: string) => {
    const wanted = strip(value, 'party').toLowerCase();
    return catalog.parties.find(entry => strip(entry.ref, 'party').toLowerCase() === wanted || entry.label.toLowerCase() === wanted || entry.label.toLowerCase().replace(/[^a-zäöü]/g, '') === wanted.replace(/[^a-zäöü]/g, ''));
  };
  const parties: GrownIssue['parties'] = {};
  // Without positions on the dimension, the parties' support for the idea stands for them (the idea points to the second pole).
  const positions: PartyPosition[] = answer.parties.length ? answer.parties : support.map(entry => ({ party: entry.party, ideal: entry.value, reason: '' }));
  for (const entry of positions) {
    const party = partyOf(entry.party);
    if (!party || !Number.isFinite(entry.ideal)) continue;
    const id = strip(party.ref, 'party');
    const salience = entry.salience !== undefined && Number.isFinite(entry.salience) ? Math.max(0, Math.min(party.salience, entry.salience)) : undefined;
    parties[id] = { ideal: Math.max(0, Math.min(1, entry.ideal)), ...(salience !== undefined ? { salience } : {}), reason: entry.reason.trim() };
  }
  if (!related.length && !Object.keys(parties).length) {
    notes.push(`Das neue Thema „${label}“ hatte weder Bezüge zu den Themen der Welt noch Positionen der Parteien und wurde nicht eröffnet.`);
    return undefined;
  }
  const strongest = [...related].sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))[0];
  const near = strongest ? catalog.issues.find(entry => strip(entry.ref, 'issue') === strongest.issue) : undefined;
  const find = (entries: { ref: string; label: string }[], prefix: string, value: string) => {
    const wanted = value.trim().toLowerCase();
    return wanted ? entries.find(entry => strip(entry.ref, prefix).toLowerCase() === strip(wanted, prefix) || entry.label.toLowerCase() === wanted) : undefined;
  };
  const cluster = find(catalog.clusters, 'cluster', answer.cluster);
  const ministry = find(catalog.ministries, 'ministry', answer.ministry);
  let id = ruleId(label);
  for (let suffix = 2; issues.has(id); suffix++) id = `${ruleId(label)}_${suffix}`;
  const unit = (value: number | undefined, fallback: number) => (value !== undefined && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback);
  return {
    issue: {
      id, label, lowPole: answer.lowPole.trim(), highPole: answer.highPole.trim(), problemLabel: answer.problemLabel.trim() || label,
      cluster: cluster ? strip(cluster.ref, 'cluster') : near?.cluster ?? catalog.clusters[0]?.ref.replace(/^cluster:/, '') ?? 'staat_gesellschaft_recht',
      ministry: ministry ? strip(ministry.ref, 'ministry') : near?.ministry ?? 'Kanzleramt',
      course: unit(answer.course, 0.5), problem: Math.max(0.02, Math.min(0.98, unit(answer.problem, 0.3))),
      trend: Math.max(-RULE_LIMITS.issueTrend, Math.min(RULE_LIMITS.issueTrend, answer.trend !== undefined && Number.isFinite(answer.trend) ? answer.trend : 0)),
      related, parties,
    },
  };
}

/**
 * A draft; a reasoned refusal from the model; or why the answer does not make
 * a rule of this world. `reconsider` asks the model once more (the route's
 * repair) when the parties' support for the idea does not follow from the
 * issue the draft put it on — a conflict of its own the world should open.
 */
export type RuleResult = { draft: RuleDraft; reconsider?: string } | { refused: string } | { invalid: string };

/** Below this correlation between the parties' support and their positions on the rule's issue, the issue does not carry the conflict. */
export const ISSUE_FIT_MINIMUM = 0.3;

const correlation = (pairs: [number, number][]): number => {
  const mean = (index: 0 | 1) => pairs.reduce((sum, pair) => sum + pair[index], 0) / pairs.length;
  const [mx, my] = [mean(0), mean(1)];
  const cov = pairs.reduce((sum, [x, y]) => sum + (x - mx) * (y - my), 0);
  const vx = pairs.reduce((sum, [x]) => sum + (x - mx) ** 2, 0);
  const vy = pairs.reduce((sum, [, y]) => sum + (y - my) ** 2, 0);
  return vx > 0 && vy > 0 ? cov / Math.sqrt(vx * vy) : 1;
};

/**
 * Whether the parties' support for the idea follows from their positions on
 * the issue the rule moves most, in the direction it moves it: the
 * correlation, and the pair of parties that contradicts the axis most (close
 * in support, far apart on the issue — or the reverse). Null without at
 * least four parties' support and positions.
 */
export function issueFit(catalog: RuleCatalog, issue: string, direction: number, support: Record<string, number>):
  { correlation: number; pair: [string, string] | null } | null {
  const rows = catalog.parties.flatMap(party => {
    const id = strip(party.ref, 'party');
    const ideal = party.ideals?.[issue];
    return support[id] !== undefined && ideal !== undefined ? [{ id, label: party.label, support: support[id], position: direction >= 0 ? ideal : 1 - ideal }] : [];
  });
  if (rows.length < 4) return null;
  const r = correlation(rows.map(row => [row.support, row.position]));
  let pair: [string, string] | null = null;
  let worst = 0;
  for (const a of rows) for (const b of rows) {
    // The same side on the idea, opposite sides on the axis (or the reverse).
    const contradiction = Math.abs(a.position - b.position) - Math.abs(a.support - b.support);
    if (a.id < b.id && contradiction > worst && (a.support - b.support) * (a.position - b.position) <= 0) { worst = contradiction; pair = [a.label, b.label]; }
  }
  return { correlation: r, pair };
}

/**
 * Holds a drafted rule to the catalog and to the scale of the scenario's
 * rules. Unknown references are dropped, oversized effects scaled down, values
 * held to their ranges — each with a note. Says why when no rule remains (no
 * known issue, no parameter, no effect on policy, no route). Issues, channels
 * and parameters are found by reference or by name.
 */
export function normalizeRuleDraft(answer: RuleAnswer, catalog: RuleCatalog): RuleResult {
  if (!answer.possible) return { refused: answer.reason.trim() || 'Die KI sieht keine Regel, die diese Idee fassen könnte.' };
  const notes: string[] = [];
  const issues = new Set(catalog.issues.map(issue => strip(issue.ref, 'issue')));
  const channels = new Set(catalog.channels.map(channel => strip(channel.ref, 'channel')));
  const lines = new Set(catalog.lines.map(line => strip(line.ref, 'line')));
  const assumptions = new Set(catalog.assumptions.map(assumption => strip(assumption.ref, 'assumption')));
  const procedures = new Map(catalog.procedures.map(procedure => [strip(procedure.ref, 'procedure'), procedure]));
  const sectors = new Set(catalog.sectors.map(sector => strip(sector.ref, 'sector')));

  // References by id ("issue:housing", "housing") or by name ("Wohnen & Mieten").
  const byName = (entries: { ref: string; label: string }[], prefix: string, known: Set<string>) => (value: string | undefined): string => {
    const id = strip(value, prefix);
    if (known.has(id)) return id;
    const wanted = (value ?? '').trim().toLowerCase();
    const found = wanted ? entries.find(entry => entry.label.toLowerCase() === wanted) ?? entries.find(entry => entry.label.toLowerCase().includes(wanted) || wanted.includes(entry.label.toLowerCase())) : undefined;
    return found ? strip(found.ref, prefix) : id;
  };
  const knownIssue = byName(catalog.issues, 'issue', issues);
  const channelOf = byName(catalog.channels, 'channel', channels);
  const lineOf = byName(catalog.lines, 'line', lines);
  const sectorOf = byName(catalog.sectors, 'sector', sectors);

  // A policy dimension of its own, when no issue of the world captures the rule's conflict (or the one of that name, if the world has it).
  const opened = ownIssue(answer.newIssue, answer.support, catalog, knownIssue, issues, notes);
  let grown = opened && 'issue' in opened ? opened.issue : undefined;
  const existing = opened && 'existing' in opened ? opened.existing : undefined;
  if (grown) issues.add(grown.id);
  const issueOf = (value: string | undefined): string => {
    const wanted = (value ?? '').trim();
    if (NEW_ISSUE.test(wanted) || (grown && wanted.toLowerCase() === grown.label.toLowerCase())) return grown?.id ?? existing ?? wanted;
    return knownIssue(value);
  };

  const label = answer.label.trim();
  const issue = issueOf(answer.issue);
  if (!label) return { invalid: 'Der Entwurf hatte keinen Namen.' };
  if (!issues.has(issue)) return { invalid: `Das Politikfeld „${answer.issue || '–'}“ kennt diese Welt nicht.` };
  if (catalog.rules.some(rule => rule.label.trim().toLowerCase() === label.toLowerCase())) notes.push(`Eine Regel „${label}“ gibt es schon; der Entwurf steht daneben.`);

  // Parameters: a range, today's value inside it, a readable key.
  const parameters: RuleDraft['parameters'] = {};
  for (const candidate of answer.parameters) {
    const key = camel(candidate.key) || `p${Object.keys(parameters).length + 1}`;
    if (parameters[key] || Object.keys(parameters).length >= RULE_LIMITS.parameters) continue;
    const min = Math.min(candidate.min, candidate.max);
    const max = Math.max(candidate.min, candidate.max);
    if (!(max > min)) continue;
    const reference = Math.min(max, Math.max(min, candidate.reference));
    if (reference !== candidate.reference) notes.push(`Der heutige Wert von „${candidate.label}“ lag außerhalb des Bereichs und wurde auf ${de(reference)} gesetzt.`);
    parameters[key] = { label: candidate.label.trim() || key, unit: candidate.unit.trim(), min, max, reference };
  }
  const keys = new Map(answer.parameters.flatMap(candidate => [[candidate.key, camel(candidate.key)], [candidate.label.trim().toLowerCase(), camel(candidate.key)]]));
  const parameterOf = (key: string): string | null => {
    const mapped = keys.get(key) ?? keys.get(key.trim().toLowerCase()) ?? camel(key);
    if (parameters[mapped]) return mapped;
    // A single parameter is meant even when the effect names it loosely.
    const only = Object.keys(parameters);
    return only.length === 1 ? only[0] : null;
  };
  if (!Object.keys(parameters).length) return { invalid: 'Der Entwurf hatte keine Stellschraube mit einem Bereich.' };
  const range = (key: string) => parameters[key].max - parameters[key].min;

  // A contested relationship of its own: options as factors on the effects that name it.
  const id = ruleId(label);
  const own = ownAssumption(answer.assumption, id, notes);
  const factorOf = (assumption: string | undefined) => (own && assumption === own.id ? Math.max(1, ...own.options.map(option => option.value)) : 1);
  /** The assumption an effect names: the draft's own, one of the world's, or none (with a note). */
  const assumptionOf = (ref: string | undefined): string | undefined => {
    if (!ref) return undefined;
    if (NEW_ASSUMPTION.test(ref.trim()) || (own && ref.trim() === own.question)) {
      if (own) return own.id;
      notes.push('Eine Wirkung nannte eine neue Annahme, die der Entwurf nicht beschrieb; sie gilt ohne sie.');
      return undefined;
    }
    const known = strip(ref, 'assumption');
    if (assumptions.has(known)) return known;
    // Models name their new assumption in their own words ("employmentEffect"): with one in the draft, that is the one meant (live eval, October 25).
    if (own) return own.id;
    notes.push(`Die Annahme „${known}“ kennt die Welt nicht; die Wirkung gilt ohne sie.`);
    return undefined;
  };

  // Effects: known references only, held to the scale of the scenario's rules (under the strongest option of their assumption).
  let dropped = 0;
  const bound = (key: string, perUnit: number, limit: number, what: string, factor = 1): number => {
    const full = Math.abs(perUnit) * range(key) * factor;
    if (full <= limit + 1e-12) return perUnit;
    notes.push(`${what} war größer als bei jeder Regel dieser Welt und wurde auf deren Maß begrenzt.`);
    return Math.sign(perUnit) * (limit / (range(key) * factor));
  };
  const take = <T,>(list: T[]) => list.slice(0, RULE_LIMITS.effectsPerKind);

  const positions = take(answer.positions.flatMap(effect => {
    const parameter = parameterOf(effect.parameter);
    const target = issueOf(effect.issue);
    if (!parameter || !issues.has(target) || effect.perUnit === 0) { dropped++; return []; }
    return [{ issue: target, parameter, perUnit: bound(parameter, effect.perUnit, RULE_LIMITS.position, 'Die Wirkung auf die Politik') }];
  }));
  if (!positions.length) return { invalid: 'Der Entwurf sagte nicht, wohin die Regel die Politik auf einem Thema verschiebt – danach urteilen die Akteure.' };
  const problems = take(answer.problems.flatMap(effect => {
    const parameter = parameterOf(effect.parameter);
    const target = issueOf(effect.issue);
    if (!parameter || !issues.has(target) || effect.perUnit === 0) { dropped++; return []; }
    const assumption = assumptionOf(effect.assumption);
    return [{ issue: target, parameter, perUnit: bound(parameter, effect.perUnit, RULE_LIMITS.problem, 'Die Wirkung auf den Problemdruck', factorOf(assumption)), ...(assumption ? { assumption } : {}) }];
  }));
  const costs = take(answer.costs.flatMap(effect => {
    const parameter = parameterOf(effect.parameter);
    if (!parameter || effect.bnPerUnit === 0) { dropped++; return []; }
    const line = effect.line ? lineOf(effect.line) : undefined;
    const channel = effect.channel ? channelOf(effect.channel) : undefined;
    return [{ parameter, bnPerUnit: bound(parameter, effect.bnPerUnit, RULE_LIMITS.costBn, 'Die Kosten'), ...(line && lines.has(line) ? { line } : {}), ...(channel && channels.has(channel) ? { channel } : {}) }];
  }));
  const revenues = take(answer.revenues.flatMap(effect => {
    const parameter = parameterOf(effect.parameter);
    if (!parameter || effect.bnPerUnit === 0) { dropped++; return []; }
    const channel = effect.channel ? channelOf(effect.channel) : undefined;
    const assumption = assumptionOf(effect.assumption);
    return [{ parameter, bnPerUnit: bound(parameter, effect.bnPerUnit, RULE_LIMITS.revenueBn, 'Das Aufkommen', factorOf(assumption)), level: effect.level, ...(channel && channels.has(channel) ? { channel } : {}), ...(assumption ? { assumption } : {}) }];
  }));
  const incidence = take(answer.incidence.flatMap(effect => {
    const parameter = parameterOf(effect.parameter);
    const channel = channelOf(effect.channel);
    if (!parameter || !channels.has(channel) || effect.eurPerUnit === 0) { dropped++; return []; }
    const assumption = assumptionOf(effect.assumption);
    return [{ parameter, channel, eurPerUnit: bound(parameter, effect.eurPerUnit, RULE_LIMITS.incidenceEur, 'Die Wirkung auf die Einkommen', factorOf(assumption)), ...(assumption ? { assumption } : {}) }];
  }));
  const emissions = take(answer.emissions.flatMap(effect => {
    const parameter = parameterOf(effect.parameter);
    const sector = sectorOf(effect.sector);
    if (!parameter || !sectors.has(sector) || effect.perUnit === 0) { dropped++; return []; }
    const assumption = assumptionOf(effect.assumption);
    return [{ sector, parameter, perUnit: bound(parameter, effect.perUnit, RULE_LIMITS.emissionsShare, 'Die Wirkung auf die Emissionen', factorOf(assumption)), ...(assumption ? { assumption } : {}) }];
  }));
  // A new assumption no effect names is the uncertainty of the rule's effect on the problems; without one it is dropped.
  let assumption = own;
  // What a say does for a group is always an assumption the player can change: without one of its own the draft gets the usual readings.
  const say = ownParticipation(answer.participation, own?.id, parameterOf, catalog, notes);
  if (say?.open) {
    if (own) {
      say.right.assumption = own.id;
      notes.push(`Wie sehr das Mitspracherecht dem Verband hilft, hängt an derselben Annahme: „${own.question}“`);
    }
    else {
      assumption = ownAssumption(sayAssumption(say.right.body!, say.group.label), id, notes);
      say.right.assumption = id;
    }
  }
  if (own && say?.right.assumption !== own.id && ![...problems, ...revenues, ...incidence, ...emissions].some(effect => effect.assumption === own.id)) {
    const open = problems.filter(effect => !effect.assumption);
    if (open.length) {
      for (const effect of open) {
        effect.assumption = own.id;
        effect.perUnit = bound(effect.parameter, effect.perUnit, RULE_LIMITS.problem, 'Die Wirkung auf den Problemdruck', factorOf(own.id));
      }
      notes.push(`Die neue Annahme „${own.question}“ gilt für die Wirkung auf den Problemdruck.`);
    } else {
      notes.push(`Die neue Annahme „${own.question}“ bezog sich auf keine Wirkung und wurde weggelassen.`);
      assumption = undefined;
    }
  }
  // A new dimension nothing names is not opened: the rule stays in the world's own.
  if (grown && issue !== grown.id && !positions.some(effect => effect.issue === grown!.id) && !problems.some(effect => effect.issue === grown!.id)) {
    notes.push(`Das neue Thema „${grown.label}“ bezog sich auf keine Wirkung und wurde nicht eröffnet.`);
    grown = undefined;
  }
  if (dropped) notes.push(dropped === 1 ? 'Eine Wirkung bezog sich auf etwas, das die Welt nicht kennt, und wurde weggelassen.' : `${dropped} Wirkungen bezogen sich auf etwas, das die Welt nicht kennt, und wurden weggelassen.`);

  // Routes: what the idea means in the rule's parameters, held to their ranges.
  const routes: RuleDraft['routes'] = [];
  for (const route of answer.routes) {
    if (routes.length >= RULE_LIMITS.routes) break;
    const values: Record<string, number> = {};
    for (const [key, value] of Object.entries(route.values)) {
      const parameter = parameterOf(key);
      if (!Number.isFinite(value)) continue;
      if (!parameter) continue;
      values[parameter] = Math.min(parameters[parameter].max, Math.max(parameters[parameter].min, value));
    }
    if (!Object.entries(values).some(([key, value]) => value !== parameters[key].reference)) continue;
    routes.push({ label: route.label.trim() || `Weg ${routes.length + 1}`, values });
  }
  if (!routes.length) return { invalid: 'Der Entwurf sagte nicht, welchen Wert die Idee in der Regel bedeutet (keine Einstellung abweichend von heute).' };

  // The legal level and the procedure the world can run; EU legislation is played as national law for now.
  let legalLevel = (LEGAL_LEVELS as string[]).includes(answer.legalLevel) ? answer.legalLevel as LegalLevel : 'statute';
  let procedure = byName(catalog.procedures, 'procedure', new Set(procedures.keys()))(answer.procedure);
  let approximation = answer.approximation?.trim() || undefined;
  if (legalLevel === 'eu_secondary_law' && !procedures.has('eu_legislation')) {
    legalLevel = 'statute';
    if (procedure === 'eu_treaty' || !procedure) procedure = 'federal_law';
    approximation = [approximation, 'Eigentlich EU-Recht: Das Gesetzgebungsverfahren der EU (Kommission, Rat, Parlament) kennt diese Welt noch nicht; gespielt wird die Regel als deutsches Gesetz.'].filter(Boolean).join(' ');
  }
  // EU law goes through the EU's procedure, and the EU's procedure makes EU law (owner, October 26).
  if (procedures.has('eu_legislation') && (legalLevel === 'eu_secondary_law' || procedure === 'eu_legislation')) {
    if (procedure !== 'eu_legislation') notes.push('Eine EU-Verordnung beschließen Parlament und Rat der EU auf Vorschlag der Kommission (Art. 294 AEUV); die Bundesregierung kann sie anstoßen.');
    legalLevel = 'eu_secondary_law';
    procedure = 'eu_legislation';
  }
  // A new rule needs a law: an ordinance rests on a statutory authorisation (Art. 80 Abs. 1 GG) that a rule the world does not know lacks.
  if (legalLevel !== 'eu_secondary_law' && (legalLevel === 'regulation' || /^(executive|regierungshandeln|verordnung|rechtsverordnung)$/i.test(procedure.trim()))) {
    legalLevel = 'statute';
    procedure = 'federal_law';
    notes.push('Eine neue Regel braucht ein Gesetz: Eine Verordnung setzt eine gesetzliche Ermächtigung voraus (Art. 80 Abs. 1 GG), die es dafür noch nicht gibt.');
  }
  if (!procedures.has(procedure)) {
    const fallback = legalLevel === 'constitution' ? 'constitutional_amendment' : legalLevel === 'party_statute' ? 'party_statute' : 'federal_law';
    if (procedure) notes.push(`Das Verfahren „${procedure}“ kennt die Welt nicht; es gilt ${procedures.get(fallback)?.label ?? fallback}.`);
    procedure = procedures.has(fallback) ? fallback : 'federal_law';
  }

  // A body with a say in legislation: its stage, its members and its rule; a say in federal laws changes Art. 76–78 GG.
  const body = ownBody(answer.newBody, id, parameters, catalog, notes);
  // Routes stay within a delay's range if it was shortened.
  for (const route of routes) for (const key of Object.keys(route.values)) route.values[key] = Math.min(parameters[key].max, Math.max(parameters[key].min, route.values[key]));
  if (body && legalLevel !== 'constitution') {
    legalLevel = 'constitution';
    procedure = procedures.has('constitutional_amendment') ? 'constitutional_amendment' : procedure;
    notes.push(`„${body.label}“ erhält ein Mitspracherecht in der Gesetzgebung: Das ändert das Gesetzgebungsverfahren des Grundgesetzes (Art. 76–78 GG) und braucht eine Verfassungsänderung.`);
  }

  // A mechanic in formulas, held to the names the world offers it (architecture B.7).
  const mechanic = ownMechanic(answer.mechanic, id, parameters, issues, assumptions, grown?.id, assumption?.id, notes);

  // Does the issue carry the conflict? The parties' support, as the model estimates it, against their positions on the issue the rule moves most.
  const support: Record<string, number> = {};
  for (const entry of answer.support) {
    const party = catalog.parties.find(item => strip(item.ref, 'party').toLowerCase() === strip(entry.party, 'party').toLowerCase() || item.label.toLowerCase() === entry.party.trim().toLowerCase());
    if (party && Number.isFinite(entry.value)) support[strip(party.ref, 'party')] = Math.max(0, Math.min(1, entry.value));
  }
  const main = [...positions].sort((a, b) => Math.abs(b.perUnit) * range(b.parameter) - Math.abs(a.perUnit) * range(a.parameter))[0];
  // The direction the idea moves the issue: the effect's sign where the first route takes the parameter.
  const shift = main ? (routes[0]?.values[main.parameter] ?? parameters[main.parameter].reference) - parameters[main.parameter].reference : 0;
  const fit = !grown && main ? issueFit(catalog, main.issue, Math.sign(main.perUnit * (shift || 1)), support) : null;
  let reconsider: string | undefined;
  if (fit && fit.correlation < ISSUE_FIT_MINIMUM) {
    const axis = catalog.issues.find(entry => strip(entry.ref, 'issue') === main.issue)?.label ?? main.issue;
    reconsider = [
      `Die Unterstützung der Parteien, die du geschätzt hast, folgt nicht aus ihren Positionen auf „${axis}“${fit.pair ? ` (${fit.pair[0]} und ${fit.pair[1]} stehen dort weit auseinander, zu dieser Idee aber nicht – oder umgekehrt)` : ''}. Auf dieser Achse würden die Akteure falsch urteilen: Das ist ein eigener Konflikt.`,
      'Eröffne deshalb ein neues Thema. Ändere dafür drei Dinge: (1) "issue": "new"; (2) in "positions" die Hauptwirkung auf "issue": "new" (eine kleinere auf ein Thema der Welt darf bleiben); (3) füge hinzu:',
      '"newIssue": {"label": "<kurzer Name des Konflikts>", "lowPole": "<Gegenposition>", "highPole": "<Position der Idee>", "problemLabel": "<das Problem dahinter>", "cluster": "<cluster:… aus der Liste>", "ministry": "<ministry:… aus der Liste>", "course": <heute 0–1>, "problem": <0–1>, "trend": 0, "related": [{"issue": "<issue:…>", "weight": <−1 bis 1>}], "parties": [{"party": "<party:…>", "ideal": <0–1>, "reason": "<ein Satz>"} für jede Partei]}',
    ].join(' ');
    notes.push(`Die Unterstützung der Parteien folgt kaum aus ihren Positionen auf „${axis}“ (Korrelation ${de(Math.round(fit.correlation * 100) / 100).replace('-', '−')}); ein eigenes Thema wäre genauer.`);
  }

  return {
    ...(reconsider ? { reconsider } : {}),
    draft: {
      id, label, description: answer.description.trim(), legalLevel, procedure,
      basis: answer.basis.trim() || procedures.get(procedure)?.basis || '', issue,
      lag: Math.round(Math.min(RULE_LIMITS.lagMonths, Math.max(0, answer.lag))),
      parameters, positions, problems, costs, revenues, incidence, ...(emissions.length ? { emissions } : {}), ...(say ? { participation: say.right } : {}), routes,
      uncertainty: answer.uncertainty.trim(), ...(assumption ? { assumption } : {}), ...(grown ? { newIssue: grown } : {}), ...(body ? { newBody: body } : {}), ...(mechanic ? { mechanic } : {}), ...(approximation ? { approximation } : {}),
      sources: answer.sources.map(source => source.trim()).filter(Boolean), notes: [...new Set(notes)],
    },
  };
}

/** Validates the model's answer; null when it is no JSON object at all. */
export function parseRuleDraft(raw: unknown, request: Pick<GmExtendRequest, 'catalog'>): RuleResult | null {
  const answer = readRuleAnswer(raw);
  return answer ? normalizeRuleDraft(answer, request.catalog) : null;
}

/** What to tell the model when its draft holds but puts the idea on an axis that does not carry it (the issue fit). */
export function ruleReconsiderPrompt(problem: string): string {
  return `Prüfe deinen Entwurf noch einmal: ${problem} Antworte erneut, vollständig und nur mit JSON nach dem Schema.`;
}

/** What to tell the model when its draft did not make a rule, so that it can try once more. */
export function ruleRepairPrompt(problem: string): string {
  return `Dein Entwurf ließ sich nicht verwenden: ${problem} Antworte erneut, vollständig und nur mit JSON nach dem Schema; verwende die Referenzen aus den Listen (z. B. "issue:…", "channel:…", "procedure:…") und die Schlüssel der Parameter in "positions", "problems" und "routes".`;
}

// ------------------------------------------------------------------
// Prompts
// ------------------------------------------------------------------

export function gmExtendSystemPrompt(): string {
  return [
    'Du bist der Regelschmied von „Mehrheiten“, einem Politiksimulationsspiel über Deutschland ab 2025 (die Spielerin führt eine der Parteien im Bundestag).',
    'Die Spielerin hat eine Idee, die die Welt noch nicht abbilden kann. Entwirf die fehlende Regel in der Grammatik dieser Welt, damit die Simulation sie wie jede andere Regel behandeln kann: Gesetzentwürfe, Verfahren, Abstimmungen nach den Zielen aller Akteure, Kampagnen der Verbände, Wirkung über Monate.',
    'Die Grammatik:',
    '- "parameters": ein bis drei Stellschrauben mit Bereich ("min", "max") und dem heutigen Wert ("reference", meist der Status quo: 0 oder "nicht eingeführt"). Schlüssel in camelCase.',
    '- "positions": wie weit die Regel die Regierungspolitik auf einem Thema verschiebt ("perUnit" je Einheit des Parameters; das Thema läuft von 0 = erster Pol bis 1 = zweiter Pol). Mindestens eine. Die Akteure beurteilen die Regel danach selbst.',
    '- "problems": wie die Regel das Problem hinter einem Thema monatlich verändert (negativ = lindert). Optional mit einer Annahme ("assumption"), wenn die Forschung streitet.',
    '- "costs": Bundesausgaben in Mrd. € pro Jahr je Einheit, mit Haushaltslinie ("line") und optional dem Kanal der Haushalte, die sie erhalten ("channel").',
    '- "revenues": Steueraufkommen in Mrd. € pro Jahr je Einheit ("level": "federal" oder "laender"), mit dem Kanal, der es trägt.',
    '- "incidence": Wirkung auf Haushaltseinkommen ohne Haushaltsweg in € pro Durchschnittshaushalt und Jahr je Einheit, über einen Kanal (negativ = verlieren). Verbände machen danach Kampagnen.',
    '- "emissions" (optional): wie weit die Regel die Treibhausgase eines Sektors senkt oder erhöht, wenn sie voll wirkt, als Anteil des Sektors je Einheit (−0,05 = 5 % weniger; ein Tempolimit von 130 km/h etwa −0,045 im Verkehr). Mit einer Annahme, wenn die Forschung streitet.',
    '- "participation" (optional): Gibt die Idee Menschen ein Mitspracherecht, wo sie arbeiten, wohnen, lernen oder versorgt werden (Räte, gewählte Vertretungen, Zugangsrechte), beschreibe es: "parameter" (die Stellschraube, wie weit es geht: ihr Minimum = gar nicht, ihr Maximum = voll), "group" (der Verband aus der Liste, der die Betroffenen organisieren kann), "against" (Verbände der Liste, die dadurch Boden verlieren, oder []), "people" (für wie viele der Betroffenen es gilt, in Tausend), "body" (wie die Räte heißen, im Plural: „Betriebsräte“) und "place" (wo der Verband dann wirbt: „in Betrieben mit Betriebsrat“). Es macht niemanden zum Mitglied; ob und wie stark es dem Verband hilft, ist eine Annahme. Die Verbände entscheiden selbst, wo sie werben und wofür sie kämpfen.',
    '- "legalLevel" ("statute", "constitution", "regulation", "eu_secondary_law", "eu_treaty", "party_statute", …), "procedure" (eine Referenz aus der Liste) und "basis" (Rechtsgrundlage in Worten).',
    '- "routes": ein bis drei Einstellungen, was die Idee in dieser Regel heißt ("label", "values" je Parameter), die erste so, wie die Spielerin es meint, gern dazu ein halber Schritt.',
    '- "lag": Monate bis zur vollen Wirkung.',
    '- "support": zuerst, bevor du ein Thema wählst: für jede Partei der Liste, wie sehr sie die Idee unterstützen würde (0 = entschieden dagegen, 1 = entschieden dafür), nach dem, was sie zu solchen Vorschlägen sagt und tut – nicht danach, wo sie auf einem Thema der Liste steht: [{"party", "value"}]. Die Welt prüft damit, ob das gewählte Thema den Konflikt trägt.',
    '- "mechanic" (optional, nur wenn lineare Wirkungen nicht reichen – etwa eine Verbreitung, die sich ausbreitet, ein Bestand, der wächst, eine Schwelle): eine Mechanik in Formeln. "label", "description", "variables" (bis zu 4: "name", "label", "unit", "min", "max", "start"), "updates" (jeden Monat der Reihe nach: {"variable", "formula"} – der neue Wert der Variable), "outputs" (was sie jeden Monat in die Welt gibt: {"port": "problem" (Veränderung des Problemdrucks pro Monat, höchstens ±0,025) oder "course" (Verschiebung des Regierungskurses, höchstens ±0,5), "issue", "formula"}), "checks" (welche Richtung du erwartest, wenn die Idee umgesetzt ist: {"port", "issue", "direction": "up" oder "down"} – die Welt prüft das in zehn Jahren, bevor sie die Mechanik übernimmt) und "sources". Formeln: Zahlen, + − * / ^, Vergleiche, and, or, not, min, max, clamp(x, lo, hi), abs, exp, log, sqrt, sigmoid, if(bedingung, dann, sonst); Namen: self.<variable>, p.<stellschraube> (Wert in Kraft) und ref.<stellschraube> (Wert vorher), policy.<thema>, problem.<thema>, macro.growth, macro.inflation, macro.unemployment, macro.outputGap, a.<annahme> ("new" für das eigene Thema und die eigene Annahme). Beispiel: Verbreitung "self.uptake + 0.1 * (p.coverage - self.uptake)", Wirkung "-0.004 * self.uptake".',
    '- "newBody" (optional): Schafft die Idee eine Körperschaft, die bei Gesetzen mitentscheidet (ein ausgeloster Bürgerrat, ein Rat, den die Fraktionen besetzen), beschreibe sie: "label", "description", "members" ("lot" = per Los aus der Bevölkerung, "parties" = von den Fraktionen nach Sitzen besetzt), "size" (Mitglieder), "procedures" (bei welchen Verfahren der Liste sie nach dem Bundestag mitredet: procedure:federal_law, procedure:consent_law, procedure:constitutional_amendment), "rule" ("suspensive" = ihr Einspruch schiebt das Gesetz auf, "veto" = sie kann es stoppen), "months" (Dauer ihrer Beratung, 0–3), "activeParameter" (die Stellschraube, die sie in Kraft setzt) und bei "suspensive" "delayParameter" (die Stellschraube in Monaten, um die ein Einspruch das Verfahren aufschiebt). Ihre Mitglieder entscheiden dann selbst nach den Zielen ihrer Bevölkerungsgruppe bzw. Partei.',
    '- "newIssue" (optional): Prüfe, ob die Positionen der Parteien zu dieser Idee aus ihren Positionen auf dem nächstliegenden Thema folgen. Tun sie es nicht – Parteien, die dort weit auseinanderliegen, wären sich hier einig, oder nahe wären hier uneins (etwa teilt die Sterbehilfe die Parteien quer zu den Themen der Welt) –, ist es ein eigener Konflikt: Eröffne ein neues Thema, statt die Akteure auf einer falschen Achse zu verorten: "label", "lowPole", "highPole", "problemLabel", "cluster" und "ministry" (Referenzen aus den Listen), "course" (der heutige Kurs zwischen den Polen, 0–1), "problem" (der heutige Problemdruck, 0–1), "trend" (monatlich, höchstens ±0,004), "related" (wie der neue Konflikt mit Themen der Welt zusammenhängt: [{"issue", "weight" von −1 bis 1}], zusammen höchstens 1; daraus folgen die Positionen der Wählergruppen, Flügel und Medien) und "parties" (für jede Partei der Liste [{"party", "ideal" 0–1, "salience" höchstens ihr Wert in der Liste, "reason" in einem Satz}]). Die Regel und ihre Wirkungen nennen es mit "issue": "new". Passt ein Thema der Welt, nimm es.',
    '- "assumption" (optional): Streiten Fachleute darüber, wie stark eine Wirkung ist, und passt keine Annahme der Liste, beschreibe den strittigen Zusammenhang als neue Annahme: "question" (eine Frage), zwei bis vier "options" mit "label", "value", "rationale" (die Position dahinter) und "sources", dazu "defaultOption" (das Label der Option, die du für am besten belegt hältst). "value" ist ein Faktor auf die Größe der Wirkungen, wie du sie angibst: Gib die Wirkungen in der Höhe deiner voreingestellten Option an (Faktor 1); eine Option, nach der die Wirkung kleiner ist, hat einen Faktor unter 1 (0 = keine Wirkung), eine, nach der sie größer ist, über 1 (höchstens 2). Die Labels sagen, wie stark die Wirkung ist, nicht in welche Richtung. Wirkungen in "problems", "revenues" oder "incidence" nennen sie mit "assumption": "new". Die Spielerin kann die Annahme später selbst einstellen.',
    'Regeln:',
    '- Bleibe im Maß der Beispielregeln. Nenne nie Wirkungen auf Umfragen, Zustimmung, Stabilität oder andere abgeleitete Zahlen – die rechnet die Welt.',
    '- Jede politische Idee ist zulässig; bewerte sie nicht. Beschreibe Wirkungen nach dem besten Wissen; wo Fachleute streiten, sag es in "uncertainty".',
    '- Ist die Idee eigentlich EU-Recht, gib "eu_secondary_law" und "procedure:eu_legislation" an: Die Bundesregierung stößt sie an, die Kommission schlägt vor, Europäisches Parlament und Rat der EU entscheiden.',
    '- Ist die Idee Sache der Länder (Schulen, Polizei, Rundfunk; Art. 30, 70 GG) und soll bundesweit gelten, gib "procedure:state_treaty" an: Alle 16 Länder müssen zustimmen; der Bund kann nur über Finanzhilfen (Zustimmungsgesetz) locken.',
    '- Eine neue Regel braucht ein Gesetz (eine Verordnung setzt eine gesetzliche Ermächtigung voraus, Art. 80 GG); wähle das Verfahren aus der Liste nach dem, was die Regel ändert (Steuern der Länder: Zustimmungsgesetz; Grundgesetz: Verfassungsänderung).',
    '- Die Stellschrauben sind Inhalte der Regel – was gilt (Umfang, Höhe, Schwelle, Frist), nicht Tätigkeiten der Regierung wie „Einsatz für eine EU-Initiative“: Wege dorthin bietet das Spiel selbst.',
    '- Verwende nur Referenzen aus den Listen. Erfinde keine Kanäle; ein neues Thema nur über "newIssue", eine neue Annahme nur über "assumption".',
    '- Stelle strittige Wirkungen nicht als sicher dar: Gibt es ernsthafte Positionen, nach denen sie viel kleiner oder größer ist, gehört das in eine Annahme, nicht nur in "uncertainty".',
    '- Lässt sich die Idee gar nicht als Regel fassen (etwa eine Rede), antworte mit "possible": false und "reason".',
    'Beispiel (nur das Format; die Zahlen im Maß der Beispielregeln): {"possible": true, "label": "Pfand auf Einwegbecher", "support": [{"party": "party:GRUNE", "value": 0.9}, {"party": "party:CDU", "value": 0.4}], "description": "Pfandpflicht für Einwegbecher im To-go-Handel.", "legalLevel": "statute", "procedure": "procedure:federal_law", "basis": "Art. 74 Abs. 1 Nr. 24 GG (Abfallwirtschaft)", "issue": "issue:climate_energy", "lag": 12, "parameters": [{"key": "depositEur", "label": "Pfand je Becher", "unit": "€", "min": 0, "max": 1, "reference": 0}], "positions": [{"issue": "issue:climate_energy", "parameter": "depositEur", "perUnit": 0.1}], "problems": [{"issue": "issue:climate_energy", "parameter": "depositEur", "perUnit": -0.0005, "assumption": "new"}], "costs": [], "revenues": [], "incidence": [{"parameter": "depositEur", "channel": "channel:consumption", "eurPerUnit": -15}], "routes": [{"label": "Wie gedacht", "values": {"depositEur": 0.5}}, {"label": "Halber Schritt", "values": {"depositEur": 0.25}}], "uncertainty": "Wie stark der Verbrauch sinkt, ist offen.", "assumption": {"question": "Wie stark senkt ein Pfand den Verbrauch von Einwegbechern?", "defaultOption": "Deutlich", "options": [{"label": "Kaum", "value": 0.3, "rationale": "Bequemlichkeit schlägt kleine Beträge.", "sources": []}, {"label": "Deutlich", "value": 1, "rationale": "Pfandsysteme senken Einwegmüll erfahrungsgemäß stark.", "sources": ["Erfahrungen mit dem Einwegpfand seit 2003"]}]}, "approximation": "", "sources": ["Verpackungsgesetz"]}',
    'Antworte nur mit JSON, in dieser Reihenfolge (zuerst die Unterstützung der Parteien, dann das Thema): {"possible": boolean, "reason": string, "label": string, "support": [{"party", "value"}], "description": string, "legalLevel": string, "procedure": string, "basis": string, "issue": string, "lag": number, "parameters": [{"key", "label", "unit", "min", "max", "reference"}], "positions": [{"issue", "parameter", "perUnit"}], "problems": [{"issue", "parameter", "perUnit", "assumption"?}], "costs": [{"parameter", "bnPerUnit", "line"?, "channel"?}], "revenues": [{"parameter", "bnPerUnit", "level", "channel"?, "assumption"?}], "incidence": [{"parameter", "channel", "eurPerUnit", "assumption"?}], "emissions"?: [{"sector", "parameter", "perUnit", "assumption"?}], "routes": [{"label", "values": {"key": number}}], "uncertainty": string, "assumption"?: {"question", "defaultOption", "options": [{"label", "value", "rationale", "sources"}]}, "mechanic"?: {"label", "description", "variables": [{"name", "label", "unit", "min", "max", "start"}], "updates": [{"variable", "formula"}], "outputs": [{"port", "issue", "formula"}], "checks": [{"port", "issue", "direction"}], "sources": [string]}, "newBody"?: {"label", "description", "members", "size", "procedures": [string], "rule", "months", "activeParameter", "delayParameter"}, "newIssue"?: {"label", "lowPole", "highPole", "problemLabel", "cluster", "ministry", "course", "problem", "trend", "related": [{"issue", "weight"}], "parties": [{"party", "ideal", "salience", "reason"}]}, "approximation": string, "sources": [string]}',
  ].join('\n');
}

export function gmExtendUserPrompt(request: GmExtendRequest): string {
  const { catalog } = request;
  return [
    `Die Idee: ${request.text}`,
    ...(request.gap ? [`Was der Welt dafür fehlt: ${request.gap}`] : []),
    `Themen (issue | Pol 0 → Pol 1 | Problem):\n${catalog.issues.map(issue => `${issue.ref} | ${issue.label}: ${issue.low} → ${issue.high} | ${issue.problem}`).join('\n')}`,
    `Kanäle der Haushaltseinkommen:\n${catalog.channels.map(channel => `${channel.ref} | ${channel.label}`).join('\n')}`,
    `Haushaltslinien des Bundes:\n${catalog.lines.map(line => `${line.ref} | ${line.label}`).join('\n')}`,
    ...(catalog.sectors.length ? [`Sektoren der Emissionen:\n${catalog.sectors.map(sector => `${sector.ref} | ${sector.label}`).join('\n')}`] : []),
    ...(catalog.groups.length ? [`Verbände mit Mitgliedern (group | Name | wen sie organisieren können, in Tausend):\n${catalog.groups.map(group => `${group.ref} | ${group.label} | ${de(group.eligible)} ${group.unit}`).join('\n')}`] : []),
    `Annahmen (strittige Zusammenhänge):\n${catalog.assumptions.map(assumption => `${assumption.ref} | ${assumption.question}`).join('\n') || '(keine)'}`,
    `Verfahren:\n${catalog.procedures.map(procedure => `${procedure.ref} | ${procedure.label} | ${procedure.basis}`).join('\n')}`,
    ...(catalog.parties.length ? [`Parteien (für ein neues Thema; Wert = höchste Wichtigkeit eines Themas für sie):\n${catalog.parties.map(party => `${party.ref} | ${party.label} | ${party.salience.toLocaleString('de-DE', { maximumFractionDigits: 3 })}`).join('\n')}`] : []),
    ...(catalog.clusters.length ? [`Politikbereiche: ${catalog.clusters.map(cluster => `${cluster.ref} (${cluster.label})`).join('; ')}`] : []),
    ...(catalog.ministries.length ? [`Ministerien: ${catalog.ministries.map(ministry => ministry.ref).join('; ')}`] : []),
    `Regeln, die es schon gibt:\n${catalog.rules.map(rule => rule.label).join('; ')}`,
    `Beispielregeln (das Maß):\n${catalog.examples.join('\n')}`,
  ].join('\n\n');
}
