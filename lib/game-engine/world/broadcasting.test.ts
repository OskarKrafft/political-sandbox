// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Narrative, World, WorldChange } from '@/lib/types/world';
import { governmentState } from '../test-helpers';
import { applyActs, enactChanges, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { GameLoop } from '../GameLoop';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { distributionImpact } from './distribution';
import { changeImpact, governmentOnlyReason, procedureFor, reviewViolations } from './legislation';
import { boardShares, effectiveDiet, outletConditions, segmentExposure } from './model';
import { mediaShift, powerJudgement } from './power';
import { settingDefinitions } from './settings';

const months = (world: World, count: number) => { let current = world; for (let month = 0; month < count; month++) current = stepWorld(current); return current; };
const set = (parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution: 'public_broadcasting', parameter, value });
/** A rule enacted and implemented (its lag is three months). */
const enacted = (world: World, change: WorldChange) => months(enactChanges({ ...world, shocks: [], crises: [] }, [change], { id: 'test', title: 'Test' }).world, 4);
/** A story about a party, as every outlet covers it before any capture. */
const story = (subject: string): Narrative => ({ id: 'n', round: 0, title: 't', issue: 'democracy_society', subject, frame: 'accountability', stance: null, channel: 'press', intensity: 1, sourceLogId: 'n', tones: { oer: -0.2, bild: -0.2, faz: -0.2, taz: -0.2, social: -0.2 } });

describe('public broadcasting: a rule of the Länder that shapes an outlet (L7)', () => {
  it('starts as in 2025: a fee of 18.36 €, boards below a third, an independent outlet with its full audience', () => {
    const world = governmentState(3).world!;
    const rule = world.institutions.public_broadcasting;
    expect(rule.parameters).toEqual({ stateShare: 0.3, feeEur: 18.36 });
    expect(world.variables['media.capture.oer']).toBe(0);
    expect(world.variables['media.reach.oer']).toBe(1);
    expect(reviewViolations(rule)).toEqual([]);
    expect(settingDefinitions(world).some(entry => entry.id === 'broadcasting.captureTone')).toBe(true);
  });

  it('needs all sixteen Länder; only a party with a Land government can start it', () => {
    const world = governmentState(3).world!;
    const procedure = procedureFor(world, [set('feeEur', 15)])!;
    expect(procedure.id).toBe('state_treaty');
    expect(procedure.stages).toEqual([expect.objectContaining({ kind: 'bundesrat', rule: 'unanimity', months: 9 })]);
    expect(governmentOnlyReason(world, 'SPD', procedure.id)).toBeNull();
    expect(governmentOnlyReason(world, 'AFD', procedure.id)).toBe('Staatsvertrag der Länder: Das bringen nur Landesregierungen ein; AfD regiert in keinem Land.');
  });

  it('lets a lower fee cost the outlet its audience, which moves to the others, and leaves households the fee', () => {
    const start = governmentState(3).world!;
    const cut = enacted(start, set('feeEur', 9));
    expect(cut.variables['media.reach.oer']).toBeCloseTo(Math.sqrt(9 / 18.36), 6);
    const pensioners = cut.actors.pensioners;
    const diet = effectiveDiet(pensioners.mediaDiet!, outletConditions(cut));
    expect(diet.oer).toBeLessThan(pensioners.mediaDiet!.oer - 0.05);
    expect(diet.bild).toBeGreaterThan(pensioners.mediaDiet!.bild);
    expect(Object.values(diet).reduce((sum, share) => sum + share, 0)).toBeCloseTo(1, 10);
    // Every household keeps 9.36 € a month.
    for (const entry of distributionImpact(start, changeImpact(start, [set('feeEur', 9)]).parameters)) expect(entry.euros).toBeGreaterThan(5);
    // Karlsruhe's line on funding: the cut breaks it.
    expect(reviewViolations(cut.institutions.public_broadcasting).map(rule => rule.id)).toEqual(['broadcasting_funding']);
  });

  it('lets boards of the state tilt the outlet towards the parties that send them — a question of power for them, not for parties without a Land', () => {
    const start = governmentState(3).world!;
    const impact = changeImpact(start, [set('stateShare', 0.7)]);
    const owners = boardShares(start);
    expect(owners.CDU).toBeGreaterThan(owners.GRUNE);
    expect(owners.AFD ?? 0).toBe(0);
    expect(mediaShift(start, 'CDU', impact)).toBeGreaterThan(0.2);
    expect(mediaShift(start, 'AFD', impact)).toBe(0);
    expect(powerJudgement(start, 'CDU', impact, 'CDU').reason).toMatch(/gewönne über die Gremien Einfluss auf den öffentlich-rechtlichen Rundfunk/);
    const captured = enacted(start, set('stateShare', 0.7));
    expect(captured.variables['media.capture.oer']).toBeCloseTo((0.7 - 1 / 3) / (2 / 3), 6);
    // The same critical story about the Union reaches its viewers friendlier than before; one about the AfD does not.
    const tone = (world: World, subject: string) => segmentExposure({ ...world, narratives: [story(subject)] }, world.actors.pensioners).tone[subject];
    expect(tone(captured, 'CDU')).toBeGreaterThan(tone(start, 'CDU') + 0.02);
    expect(tone(captured, 'AFD')).toBeCloseTo(tone(start, 'AFD'), 10);
    expect(reviewViolations(captured.institutions.public_broadcasting).map(rule => rule.id)).toEqual(['broadcasting_state_distance']);
  });

  it('lets an AfD government in one Land table abolishing the fee, and the other Länder refuse it over nine months (multi-round, replayed)', () => {
    const start = governmentState(3, 5).world!;
    // A test of the mechanism: Sachsen-Anhalt governed by the AfD alone.
    const world: World = { ...start, shocks: [], crises: [], actors: { ...start.actors, 'land.st': { ...start.actors['land.st'], government: ['AFD'] } } };
    expect(governmentOnlyReason(world, 'AFD', 'state_treaty')).toBeNull();
    let current = applyActs(world, 'AFD', [{ kind: 'propose', title: 'Rundfunkbeitrag abschaffen', changes: [set('feeEur', 0)] }], { id: 'afd', title: 'AfD' }).world;
    const bill = (at: World) => at.proposals!.find(proposal => proposal.changes.some(change => change.institution === 'public_broadcasting'))!;
    expect(bill(current).author).toBe('AFD');
    for (let month = 0; month < 12 && bill(current).status === 'pending'; month++) current = stepWorld(current);
    const decided = bill(current);
    expect(decided.status).toBe('failed');
    expect(decided.record).toHaveLength(1);
    expect(decided.record[0].note).toMatch(/^\d+ von 16 Ländern dafür; ein Staatsvertrag braucht alle \(nicht dafür: .*Niedersachsen.*\)\.$/);
    expect(current.institutions.public_broadcasting.parameters.feeEur).toBe(18.36);
    expect(Object.values(current.variables).every(Number.isFinite)).toBe(true);
  }, 60_000);

  it('replays a state treaty the player tabled exactly', () => {
    const loop = new GameLoop();
    const state = loop.introduceBill(governmentState(3, 9), { changes: [{ institution: 'public_broadcasting', parameter: 'feeEur', value: 20 }] });
    const world = months(state.world!, 10);
    const bill = world.proposals!.find(proposal => proposal.changes.some(change => change.institution === 'public_broadcasting'))!;
    expect(bill.status).not.toBe('pending');
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    expect(rebuilt.proposals!.find(proposal => proposal.id === bill.id)!.record).toEqual(bill.record);
    expect(rebuilt.variables).toEqual(world.variables);
  }, 60_000);
});
