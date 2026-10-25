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
import type { AssumptionOption, LegalLevel, RuleDraft } from '@/lib/types/world';

const text = (max: number) => z.string().max(max);

// ------------------------------------------------------------------
// What the model may refer to
// ------------------------------------------------------------------

export const ruleCatalogSchema = z.object({
  issues: z.array(z.object({ ref: text(120), label: text(160), low: text(240), high: text(240), problem: text(240) })).max(40),
  channels: z.array(z.object({ ref: text(120), label: text(200) })).max(30),
  lines: z.array(z.object({ ref: text(120), label: text(160) })).max(30),
  assumptions: z.array(z.object({ ref: text(160), question: text(400) })).max(60),
  procedures: z.array(z.object({ ref: text(120), label: text(200), basis: text(300) })).max(12),
  /** The rules the world has, so that the draft does not duplicate one. */
  rules: z.array(z.object({ ref: text(160), label: text(300) })).max(200),
  /** A few of the scenario's rules in compact form: the scale to stay within. */
  examples: z.array(text(900)).max(8),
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
  lagMonths: 48,
  /** Options of a new assumption, and the largest factor one may put on the effects that name it. */
  assumptionOptions: 4,
  assumptionFactor: 2,
} as const;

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
  routes: { label: string; values: Record<string, number> }[];
  uncertainty: string;
  /** A contested relationship the world does not have yet; effects name it with "new". */
  assumption?: { question: string; defaultOption?: string; options: { label: string; value: number; rationale: string; sources: string[] }[] };
  approximation?: string;
  sources: string[];
}

const absent = (value: unknown) => (value === null ? undefined : value);
const num = z.preprocess(value => (typeof value === 'string' ? Number(value.replace(/[\s%€]/g, '').replace(',', '.')) : value), z.number().finite());
const words = (max: number) => z.preprocess(value => (typeof value === 'number' ? String(value) : absent(value)), z.string().optional()).transform(value => (value ?? '').trim().slice(0, max));
const maybe = (max: number) => z.preprocess(absent, z.string().optional()).transform(value => value?.trim().slice(0, max) || undefined);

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
    routes: items(source.routes, itemSchemas.routes, 6).map(route => ({
      label: route.label,
      values: Object.fromEntries(Object.entries(route.values).flatMap(([key, value]) => { const parsed = num.safeParse(value); return parsed.success ? [[key, parsed.data]] : []; })),
    })),
    uncertainty: text('uncertainty', 900),
    ...readAssumption(source.assumption),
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

/** A draft; a reasoned refusal from the model; or why the answer does not make a rule of this world. */
export type RuleResult = { draft: RuleDraft } | { refused: string } | { invalid: string };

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

  // References by id ("issue:housing", "housing") or by name ("Wohnen & Mieten").
  const byName = (entries: { ref: string; label: string }[], prefix: string, known: Set<string>) => (value: string | undefined): string => {
    const id = strip(value, prefix);
    if (known.has(id)) return id;
    const wanted = (value ?? '').trim().toLowerCase();
    const found = wanted ? entries.find(entry => entry.label.toLowerCase() === wanted) ?? entries.find(entry => entry.label.toLowerCase().includes(wanted) || wanted.includes(entry.label.toLowerCase())) : undefined;
    return found ? strip(found.ref, prefix) : id;
  };
  const issueOf = byName(catalog.issues, 'issue', issues);
  const channelOf = byName(catalog.channels, 'channel', channels);
  const lineOf = byName(catalog.lines, 'line', lines);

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
  // A new assumption no effect names is the uncertainty of the rule's effect on the problems; without one it is dropped.
  let assumption = own;
  if (own && ![...problems, ...revenues, ...incidence].some(effect => effect.assumption === own.id)) {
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
  // A new rule needs a law: an ordinance rests on a statutory authorisation (Art. 80 Abs. 1 GG) that a rule the world does not know lacks.
  if (legalLevel === 'regulation' || /^(executive|regierungshandeln|verordnung|rechtsverordnung)$/i.test(procedure.trim())) {
    legalLevel = 'statute';
    procedure = 'federal_law';
    notes.push('Eine neue Regel braucht ein Gesetz: Eine Verordnung setzt eine gesetzliche Ermächtigung voraus (Art. 80 Abs. 1 GG), die es dafür noch nicht gibt.');
  }
  if (!procedures.has(procedure)) {
    const fallback = legalLevel === 'constitution' ? 'constitutional_amendment' : legalLevel === 'party_statute' ? 'party_statute' : 'federal_law';
    if (procedure) notes.push(`Das Verfahren „${procedure}“ kennt die Welt nicht; es gilt ${procedures.get(fallback)?.label ?? fallback}.`);
    procedure = procedures.has(fallback) ? fallback : 'federal_law';
  }

  return {
    draft: {
      id, label, description: answer.description.trim(), legalLevel, procedure,
      basis: answer.basis.trim() || procedures.get(procedure)?.basis || '', issue,
      lag: Math.round(Math.min(RULE_LIMITS.lagMonths, Math.max(0, answer.lag))),
      parameters, positions, problems, costs, revenues, incidence, routes,
      uncertainty: answer.uncertainty.trim(), ...(assumption ? { assumption } : {}), ...(approximation ? { approximation } : {}),
      sources: answer.sources.map(source => source.trim()).filter(Boolean), notes: [...new Set(notes)],
    },
  };
}

