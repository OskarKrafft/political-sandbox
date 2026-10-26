// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { normalizeRuleDraft, parseRuleDraft, readRuleAnswer, RULE_LIMITS } from '@/lib/modules/rule-smith';
import { governmentState } from '../test-helpers';
import { GameLoop } from '../GameLoop';
import { previewBill } from '../bills';
import { enactChanges, setAssumption, stepWorld } from './engine';
import { assumptionAlternatives, assumptionImpact, rebuildWorld } from './counterfactual';
import { driverAssumptions } from './explain';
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
    // EU law goes through the EU's own procedure (owner, October 26): no longer played as a German law.
    expect(draft).toMatchObject({ id: 'gen_verbot_generativer_ki_chatbots', legalLevel: 'eu_secondary_law', procedure: 'eu_legislation', issue: 'economy_industry', lag: 6 });
    expect(draft.approximation).toBeUndefined();
    expect(draft.notes).toContain('Eine EU-Verordnung beschließen Parlament und Rat der EU auf Vorschlag der Kommission (Art. 294 AEUV); die Bundesregierung kann sie anstoßen.');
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
    expect(rule).toMatchObject({ provenance: 'generated', amendment: 'eu_legislation', parameters: { strictness: 0 }, implementationLag: 6 });
    expect(grownRules(state.world!)).toHaveLength(1);
    expect(grownRules(state.world!)[0].entry).toMatchObject({ kind: 'extension', intent: 'Ich möchte Chatbots in der EU verbieten', model: 'gpt-test' });
    expect(describeRule(state.world!, draft).policy[0]).toMatch(/^Wirtschaft & Industrie: Richtung „aktive staatliche Industriepolitik“ \(\+30 Punkte\)$/);
    expect(describeRule(state.world!, draft).incomes).toEqual(['Unternehmen und Selbstständige: −120 € je Haushalt und Jahr im Schnitt']);

    // The idea as a bill on the new rule: previewed and decided like any other.
    const [route] = ruleRoutes(draft);
    expect(route).toMatchObject({ kind: 'bill', label: 'Vollständiges Verbot', changes: [{ institution: draft.id, parameter: 'strictness', value: 1 }] });
    expect(route.kind === 'bill' && route.approximate).toBeFalsy();
    const bill = { changes: route.kind === 'bill' ? route.changes : [] };
    const preview = previewBill(state.world!, bill);
    expect(preview.procedure).toMatchObject({ procedure: 'EU-Verordnung (ordentliches Gesetzgebungsverfahren)', legalBasis: 'Art. 289, 294 AEUV; Initiative der Bundesregierung (Art. 241 AEUV)' });
    state = loop.introduceBill(state, bill);
    const proposal = state.world!.proposals!.find(entry => entry.changes.some(change => change.institution === draft.id))!;
    expect(proposal.status).toBe('pending');

    // Eighteen months on: the bill has been decided by the world, every number finite, and the replay adds the rule from the log.
    let world = state.world!;
    // The EU's procedure takes up to 17 months.
    for (let month = 0; month < 18; month++) world = stepWorld(world);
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
    for (const variant of [{ legalLevel: 'statute', procedure: 'procedure:executive' }, { legalLevel: 'statute', procedure: 'Regierungshandeln' }, { legalLevel: 'regulation', procedure: '' }]) {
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

/** Faster planning for bridges, rails and grids: how much faster building gets is contested, so the draft brings its own assumption. */
const PLANNING = {
  possible: true, label: 'Planungsbeschleunigung für Infrastruktur', description: 'Kürzere Planungs- und Genehmigungsverfahren für Verkehrs- und Netzprojekte.',
  legalLevel: 'statute', procedure: 'procedure:federal_law', basis: 'Art. 74 Abs. 1 Nr. 22 GG', issue: 'issue:infrastructure', lag: 0,
  parameters: [{ key: 'speed', label: 'Beschleunigung', unit: 'Index 0–1', min: 0, max: 1, reference: 0 }],
  positions: [{ issue: 'issue:infrastructure', parameter: 'speed', perUnit: 0.15 }],
  problems: [{ issue: 'issue:infrastructure', parameter: 'speed', perUnit: -0.006, assumption: 'new' }],
  incidence: [{ parameter: 'speed', channel: 'channel:business', eurPerUnit: 40, assumption: 'assumption:retrospective_voting' }],
  routes: [{ label: 'Wie gedacht', values: { speed: 1 } }],
  uncertainty: 'Ob kürzere Verfahren den Bau beschleunigen oder nur die Klagen verlagern, ist umstritten.',
  assumption: {
    question: 'Wie stark beschleunigen kürzere Planungsverfahren den Bau?', defaultOption: 'Mittel',
    options: [
      { label: 'Kaum', value: 0.25, rationale: 'Engpässe sind Personal und Baukapazität, nicht das Verfahren.', sources: ['Bundesrechnungshof'] },
      { label: 'Mittel', value: 1, rationale: 'Ein Teil der Verzögerung liegt im Verfahren.', sources: [] },
      { label: 'Stark', value: 3, rationale: 'Die LNG-Terminals zeigten, was ohne langes Verfahren geht.', sources: ['LNG-Beschleunigungsgesetz 2022'] },
    ],
  },
  sources: ['Genehmigungsbeschleunigungsgesetz 2023'],
};

function planningDraft(world: World, answer: Record<string, unknown> = PLANNING) {
  const result = parseRuleDraft(answer, { catalog: ruleCatalog(world) });
  if (!result || !('draft' in result)) throw new Error(`no draft: ${JSON.stringify(result)}`);
  return result.draft;
}

describe('the world grows with its assumptions: a drafted rule names what is contested (M4, second slice; L4, L8)', () => {
  it('holds the new assumption to the grammar: two to four options as factors, the strongest bounded, the default named or the effect as stated', () => {
    const world = governmentState(3).world!;
    const catalog = ruleCatalog(world);
    // Only assumptions that are factors on an effect: not the weights of opinion or the economy.
    expect(catalog.assumptions.map(entry => entry.ref)).toEqual(expect.arrayContaining(['assumption:rent_control_supply', 'assumption:wealth_tax_yield', 'assumption:minimum_wage_employment']));
    expect(catalog.assumptions.map(entry => entry.ref)).not.toContain('assumption:retrospective_voting');
    const draft = planningDraft(world);
    expect(draft.assumption).toEqual({
      id: draft.id, question: 'Wie stark beschleunigen kürzere Planungsverfahren den Bau?', defaultOption: 'mittel',
      options: [
        { id: 'kaum', label: 'Kaum', value: 0.25, rationale: 'Engpässe sind Personal und Baukapazität, nicht das Verfahren.', sources: ['Bundesrechnungshof'] },
        { id: 'mittel', label: 'Mittel', value: 1, rationale: 'Ein Teil der Verzögerung liegt im Verfahren.', sources: [] },
        { id: 'stark', label: 'Stark', value: RULE_LIMITS.assumptionFactor, rationale: 'Die LNG-Terminals zeigten, was ohne langes Verfahren geht.', sources: ['LNG-Beschleunigungsgesetz 2022'] },
      ],
    });
    expect(draft.problems).toEqual([{ issue: 'infrastructure', parameter: 'speed', perUnit: -0.006, assumption: draft.id }]);
    // An assumption name the world does not offer for effects is the draft's own, as models name it in their own words (live eval).
    expect(draft.incidence).toEqual([{ parameter: 'speed', channel: 'business', eurPerUnit: 40, assumption: draft.id }]);
    expect(draft.notes).toEqual([`Die Option „Stark“ der neuen Annahme lag außerhalb von 0 bis ${RULE_LIMITS.assumptionFactor} und wurde auf 2 gesetzt.`]);
    // Without an assumption of its own, an unknown name is dropped with a note.
    const plain = planningDraft(world, { ...PLANNING, assumption: undefined });
    expect(plain.incidence).toEqual([{ parameter: 'speed', channel: 'business', eurPerUnit: 40 }]);
    expect(plain.notes).toEqual(expect.arrayContaining(['Die Annahme „retrospective_voting“ kennt die Welt nicht; die Wirkung gilt ohne sie.', 'Eine Wirkung nannte eine neue Annahme, die der Entwurf nicht beschrieb; sie gilt ohne sie.']));
    // Under its strongest option an effect stays within the scale of the world's rules.
    const strong = planningDraft(world, { ...PLANNING, problems: [{ issue: 'issue:infrastructure', parameter: 'speed', perUnit: -0.02, assumption: 'new' }] });
    expect(Math.abs(strong.problems[0].perUnit) * RULE_LIMITS.assumptionFactor).toBeCloseTo(RULE_LIMITS.problem, 10);
    // Named by no effect, it is the uncertainty of the effect on the problems; without one, or without two options, it is dropped.
    const unnamed = planningDraft(world, { ...PLANNING, problems: [{ issue: 'issue:infrastructure', parameter: 'speed', perUnit: -0.006 }], incidence: [] });
    expect(unnamed.problems[0].assumption).toBe(unnamed.id);
    expect(unnamed.notes).toContain('Die neue Annahme „Wie stark beschleunigen kürzere Planungsverfahren den Bau?“ gilt für die Wirkung auf den Problemdruck.');
    expect(planningDraft(world, { ...PLANNING, problems: [], incidence: [] }).assumption).toBeUndefined();
    const single = planningDraft(world, { ...PLANNING, assumption: { ...PLANNING.assumption, options: [PLANNING.assumption.options[0]] } });
    expect(single.assumption).toBeUndefined();
    expect(single.problems[0].assumption).toBeUndefined();
    // Without a named default, the option closest to the effect as stated.
    expect(planningDraft(world, { ...PLANNING, assumption: { ...PLANNING.assumption, defaultOption: undefined } }).assumption!.defaultOption).toBe('mittel');
    // The effects in words are those of the preset option, and they say what they rest on.
    expect(describeRule(world, draft).problems).toEqual(['Lindert: Marode Brücken, Schienen und Netze (je nach Annahme „Wie stark beschleunigen kürzere Planungsverfahren den Bau?“)']);
  });

  it('brings the assumption into the world with the rule: checked again under a free id, set like any other, named in explanations', () => {
    let world = governmentState(3).world!;
    const draft = planningDraft(world);
    expect(checkRuleDraft(world, draft)).toEqual(draft);
    world = extendWorld(world, draft, 'Ich möchte schneller bauen', PROVENANCE);
    expect(world.assumptions[draft.id]).toEqual({ ...draft.assumption, usedBy: ['problems', 'distribution'], current: 'mittel' });
    // A second draft of the same rule gets its own rule and its own assumption.
    const again = checkRuleDraft(world, draft)!;
    expect(again.id).toBe(`${draft.id}_2`);
    expect(again.assumption!.id).toBe(again.id);
    expect(again.problems[0].assumption).toBe(again.id);

    // In force, the problem eases as fast as the option says.
    const enacted = enactChanges(world, [{ kind: 'set_parameter', institution: draft.id, parameter: 'speed', value: 1 }], { id: 'test', title: 'Beschleunigung' }).world;
    const after = (option: string) => {
      let current = setAssumption(enacted, draft.id, option);
      for (let month = 0; month < 12; month++) current = stepWorld(current);
      return current;
    };
    const little = after('kaum');
    const much = after('stark');
    expect(much.variables['problem.infrastructure']).toBeLessThan(little.variables['problem.infrastructure']);
    expect(Object.values(much.variables).every(Number.isFinite)).toBe(true);
    expect(driverAssumptions(much, 'prob:infrastructure').map(entry => entry.id)).toContain(draft.id);
  });

  it('replays a game with the grown assumption held at another option, and says what it changed (L8 over a grown rule, multi-round)', () => {
    const loop = new GameLoop();
    let state = governmentState(3);
    const draft = planningDraft(state.world!);
    state = loop.extendWorld(state, draft, 'Ich möchte schneller bauen', PROVENANCE);
    const [route] = ruleRoutes(draft);
    state = loop.introduceBill(state, { changes: route.kind === 'bill' ? route.changes : [] });
    let world = state.world!;
    for (let month = 0; month < 14; month++) world = stepWorld(world);
    const proposal = world.proposals!.find(entry => entry.changes.some(change => change.institution === draft.id))!;
    expect(proposal.status).toBe('enacted');
    // The replay adds the rule and its assumption from the log, without a model.
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    expect(rebuilt.assumptions[draft.id]).toEqual(world.assumptions[draft.id]);
    expect(rebuilt.variables).toEqual(world.variables);
    // Held at "Kaum" from the start, the bridges stay worse; at "Stark", better.
    expect(assumptionAlternatives(world)).toEqual(expect.arrayContaining([{ id: draft.id, option: 'kaum' }, { id: draft.id, option: 'stark' }]));
    const little = assumptionImpact(world, SCENARIO_2025, { id: draft.id, option: 'kaum' }, ['problem.infrastructure'])!;
    const much = assumptionImpact(world, SCENARIO_2025, { id: draft.id, option: 'stark' }, ['problem.infrastructure'])!;
    expect(little).toMatchObject({ question: draft.assumption!.question, optionLabel: 'Kaum' });
    expect(little.deltas['problem.infrastructure']).toBeGreaterThan(0);
    expect(much.deltas['problem.infrastructure']).toBeLessThan(0);
    expect(rebuildWorld(world, SCENARIO_2025, { fixAssumption: { id: draft.id, option: 'nirgends' } })).toBeNull();
  });
});
