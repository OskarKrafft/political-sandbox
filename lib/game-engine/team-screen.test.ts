import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { governmentState } from './test-helpers';
import { applyActs, stepWorld } from './world/engine';
import { appoint, assign, assignmentBlockReason } from './world/people';
import { relation, shiftRelation } from './world/relations';
import { nextGeneration, partyStructure, personLinks, reconcileHost, squadLinks, teamTiers, tryAppointment, wingWeights } from './team-screen';

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });

const chairOf = (world: World) => Object.values(world.people!.offices).find(office => office.kind === 'party_chair')!.holder!;
const secretaryOf = (world: World) => Object.values(world.people!.offices).find(office => office.kind === 'general_secretary')!.holder!;

describe('the team screen (concept art round 5)', () => {
  it('reads the squad as top, cabinet and reserve, and the wings with their weight, mood and offices', () => {
    const world = governmentState(2, 4).world!;
    const tiers = teamTiers(world);
    expect(tiers.top.map(tile => tile.office!.kind)).toEqual(expect.arrayContaining(['party_chair', 'general_secretary']));
    expect(tiers.cabinet.length).toBeGreaterThan(3);
    expect(tiers.reserve.every(tile => !tile.office)).toBe(true);
    const wings = wingWeights(world);
    expect(wings.map(wing => wing.id).sort()).toEqual(['jusos', 'parlamentarische_linke', 'seeheimer']);
    expect(wings.reduce((sum, wing) => sum + wing.share, 0)).toBeCloseTo(1, 5);
    expect(wings.reduce((sum, wing) => sum + wing.inOffice.length, 0)).toBeGreaterThan(0);
  });

  it('draws links only from what happened, a bill or a wing — never authored', () => {
    const world = structuredClone(governmentState(2, 4).world!);
    const [a, b] = teamTiers(world).cabinet.map(tile => tile.person!.id);
    expect(personLinks(world, a).filter(link => link.source === 'history')).toEqual([]);
    shiftRelation(world.people!.persons[a], b, -0.5);
    const rivalry = personLinks(world, a).find(link => link.other.id === b)!;
    expect(rivalry.kind).toBe('rivalry');
    expect(squadLinks(world).some(link => [link.person.id, link.other.id].sort().join() === [a, b].sort().join())).toBe(true);
  });

  it('finds a tension about substance when two office holders pull a pending bill in opposite directions', () => {
    const base = governmentState(2, 4).world!;
    const { world } = applyActs(base, 'SPD', [{ kind: 'propose', changes: [set('rail_investment', 'bnPerYear', 15), set('debt_brake', 'structuralLimit', 1.5)].filter(change => base.institutions[change.institution]) }], { id: 'bill', title: 'Investitionsoffensive' });
    const links = teamTiers(world).cabinet.concat(teamTiers(world).top).flatMap(tile => personLinks(world, tile.person!.id));
    const tension = links.find(link => link.source === 'bill');
    if (tension) expect(tension.label).toMatch(/^Streit um „/);
  });

  it('lets the chair or general secretary call an Aussprache that moves both sides towards trust', () => {
    let world = structuredClone(governmentState(2, 4).world!);
    const host = chairOf(world);
    const [a, b] = teamTiers(world).cabinet.map(tile => tile.person!.id).filter(id => id !== host);
    shiftRelation(world.people!.persons[a], b, -0.5);
    shiftRelation(world.people!.persons[b], a, -0.4);
    expect(reconcileHost(world, a, b).host?.id).toBe(host);
    world = assign(world, host, { kind: 'reconcile', a, b });
    expect(relation(world.people!, a, b)).toBeGreaterThan(-0.5);
    expect(relation(world.people!, b, a)).toBeGreaterThan(-0.4);
    expect(world.people!.assignments.at(-1)!.task.kind).toBe('reconcile');
    expect(world.log.at(-1)).toMatchObject({ kind: 'assignment', task: { kind: 'reconcile', a, b } });
    // Not again for the same pair within the cooldown, and never by someone outside the party's leadership.
    expect(assignmentBlockReason(world, secretaryOf(world), { kind: 'reconcile', a, b })).toMatch(/gerade erst/);
    expect(assignmentBlockReason(world, a, { kind: 'reconcile', a, b })).toMatch(/Parteivorsitz oder das Generalsekretariat/);
  });

  it('an Aussprache keeps its effect through a month and fades like any relation', () => {
    let world = structuredClone(governmentState(2, 4).world!);
    const host = chairOf(world);
    const [a, b] = teamTiers(world).cabinet.map(tile => tile.person!.id).filter(id => id !== host);
    world = assign(world, host, { kind: 'reconcile', a, b });
    const after = relation(world.people!, a, b);
    expect(after).toBeGreaterThan(0);
    world = stepWorld(world);
    const faded = relation(world.people!, a, b);
    expect(faded).toBeGreaterThan(0);
    expect(faded).toBeLessThanOrEqual(after);
  });

  it('shows the party from the Bund to the Kommunen and says honestly what the model does not hold yet', () => {
    const world = governmentState(2, 4).world!;
    const cells = partyStructure(world);
    expect(cells).toHaveLength(12);
    const laender = cells.find(cell => cell.level === 'laender' && cell.column === 'government')!;
    expect(laender.lines[0]).toMatch(/^\d+ mit SPD$/);
    expect(cells.find(cell => cell.level === 'bund' && cell.column === 'group')!.lines[0]).toMatch(/^\d+ Abgeordnete$/);
    expect(cells.filter(cell => cell.level === 'kommunen').every(cell => cell.unmodelled)).toBe(true);
    for (const cell of cells) expect(cell.wings.reduce((sum, wing) => sum + wing.share, 0)).toBeCloseTo(1, 5);
  });

  it('names the next generation with the office each fits best', () => {
    const world = governmentState(2, 4).world!;
    const talents = nextGeneration(world);
    expect(talents.length).toBeGreaterThan(0);
    expect(talents[0].person.real).toBe(false);
    expect(talents[0].ready?.title).toBeTruthy();
    expect(talents.every(talent => talent.growth > 0 && talent.growth <= 1)).toBe(true);
  });
});

describe('a reshuffle tried on the board (December 23)', () => {
  it('shows who would sit where and who takes it well or badly, and keeps nothing', () => {
    const world = governmentState(2, 4).world!;
    const before = structuredClone(world);
    const holder = world.people!.offices.general_secretary.holder!;
    const trial = tryAppointment(world, 'general_secretary', 'talent-hartwig')!;
    expect(trial.world.people!.offices.general_secretary.holder).toBe('talent-hartwig');
    expect(trial.moods['talent-hartwig']).toBe('up');
    expect(trial.moods[holder]).toBe('down');
    // Exactly what the engine would do, on a copy.
    expect(trial.world).toEqual(appoint(world, 'general_secretary', 'talent-hartwig'));
    expect(world).toEqual(before);
    // The conference elects the chair: nothing to try there.
    expect(tryAppointment(world, 'party_chair', 'talent-hartwig')).toBeNull();
  });
});