/** Validates the model's answer; null when it is no JSON object at all. */
export function parseRuleDraft(raw: unknown, request: Pick<GmExtendRequest, 'catalog'>): RuleResult | null {
  const answer = readRuleAnswer(raw);
  return answer ? normalizeRuleDraft(answer, request.catalog) : null;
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
    'Du bist der Regelschmied von „Mehrheiten“, einem Politiksimulationsspiel über Deutschland ab 2025 (die Spielerin führt die SPD in einer Koalition mit der CDU/CSU).',
    'Die Spielerin hat eine Idee, die die Welt noch nicht abbilden kann. Entwirf die fehlende Regel in der Grammatik dieser Welt, damit die Simulation sie wie jede andere Regel behandeln kann: Gesetzentwürfe, Verfahren, Abstimmungen nach den Zielen aller Akteure, Kampagnen der Verbände, Wirkung über Monate.',
    'Die Grammatik:',
    '- "parameters": ein bis drei Stellschrauben mit Bereich ("min", "max") und dem heutigen Wert ("reference", meist der Status quo: 0 oder "nicht eingeführt"). Schlüssel in camelCase.',
    '- "positions": wie weit die Regel die Regierungspolitik auf einem Thema verschiebt ("perUnit" je Einheit des Parameters; das Thema läuft von 0 = erster Pol bis 1 = zweiter Pol). Mindestens eine. Die Akteure beurteilen die Regel danach selbst.',
    '- "problems": wie die Regel das Problem hinter einem Thema monatlich verändert (negativ = lindert). Optional mit einer Annahme ("assumption"), wenn die Forschung streitet.',
    '- "costs": Bundesausgaben in Mrd. € pro Jahr je Einheit, mit Haushaltslinie ("line") und optional dem Kanal der Haushalte, die sie erhalten ("channel").',
    '- "revenues": Steueraufkommen in Mrd. € pro Jahr je Einheit ("level": "federal" oder "laender"), mit dem Kanal, der es trägt.',
    '- "incidence": Wirkung auf Haushaltseinkommen ohne Haushaltsweg in € pro Durchschnittshaushalt und Jahr je Einheit, über einen Kanal (negativ = verlieren). Verbände machen danach Kampagnen.',
    '- "legalLevel" ("statute", "constitution", "regulation", "eu_secondary_law", "eu_treaty", "party_statute", …), "procedure" (eine Referenz aus der Liste) und "basis" (Rechtsgrundlage in Worten).',
    '- "routes": ein bis drei Einstellungen, was die Idee in dieser Regel heißt ("label", "values" je Parameter), die erste so, wie die Spielerin es meint, gern dazu ein halber Schritt.',
    '- "lag": Monate bis zur vollen Wirkung.',
    '- "assumption" (optional): Streiten Fachleute darüber, wie stark eine Wirkung ist, und passt keine Annahme der Liste, beschreibe den strittigen Zusammenhang als neue Annahme: "question" (eine Frage), zwei bis vier "options" mit "label", "value", "rationale" (die Position dahinter) und "sources", dazu "defaultOption" (das Label der Option, die du für am besten belegt hältst). "value" ist ein Faktor auf die Größe der Wirkungen, wie du sie angibst: Gib die Wirkungen in der Höhe deiner voreingestellten Option an (Faktor 1); eine Option, nach der die Wirkung kleiner ist, hat einen Faktor unter 1 (0 = keine Wirkung), eine, nach der sie größer ist, über 1 (höchstens 2). Die Labels sagen, wie stark die Wirkung ist, nicht in welche Richtung. Wirkungen in "problems", "revenues" oder "incidence" nennen sie mit "assumption": "new". Die Spielerin kann die Annahme später selbst einstellen.',
    'Regeln:',
    '- Bleibe im Maß der Beispielregeln. Nenne nie Wirkungen auf Umfragen, Zustimmung, Stabilität oder andere abgeleitete Zahlen – die rechnet die Welt.',
    '- Jede politische Idee ist zulässig; bewerte sie nicht. Beschreibe Wirkungen nach dem besten Wissen; wo Fachleute streiten, sag es in "uncertainty".',
    '- Ist die Idee eigentlich EU-Recht, gib "eu_secondary_law" an und erkläre in "approximation", was die nationale Annäherung vereinfacht.',
    '- Eine neue Regel braucht ein Gesetz (eine Verordnung setzt eine gesetzliche Ermächtigung voraus, Art. 80 GG); wähle das Verfahren aus der Liste nach dem, was die Regel ändert (Steuern der Länder: Zustimmungsgesetz; Grundgesetz: Verfassungsänderung).',
    '- Die Stellschrauben sind Inhalte der Regel – was gilt (Umfang, Höhe, Schwelle, Frist), nicht Tätigkeiten der Regierung wie „Einsatz für eine EU-Initiative“: Wege dorthin bietet das Spiel selbst.',
    '- Verwende nur Referenzen aus den Listen. Erfinde keine Themen oder Kanäle; eine neue Annahme nur über "assumption".',
    '- Stelle strittige Wirkungen nicht als sicher dar: Gibt es ernsthafte Positionen, nach denen sie viel kleiner oder größer ist, gehört das in eine Annahme, nicht nur in "uncertainty".',
    '- Lässt sich die Idee gar nicht als Regel fassen (etwa eine Rede), antworte mit "possible": false und "reason".',
    'Beispiel (nur das Format; die Zahlen im Maß der Beispielregeln): {"possible": true, "label": "Pfand auf Einwegbecher", "description": "Pfandpflicht für Einwegbecher im To-go-Handel.", "legalLevel": "statute", "procedure": "procedure:federal_law", "basis": "Art. 74 Abs. 1 Nr. 24 GG (Abfallwirtschaft)", "issue": "issue:climate_energy", "lag": 12, "parameters": [{"key": "depositEur", "label": "Pfand je Becher", "unit": "€", "min": 0, "max": 1, "reference": 0}], "positions": [{"issue": "issue:climate_energy", "parameter": "depositEur", "perUnit": 0.1}], "problems": [{"issue": "issue:climate_energy", "parameter": "depositEur", "perUnit": -0.0005, "assumption": "new"}], "costs": [], "revenues": [], "incidence": [{"parameter": "depositEur", "channel": "channel:consumption", "eurPerUnit": -15}], "routes": [{"label": "Wie gedacht", "values": {"depositEur": 0.5}}, {"label": "Halber Schritt", "values": {"depositEur": 0.25}}], "uncertainty": "Wie stark der Verbrauch sinkt, ist offen.", "assumption": {"question": "Wie stark senkt ein Pfand den Verbrauch von Einwegbechern?", "defaultOption": "Deutlich", "options": [{"label": "Kaum", "value": 0.3, "rationale": "Bequemlichkeit schlägt kleine Beträge.", "sources": []}, {"label": "Deutlich", "value": 1, "rationale": "Pfandsysteme senken Einwegmüll erfahrungsgemäß stark.", "sources": ["Erfahrungen mit dem Einwegpfand seit 2003"]}]}, "approximation": "", "sources": ["Verpackungsgesetz"]}',
    'Antworte nur mit JSON: {"possible": boolean, "reason": string, "label": string, "description": string, "legalLevel": string, "procedure": string, "basis": string, "issue": string, "lag": number, "parameters": [{"key", "label", "unit", "min", "max", "reference"}], "positions": [{"issue", "parameter", "perUnit"}], "problems": [{"issue", "parameter", "perUnit", "assumption"?}], "costs": [{"parameter", "bnPerUnit", "line"?, "channel"?}], "revenues": [{"parameter", "bnPerUnit", "level", "channel"?, "assumption"?}], "incidence": [{"parameter", "channel", "eurPerUnit", "assumption"?}], "routes": [{"label", "values": {"key": number}}], "uncertainty": string, "assumption"?: {"question", "defaultOption", "options": [{"label", "value", "rationale", "sources"}]}, "approximation": string, "sources": [string]}',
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
    `Annahmen (strittige Zusammenhänge):\n${catalog.assumptions.map(assumption => `${assumption.ref} | ${assumption.question}`).join('\n') || '(keine)'}`,
    `Verfahren:\n${catalog.procedures.map(procedure => `${procedure.ref} | ${procedure.label} | ${procedure.basis}`).join('\n')}`,
    `Regeln, die es schon gibt:\n${catalog.rules.map(rule => rule.label).join('; ')}`,
    `Beispielregeln (das Maß):\n${catalog.examples.join('\n')}`,
  ].join('\n\n');
}
