/**
 * The world grows (vision Section 5, job 3; data model, rule smith; M4, first
 * slice, data level; owner, October 15: "Ja, mit Ideen-Modus").
 *
 * A rule the world did not know, drafted by the Game Master in the world's
 * own grammar (`lib/modules/rule-smith.ts`), checked again here against the
 * world and added as an institution with provenance `generated`. From then on
 * it is an ordinary rule: bills set its parameters, procedures decide them by
 * the actors' own preferences, interest groups campaign on its incomes, its
 * effects work through the declarative mechanics, and "Warum?" explains them.
 * Other parties can propose changes to it like to any rule (pillar 2).
 *
 * The addition is a logged input (`extension`): a replay adds the rule again
 * from the logged draft, at the same month, without asking a model (pillar 9).
 *
 * Not yet (stepping stones, gap register G11): new issue dimensions with every
 * actor's position, new actors, new assumptions, generated mechanics as code,
 * EU legislation (EU regulations are played as national law, and say so).
 */

import type { GmBillChange, GmMove, GmProvenance, Institution, LogEntry, RuleDraft, World } from '@/lib/types/world';
import { normalizeRuleDraft, type RuleAnswer, type RuleCatalog } from '@/lib/modules/rule-smith';
import { householdSegments } from './distribution';

type ExtensionEntry = Extract<LogEntry, { kind: 'extension' }>;

/** Distribution channels in words (the households' exposure in the scenario). */
export const CHANNEL_LABELS: Record<string, string> = {
  consumption: 'Verbrauch (Preise und Verbrauchsteuern)',
  top_income: 'Hohe Einkommen',
  wealth: 'Vermögen und Kapitalerträge',
  business: 'Unternehmen und Selbstständige',
  low_wages: 'Niedriglöhne',
  wages: 'Löhne und Gehälter',
  pensions: 'Renten',
  transfers: 'Sozialleistungen',
  per_capita: 'Pro Kopf an alle',
  rent: 'Mieterinnen und Mieter',
  families: 'Familien mit Kindern',
  public_services: 'Öffentliche Leistungen',
};

/**
 * The procedures a drafted rule can name: how rules change in this world. Not
 * the executive: a rule the world does not know yet has no statutory
 * authorisation an ordinance could rest on (Art. 80 Abs. 1 GG), so it needs a
 * law first (owner's live run, October 15: an EU-wide chatbot ban passed as
 * "Regierungshandeln" in two months).
 */
const RULE_PROCEDURES = ['federal_law', 'consent_law', 'constitutional_amendment', 'party_statute', 'eu_treaty'];
/** Rules of the scenario that show the scale a drafted rule stays within. */
const EXAMPLES = ['minimum_wage', 'rent_regulation', 'public_housing', 'wealth_tax', 'climate_social_fund'];

const n = (value: number) => String(Math.round(value * 10_000) / 10_000);

/** One of the world's rules in the compact form the rule smith reads as its scale. */
function example(institution: Institution): string {
  const parameters = Object.entries(institution.parameterDefinitions).map(([key, definition]) => `${key} ${n(definition.min)}–${n(definition.max)} ${definition.unit} (heute ${n(definition.reference)})`).join(', ');
  const parts = [
    `rule:${institution.id} | ${institution.label} | ${parameters}`,
    ...institution.positionEffects.map(effect => `Position ${effect.issue} ${n(effect.perUnit)} je Einheit ${effect.parameter}`),
    ...institution.problemEffects.map(effect => `Problem ${effect.issue} ${n(effect.perUnit)}/Monat je Einheit ${effect.parameter}${effect.assumption ? ` (Annahme ${effect.assumption})` : ''}`),
    ...institution.costs.map(effect => `Kosten ${n(effect.bnPerUnit)} Mrd. €/Jahr je Einheit ${effect.parameter}${effect.line ? ` (${effect.line})` : ''}`),
    ...(institution.revenues ?? []).map(effect => `Aufkommen ${n(effect.bnPerUnit)} Mrd. €/Jahr je Einheit ${effect.parameter} (${effect.level})`),
    ...(institution.incidence ?? []).map(effect => `Einkommen ${effect.channel} ${n(effect.eurPerUnit)} €/Haushalt/Jahr je Einheit ${effect.parameter}`),
  ];
  return parts.join(' | ');
}

