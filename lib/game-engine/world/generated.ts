/**
 * Generated mechanics (vision 6.3; architecture B.7, decided October 26).
 *
 * The Game Master writes a mechanic as formulas (`formula.ts`) when a rule's
 * linear effects cannot express what it does: adoption that spreads, a stock
 * that builds up, a threshold. The engine treats it as content of the world,
 * not as part of the engine:
 *
 * - sandboxed: its formulas see only the names the engine supplies — its own
 *   variables, its rule's parameters, the government course, problems, four
 *   macro values and assumptions — and run in the engine's interpreter (no
 *   clock, network, file system or randomness; always terminating);
 * - contract-bound: it runs as an ordinary mechanic whose reads, writes and
 *   assumptions are derived from its formulas and enforced by the runtime; it
 *   writes only its own variables (`gen.<rule>.<name>`, each with bounds) and
 *   the core mechanics' ports (`port.problem.<issue>.<rule>`, a problem's
 *   change per month; `port.course.<issue>.<rule>`, a shift of the course),
 *   bounded by the scale of the world's rules;
 * - self-tested: before it is attached, it runs for ten years at today's
 *   value of its rule and at the idea's, every value must stay finite and
 *   the directions the Game Master expects must hold;
 * - persisted and replayed: it lives in the save with the rule (the
 *   `extension` entry), and a replay attaches it again without a model.
 *
 * Stepping stones (G11): a mechanic reads only the names above and feeds two
 * ports; actors judging a bill do not foresee its dynamics; tier 2 (code in a
 * QuickJS/WASM sandbox) waits for a mechanic formulas cannot express.
 */

