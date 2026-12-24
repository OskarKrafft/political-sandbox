// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Proposal, World, WorldChange } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { formWithoutPlayer } from '../formation';
import { conditionShifts, eraRemains, fateOf, lawFate, whatRemains } from '../remains';
import { governmentState } from '../test-helpers';
import { applyActs, createWorld, enactChanges, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { partyIds } from './model';
import { partyOptions } from './parties';
import { reversibleBy } from './reversal';

/*
 * L10, T6: after a change of office a new majority may take back what the old
 * one decided, through the procedure any bill takes. Ending a rule does not
 * end what it built: homes and members are state of their own.
 */

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const months = (world: World, count: number): World => { let next = world; for (let i = 0; i < count; i++) next = stepWorld(next); return next; };

/** Laws in force as bills of `author`, passed against every other party but `partners` (the votes are not what is tested here). */
function withLaws(world: World, author: string, laws: Record<string, WorldChange[]>, partners: string[] = []): World {
  let next = world;
  const byActor = Object.fromEntries(partyIds(world).map(party => [party, { vote: party === author || partners.includes(party) ? 'yes' : 'no', weight: 1, reason: '' }]));
  for (const [title, changes] of Object.entries(laws)) {
    next = enactChanges(next, changes, { id: title, title }).world;
    const sourceLogId = next.institutions[changes[0].institution].history.at(-1)!.sourceLogId;
    const law = { id: `bill:${title}`, title, author, changes, procedure: 'federal_law', stage: 0, stageStartedRound: next.meta.round, status: 'enacted', record: [{ stage: 0, kind: 'bundestag', round: next.meta.round, passed: true, note: '', votes: { byActor, yes: 0, no: 0, abstain: 0, required: 0, total: 0 } }], createdRound: next.meta.round, sourceLogId, agreedBy: [] } as unknown as Proposal;
    next = { ...next, proposals: [...(next.proposals ?? []), law] };
  }
  return next;
}
/** An election with these seats, and a government without the SPD. */
const changeOfOffice = (world: World, seats: Record<string, number>): World => {
  const { electionRound } = world.meta;
  let next = world;
  while (next.meta.round < electionRound!) next = stepWorld(next);
  const cleared = Object.fromEntries(Object.keys(next.variables).filter(id => id.startsWith('seats.')).map(id => [id, seats[id.slice(6)] ?? 0]));
  return formWithoutPlayer({ ...next, variables: { ...next.variables, ...cleared } });
};
const REFORMS = {
  Wohnungsbau: [set('budget_law', 'enactedForYear', 2026), set('public_housing', 'bnPerYear', 10)],
  Mieterrecht: [set('rent_regulation', 'strictness', 0.7)],
  Mindestlohn: [set('minimum_wage', 'hourlyEur', 15)],
};

describe('a new majority and the old one\'s laws (L10, T6)', () => {
  it('takes some of them back through the procedure, exactly to where they were, and what was built stays (multi-round)', () => {
    const inOffice = withLaws(governmentState(2, 42).world!, 'SPD', REFORMS);
    const start = changeOfOffice(inOffice, { CDU: 270, GRUNE: 60, SPD: 110, LINKE: 50, AFD: 140 });
    expect(start.meta.governingParties).toEqual(['CDU', 'GRUNE']);
    const after = months(start, 24);
    const back = after.proposals!.filter(proposal => proposal.author === 'CDU' && proposal.createdRound >= start.meta.round && /wie vor dem Gesetz der SPD/.test(proposal.title));
    expect(back.length).toBeGreaterThan(0);
    // Each went through votes, and the coalition partner had its say.
    for (const bill of back.filter(entry => entry.status !== 'pending')) expect(bill.record.map(record => record.kind)).toContain('coalition');
    const undone = back.find(bill => bill.status === 'enacted')!;
    const [change] = undone.changes as { institution: string; parameter: string; value: number }[];
    expect(change.value).toBeCloseTo(governmentState(2, 42).world!.institutions[change.institution].parameters[change.parameter], 6);
    // The record names who took it back; a law can stand while another falls.
    const fates = Object.keys(REFORMS).map(title => lawFate(after, after.proposals!.find(proposal => proposal.id === `bill:${title}`)!));
    const fallen = fates.flat().find(fate => fate.state === 'undone')!;
    expect(fallen).toMatchObject({ by: 'CDU/CSU', round: expect.any(Number) });
    expect(fates.map(fateOf)).toContain('undone');
    // Homes finished under the old law are still there.
    expect(after.variables['housing.homes.public']).toBeGreaterThan(inOffice.variables['housing.homes.public'] + 50);
    expect(after.variables['housing.homes.public']).toBeGreaterThanOrEqual(start.variables['housing.homes.public']);
  }, 120_000);

  it('is open to every party against every other, never against its own; who voted for it has no word to keep', () => {
    const world = withLaws(governmentState(8, 42).world!, 'CDU', { Steuer: [set('corporate_tax', 'ratePct', 20)] });
    const key = 'corporate_tax.ratePct';
    expect(reversibleBy(world, 'LINKE').get(key)).toMatchObject({ opposed: true, before: governmentState(8, 42).world!.institutions.corporate_tax.parameters.ratePct });
    expect(reversibleBy(world, 'CDU').has(key)).toBe(false);
    // A former partner may want it back too, without having promised it; partners in office leave each other's laws alone.
    const joint = withLaws(governmentState(8, 42).world!, 'SPD', { Steuer: [set('corporate_tax', 'ratePct', 20)] }, ['CDU']);
    expect(reversibleBy(joint, 'CDU').has(key)).toBe(false);
    expect(reversibleBy({ ...joint, meta: { ...joint.meta, governingParties: ['CDU', 'GRUNE'] } }, 'CDU').get(key)).toMatchObject({ opposed: false });
    expect(reversibleBy({ ...joint, meta: { ...joint.meta, governingParties: ['CDU', 'GRUNE'] } }, 'LINKE').get(key)).toMatchObject({ opposed: true });
    const wanted = partyOptions(world, world.meta.round + 1).LINKE ?? [];
    const others = partyOptions({ ...world, meta: { ...world.meta, start: { ...world.meta.start!, model: 12 } } }, world.meta.round + 1).LINKE ?? [];
    expect(JSON.stringify(others)).not.toContain('wie vor dem Gesetz');
    expect(wanted.length).toBeGreaterThan(0);
    // Only what a party gains by: the FDP's friends of a low rate do not want it back.
    for (const option of Object.values(partyOptions(world, world.meta.round + 1)).flat()) if (option.label.includes('wie vor dem Gesetz')) expect(option.motive).toBeGreaterThan(-1);
  });

  it('says what a law left behind once it is gone, by running the game again without it (multi-round)', () => {
    const propose = (world: World, title: string, changes: WorldChange[]) => applyActs(world, 'SPD', [{ kind: 'propose', changes, title }], { id: title, title }).world;
    let world = months(propose(governmentState(2, 4).world!, 'Mieterräte', [set('tenant_councils', 'say', 1)]), 26);
    const law = world.proposals!.find(proposal => proposal.title === 'Mieterräte')!;
    expect(law.status).toBe('enacted');
    world = months(propose(world, 'Zurück', [set('tenant_councils', 'say', 0)]), 10);
    expect(world.proposals!.find(proposal => proposal.title === 'Zurück')!.status).toBe('enacted');
    const remains = whatRemains(world, law.id)!;
    expect(fateOf(remains.fates)).toBe('undone');
    // The members it won are still more than there would be without it.
    const members = remains.remaining.find(entry => entry.field === 'organisation' && entry.label === 'Deutscher Mieterbund')!;
    expect(members.today).toBeGreaterThan(members.without + 10);
    expect(members.today).toBeCloseTo(world.variables['organisation.members.mieterbund'], 6);
    // Two years after the right has run out they are still there: members pay for the work that keeps an organisation its size.
    const later = months(world, 26);
    expect(later.institutions.tenant_councils.effective.say).toBeCloseTo(0, 6);
    expect(later.variables['organisation.members.mieterbund']).toBeGreaterThan(members.today - 5);
  }, 120_000);

  it('tells an era\'s laws and how conditions moved, whoever moved them', () => {
    const start = governmentState(2, 42).world!;
    expect(conditionShifts(start)).toEqual([]);
    expect(eraRemains(start)).toMatchObject({ laws: [], shifts: [] });
    // A law of the player and one of a rival both build public homes: the shift is the same record.
    const built = (author: string) => conditionShifts(months(withLaws(start, author, { Wohnungsbau: REFORMS.Wohnungsbau }), 30)).find(entry => entry.id === 'housing.homes.public')!;
    expect(built('SPD').to).toBeGreaterThan(built('SPD').from + 5);
    expect(built('LINKE').to).toBeCloseTo(built('SPD').to, 0);
    // The budget's year is no rule, a rule set again by another is changed, and back at the start it is undone.
    let world = withLaws(start, 'SPD', { Wohnungsbau: REFORMS.Wohnungsbau, Mindestlohn: REFORMS.Mindestlohn });
    expect(eraRemains(world).laws.map(law => [law.title, law.state, law.fates.length])).toEqual(expect.arrayContaining([['Wohnungsbau', 'stands', 1], ['Mindestlohn', 'stands', 1]]));
    world = withLaws(stepWorld(world), 'CDU', { Lohn: [set('minimum_wage', 'hourlyEur', 13.5)] });
    expect(eraRemains(world).laws.find(law => law.title === 'Mindestlohn')).toMatchObject({ state: 'changed', fates: [{ by: 'CDU/CSU' }] });
  }, 60_000);

  it('replays exactly, and a game begun before keeps its parties\' choices', () => {
    const world = months(governmentState(2, 7).world!, 12);
    expect(rebuildWorld(world, SCENARIO_2025)!.variables).toEqual(world.variables);
    const old = createWorld(SCENARIO_2025, { ...world.meta.start!, model: 12 });
    expect(reversibleBy(withLaws(old, 'CDU', { Steuer: [set('corporate_tax', 'ratePct', 20)] }), 'LINKE').size).toBe(0);
  }, 60_000);
});