/** What the rule smith may refer to in this world. */
export function ruleCatalog(world: World): RuleCatalog {
  const exposures = new Set(householdSegments(world).flatMap(segment => Object.keys(segment.household?.exposure ?? {})));
  const channels = [...new Set([...Object.keys(CHANNEL_LABELS), ...exposures])].filter(channel => exposures.has(channel) || !exposures.size);
  return {
    issues: Object.values(world.issues).map(issue => ({ ref: `issue:${issue.id}`, label: issue.label, low: issue.lowPole, high: issue.highPole, problem: issue.problemLabel })),
    channels: channels.map(channel => ({ ref: `channel:${channel}`, label: CHANNEL_LABELS[channel] ?? channel })),
    lines: (world.fiscal?.lines ?? []).map(line => ({ ref: `line:${line.id}`, label: line.label })),
    assumptions: Object.values(world.assumptions).map(assumption => ({ ref: `assumption:${assumption.id}`, question: assumption.question })),
    procedures: RULE_PROCEDURES.filter(id => world.procedures?.[id]).map(id => ({ ref: `procedure:${id}`, label: world.procedures![id].label, basis: world.procedures![id].legalBasis ?? '' })),
    rules: Object.values(world.institutions).map(institution => ({ ref: `rule:${institution.id}`, label: institution.label })),
    examples: EXAMPLES.map(id => world.institutions[id]).filter((institution): institution is Institution => !!institution).map(example),
  };
}

/** A draft back in the answer's shape, so that the world can check it with the same rules as the server. */
function asAnswer(draft: RuleDraft): RuleAnswer {
  return {
    possible: true, reason: '', label: draft.label, description: draft.description, legalLevel: draft.legalLevel, procedure: draft.procedure, basis: draft.basis,
    issue: draft.issue, lag: draft.lag,
    parameters: Object.entries(draft.parameters).map(([key, definition]) => ({ key, ...definition })),
    positions: draft.positions, problems: draft.problems,
    costs: draft.costs.map(cost => ({ parameter: cost.parameter, bnPerUnit: cost.bnPerUnit, ...(cost.line ? { line: cost.line } : {}), ...(cost.channel ? { channel: cost.channel } : {}) })),
    revenues: draft.revenues.map(revenue => ({ parameter: revenue.parameter, bnPerUnit: revenue.bnPerUnit, level: revenue.level, ...(revenue.channel ? { channel: revenue.channel } : {}) })),
    incidence: draft.incidence, routes: draft.routes, uncertainty: draft.uncertainty,
    ...(draft.approximation ? { approximation: draft.approximation } : {}), sources: draft.sources,
  };
}

/**
 * Checks a draft against this world (the client may hold an old or altered
 * one): the same validation as the server, a free id, and the notes of both.
 * Null when no rule remains.
 */
export function checkRuleDraft(world: World, draft: RuleDraft): RuleDraft | null {
  const result = normalizeRuleDraft(asAnswer(draft), ruleCatalog(world));
  if (!result || !('draft' in result)) return null;
  let id = result.draft.id;
  for (let suffix = 2; world.institutions[id]; suffix++) id = `${result.draft.id}_${suffix}`;
  return { ...result.draft, id, notes: [...new Set([...draft.notes, ...result.draft.notes])] };
}

/** The institution a draft becomes: today's values in force, nothing changed yet. */
export function institutionFromDraft(draft: RuleDraft): Institution {
  const values = Object.fromEntries(Object.entries(draft.parameters).map(([key, definition]) => [key, definition.reference]));
  return {
    id: draft.id, label: draft.label, description: draft.description, legalLevel: draft.legalLevel, issue: draft.issue,
    parameters: { ...values }, effective: { ...values }, ramps: {},
    parameterDefinitions: draft.parameters, implementationLag: draft.lag,
    positionEffects: draft.positions, problemEffects: draft.problems, costs: draft.costs, revenues: draft.revenues, incidence: draft.incidence, review: [],
    history: [], provenance: 'generated', amendment: draft.procedure, ...(draft.basis ? { amendmentBasis: draft.basis } : {}),
  };
}

/**
 * Adds a drafted rule to the world (an input, logged with the model's
 * provenance). Returns the world unchanged when the draft does not hold.
 */