import type { GeneratedMechanic, Institution, MechanicPort, VariableDefinition, World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import { evaluateFormula, FormulaError, formulaNames, parseFormula, type FormulaNode } from './formula';
import { model } from './settings';

/** The macro values a formula may read. */
export const MECHANIC_MACRO = ['macro.growth', 'macro.inflation', 'macro.unemployment', 'macro.outputGap'];
/** The largest port value: a problem's change per month, a shift of the course (the scale of the world's rules). */
export const PORT_LIMITS: Record<MechanicPort, number> = { problem: 0.025, course: 0.5 };
/** Months of the self-test. */
export const TEST_MONTHS = 120;

export const genVariable = (rule: string, name: string) => `gen.${rule}.${name}`;
export const portVariable = (port: MechanicPort, issue: string, rule: string) => `port.${port}.${issue}.${rule}`;

/** What a formula's names refer to, for the contract and the runtime. */
export type NameScope = { variables: Set<string>; parameters: Set<string>; issues: Set<string>; assumptions: Set<string> };

/** Why a name is not available to a mechanic's formulas, or null. */
export function nameProblem(name: string, scope: NameScope): string | null {
  const [head, ...rest] = name.split('.');
  const tail = rest.join('.');
  if (head === 'self') return scope.variables.has(tail) ? null : `die Variable „${tail}“ hat die Mechanik nicht`;
  if (head === 'p' || head === 'ref') return scope.parameters.has(tail) ? null : `die Regel hat keine Stellschraube „${tail}“`;
  if (head === 'policy' || head === 'problem') return scope.issues.has(tail) ? null : `das Thema „${tail}“ kennt die Welt nicht`;
  if (head === 'a') return scope.assumptions.has(tail) ? null : `die Annahme „${tail}“ kennt die Welt nicht`;
  if (MECHANIC_MACRO.includes(name)) return null;
  return `„${name}“ ist kein Wert, den eine Mechanik lesen darf`;
}

const parsed = new Map<string, FormulaNode>();
function formula(source: string): FormulaNode {
  let node = parsed.get(source);
  if (!node) { node = parseFormula(source); parsed.set(source, node); }
  return node;
}

/** The world variables a mechanic reads (the course, problems and macro values its formulas name). */
function readsOf(spec: GeneratedMechanic): string[] {
  const names = new Set<string>();
  for (const source of [...spec.updates.map(update => update.formula), ...spec.outputs.map(output => output.formula)]) {
    for (const name of formulaNames(formula(source))) {
      if (/^(policy|problem)\./.test(name) || MECHANIC_MACRO.includes(name)) names.add(name);
    }
  }
  return [...names].sort();
}

const assumptionsOf = (spec: GeneratedMechanic): string[] =>
  [...new Set([...spec.updates.map(update => update.formula), ...spec.outputs.map(output => output.formula)]
    .flatMap(source => [...formulaNames(formula(source))].filter(name => name.startsWith('a.')).map(name => name.slice(2))))].sort();

/** The parameter values formulas see: the rule's values in force (`p.`) and before (`ref.`). */
function parameterValue(institution: Institution | undefined, name: string): number | undefined {
  if (!institution) return undefined;
  if (name.startsWith('p.')) { const key = name.slice(2); return institution.effective[key] ?? institution.parameters[key]; }
  if (name.startsWith('ref.')) return institution.parameterDefinitions[name.slice(4)]?.reference;
  return undefined;
}

const compiled = new Map<string, MechanicDefinition>();

/**
 * A generated mechanic as one of the engine's mechanics: phase 29, after the
 * economy and the budget and before the problems and the course that read its
 * ports. A formula that fails in a month (a division by zero the self-test did
 * not meet) leaves its value as it was.
 */
export function compileMechanic(spec: GeneratedMechanic): MechanicDefinition {
  const key = JSON.stringify(spec);
  const known = compiled.get(key);
  if (known) return known;
  const ownVariables = spec.variables.map(variable => genVariable(spec.rule, variable.name));
  const ports = spec.outputs.map(output => portVariable(output.port, output.issue, spec.rule));
  const definition: MechanicDefinition = {
    id: `gen:${spec.rule}`, label: spec.label, phase: 29,
    reads: readsOf(spec), writes: [...ownVariables, ...ports], assumptions: assumptionsOf(spec),
    run(ctx) {
      const institution = ctx.world.institutions[spec.rule];
      const value = (name: string): number | undefined => {
        if (name.startsWith('self.')) return ctx.get(genVariable(spec.rule, name.slice(5)));
        if (name.startsWith('p.') || name.startsWith('ref.')) return parameterValue(institution, name);
        if (name.startsWith('a.')) return ctx.assumption(name.slice(2));
        return ctx.get(name);
      };
      const attempt = (source: string): number | null => {
        try { return evaluateFormula(formula(source), value); } catch (error) { if (error instanceof FormulaError) return null; throw error; }
      };
      for (const update of spec.updates) {
        const next = attempt(update.formula);
        if (next !== null) ctx.set(genVariable(spec.rule, update.variable), next);
      }
      for (const output of spec.outputs) ctx.set(portVariable(output.port, output.issue, spec.rule), attempt(output.formula) ?? 0);
    },
  };
  compiled.set(key, definition);
  return definition;
}

/** The world's generated mechanics, compiled, in the order they were attached. */
export const generatedMechanics = (world: World): MechanicDefinition[] => (world.mechanics ?? []).map(compileMechanic);

/** What the generated mechanics feed into a port for an issue this month (the core mechanics add it). */
export function portSum(world: World, get: (id: string) => number, port: MechanicPort, issue: string): number {
  let sum = 0;
  for (const spec of world.mechanics ?? []) {
    for (const output of spec.outputs) if (output.port === port && output.issue === issue) sum += get(portVariable(port, issue, spec.rule));
  }
  return sum;
}

/** Defines a mechanic's variables and ports in a working copy and attaches it (an extension, live and on replay). */
export function attachMechanic(world: World, spec: GeneratedMechanic): void {
  if ((world.mechanics ?? []).some(entry => entry.rule === spec.rule)) return;
  const define = (id: string, definition: Omit<VariableDefinition, 'id' | 'kind' | 'provenance'>, value: number) => {
    world.variableDefinitions = { ...world.variableDefinitions, [id]: { id, ...definition, kind: 'state', provenance: 'generated' } };
    world.variables[id] = value;
  };
  for (const variable of spec.variables) {
    define(genVariable(spec.rule, variable.name), { label: `${spec.label}: ${variable.label}`, unit: variable.unit, min: variable.min, max: variable.max, derivedBy: `gen:${spec.rule}` }, variable.start);
  }
  for (const output of spec.outputs) {
    const limit = PORT_LIMITS[output.port];
    define(portVariable(output.port, output.issue, spec.rule), {
      label: `${spec.label}: ${output.port === 'problem' ? 'Veränderung des Problemdrucks' : 'Verschiebung des Kurses'}`,
      unit: output.port === 'problem' ? 'Index/Monat' : 'Position', min: -limit, max: limit, derivedBy: `gen:${spec.rule}`,
    }, 0);
  }
  world.mechanics = [...(world.mechanics ?? []), spec];
}

export interface MechanicTest {
  passed: boolean;
  /** What failed, said so that the Game Master can revise it. */
  failure?: string;
  /** Each output's total over the test (problem: the summed change; course: the last shift), today and as the idea means it. */
  outputs: { port: MechanicPort; issue: string; today: number; idea: number }[];
}

/**
 * The self-test before attachment: the mechanic alone for ten years, the
 * world's values held at today's (a problem it feeds moves with what it
 * feeds), once with the rule as it is and once as the idea means it. Every
 * value must stay finite and every expected direction must hold, by more than
 * a rounding error.
 */
export function testMechanic(world: World, spec: GeneratedMechanic, parameters: Record<string, { reference: number }>, idea: Record<string, number>): MechanicTest {
  const run = (values: Record<string, number>) => {
    const own: Record<string, number> = Object.fromEntries(spec.variables.map(variable => [variable.name, variable.start]));
    const bounds = Object.fromEntries(spec.variables.map(variable => [variable.name, variable]));
    const local: Record<string, number> = {};
    const totals: Record<string, number> = {};
    const value = (name: string): number | undefined => {
      if (name.startsWith('self.')) return own[name.slice(5)];
      if (name.startsWith('p.')) return values[name.slice(2)];
      if (name.startsWith('ref.')) return parameters[name.slice(4)]?.reference;
      if (name.startsWith('a.')) {
        const assumption = world.assumptions[name.slice(2)];
        return assumption?.options.find(option => option.id === assumption.current)?.value;
      }
      return local[name] ?? world.variables[name];
    };
    for (let month = 0; month < TEST_MONTHS; month++) {
      for (const update of spec.updates) {
        const next = evaluateFormula(formula(update.formula), value);
        own[update.variable] = Math.min(bounds[update.variable].max, Math.max(bounds[update.variable].min, next));
      }
      for (const output of spec.outputs) {
        const limit = PORT_LIMITS[output.port];
        const result = Math.min(limit, Math.max(-limit, evaluateFormula(formula(output.formula), value)));
        const key = `${output.port}:${output.issue}`;
        if (output.port === 'problem') {
          totals[key] = (totals[key] ?? 0) + result;
          const id = `problem.${output.issue}`;
          local[id] = Math.min(0.98, Math.max(0.02, (local[id] ?? world.variables[id] ?? 0.5) + result));
        } else totals[key] = result;
      }
    }
    return totals;
  };
  const today = Object.fromEntries(Object.entries(parameters).map(([key, definition]) => [key, definition.reference]));
  let base: Record<string, number>;
  let meant: Record<string, number>;
  try {
    base = run(today);
    meant = run({ ...today, ...idea });
  } catch (error) {
    if (!(error instanceof FormulaError)) throw error;
    return { passed: false, failure: `Die Mechanik ließ sich nicht durchrechnen: ${error.message}`, outputs: [] };
  }
  const outputs = spec.outputs.map(output => ({ port: output.port, issue: output.issue, today: base[`${output.port}:${output.issue}`] ?? 0, idea: meant[`${output.port}:${output.issue}`] ?? 0 }));
  const epsilon = model(world).generated.directionEpsilon;
  for (const check of spec.checks) {
    const entry = outputs.find(output => output.port === check.port && output.issue === check.issue);
    if (!entry) continue;
    const difference = entry.idea - entry.today;
    const holds = check.direction === 'up' ? difference > epsilon : difference < -epsilon;
    if (!holds) {
      const what = check.port === 'problem' ? `den Problemdruck bei „${world.issues[check.issue]?.label ?? check.issue}“` : `den Kurs bei „${world.issues[check.issue]?.label ?? check.issue}“`;
      return {
        passed: false, outputs,
        failure: `Erwartet war, dass die Idee ${what} ${check.direction === 'up' ? 'erhöht' : 'senkt'}; in zehn Jahren ${Math.abs(difference) <= epsilon ? 'bewegt sie ihn nicht' : `${difference > 0 ? 'erhöht' : 'senkt'} sie ihn`}.`,
      };
    }
  }
  return { passed: true, outputs };
}
