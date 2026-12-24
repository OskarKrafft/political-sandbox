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
 * Where experts disagree how strong an effect is, the draft brings its own
 * contested assumption (M4, second slice): options as factors on the effects
 * that name it. It enters the world's assumptions with the rule, the player
 * sets it like the scenario's own, explanations name it, and a replay can hold
 * it at another option to show what it changed (L8 over a grown rule).
 *
 * Where no issue of the world captures the idea's conflict, the draft opens a
 * new policy dimension with it (M4, third slice; `grown-issues.ts`).
 *
 * Not yet (stepping stones, gap register G11): new actors, new procedures,
 * generated mechanics as code, EU legislation (EU regulations are played as
 * national law, and say so).
 */

import type { Actor, Assumption, GmBillChange, GmMove, GmProvenance, Institution, LogEntry, RuleDraft, World } from '@/lib/types/world';
import { normalizeRuleDraft, RULE_LIMITS, type RuleAnswer, type RuleCatalog } from '@/lib/modules/rule-smith';
import { POLICY_CLUSTER_DISPLAY_NAMES } from '@/lib/types/enums';
import { householdSegments } from './distribution';
import { addIssue } from './grown-issues';
import { attachMechanic, testMechanic, type MechanicTest } from './generated';
import { actorsOfKind, partyIds } from './model';
import { groupDative } from './party-names';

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
  industry: 'Industriebeschäftigte',
};

/**
 * The procedures a drafted rule can name: how rules change in this world. Not
 * the executive: a rule the world does not know yet has no statutory
 * authorisation an ordinance could rest on (Art. 80 Abs. 1 GG), so it needs a
 * law first (owner's live run, October 15: an EU-wide chatbot ban passed as
 * "Regierungshandeln" in two months).
 */
const RULE_PROCEDURES = ['federal_law', 'consent_law', 'constitutional_amendment', 'party_statute', 'state_treaty', 'eu_legislation', 'eu_treaty'];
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

/**
 * The assumptions a drafted effect may rest on: those whose options are
 * factors on an effect (the scenario's assumptions on problems, yields and
 * incomes, and those of rules the world grew), not the weights of opinion or
 * the economy, which would mean something else on a rule's effect.
 */
const FACTOR_USES = new Set(['problems', 'public_finances', 'distribution', 'emissions']);
const isFactor = (assumption: Assumption) => assumption.usedBy.some(use => FACTOR_USES.has(use))
  && assumption.options.every(option => option.value >= 0 && option.value <= RULE_LIMITS.assumptionFactor);

/** What the rule smith may refer to in this world. */
export function ruleCatalog(world: World): RuleCatalog {
  const exposures = new Set(householdSegments(world).flatMap(segment => Object.keys(segment.household?.exposure ?? {})));
  const channels = [...new Set([...Object.keys(CHANNEL_LABELS), ...exposures])].filter(channel => exposures.has(channel) || !exposures.size);
  return {
    issues: Object.values(world.issues).map(issue => ({ ref: `issue:${issue.id}`, label: issue.label, low: issue.lowPole, high: issue.highPole, problem: issue.problemLabel, cluster: issue.cluster, ministry: issue.ministry })),
    channels: channels.map(channel => ({ ref: `channel:${channel}`, label: CHANNEL_LABELS[channel] ?? channel })),
    lines: (world.fiscal?.lines ?? []).map(line => ({ ref: `line:${line.id}`, label: line.label })),
    assumptions: Object.values(world.assumptions).filter(isFactor).map(assumption => ({ ref: `assumption:${assumption.id}`, question: assumption.question })),
    procedures: RULE_PROCEDURES.filter(id => world.procedures?.[id]).map(id => ({ ref: `procedure:${id}`, label: world.procedures![id].label, basis: world.procedures![id].legalBasis ?? '' })),
    rules: Object.values(world.institutions).map(institution => ({ ref: `rule:${institution.id}`, label: institution.label })),
    examples: EXAMPLES.map(id => world.institutions[id]).filter((institution): institution is Institution => !!institution).map(example),
    parties: partyIds(world).map(party => ({
      ref: `party:${party}`, label: world.actors[party].displayName, salience: Math.max(0, ...Object.values(world.actors[party].preferences.salience)),
      ideals: Object.fromEntries(Object.entries(world.actors[party].preferences.ideal).filter(([, value]) => value >= 0 && value <= 1)),
    })),
    clusters: [...new Set(Object.values(world.issues).map(issue => issue.cluster))].map(cluster => ({ ref: `cluster:${cluster}`, label: POLICY_CLUSTER_DISPLAY_NAMES[cluster] ?? cluster })),
    ministries: [...new Set([...Object.keys(world.meta.ministries), ...Object.values(world.issues).map(issue => issue.ministry)])].map(ministry => ({ ref: `ministry:${ministry}`, label: ministry })),
    sectors: (world.emissions?.sectors ?? []).map(sector => ({ ref: `sector:${sector.id}`, label: sector.label })),
    groups: actorsOfKind(world, 'interest_group').flatMap(group => {
      if (!group.organisation) return [];
      const right = Object.values(world.institutions).find(institution => institution.participation?.group === group.id)?.participation;
      const assumption = right && (right.assumption ?? 'tenant_say');
      return [{ ref: `group:${group.id}`, label: group.displayName, eligible: group.organisation.eligible, unit: group.organisation.unit, ...(assumption && world.assumptions[assumption] ? { assumption } : {}) }];
    }),
  };
}

