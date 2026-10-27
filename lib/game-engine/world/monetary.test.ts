// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { governmentState } from '../test-helpers';
import { applyActs, enactChanges, setAssumption, stepWorld } from './engine';
import { formatPreview, previewActs, decideStage, memberStateStance, changeImpact } from './legislation';
import { driverAssumptions } from './explain';
import { policyRateDecision } from './monetary';

const base = (): World => governmentState(4, 3).world!;
const months = (world: World, count: number) => { let current = world; for (let i = 0; i < count; i++) current = stepWorld(current); return current; };
const set = (parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution: 'ecb_mandate', parameter, value });
const enact = (world: World, ...changes: WorldChange[]) => enactChanges(world, changes, { id: 'treaty', title: 'Vertrag' }).world;
const propose = (world: World, author: string, ...changes: WorldChange[]) =>
  applyActs(world, author, [{ kind: 'propose', title: 'EZB-Initiative', changes }], { id: 'ecb-bill', title: 'EZB-Initiative' }).world;
const ecbLog = (world: World) => world.log.flatMap(entry => entry.kind === 'decision' && entry.actor === 'ecb' ? [entry] : []);

describe('the ECB and the euro area (vision Section 7, L1)', () => {
  it('sets one rate for the euro area by its rule: the cut to 2 % of June 2025, hikes when inflation runs high', () => {
    const world = months(base(), 2);
    expect(world.variables['ecb.policyRate']).toBe(2);
    expect(ecbLog(world)[0]).toMatchObject({ round: 5, title: 'EZB senkt den Einlagesatz auf 2,00 %' });
    // With euro-area inflation far above target an independent bank raises fast; one steered by governments hardly at all.
    const hot = { neutral: 0, expectations: 2.5, euroInflation: 5, euroGap: 0.5 };
    expect(policyRateDecision(2, { independence: 1, outputWeight: 0.5 }, hot)).toMatchObject({ rate: 2.75 });
    expect(policyRateDecision(2, { independence: 0, outputWeight: 0.5 }, hot).target).toBeLessThan(policyRateDecision(2, { independence: 1, outputWeight: 0.5 }, hot).target - 2);
    // A dual mandate responds more to a weak economy.
    const slack = { neutral: 0, expectations: 2, euroInflation: 2, euroGap: -2 };
    expect(policyRateDecision(2, { independence: 1, outputWeight: 1 }, slack).target).toBeLessThan(policyRateDecision(2, { independence: 1, outputWeight: 0.5 }, slack).target);
  });

  it('lets prices de-anchor once the bank takes instructions: expectations, inflation, yields and the cost of living rise — by how much is an assumption (L1, L8)', () => {
    const run = (option: string) => months(enact(setAssumption(base(), 'central_bank_credibility', option), set('independence', 0)), 30);
    const calm = months(base(), 30);
    const weak = run('weak');
    const strong = run('strong');
    for (const world of [weak, strong]) {
      expect(world.variables['macro.inflationExpectations']).toBeGreaterThan(calm.variables['macro.inflationExpectations'] + 0.3);
      expect(world.variables['macro.inflation']).toBeGreaterThan(calm.variables['macro.inflation'] + 0.3);
      expect(world.variables['macro.bondYield']).toBeGreaterThan(calm.variables['macro.bondYield'] + 0.5);
      expect(world.variables['problem.money']).toBeGreaterThan(calm.variables['problem.money']);
      expect(world.variables['line.interest']).toBeGreaterThan(calm.variables['line.interest']);
    }
    expect(strong.variables['macro.inflationExpectations']).toBeGreaterThan(weak.variables['macro.inflationExpectations'] + 0.5);
    expect(strong.variables['ecb.credibility']).toBeLessThan(weak.variables['ecb.credibility']);
    // The explanation of the cost of living names the assumption behind it.
    expect(driverAssumptions(strong, 'prob:money').map(entry => entry.id)).toContain('central_bank_credibility');
    expect(driverAssumptions(calm, 'prob:money')).toEqual([]);
  }, 60_000);

  it('lets markets react on announcement: the ECB warns, yields rise even though the partner blocks the bill, and the memory fades', () => {
    const announced = months(propose(base(), 'SPD', set('independence', 0.5)), 1);
    const bill = announced.proposals!.find(proposal => proposal.title === 'EZB-Initiative')!;
    expect(bill).toMatchObject({ status: 'failed', procedure: 'eu_treaty' });
    expect(bill.record[0].note).toBe('CDU/CSU blockiert: Rote Linie: Keine Aufweichung von Unabhängigkeit und Stabilitätsauftrag der EZB.');
    expect(announced.variables['ecb.doubt']).toBeCloseTo(0.5, 9);
    expect(ecbLog(announced).map(entry => entry.title)).toContain('EZB warnt vor Eingriff in ihre Unabhängigkeit');
    expect(announced.narratives.find(narrative => narrative.title === 'EZB warnt vor „EZB-Initiative“')).toMatchObject({ issue: 'money', frame: 'conflict', subject: 'government' });
    const calm = months(base(), 6);
    const after = months(announced, 5);
    expect(after.variables['ecb.credibility']).toBeLessThan(calm.variables['ecb.credibility'] - 0.03);
    expect(after.variables['macro.bondYield']).toBeGreaterThan(calm.variables['macro.bondYield'] + 0.05);
    expect(after.variables['ecb.doubt']).toBeLessThan(announced.variables['ecb.doubt']);
    expect(after.variables['ecb.doubt']).toBeGreaterThan(0.3);
  });

  it('needs every member state for a treaty change: the intergovernmental conference stops a dual mandate the coalition backs', () => {
    const world = base();
    const preview = previewActs(world, 'SPD', [{ kind: 'propose', changes: [set('outputWeight', 1)] }]);
    expect(preview).toEqual([expect.objectContaining({ procedure: 'Änderung der EU-Verträge', passes: false, failsAt: 'Koalitionsausschuss' })]);
    // The Union proposes it, the SPD agrees: then the other governments decide.
    const decided = months(propose(world, 'CDU', set('outputWeight', 1)), 8);
    const bill = decided.proposals!.find(proposal => proposal.title === 'EZB-Initiative')!;
    expect(bill.status).toBe('failed');
    const conference = bill.record.find(record => record.kind === 'member_states')!;
    expect(conference.note).toMatch(/^\d+ von 26 Mitgliedstaaten stimmen zu; dagegen: /);
    expect(conference.votes!.byActor.ms_nl).toMatchObject({ vote: 'no', reason: 'gegen ihre Linie bei Geld & Preise' });
    expect(conference.votes!.byActor.ms_it).toMatchObject({ vote: 'yes' });
    expect(formatPreview(previewActs(world, 'CDU', [{ kind: 'propose', changes: [set('outputWeight', 1)] }])[0])).toContain('in der Regierungskonferenz der Mitgliedstaaten');
  });

  it('lets a referendum stop a ratification that a government supports', () => {
    const world = base();
    const ireland = { ...world.actors.ms_ie, preferences: { ideal: { money: 0.4 }, salience: { money: 1 } } };
    const impact = changeImpact(world, [set('outputWeight', 1)]);
    expect(memberStateStance(world, ireland, impact)).toMatchObject({ vote: 'yes' });
    expect(memberStateStance(world, ireland, impact, undefined, true)).toMatchObject({ vote: 'no', reason: 'scheitert im Referendum' });
    // With every government and people in favour, the conference and ratification pass.
    const willing = structuredClone(world);
    for (const actor of Object.values(willing.actors)) {
      if (actor.kind === 'member_state') { actor.preferences.ideal.money = 0.6; actor.traits.treatyAversion = 0; actor.traits.ratificationRisk = 0; }
    }
    const proposal = { id: 'p', title: 'Vertrag', author: 'CDU', changes: [set('outputWeight', 1)], procedure: 'eu_treaty', stage: 5, stageStartedRound: 0, status: 'pending' as const, createdRound: 0, sourceLogId: 'x', agreedBy: [], record: [] };
    expect(decideStage(willing, proposal)).toMatchObject({ passed: true, note: 'Alle 26 Mitgliedstaaten haben ratifiziert.' });
  });
});
