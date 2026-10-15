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
import type { LegalLevel, RuleDraft } from '@/lib/types/world';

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
} as const;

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

const num = z.number().finite();
const ruleAnswerSchema = z.object({
  possible: z.boolean().default(true),
  /** Why no rule can express the idea (then the rest is ignored). */
  reason: z.string().max(800).default(''),
  label: z.string().max(120).default(''),
  description: z.string().max(600).default(''),
  legalLevel: z.string().max(40).default('statute'),
  procedure: z.string().max(120).default(''),
  basis: z.string().max(400).default(''),
  issue: z.string().max(120).default(''),
  lag: num.default(6),
  parameters: z.array(z.object({ key: z.string().max(40), label: z.string().max(120), unit: z.string().max(40).default(''), min: num, max: num, reference: num })).max(6).default([]),
  positions: z.array(z.object({ issue: z.string().max(120), parameter: z.string().max(40), perUnit: num })).max(10).default([]),
  problems: z.array(z.object({ issue: z.string().max(120), parameter: z.string().max(40), perUnit: num, assumption: z.string().max(160).optional() })).max(10).default([]),
  costs: z.array(z.object({ parameter: z.string().max(40), bnPerUnit: num, line: z.string().max(120).optional(), channel: z.string().max(120).optional() })).max(10).default([]),
  revenues: z.array(z.object({ parameter: z.string().max(40), bnPerUnit: num, level: z.enum(['federal', 'laender']).default('federal'), channel: z.string().max(120).optional() })).max(10).default([]),
  incidence: z.array(z.object({ parameter: z.string().max(40), channel: z.string().max(120), eurPerUnit: num })).max(10).default([]),
  routes: z.array(z.object({ label: z.string().max(60), values: z.record(z.string(), num) })).max(6).default([]),
  uncertainty: z.string().max(900).default(''),
  approximation: z.string().max(600).optional(),
  sources: z.array(z.string().max(240)).max(8).default([]),
});
export type RuleAnswer = z.infer<typeof ruleAnswerSchema>;

const strip = (ref: string | undefined, prefix: string): string => (ref ?? '').trim().replace(new RegExp(`^${prefix}:`), '');
const camel = (key: string): string => {
  const joined = key.trim().replace(/[^A-Za-z0-9]+(.)?/g, (_, next: string | undefined) => (next ? next.toUpperCase() : ''));
  return (joined.charAt(0).toLowerCase() + joined.slice(1)).replace(/^[0-9]+/, '').slice(0, 32);
};
const de = (value: number) => value.toLocaleString('de-DE', { maximumFractionDigits: 4 });

export type RuleResult = { draft: RuleDraft } | { refused: string };

/**
 * Holds a drafted rule to the catalog and to the scale of the scenario's
 * rules. Unknown references are dropped, oversized effects scaled down, values
 * held to their ranges — each with a note. Returns null when no rule remains
 * (no known issue, no parameter, no effect on policy, no route).
 */