export function extendWorld(world: World, draft: RuleDraft, intent: string, provenance: GmProvenance): World {
  const checked = checkRuleDraft(world, draft);
  if (!checked) return world;
  const entry: ExtensionEntry = { id: `extension:${world.meta.round}:${world.log.length}`, round: world.meta.round, kind: 'extension', intent, draft: checked, ...provenance };
  return applyExtensionEntry(world, entry);
}

/** Applies a logged extension (live and on replay). */
export function applyExtensionEntry(world: World, entry: ExtensionEntry): World {
  if (world.institutions[entry.draft.id]) return { ...world, log: [...world.log, entry] };
  return { ...world, institutions: { ...world.institutions, [entry.draft.id]: institutionFromDraft(entry.draft) }, log: [...world.log, entry] };
}

/** The rules the world grew, oldest first, with the idea each was drafted for. */
export function grownRules(world: World): { institution: Institution; entry: ExtensionEntry }[] {
  return world.log
    .filter((entry): entry is ExtensionEntry => entry.kind === 'extension')
    .flatMap(entry => (world.institutions[entry.draft.id] ? [{ institution: world.institutions[entry.draft.id], entry }] : []));
}

/** What the idea means as bills on the rule: one route per setting the draft names. */
export function ruleRoutes(draft: RuleDraft): GmMove[] {
  return draft.routes.map(route => {
    const changes: GmBillChange[] = Object.entries(route.values).map(([parameter, value]) => ({ institution: draft.id, parameter, value }));
    return {
      kind: 'bill' as const, label: route.label, changes,
      rationale: `Neue Regel dieser Welt: ${draft.label}.${draft.approximation ? ' Annäherung.' : ''}`,
      ...(draft.approximation ? { approximate: true } : {}),
    };
  });
}

const signed = (value: number, digits = 1) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${Math.abs(value).toLocaleString('de-DE', { maximumFractionDigits: digits })}`;

/**
 * What a drafted rule does, in words, at its first route (the idea as meant):
 * which way it moves policy, which problems it eases or sharpens, what it
 * costs or raises, whose incomes it touches.
 */
export function describeRule(world: World, draft: RuleDraft): { policy: string[]; problems: string[]; money: string[]; incomes: string[] } {
  const route = draft.routes[0]?.values ?? {};
  const units = (parameter: string) => (route[parameter] ?? draft.parameters[parameter]?.reference ?? 0) - (draft.parameters[parameter]?.reference ?? 0);
  const issue = (id: string) => world.issues[id];
  const policy = draft.positions.flatMap(effect => {
    const shift = effect.perUnit * units(effect.parameter);
    if (Math.abs(shift) < 1e-6 || !issue(effect.issue)) return [];
    return [`${issue(effect.issue).label}: Richtung „${shift > 0 ? issue(effect.issue).highPole : issue(effect.issue).lowPole}“ (${signed(shift * 100, 0)} Punkte)`];
  });
  const problems = draft.problems.flatMap(effect => {
    const change = effect.perUnit * units(effect.parameter);
    if (Math.abs(change) < 1e-7 || !issue(effect.issue)) return [];
    const assumption = effect.assumption ? world.assumptions[effect.assumption] : undefined;
    return [`${change < 0 ? 'Lindert' : 'Verschärft'}: ${issue(effect.issue).problemLabel}${assumption ? ` (je nach Annahme „${assumption.question}“)` : ''}`];
  });
  const money = [
    ...draft.costs.map(effect => effect.bnPerUnit * units(effect.parameter)).filter(value => Math.abs(value) >= 0.05).map(value => `${value > 0 ? 'Kostet' : 'Spart'} den Bund ${Math.abs(value).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Mrd. € im Jahr`),
    ...draft.revenues.map(effect => ({ value: effect.bnPerUnit * units(effect.parameter), level: effect.level })).filter(entry => Math.abs(entry.value) >= 0.05)
      .map(entry => `${entry.value > 0 ? 'Bringt' : 'Kostet'} ${entry.level === 'laender' ? 'den Ländern' : 'dem Bund'} ${Math.abs(entry.value).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Mrd. € Steuern im Jahr`),
  ];
  const incomes = draft.incidence.flatMap(effect => {
    const value = effect.eurPerUnit * units(effect.parameter);
    if (Math.abs(value) < 1) return [];
    return [`${CHANNEL_LABELS[effect.channel] ?? effect.channel}: ${signed(value, 0)} € je Haushalt und Jahr im Schnitt`];
  });
  return { policy, problems, money, incomes };
}
