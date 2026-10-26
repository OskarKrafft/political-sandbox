// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { ActorVote, World, WorldChange } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { parseRuleDraft } from '@/lib/modules/rule-smith';
import { governmentState } from '../test-helpers';
import { GameLoop } from '../GameLoop';
import { stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { extendWorld, ruleCatalog } from './extensions';
import { actorsOfKind } from './model';
import { analogueGain, changeImpact, decideStage, draftProposal, governmentOnlyReason, procedureFor, qualifiedMajority, withProcedure } from './legislation';
import { CHATBOT_REGULATION } from './grown-issues.fixture';

const PROVENANCE = { model: 'gpt-test', hash: 'abc' };
const vote = (yes: boolean, weight: number): ActorVote => ({ vote: yes ? 'yes' : 'no', weight, reason: '' });

function regulationWorld(start: World) {
  const result = parseRuleDraft(CHATBOT_REGULATION, { catalog: ruleCatalog(start) });
  if (!result || !('draft' in result)) throw new Error(`no draft: ${JSON.stringify(result)}`);
  return { draft: result.draft, world: extendWorld(start, result.draft, 'Chatbots in der EU verbieten', PROVENANCE) };
}

describe('EU legislation as a procedure of its own (L1, L4; owner, October 26)', () => {
  it('has the EU\'s actors: 26 governments by their European families, nine groups with 720 seats, the Commission', () => {
    const world = governmentState(3).world!;
    const states = actorsOfKind(world, 'member_state');
    expect(states).toHaveLength(26);
    for (const state of states) expect(Object.values(state.analogue ?? {}).reduce((sum: number, share) => sum + (share ?? 0), 0)).toBeCloseTo(1, 10);
    // Hungary's government judges as the Patriots, Italy's mostly as the ECR (halfway between the Union and the AfD).
    expect(world.actors.ms_hu.analogue).toEqual({ AFD: 1 });
    expect(world.actors.ms_it.analogue).toMatchObject({ CDU: 0.5, AFD: 0.5 });
    const groups = actorsOfKind(world, 'ep_group');
    expect(groups.reduce((sum, group) => sum + group.weight, 0)).toBe(720);
    expect(world.actors.eu_commission.analogue).toEqual({ CDU: 0.5, SPD: 0.25, FDP: 0.25 });
    // The money issue keeps the member states' own monetary stances (L1 stays as calibrated).
    expect(world.actors.ms_nl.preferences.ideal).toEqual({ money: 0.05 });
  });

  it('counts the Council\'s qualified majority: 55 % of the states with 65 % of the population, a blocking minority of four', () => {
    const states = (yes: number, no: number, weightYes = 10, weightNo = 10) => [...Array(yes).fill(0).map(() => vote(true, weightYes)), ...Array(no).fill(0).map(() => vote(false, weightNo))];
    expect(qualifiedMajority(states(15, 12, 10, 5))).toMatchObject({ passed: true, yesStates: 15, required: 15 });
    // Enough states, too little population.
    expect(qualifiedMajority(states(16, 11, 5, 10)).passed).toBe(false);
    // Too few states against to block, whatever their population.
    expect(qualifiedMajority(states(24, 3, 1, 100)).passed).toBe(true);
    expect(qualifiedMajority(states(23, 4, 1, 100)).passed).toBe(false);
  });

  it('routes a regulation through the government, the Commission, the Parliament and the Council; only a government can start it', () => {
    const start = governmentState(3).world!;
    const { draft, world } = regulationWorld(start);
    const changes: WorldChange[] = [{ kind: 'set_parameter', institution: draft.id, parameter: 'strictness', value: 1 }];
    const procedure = procedureFor(world, changes)!;
    expect(procedure.stages.map(stage => stage.kind)).toEqual(['coalition', 'cabinet', 'commission', 'european_parliament', 'council']);
    expect(governmentOnlyReason(world, 'AFD', procedure.id)).toMatch(/Das bringt nur eine Regierung ein/);
    // Each EU stage decided now: the Commission by its majority's goals, the groups as blocs, the Council by the governments.
    const registered = withProcedure(world, procedure);
    const proposal = draftProposal(registered, 'SPD', changes, 'Chatbot-Verordnung')!;
    const at = (kind: string) => decideStage(registered, { ...proposal, stage: procedure.stages.findIndex(stage => stage.kind === kind), record: [] });
    const impact = changeImpact(registered, changes);
    const commission = at('commission');
    expect(commission.passed).toBe(analogueGain(registered, registered.actors.eu_commission, impact) > 0);
    const parliament = at('european_parliament');
    expect(Object.keys(parliament.votes!.byActor)).toHaveLength(9);
    expect(parliament.votes!.byActor.ep_ni).toMatchObject({ vote: 'abstain', reason: 'stimmen uneinheitlich' });
    expect(parliament.note).toMatch(/^\d+ von 720 Abgeordneten dafür, \d+ dagegen\.$/);
    const council = at('council');
    expect(Object.keys(council.votes!.byActor)).toHaveLength(27);
    expect(council.votes!.byActor.germany).toMatchObject({ vote: 'yes', reason: 'Initiative der Bundesregierung' });
    expect(council.note).toMatch(/^\d+ von 27 Staaten mit \d+ % der Bevölkerung dafür \(nötig: 15 Staaten und 65 %\)/);
    expect(council.passed).toBe(qualifiedMajority(Object.values(council.votes!.byActor)).passed);
  });

  it('decides a regulation over the months the procedure takes: a defence union passes, an infrastructure fund falls to the blocking minority (multi-round, replayed)', () => {
    const run = (label: string, issue: string, perUnit: number) => {
      const loop = new GameLoop();
      let state = governmentState(3, 5);
      const answer = { ...CHATBOT_REGULATION, label, issue: `issue:${issue}`, positions: [{ issue: `issue:${issue}`, parameter: 'strictness', perUnit }] };
      const result = parseRuleDraft(answer, { catalog: ruleCatalog(state.world!) });
      const draft = result && 'draft' in result ? result.draft : null;
      state = loop.extendWorld(state, draft!, label, PROVENANCE);
      state = loop.introduceBill(state, { changes: [{ institution: draft!.id, parameter: 'strictness', value: 1 }] });
      let world = state.world!;
      const find = (current: World) => current.proposals!.find(entry => entry.changes.some(change => change.institution === draft!.id))!;
      const introduced = world.meta.round;
      for (let month = 0; month < 20 && find(world).status === 'pending'; month++) world = stepWorld(world);
      return { world, draft: draft!, bill: find(world), months: world.meta.round - introduced, find };
    };
    // The Union wants a defence union: the government pushes it, and every EU stage carries it — after 17 months.
    const defence = run('EU-Verteidigungsunion', 'security_defence', 0.08);
    expect(defence.bill.status).toBe('enacted');
    expect(defence.bill.record.map(record => record.kind)).toEqual(['coalition', 'cabinet', 'commission', 'european_parliament', 'council']);
    expect(defence.months).toBe(17);
    expect(defence.world.institutions[defence.draft.id].parameters.strictness).toBe(1);
    // A fund the Parliament carries fails in the Council: too little population behind it.
    const fund = run('EU-Infrastrukturfonds', 'infrastructure', 0.1);
    expect(fund.bill.status).toBe('failed');
    expect(fund.bill.record.at(-1)).toMatchObject({ kind: 'council', passed: false });
    expect(fund.bill.record.at(-1)!.note).toMatch(/die Sperrminorität steht\.$/);
    expect(fund.bill.record.find(record => record.kind === 'european_parliament')!.passed).toBe(true);
    expect(Object.values(defence.world.variables).every(Number.isFinite)).toBe(true);
    const rebuilt = rebuildWorld(defence.world, SCENARIO_2025)!;
    expect(defence.find(rebuilt).record).toEqual(defence.bill.record);
    expect(rebuilt.variables).toEqual(defence.world.variables);
  });
});