export function normalizeRuleDraft(answer: RuleAnswer, catalog: RuleCatalog): RuleResult | null {
  if (!answer.possible) return answer.reason.trim() ? { refused: answer.reason.trim() } : null;
  const notes: string[] = [];
  const issues = new Set(catalog.issues.map(issue => strip(issue.ref, 'issue')));
  const channels = new Set(catalog.channels.map(channel => strip(channel.ref, 'channel')));
  const lines = new Set(catalog.lines.map(line => strip(line.ref, 'line')));
  const assumptions = new Set(catalog.assumptions.map(assumption => strip(assumption.ref, 'assumption')));
  const procedures = new Map(catalog.procedures.map(procedure => [strip(procedure.ref, 'procedure'), procedure]));

  const label = answer.label.trim();
  const issue = strip(answer.issue, 'issue');
  if (!label || !issues.has(issue)) return null;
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
  const keys = new Map(answer.parameters.map(candidate => [candidate.key, camel(candidate.key)]));
  const parameterOf = (key: string): string | null => {
    const mapped = keys.get(key) ?? camel(key);
    return parameters[mapped] ? mapped : null;
  };
  if (!Object.keys(parameters).length) return null;
  const range = (key: string) => parameters[key].max - parameters[key].min;

  // Effects: known references only, held to the scale of the scenario's rules.
  let dropped = 0;
  const bound = (key: string, perUnit: number, limit: number, what: string): number => {
    const full = Math.abs(perUnit) * range(key);
    if (full <= limit) return perUnit;
    notes.push(`${what} war größer als bei jeder Regel dieser Welt und wurde auf deren Maß begrenzt.`);
    return Math.sign(perUnit) * (limit / range(key));
  };
  const take = <T,>(list: T[]) => list.slice(0, RULE_LIMITS.effectsPerKind);

  const positions = take(answer.positions.flatMap(effect => {
    const parameter = parameterOf(effect.parameter);
    const target = strip(effect.issue, 'issue');
    if (!parameter || !issues.has(target) || effect.perUnit === 0) { dropped++; return []; }
    return [{ issue: target, parameter, perUnit: bound(parameter, effect.perUnit, RULE_LIMITS.position, 'Die Wirkung auf die Politik') }];
  }));
  if (!positions.length) return null;
  const problems = take(answer.problems.flatMap(effect => {
    const parameter = parameterOf(effect.parameter);
    const target = strip(effect.issue, 'issue');
    if (!parameter || !issues.has(target) || effect.perUnit === 0) { dropped++; return []; }
    const assumption = effect.assumption ? strip(effect.assumption, 'assumption') : undefined;
    if (assumption && !assumptions.has(assumption)) notes.push(`Die Annahme „${assumption}“ kennt die Welt nicht; die Wirkung gilt ohne sie.`);
    return [{ issue: target, parameter, perUnit: bound(parameter, effect.perUnit, RULE_LIMITS.problem, 'Die Wirkung auf den Problemdruck'), ...(assumption && assumptions.has(assumption) ? { assumption } : {}) }];
  }));
  const costs = take(answer.costs.flatMap(effect => {
    const parameter = parameterOf(effect.parameter);
    if (!parameter || effect.bnPerUnit === 0) { dropped++; return []; }
    const line = effect.line ? strip(effect.line, 'line') : undefined;
    const channel = effect.channel ? strip(effect.channel, 'channel') : undefined;
    return [{ parameter, bnPerUnit: bound(parameter, effect.bnPerUnit, RULE_LIMITS.costBn, 'Die Kosten'), ...(line && lines.has(line) ? { line } : {}), ...(channel && channels.has(channel) ? { channel } : {}) }];
  }));
  const revenues = take(answer.revenues.flatMap(effect => {
    const parameter = parameterOf(effect.parameter);
    if (!parameter || effect.bnPerUnit === 0) { dropped++; return []; }
    const channel = effect.channel ? strip(effect.channel, 'channel') : undefined;
    return [{ parameter, bnPerUnit: bound(parameter, effect.bnPerUnit, RULE_LIMITS.revenueBn, 'Das Aufkommen'), level: effect.level, ...(channel && channels.has(channel) ? { channel } : {}) }];
  }));
  const incidence = take(answer.incidence.flatMap(effect => {
    const parameter = parameterOf(effect.parameter);
    const channel = strip(effect.channel, 'channel');
    if (!parameter || !channels.has(channel) || effect.eurPerUnit === 0) { dropped++; return []; }
    return [{ parameter, channel, eurPerUnit: bound(parameter, effect.eurPerUnit, RULE_LIMITS.incidenceEur, 'Die Wirkung auf die Einkommen') }];
  }));
  if (dropped) notes.push(dropped === 1 ? 'Eine Wirkung bezog sich auf etwas, das die Welt nicht kennt, und wurde weggelassen.' : `${dropped} Wirkungen bezogen sich auf etwas, das die Welt nicht kennt, und wurden weggelassen.`);

  // Routes: what the idea means in the rule's parameters, held to their ranges.
  const routes: RuleDraft['routes'] = [];
  for (const route of answer.routes) {
    if (routes.length >= RULE_LIMITS.routes) break;
    const values: Record<string, number> = {};
    for (const [key, value] of Object.entries(route.values)) {
      const parameter = parameterOf(key);
      if (!parameter) continue;
      values[parameter] = Math.min(parameters[parameter].max, Math.max(parameters[parameter].min, value));
    }
    if (!Object.entries(values).some(([key, value]) => value !== parameters[key].reference)) continue;
    routes.push({ label: route.label.trim() || `Weg ${routes.length + 1}`, values });
  }
  if (!routes.length) return null;

  // The legal level and the procedure the world can run; EU legislation is played as national law for now.
  let legalLevel = (LEGAL_LEVELS as string[]).includes(answer.legalLevel) ? answer.legalLevel as LegalLevel : 'statute';
  let procedure = strip(answer.procedure, 'procedure');
  let approximation = answer.approximation?.trim() || undefined;
  if (legalLevel === 'eu_secondary_law' && !procedures.has('eu_legislation')) {
    legalLevel = 'statute';
    if (!procedures.has(procedure) || procedure === 'eu_treaty') procedure = 'federal_law';
    approximation = [approximation, 'Eigentlich EU-Recht: Das Gesetzgebungsverfahren der EU (Kommission, Rat, Parlament) kennt diese Welt noch nicht; gespielt wird die Regel als deutsches Gesetz.'].filter(Boolean).join(' ');
  }
  if (!procedures.has(procedure)) {
    const fallback = legalLevel === 'constitution' ? 'constitutional_amendment' : legalLevel === 'regulation' ? 'executive' : legalLevel === 'party_statute' ? 'party_statute' : 'federal_law';
    if (procedure) notes.push(`Das Verfahren „${procedure}“ kennt die Welt nicht; es gilt ${procedures.get(fallback)?.label ?? fallback}.`);
    procedure = procedures.has(fallback) ? fallback : 'federal_law';
  }

  return {
    draft: {
      id: ruleId(label), label, description: answer.description.trim(), legalLevel, procedure,
      basis: answer.basis.trim() || procedures.get(procedure)?.basis || '', issue,
      lag: Math.round(Math.min(RULE_LIMITS.lagMonths, Math.max(0, answer.lag))),
      parameters, positions, problems, costs, revenues, incidence, routes,
      uncertainty: answer.uncertainty.trim(), ...(approximation ? { approximation } : {}),
      sources: answer.sources.map(source => source.trim()).filter(Boolean), notes,
    },
  };
}

