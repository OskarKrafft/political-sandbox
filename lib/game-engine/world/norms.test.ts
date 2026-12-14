// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Proposal, World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { GameLoop } from '../GameLoop';
import { setAssumption, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { campaignStances } from './distribution';
import { changeImpact } from './legislation';
import { normRecord, ruleGain } from './power';
import { model, settingDefinitions } from './settings';

const months = (world: World, count: number) => { let current = world; for (let month = 0; month < count; month++) current = stepWorld(current); return current; };
const COURT = { institution: 'constitutional_court', parameter: 'qualifiedMajority', value: 0 };
const bill = (world: World) => world.proposals!.find(proposal => proposal.changes.some(change => change.institution === 'constitutional_court'))!;

/** The SPD (the player) introduces a bill that lets its coalition elect the constitutional judges alone. */
function courtBill(option = 'medium', seed = 3) {
  const loop = new GameLoop();
  let state = governmentState(3, seed);
  state = { ...state, world: setAssumption({ ...state.world!, shocks: [], crises: [] }, 'norm_punishment', option) };
  return loop.introduceBill(state, { changes: [COURT] }).world!;
}

describe('norm-breaking as voters and civil society judge it (L7)', () => {
  it('records what a bill sought in the rules of competition: in full once enacted, half for an attempt, fading over three years', () => {
    const world = governmentState(3).world!;
    const proposal = (status: Proposal['status'], createdRound: number): Proposal => ({
      id: `p${status}`, title: 'x', author: 'SPD', changes: [], procedure: 'federal_law', stage: 0, stageStartedRound: createdRound, status, createdRound,
      sourceLogId: '', agreedBy: [], record: status === 'enacted' ? [{ stage: 0, kind: 'bundestag', round: createdRound, passed: true, note: '' }] : [], powerGain: 2,
    });
    const round = world.meta.round;
    const now = { ...world, proposals: [proposal('failed', round)] };
    expect(normRecord(now, 'SPD')).toBeCloseTo(2 * model(world).norms.attemptShare, 10);
    expect(normRecord({ ...now, meta: { ...now.meta, round: round + 36 } }, 'SPD')).toBeCloseTo(0.5, 10);
    expect(normRecord({ ...world, proposals: [proposal('enacted', round)] }, 'SPD')).toBeCloseTo(2, 10);
    expect(normRecord(now, 'CDU')).toBe(0);
  });

  it('stamps a bill that lets the coalition elect the judges alone, draws protests, and costs the author votes among committed voters (multi-round)', () => {
    const start = courtBill();
    const world = months(start, 1);
    const proposal = bill(world);
    // The coalition holds a majority of the seats: electing the judges alone is worth the court to the SPD.
    expect(proposal.powerGain).toBeCloseTo(model(world).power.courtWeight, 6);
    expect(world.variables['norms.SPD']).toBeGreaterThan(1);
    expect(world.variables['norms.CDU']).toBe(0);
    // Civil society takes to the streets, stronger than an ordinary lobby, and presses its allies.
    const protest = proposal.campaigns!.find(campaign => campaign.actor === 'zivilgesellschaft')!;
    expect(protest).toMatchObject({ stance: 'against' });
    expect(protest.strength).toBeGreaterThan(2 * world.actors.zivilgesellschaft.weight);
    const story = world.narratives.find(narrative => narrative.id === `campaign:${proposal.id}:zivilgesellschaft`)!;
    expect(story).toMatchObject({ subject: 'SPD', frame: 'accountability', issue: 'democracy_society' });
    expect(story.title).toMatch(/^Proteste gegen „.+“: Bündnisse für Demokratie gehen auf die Straße$/);
    // Under the strong reading of the assumption voters punish it more than under the weak one: the assumption makes the difference (L8).
    const after = (option: string) => months(courtBill(option), 6).variables['poll.SPD'];
    expect(after('strong')).toBeLessThan(after('weak') - 0.3);
  });

  it('does not count a bill that leaves the rules of competition alone, nor protest it', () => {
    const loop = new GameLoop();
    const state = loop.introduceBill(governmentState(3), { changes: [{ institution: 'minimum_wage', parameter: 'hourlyEur', value: 15 }] });
    const world = months(state.world!, 2);
    const proposal = world.proposals!.find(entry => entry.changes.some(change => change.institution === 'minimum_wage'))!;
    expect(proposal.powerGain).toBeUndefined();
    expect(proposal.campaigns?.some(campaign => campaign.actor === 'zivilgesellschaft') ?? false).toBe(false);
    expect(world.variables['norms.SPD']).toBe(0);
  });

  it('lets civil society judge by the author: the same change from the opposition gives its author nothing', () => {
    const world = governmentState(3).world!;
    const parameters = changeImpact(world, [{ kind: 'set_parameter', ...COURT }]).parameters;
    expect(ruleGain(world, 'SPD', { parameters })).toBeGreaterThan(0);
    expect(ruleGain(world, 'GRUNE', { parameters })).toBeLessThan(0);
    expect(campaignStances(world, parameters, undefined, 'SPD').some(entry => entry.group === 'zivilgesellschaft')).toBe(true);
    expect(campaignStances(world, parameters, undefined, 'GRUNE').some(entry => entry.group === 'zivilgesellschaft')).toBe(false);
    expect(campaignStances(world, parameters).some(entry => entry.group === 'zivilgesellschaft')).toBe(false);
  });

  it('offers each segment\'s commitment as an adjustable disposition, and replays the record exactly', () => {
    const world = months(courtBill('medium', 7), 4);
    const pensioners = settingDefinitions(world).find(entry => entry.id === 'trait.pensioners.normCommitment')!;
    expect(pensioners).toMatchObject({ kind: 'disposition', group: 'voters', value: 0.85 });
    expect(world.actors.young_adults.traits.normCommitment).toBeLessThan(world.actors.pensioners.traits.normCommitment);
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    expect(bill(rebuilt).powerGain).toBe(bill(world).powerGain);
    expect(rebuilt.variables).toEqual(world.variables);
  }, 60_000);
});
