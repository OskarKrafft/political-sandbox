// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { parseRuleDraft } from '@/lib/modules/rule-smith';
import { governmentState } from '../test-helpers';
import { enactChanges, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { checkRuleDraft, extendWorld, mechanicTest, ruleCatalog } from './extensions';
import { compileMechanic, genVariable, PORT_LIMITS, portVariable } from './generated';
import { mechanicsOf } from './mechanics';
import { TRANSFER_ACCOUNTS } from './grown-issues.fixture';

const PROVENANCE = { model: 'gpt-test', hash: 'abc' };
type Answer = typeof TRANSFER_ACCOUNTS;
const withMechanic = (mechanic: Partial<Answer['mechanic']>): Answer => ({ ...TRANSFER_ACCOUNTS, mechanic: { ...TRANSFER_ACCOUNTS.mechanic, ...mechanic } });

function draftFor(world: World, answer: Record<string, unknown> = TRANSFER_ACCOUNTS) {
  const result = parseRuleDraft(answer, { catalog: ruleCatalog(world) });
  if (!result || !('draft' in result)) throw new Error(`no draft: ${JSON.stringify(result)}`);
  return result.draft;
}

describe('mechanics the Game Master writes as formulas (vision 6.3; architecture B.7)', () => {
  it('holds a mechanic to the names the world offers it: formulas that parse, ports and issues it knows, checks on its outputs', () => {
    const world = governmentState(3).world!;
    const draft = draftFor(world);
    expect(draft.mechanic).toEqual({
      rule: draft.id, label: 'Verbreitung der Transferkonten', description: expect.stringMatching(/^Die Nutzung wächst/),
      variables: [{ name: 'uptake', label: 'Nutzung', unit: 'Anteil', min: 0, max: 1, start: 0 }],
      updates: [{ variable: 'uptake', formula: 'self.uptake + 0.08 * (p.coverage - self.uptake)' }],
      outputs: [{ port: 'problem', issue: 'pensions_social', formula: '-0.003 * self.uptake' }],
      checks: [{ port: 'problem', issue: 'pensions_social', direction: 'down' }],
      sources: ['Erfahrungen mit Pix (Brasilien)'],
    });
    // A formula may read only what a mechanic may: not the polls, not a parameter the rule lacks, not code.
    const bad = draftFor(world, withMechanic({
      updates: [{ variable: 'uptake', formula: 'self.uptake + poll.SPD' }, { variable: 'uptake', formula: 'p.speed' }, { variable: 'uptake', formula: 'eval(1)' }, { variable: 'missing', formula: '1' }],
      outputs: [...TRANSFER_ACCOUNTS.mechanic.outputs, { port: 'problem', issue: 'issue:space', formula: '1' }],
    }));
    expect(bad.mechanic!.updates).toEqual([]);
    expect(bad.notes).toEqual(expect.arrayContaining([
      'Eine Formel der Mechanik „Verbreitung der Transferkonten“ wurde weggelassen: „poll.SPD“ ist kein Wert, den eine Mechanik lesen darf.',
      'Eine Formel der Mechanik „Verbreitung der Transferkonten“ wurde weggelassen: die Regel hat keine Stellschraube „speed“.',
      'Eine Formel der Mechanik „Verbreitung der Transferkonten“ wurde weggelassen: Die Funktion „eval“ gibt es nicht (erlaubt: min, max, clamp, abs, exp, log, sqrt, sigmoid, if).',
      '2 Teile der Mechanik „Verbreitung der Transferkonten“ bezogen sich auf etwas, das sie nicht hat, und wurden weggelassen.',
    ]));
    // Without an output nothing reaches the world: no mechanic.
    expect(draftFor(world, withMechanic({ outputs: [] })).mechanic).toBeUndefined();
  });

  it('tests a mechanic before it is attached: ten years, every value finite, the expected directions', () => {
    const world = governmentState(3).world!;
    const passed = mechanicTest(world, draftFor(world))!;
    expect(passed.passed).toBe(true);
    const output = passed.outputs[0];
    expect(output).toMatchObject({ port: 'problem', issue: 'pensions_social', today: 0 });
    expect(output.idea).toBeLessThan(-0.1);
    // The direction the Game Master claims must hold.
    const wrong = mechanicTest(world, draftFor(world, withMechanic({ checks: [{ port: 'problem', issue: 'issue:pensions_social', direction: 'up' }] })))!;
    expect(wrong).toMatchObject({ passed: false, failure: 'Erwartet war, dass die Idee den Problemdruck bei „Rente & soziale Sicherheit“ erhöht; in zehn Jahren senkt sie ihn.' });
    // A formula that cannot be computed fails the test, and the rule comes without its mechanic.
    const broken = draftFor(world, withMechanic({ updates: [{ variable: 'uptake', formula: 'self.uptake / (p.coverage - p.coverage)' }] }));
    expect(mechanicTest(world, broken)).toMatchObject({ passed: false, failure: expect.stringMatching(/^Die Mechanik ließ sich nicht durchrechnen: Die Formel ergibt keinen endlichen Wert/) });
    const checked = checkRuleDraft(world, broken)!;
    expect(checked.mechanic).toBeUndefined();
    expect(checked.notes.at(-1)).toMatch(/^Die Mechanik „Verbreitung der Transferkonten“ bestand den Selbsttest nicht und wird nicht übernommen/);
  });

  it('runs as an ordinary mechanic once attached: its own variables, bounded ports, declared reads, before the problems (multi-round)', () => {
    const start = governmentState(3).world!;
    const draft = draftFor(start);
    const world = extendWorld(start, draft, 'Digitale Transferkonten', PROVENANCE);
    expect(world.mechanics).toEqual([draft.mechanic]);
    expect(world.variables[genVariable(draft.id, 'uptake')]).toBe(0);
    const compiled = compileMechanic(draft.mechanic!);
    expect(compiled).toMatchObject({ id: `gen:${draft.id}`, phase: 29, reads: [], writes: [genVariable(draft.id, 'uptake'), portVariable('problem', 'pensions_social', draft.id)], assumptions: [] });
    const ids = mechanicsOf(world).map(mechanic => mechanic.id);
    expect(ids.indexOf(`gen:${draft.id}`)).toBe(ids.indexOf('problems') - 1);

    // At today's value nothing moves; in force, uptake spreads and the problem eases against the world without the rule.
    let idle = world;
    for (let month = 0; month < 6; month++) idle = stepWorld(idle);
    expect(idle.variables[genVariable(draft.id, 'uptake')]).toBe(0);
    let enacted = enactChanges(world, [{ kind: 'set_parameter', institution: draft.id, parameter: 'coverage', value: 1 }], { id: 'accounts', title: 'Transferkonten' }).world;
    let plain = start;
    const uptake: number[] = [];
    for (let month = 0; month < 24; month++) {
      enacted = stepWorld(enacted);
      plain = stepWorld(plain);
      uptake.push(enacted.variables[genVariable(draft.id, 'uptake')]);
    }
    for (let month = 1; month < uptake.length; month++) expect(uptake[month]).toBeGreaterThan(uptake[month - 1]);
    expect(uptake.at(-1)).toBeGreaterThan(0.8);
    expect(enacted.variables[portVariable('problem', 'pensions_social', draft.id)]).toBeCloseTo(-0.003 * uptake.at(-1)!, 10);
    expect(enacted.variables['problem.pensions_social']).toBeLessThan(plain.variables['problem.pensions_social']);
    expect(Object.values(enacted.variables).every(Number.isFinite)).toBe(true);

    // A port never exceeds the scale of the world's rules, whatever the formula says.
    const loud = extendWorld(start, draftFor(start, withMechanic({ outputs: [{ port: 'problem', issue: 'issue:pensions_social', formula: '-5' }], checks: [] })), 'Laut', PROVENANCE);
    expect(stepWorld(loud).variables[portVariable('problem', 'pensions_social', draftFor(start).id)]).toBe(-PORT_LIMITS.problem);

    // Replayed from the log without a model: the same mechanic, the same values.
    const rebuilt = rebuildWorld(idle, SCENARIO_2025)!;
    expect(rebuilt.mechanics).toEqual(idle.mechanics);
    expect(rebuilt.variables).toEqual(idle.variables);
  });
});