/** Validates the model's answer; null when it cannot be read or no rule remains. */
export function parseRuleDraft(raw: unknown, request: Pick<GmExtendRequest, 'catalog'>): RuleResult | null {
  const parsed = ruleAnswerSchema.safeParse(raw);
  if (!parsed.success) return null;
  return normalizeRuleDraft(parsed.data, request.catalog);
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
    '- "problems": wie die Regel das Problem hinter einem Thema monatlich verändert (negativ = lindert). Optional mit einer bestehenden Annahme ("assumption"), wenn die Forschung streitet.',
    '- "costs": Bundesausgaben in Mrd. € pro Jahr je Einheit, mit Haushaltslinie ("line") und optional dem Kanal der Haushalte, die sie erhalten ("channel").',
    '- "revenues": Steueraufkommen in Mrd. € pro Jahr je Einheit ("level": "federal" oder "laender"), mit dem Kanal, der es trägt.',
    '- "incidence": Wirkung auf Haushaltseinkommen ohne Haushaltsweg in € pro Durchschnittshaushalt und Jahr je Einheit, über einen Kanal (negativ = verlieren). Verbände machen danach Kampagnen.',
    '- "legalLevel" ("statute", "constitution", "regulation", "eu_secondary_law", "eu_treaty", "party_statute", …), "procedure" (eine Referenz aus der Liste) und "basis" (Rechtsgrundlage in Worten).',
    '- "routes": ein bis drei Einstellungen, was die Idee in dieser Regel heißt ("label", "values" je Parameter), die erste so, wie die Spielerin es meint, gern dazu ein halber Schritt.',
    '- "lag": Monate bis zur vollen Wirkung.',
    'Regeln:',
    '- Bleibe im Maß der Beispielregeln. Nenne nie Wirkungen auf Umfragen, Zustimmung, Stabilität oder andere abgeleitete Zahlen – die rechnet die Welt.',
    '- Jede politische Idee ist zulässig; bewerte sie nicht. Beschreibe Wirkungen nach dem besten Wissen; wo Fachleute streiten, sag es in "uncertainty".',
    '- Ist die Idee eigentlich EU-Recht, gib "eu_secondary_law" an und erkläre in "approximation", was die nationale Annäherung vereinfacht.',
    '- Verwende nur Referenzen aus den Listen. Erfinde keine Themen, Kanäle oder Annahmen.',
    '- Lässt sich die Idee gar nicht als Regel fassen (etwa eine Rede), antworte mit "possible": false und "reason".',
    'Antworte nur mit JSON: {"possible": boolean, "reason": string, "label": string, "description": string, "legalLevel": string, "procedure": string, "basis": string, "issue": string, "lag": number, "parameters": [{"key", "label", "unit", "min", "max", "reference"}], "positions": [{"issue", "parameter", "perUnit"}], "problems": [{"issue", "parameter", "perUnit", "assumption"?}], "costs": [{"parameter", "bnPerUnit", "line"?, "channel"?}], "revenues": [{"parameter", "bnPerUnit", "level", "channel"?}], "incidence": [{"parameter", "channel", "eurPerUnit"}], "routes": [{"label", "values": {"key": number}}], "uncertainty": string, "approximation": string, "sources": [string]}',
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
