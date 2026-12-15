import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { governmentState } from '../test-helpers';
import { applyActs, stepWorld } from './engine';
import { amendmentBlockReason, assign, assignmentBlockReason } from './people';
import { amendmentMover, delegatesByWing, genitiveWing, motionForecast } from './conference';

const chairOf = (world: World) => Object.values(world.people!.offices).find(office => office.kind === 'party_chair')!.holder!;
const secretaryOf = (world: World) => Object.values(world.people!.offices).find(office => office.kind === 'general_secretary')!.holder!;

/** A housing bill of the SPD, and the Jusos' mood towards the leadership low: they move to bind it next month. */
function withMotion(): World {
  const base = structuredClone(governmentState(2, 4).world!);
  const { world } = applyActs(base, 'SPD', [{ kind: 'propose', changes: [{ kind: 'set_parameter', institution: 'public_housing', parameter: 'bnPerYear', value: 5 }] }], { id: 'bill', title: 'Sozialwohnungen' });
  world.variables['wing.jusos'] = 40;
  return stepWorld(world);
}

describe('party-conference motions (concept art round 5, "Parteitag")', () => {
  it('splits 600 delegates by the wings\' weights and names wings in the genitive', () => {
    const world = governmentState(2, 4).world!;
    const seats = delegatesByWing(world);
    expect(seats.reduce((sum, entry) => sum + entry.delegates, 0)).toBe(600);
    expect(Object.fromEntries(seats.map(entry => [entry.wing.id, entry.delegates]))).toEqual({ jusos: 180, parlamentarische_linke: 240, seeheimer: 180 });
    expect(genitiveWing('Jusos')).toBe('der Jusos');
    expect(genitiveWing('Parlamentarische Linke')).toBe('der Parlamentarischen Linken');
    expect(genitiveWing('Seeheimer Kreis')).toBe('des Seeheimer Kreises');
  });

  it('a wing that wants the bill and distrusts the leadership files a motion; the forecast counts every delegate', () => {
    const world = withMotion();
    const motion = world.people!.motion!;
    expect(motion).toMatchObject({ wing: 'jusos', decides: world.meta.round + 1 });
    expect(motion.title).toMatch(/Antrag der Jusos: keine Abstriche an „Sozialwohnungen“/);
    const forecast = motionForecast(world, motion);
    expect(forecast.yes + forecast.no + forecast.open).toBe(600);
    expect(forecast.needed).toBe(301);
    // The movers lean to their motion more than anyone.
    const lean = Object.fromEntries(forecast.wings.map(entry => [entry.wing.id, entry.lean]));
    expect(lean.jusos).toBeGreaterThan(lean.seeheimer);
  });

  it('adopted, it binds the leadership: no amendment softens the bill', () => {
    let world = withMotion();
    const motion = world.people!.motion!;
    expect(motionForecast(world, motion).outcome).toBe('adopted');
    world = stepWorld(world);
    const proposal = world.proposals!.find(entry => entry.id === motion.proposal)!;
    expect(world.people!.motion).toBeUndefined();
    if (proposal.status === 'pending') {
      expect(proposal.conference).toMatchObject({ wing: 'jusos', outcome: 'adopted' });
      expect(amendmentBlockReason(world, proposal.id, 0.6)).toMatch(/Parteitag hat die Parteiführung gebunden/);
    }
    expect(world.log.some(entry => entry.kind === 'decision' && /Parteitag bindet die Führung/.test(entry.title))).toBe(true);
  });

  it('the leadership answers once: the chair\'s speech wins undecided, an amendment frees the way, a referral ends it today', () => {
    const world = withMotion();
    const motion = world.people!.motion!;
    const chair = chairOf(world);
    const before = motionForecast(world, motion);
    const spoke = assign(world, chair, { kind: 'conference', move: 'speech' });
    expect(spoke.people!.motion!.response).toEqual({ move: 'speech', person: chair });
    expect(motionForecast(spoke, spoke.people!.motion!).finalYes).toBeLessThan(before.finalYes);
    expect(assignmentBlockReason(spoke, secretaryOf(spoke), { kind: 'conference', move: 'refer' })).toMatch(/schon geantwortet/);
    expect(assignmentBlockReason(world, secretaryOf(world), { kind: 'conference', move: 'speech' })).toMatch(/Parteivorsitz/);

    const mover = amendmentMover(world, motion)!;
    expect(mover.wing).not.toBe('jusos');
    const amended = stepWorld(assign(world, mover.id, { kind: 'conference', move: 'amend' }));
    const amendedBill = amended.proposals!.find(entry => entry.id === motion.proposal)!;
    expect(amendedBill.conference?.outcome).toBe('amended');
    expect(amendmentBlockReason(amended, amendedBill.id, 0.6) ?? '').not.toMatch(/gebunden/);

    const referred = stepWorld(assign(world, secretaryOf(world), { kind: 'conference', move: 'refer' }));
    expect(referred.proposals!.find(entry => entry.id === motion.proposal)!.conference?.outcome).toBe('referred');
    expect(referred.actors.jusos.memory.some(entry => entry.kind === 'unilateral' && entry.size === 2)).toBe(true);
  });

  it('runs on: no second motion on the same bill, and none within the cooldown', () => {
    let world = withMotion();
    const filed = world.people!.lastMotion!;
    for (let month = 0; month < 4; month++) world = stepWorld(world);
    expect(world.people!.lastMotion).toBe(filed);
    expect(world.people!.motion).toBeUndefined();
  });
});
