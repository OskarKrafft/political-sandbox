// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { normalizeRuleDraft, parseRuleDraft, readRuleAnswer, RULE_LIMITS } from '@/lib/modules/rule-smith';
import { governmentState } from '../test-helpers';
import { GameLoop } from '../GameLoop';
import { previewBill } from '../bills';
import { enactChanges, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { checkRuleDraft, describeRule, extendWorld, grownRules, ruleCatalog, ruleRoutes } from './extensions';

const PROVENANCE = { model: 'gpt-test', hash: 'abc' };

/** A chatbot ban as a model might draft it: an EU matter, one effect too large, one reference the world does not know. */
const ANSWER = {
  possible: true, label: 'Verbot generativer KI-Chatbots', description: 'Untersagt das Anbieten generativer Chatbots für Verbraucherinnen und Verbraucher.',
  legalLevel: 'eu_secondary_law', procedure: 'procedure:federal_law', basis: 'Art. 74 Abs. 1 Nr. 11 GG; eigentlich KI-Verordnung der EU', issue: 'issue:economy_industry', lag: 6,
  parameters: [{ key: 'strictness', label: 'Strenge des Verbots', unit: 'Index 0–1', min: 0, max: 1, reference: 0 }],
  positions: [
    { issue: 'issue:economy_industry', parameter: 'strictness', perUnit: 0.3 },
    { issue: 'issue:democracy_society', parameter: 'strictness', perUnit: 0.9 },
    { issue: 'issue:digital', parameter: 'strictness', perUnit: 0.2 },
  ],
  problems: [{ issue: 'issue:economy_industry', parameter: 'strictness', perUnit: 0.004 }],
  incidence: [{ parameter: 'strictness', channel: 'channel:business', eurPerUnit: -120 }],
  routes: [{ label: 'Vollständiges Verbot', values: { strictness: 1 } }, { label: 'Strenge Zulassung', values: { strictness: 0.5 } }],
  uncertainty: 'Wie stark Innovation leidet, ist umstritten.', sources: ['KI-Verordnung (EU) 2024/1689'],
};

function draftFor(world: World) {
  const result = parseRuleDraft(ANSWER, { catalog: ruleCatalog(world) });
  if (!result || !('draft' in result)) throw new Error('no draft');
  return result.draft;
}

describe('the world grows: the rule smith, first slice (M4, data level)', () => {
  it('holds a drafted rule to the world and to the scale of its rules, and says what it changed', () => {
    const world = governmentState(3).world!;
    const catalog = ruleCatalog(world);
    expect(catalog.channels.map(channel => channel.ref)).toContain('channel:business');
    expect(catalog.procedures.map(procedure => procedure.ref)).toEqual(expect.arrayContaining(['procedure:federal_law', 'procedure:consent_law', 'procedure:constitutional_amendment']));
    expect(catalog.examples.some(example => example.startsWith('rule:minimum_wage | Gesetzlicher Mindestlohn'))).toBe(true);
    const draft = draftFor(world);
    expect(draft).toMatchObject({ id: 'gen_verbot_generativer_ki_chatbots', legalLevel: 'statute', procedure: 'federal_law', issue: 'economy_industry', lag: 6 });
    expect(draft.approximation).toMatch(/^Eigentlich EU-Recht/);
    expect(draft.positions).toEqual([
      { issue: 'economy_industry', parameter: 'strictness', perUnit: 0.3 },
      { issue: 'democracy_society', parameter: 'strictness', perUnit: RULE_LIMITS.position },
    ]);
    expect(draft.incidence).toEqual([{ parameter: 'strictness', channel: 'business', eurPerUnit: -120 }]);
    expect(draft.notes).toEqual(expect.arrayContaining([
      'Die Wirkung auf die Politik war größer als bei jeder Regel dieser Welt und wurde auf deren Maß begrenzt.',
      'Eine Wirkung bezog sich auf etwas, das die Welt nicht kennt, und wurde weggelassen.',
    ]));
    // No effect on policy, no issue the world knows, or no route: no rule. A refusal is passed on.
    expect(normalizeRuleDraft({ ...draftAnswer(), positions: [] }, catalog)).toEqual({ invalid: expect.stringMatching(/^Der Entwurf sagte nicht, wohin die Regel die Politik/) });
    expect(normalizeRuleDraft({ ...draftAnswer(), issue: 'issue:space' }, catalog)).toEqual({ invalid: 'Das Politikfeld „issue:space“ kennt diese Welt nicht.' });
    expect(normalizeRuleDraft({ ...draftAnswer(), routes: [{ label: 'Nichts', values: { strictness: 0 } }] }, catalog)).toEqual({ invalid: expect.stringMatching(/^Der Entwurf sagte nicht, welchen Wert die Idee/) });
    expect(parseRuleDraft({ possible: false, reason: 'Eine Rede ist keine Regel.' }, { catalog })).toEqual({ refused: 'Eine Rede ist keine Regel.' });
    expect(parseRuleDraft('kein json', { catalog })).toBeNull();
  });

  it('reads a model\'s answer leniently: numbers as text, nulls, long texts, a wrapper, names instead of references (owner\'s live run)', () => {
    const catalog = ruleCatalog(governmentState(3).world!);
    const result = parseRuleDraft({ rule: {
      possible: true, label: 'Tempolimit auf Autobahnen', description: 'x'.repeat(900), legalLevel: 'statute', procedure: 'Einspruchsgesetz', basis: null,
      issue: 'Klima & Energie', lag: '3', approximation: null,
      parameters: [{ key: 'speed limit', label: 'Tempolimit', unit: 'km/h', min: '0', max: '1', reference: null }],
      positions: [{ issue: 'climate_energy', parameter: 'Tempolimit', perUnit: '0,2' }, { issue: 'issue:climate_energy', parameter: 'speed limit' }],
      problems: [{ issue: 'Klima & Energie', parameter: 'speedLimit', perUnit: -0.002, assumption: null }],
      revenues: [{ parameter: 'speedLimit', bnPerUnit: 0.1, level: 'Länder', channel: null }],
      routes: [{ label: 'Tempo 130', values: [{ parameter: 'speedLimit', value: '1' }] }],
      sources: [null, 'UBA 2023'],
    } }, { catalog });
    expect(result && 'draft' in result).toBe(true);
    const draft = (result as { draft: ReturnType<typeof draftFor> }).draft;
    expect(draft).toMatchObject({ label: 'Tempolimit auf Autobahnen', issue: 'climate_energy', procedure: 'federal_law', lag: 3, sources: ['UBA 2023'] });
    expect(draft.description).toHaveLength(600);
    expect(draft.parameters.speedLimit).toMatchObject({ min: 0, max: 1, reference: 0 });
    expect(draft.positions).toEqual([{ issue: 'climate_energy', parameter: 'speedLimit', perUnit: 0.2 }]);
    expect(draft.problems).toEqual([{ issue: 'climate_energy', parameter: 'speedLimit', perUnit: -0.002 }]);
    expect(draft.revenues).toEqual([{ parameter: 'speedLimit', bnPerUnit: 0.1, level: 'laender' }]);
    expect(draft.routes).toEqual([{ label: 'Tempo 130', values: { speedLimit: 1 } }]);
  });

  it('adds the rule as an ordinary institution: bills set it, procedures decide it by the actors\' own preferences', () => {
    const loop = new GameLoop();
    let state = governmentState(3);
    const draft = draftFor(state.world!);
    state = loop.extendWorld(state, draft, 'Ich möchte Chatbots in der EU verbieten', PROVENANCE);
    const rule = state.world!.institutions[draft.id];
    expect(rule).toMatchObject({ provenance: 'generated', amendment: 'federal_law', parameters: { strictness: 0 }, implementationLag: 6 });
    expect(grownRules(state.world!)).toHaveLength(1);
    expect(grownRules(state.world!)[0].entry).toMatchObject({ kind: 'extension', intent: 'Ich möchte Chatbots in der EU verbieten', model: 'gpt-test' });
    expect(describeRule(state.world!, draft).policy[0]).toMatch(/^Wirtschaft & Industrie: Richtung „aktive staatliche Industriepolitik“ \(\+30 Punkte\)$/);
    expect(describeRule(state.world!, draft).incomes).toEqual(['Unternehmen und Selbstständige: −120 € je Haushalt und Jahr im Schnitt']);

    // The idea as a bill on the new rule: previewed and decided like any other.
    const [route] = ruleRoutes(draft);
    expect(route).toMatchObject({ kind: 'bill', label: 'Vollständiges Verbot', approximate: true, changes: [{ institution: draft.id, parameter: 'strictness', value: 1 }] });
    const bill = { changes: route.kind === 'bill' ? route.changes : [] };
    const preview = previewBill(state.world!, bill);
    expect(preview.procedure).toMatchObject({ procedure: 'Einspruchsgesetz', legalBasis: 'Art. 76–78 GG' });
    state = loop.introduceBill(state, bill);
    const proposal = state.world!.proposals!.find(entry => entry.changes.some(change => change.institution === draft.id))!;
    expect(proposal.status).toBe('pending');

    // A year on: the bill has been decided by the world, every number finite, and the replay adds the rule from the log.
    let world = state.world!;
    for (let month = 0; month < 12; month++) world = stepWorld(world);
    const decided = world.proposals!.find(entry => entry.id === proposal.id)!;
    expect(decided.status).not.toBe('pending');
    // The Union judged it in the coalition committee by its own preferences, with a reason.
    expect(decided.record.find(entry => entry.kind === 'coalition')?.votes?.byActor.CDU?.reason).toBeTruthy();
    expect(Object.values(world.variables).every(Number.isFinite)).toBe(true);
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    expect(rebuilt.institutions[draft.id]).toEqual(world.institutions[draft.id]);
    expect(rebuilt.variables).toEqual(world.variables);
  });

  it('works through the world\'s mechanics once enacted: the problem it sharpens grows against a world without it', () => {
    let world = governmentState(3).world!;
    const draft = draftFor(world);
    world = extendWorld(world, draft, 'Chatbots verbieten', PROVENANCE);
    const enacted = enactChanges(world, [{ kind: 'set_parameter', institution: draft.id, parameter: 'strictness', value: 1 }], { id: 'test', title: 'Verbot' }).world;
    let withRule = enacted;
    let without = world;
    for (let month = 0; month < 12; month++) { withRule = stepWorld(withRule); without = stepWorld(without); }
    expect(withRule.institutions[draft.id].effective.strictness).toBeGreaterThan(0.5);
    expect(withRule.variables['problem.economy_industry']).toBeGreaterThan(without.variables['problem.economy_industry']);
  });

  it('never lets a new rule pass by ordinance: without a statutory authorisation it needs a law (owner\'s live run)', () => {
    const catalog = ruleCatalog(governmentState(3).world!);
    expect(catalog.procedures.map(procedure => procedure.ref)).not.toContain('procedure:executive');
    for (const variant of [{ procedure: 'procedure:executive' }, { procedure: 'Regierungshandeln' }, { legalLevel: 'regulation', procedure: '' }, { legalLevel: 'eu_secondary_law', procedure: 'procedure:executive' }]) {
      const result = normalizeRuleDraft({ ...draftAnswer(), ...variant }, catalog);
      expect(result && 'draft' in result && result.draft).toMatchObject({ legalLevel: 'statute', procedure: 'federal_law' });
      expect(result && 'draft' in result && result.draft.notes.join(' ')).toMatch(/Art\. 80 Abs\. 1 GG/);
    }
  });

  it('checks a draft again against the world: a free id, and nothing the world does not know', () => {
    let world = governmentState(3).world!;
    const draft = draftFor(world);
    world = extendWorld(world, draft, 'Chatbots verbieten', PROVENANCE);
    expect(checkRuleDraft(world, draft)!.id).toBe('gen_verbot_generativer_ki_chatbots_2');
    expect(checkRuleDraft(world, { ...draft, issue: 'space' })).toBeNull();
    // A tampered draft is held to the bounds again.
    expect(checkRuleDraft(world, { ...draft, positions: [{ issue: 'economy_industry', parameter: 'strictness', perUnit: 5 }] })!.positions[0].perUnit).toBe(RULE_LIMITS.position);
  });
});

function draftAnswer() {
  return readRuleAnswer(ANSWER)!;
}