/** A draft back in the answer's shape, so that the world can check it with the same rules as the server. */
function asAnswer(draft: RuleDraft): RuleAnswer {
  const ref = (assumption: string | undefined) => (assumption && assumption === draft.assumption?.id ? { assumption: 'new' } : assumption ? { assumption } : {});
  const topic = (issue: string) => (issue === draft.newIssue?.id ? 'new' : issue);
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const ownAsNew = (formula: string) => {
    let text = formula;
    if (draft.newIssue) text = text.replace(new RegExp(`\\b(policy|problem)\\.${escape(draft.newIssue.id)}\\b`, 'g'), '$1.new');
    if (draft.assumption) text = text.replace(new RegExp(`\\ba\\.${escape(draft.assumption.id)}\\b`, 'g'), 'a.new');
    return text;
  };
  const grown = draft.newIssue;
  return {
    possible: true, reason: '', label: draft.label, description: draft.description, legalLevel: draft.legalLevel, procedure: draft.procedure, basis: draft.basis,
    issue: topic(draft.issue), lag: draft.lag,
    parameters: Object.entries(draft.parameters).map(([key, definition]) => ({ key, ...definition })),
    positions: draft.positions.map(position => ({ ...position, issue: topic(position.issue) })),
    problems: draft.problems.map(problem => ({ issue: topic(problem.issue), parameter: problem.parameter, perUnit: problem.perUnit, ...ref(problem.assumption) })),
    costs: draft.costs.map(cost => ({ parameter: cost.parameter, bnPerUnit: cost.bnPerUnit, ...(cost.line ? { line: cost.line } : {}), ...(cost.channel ? { channel: cost.channel } : {}) })),
    revenues: draft.revenues.map(revenue => ({ parameter: revenue.parameter, bnPerUnit: revenue.bnPerUnit, level: revenue.level, ...(revenue.channel ? { channel: revenue.channel } : {}), ...ref(revenue.assumption) })),
    incidence: draft.incidence.map(effect => ({ parameter: effect.parameter, channel: effect.channel, eurPerUnit: effect.eurPerUnit, ...ref(effect.assumption) })),
    emissions: (draft.emissions ?? []).map(effect => ({ sector: effect.sector, parameter: effect.parameter, perUnit: effect.perUnit, ...ref(effect.assumption) })),
    routes: draft.routes, uncertainty: draft.uncertainty, support: [],
    ...(draft.participation ? { participation: {
      parameter: draft.participation.parameter, group: draft.participation.group, against: draft.participation.against ?? [], people: draft.participation.people,
      body: draft.participation.body ?? '', place: draft.participation.place ?? '', ...ref(draft.participation.assumption),
    } } : {}),
    ...(draft.assumption ? { assumption: { question: draft.assumption.question, defaultOption: draft.assumption.options.find(option => option.id === draft.assumption!.defaultOption)?.label, options: draft.assumption.options } } : {}),
    ...(draft.mechanic ? { mechanic: {
      label: draft.mechanic.label, description: draft.mechanic.description, variables: draft.mechanic.variables,
      // The draft's own issue and assumption as "new", so that a renamed draft names them again.
      updates: draft.mechanic.updates.map(update => ({ variable: update.variable, formula: ownAsNew(update.formula) })),
      outputs: draft.mechanic.outputs.map(output => ({ port: output.port, issue: topic(output.issue), formula: ownAsNew(output.formula) })),
      checks: draft.mechanic.checks.map(check => ({ port: check.port, issue: topic(check.issue), direction: check.direction })),
      sources: draft.mechanic.sources,
    } } : {}),
    ...(draft.newBody ? { newBody: {
      label: draft.newBody.label, description: draft.newBody.description, members: draft.newBody.members, size: draft.newBody.size,
      procedures: draft.newBody.procedures.map(procedure => `procedure:${procedure}`), rule: draft.newBody.rule === 'majority_cast' ? 'veto' : 'suspensive',
      months: draft.newBody.months, activeParameter: draft.newBody.activeParameter, delayParameter: draft.newBody.delayParameter ?? '',
    } } : {}),
    ...(grown ? { newIssue: {
      label: grown.label, lowPole: grown.lowPole, highPole: grown.highPole, problemLabel: grown.problemLabel, cluster: `cluster:${grown.cluster}`, ministry: `ministry:${grown.ministry}`,
      course: grown.course, problem: grown.problem, trend: grown.trend, related: grown.related,
      parties: Object.entries(grown.parties).map(([party, position]) => ({ party, ...position })),
    } } : {}),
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
  // The self-test before a mechanic is attached: one that fails stays out, the rule comes without it (architecture B.7).
  const tested = result.draft.mechanic ? mechanicTest(world, result.draft) : null;
  if (tested && !tested.passed) {
    const { mechanic: _mechanic, ...rest } = result.draft;
    void _mechanic;
    result.draft = { ...rest, notes: [...rest.notes, `Die Mechanik „${result.draft.mechanic!.label}“ bestand den Selbsttest nicht und wird nicht übernommen: ${tested.failure}`] };
  }
  let id = result.draft.id;
  for (let suffix = 2; world.institutions[id] || world.assumptions[id] || world.actors[id]; suffix++) id = `${result.draft.id}_${suffix}`;
  // The draft's own assumption takes the rule's id, and its effects follow it.
  const renamed = <T extends { assumption?: string }>(effect: T): T => (effect.assumption && effect.assumption === result.draft.assumption?.id ? { ...effect, assumption: id } : effect);
  return {
    ...result.draft, id,
    problems: result.draft.problems.map(renamed), revenues: result.draft.revenues.map(renamed), incidence: result.draft.incidence.map(renamed),
    ...(result.draft.participation ? { participation: renamed(result.draft.participation) } : {}),
    ...(result.draft.assumption ? { assumption: { ...result.draft.assumption, id } } : {}),
    ...(result.draft.newBody ? { newBody: { ...result.draft.newBody, id } } : {}),
    ...(result.draft.mechanic ? { mechanic: { ...result.draft.mechanic, rule: id } } : {}),
    notes: [...new Set([...draft.notes, ...result.draft.notes])],
  };
}

/**
 * The self-test of a draft's mechanic (architecture B.7): ten years alone, at
 * today's value of the rule and at the idea's (the first route). Null for a
 * draft without one.
 */
export function mechanicTest(world: World, draft: RuleDraft): MechanicTest | null {
  if (!draft.mechanic) return null;
  // The draft's own issue and assumption are not in the world yet: the test sees their starting values.
  const sandbox: World = {
    ...world,
    variables: { ...world.variables, ...(draft.newIssue ? { [`policy.${draft.newIssue.id}`]: draft.newIssue.course, [`problem.${draft.newIssue.id}`]: draft.newIssue.problem } : {}) },
    assumptions: draft.assumption ? { ...world.assumptions, [draft.assumption.id]: { ...draft.assumption, usedBy: [], current: draft.assumption.defaultOption } } : world.assumptions,
    issues: draft.newIssue ? { ...world.issues, [draft.newIssue.id]: { ...draft.newIssue, problemTrend: draft.newIssue.trend, provenance: 'generated' } } : world.issues,
  };
  return testMechanic(sandbox, draft.mechanic, draft.parameters, draft.routes[0]?.values ?? {});
}

/** The draft's own assumption as it enters the world: used by the mechanics of the effects that name it, at its default. */
export function assumptionFromDraft(draft: RuleDraft): Assumption | null {
  if (!draft.assumption) return null;
  const names = (effects: { assumption?: string }[]) => effects.some(effect => effect.assumption === draft.assumption!.id);
  const usedBy = [names(draft.problems) && 'problems', names(draft.revenues) && 'public_finances', names(draft.incidence) && 'distribution', names(draft.emissions ?? []) && 'emissions', names(draft.participation ? [draft.participation] : []) && 'organisations'].filter((use): use is string => !!use);
  return { ...draft.assumption, usedBy, current: draft.assumption.defaultOption };
}

/** The institution a draft becomes: today's values in force, nothing changed yet. */
export function institutionFromDraft(draft: RuleDraft): Institution {
  const values = Object.fromEntries(Object.entries(draft.parameters).map(([key, definition]) => [key, definition.reference]));
  return {
    id: draft.id, label: draft.label, description: draft.description, legalLevel: draft.legalLevel, issue: draft.issue,
    parameters: { ...values }, effective: { ...values }, ramps: {},
    parameterDefinitions: draft.parameters, implementationLag: draft.lag,
    positionEffects: draft.positions, problemEffects: draft.problems, costs: draft.costs, revenues: draft.revenues, incidence: draft.incidence, review: [],
    ...(draft.emissions?.length ? { emissions: draft.emissions.map(effect => ({ ...effect })) } : {}),
    ...(draft.participation ? { participation: { ...draft.participation } } : {}),
    history: [], provenance: 'generated', amendment: draft.procedure, ...(draft.basis ? { amendmentBasis: draft.basis } : {}),
    ...(draft.newBody ? { stage: {
      body: draft.newBody.id, label: draft.newBody.label, procedures: draft.newBody.procedures, rule: draft.newBody.rule, months: draft.newBody.months,
      activeParameter: draft.newBody.activeParameter, ...(draft.newBody.delayParameter ? { delayParameter: draft.newBody.delayParameter } : {}),
    } } : {}),
  };
}

/** The body a draft creates, as an actor: an assembly whose members decide by their segment's or party's ideals. */
export function bodyFromDraft(draft: RuleDraft): Actor | null {
  const body = draft.newBody;
  if (!body) return null;
  return {
    id: body.id, kind: 'assembly', displayName: body.label, identity: body.description, weight: body.size,
    preferences: { ideal: {}, salience: {} }, traits: {}, redLines: [], memory: [],
    assembly: { members: body.members, size: body.size },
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
  const assumption = assumptionFromDraft(entry.draft);
  // A new policy dimension enters first: the rule's effects work on it.
  if (entry.draft.newIssue && !world.issues[entry.draft.newIssue.id]) {
    const next = structuredClone(world);
    addIssue(next, entry.draft.newIssue);
    world = next;
  }
  const body = bodyFromDraft(entry.draft);
  const grown: World = {
    ...world,
    ...(body && !world.actors[body.id] ? { actors: { ...world.actors, [body.id]: body } } : {}),
    institutions: { ...world.institutions, [entry.draft.id]: institutionFromDraft(entry.draft) },
    ...(assumption && !world.assumptions[assumption.id] ? { assumptions: { ...world.assumptions, [assumption.id]: assumption } } : {}),
    log: [...world.log, entry],
  };
  if (!entry.draft.mechanic) return grown;
  // The mechanic last: its formulas read the rule, the issue and the assumption it came with.
  const next = { ...grown, variables: { ...grown.variables }, variableDefinitions: { ...grown.variableDefinitions } };
  attachMechanic(next, entry.draft.mechanic);
  return next;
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
 * costs or raises, whose incomes it touches, who can organise more easily.
 */
export function describeRule(world: World, draft: RuleDraft): { policy: string[]; problems: string[]; money: string[]; incomes: string[]; climate: string[]; organising: string[] } {
  const route = draft.routes[0]?.values ?? {};
  // An effect resting on an assumption is shown as the world will compute it: under the option in force (the draft's own: its default).
  const own = (id: string | undefined) => (id && draft.assumption?.id === id && !world.assumptions[id] ? assumptionFromDraft(draft) : null);
  const assumptionNamed = (id: string | undefined) => (id ? world.assumptions[id] ?? own(id) ?? undefined : undefined);
  const factor = (id: string | undefined) => {
    const assumption = assumptionNamed(id);
    return assumption ? assumption.options.find(option => option.id === assumption.current)?.value ?? 1 : 1;
  };
  const units = (parameter: string) => (route[parameter] ?? draft.parameters[parameter]?.reference ?? 0) - (draft.parameters[parameter]?.reference ?? 0);
  const issue = (id: string) => world.issues[id] ?? (draft.newIssue?.id === id ? draft.newIssue : undefined);
  const policy = draft.positions.flatMap(effect => {
    const shift = effect.perUnit * units(effect.parameter);
    if (Math.abs(shift) < 1e-6 || !issue(effect.issue)) return [];
    return [`${issue(effect.issue).label}: Richtung „${shift > 0 ? issue(effect.issue).highPole : issue(effect.issue).lowPole}“ (${signed(shift * 100, 0)} Punkte)`];
  });
  const problems = draft.problems.flatMap(effect => {
    const change = effect.perUnit * units(effect.parameter);
    if (Math.abs(change) < 1e-7 || !issue(effect.issue)) return [];
    const assumption = assumptionNamed(effect.assumption);
    return [`${change < 0 ? 'Lindert' : 'Verschärft'}: ${issue(effect.issue).problemLabel}${assumption ? ` (je nach Annahme „${assumption.question}“)` : ''}`];
  });
  const money = [
    ...draft.costs.map(effect => effect.bnPerUnit * units(effect.parameter)).filter(value => Math.abs(value) >= 0.05).map(value => `${value > 0 ? 'Kostet' : 'Spart'} den Bund ${Math.abs(value).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Mrd. € im Jahr`),
    ...draft.revenues.map(effect => ({ value: effect.bnPerUnit * units(effect.parameter) * factor(effect.assumption), level: effect.level })).filter(entry => Math.abs(entry.value) >= 0.05)
      .map(entry => `${entry.value > 0 ? 'Bringt' : 'Kostet'} ${entry.level === 'laender' ? 'den Ländern' : 'dem Bund'} ${Math.abs(entry.value).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Mrd. € Steuern im Jahr`),
  ];
  const incomes = draft.incidence.flatMap(effect => {
    const value = effect.eurPerUnit * units(effect.parameter) * factor(effect.assumption);
    if (Math.abs(value) < 1) return [];
    return [`${CHANNEL_LABELS[effect.channel] ?? effect.channel}: ${signed(value, 0)} € je Haushalt und Jahr im Schnitt`];
  });
  // Emissions: the share at full effect, and what it is in the sector today.
  const climate = (draft.emissions ?? []).flatMap(effect => {
    const share = effect.perUnit * units(effect.parameter) * factor(effect.assumption);
    const sector = world.emissions?.sectors.find(entry => entry.id === effect.sector);
    if (Math.abs(share) < 0.002 || !sector) return [];
    const now = world.variables[`emissions.${sector.id}`] ?? sector.startMt;
    return [`${sector.label}: ${signed(share * 100, 1)} % Treibhausgase, wenn die Regel voll wirkt (rund ${Math.abs(Math.round(share * now)).toLocaleString('de-DE')} Mio. t im Jahr)`];
  });
  // Who it lets organise, and who loses ground by it (L10, T5).
  const { participation } = draft;
  const more = participation ? units(participation.parameter) : 0;
  const name = (id: string) => groupDative(world.actors[id]?.displayName ?? id);
  const organising = participation && Math.abs(more) > 1e-9 ? [
    `${participation.body ?? 'Räte'}: Sich bei ${name(participation.group)} zu organisieren wird ${more > 0 ? 'leichter' : 'schwerer'}${assumptionNamed(participation.assumption) ? ' (je nach Annahme)' : ''}`,
    ...(participation.against?.length ? [`Boden ${more > 0 ? 'verlieren' : 'gewinnen'}: ${participation.against.map(id => world.actors[id]?.displayName ?? id).join(', ')}`] : []),
  ] : [];
  return { policy, problems, money, incomes, climate, organising };
}
