// @vitest-environment node
/**
 * L10, T4, second part: a bill fails, another law passes and takes effect, the
 * same bill is tried again. Everything runs through the ordinary procedure.
 * One case turns the blocking party, one leaves it blocked on every path, and
 * a run of the same game without the law tells which law made the difference.
 */
import { describe, expect, it } from 'vitest';
import type { Proposal, World, WorldChange } from '@/lib/types/world';
import { scenario2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from './test-helpers';
import { attemptVerdict, whatChanged } from './world/attempts';
import { rebuildWorld } from './world/counterfactual';
import { applyActs, stepWorld } from './world/engine';
import { lawsSince, withoutLaw } from './without-law';

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const propose = (world: World, title: string, change: WorldChange) => applyActs(world, 'SPD', [{ kind: 'propose', changes: [change], title }], { id: title, title }).world;
const months = (world: World, count: number): World => { let next = world; for (let i = 0; i < count; i++) next = stepWorld(next); return next; };
const bill = (world: World, title: string): Proposal => world.proposals!.filter(proposal => proposal.title === title).at(-1)!;
/** The laws are brought in first, the bill in the same month, and then years pass. */
const play = (first: WorldChange, laws: Record<string, WorldChange>, count = 28): World => {
  let world = governmentState(2, 4).world!;
  for (const [title, change] of Object.entries(laws)) world = propose(world, title, change);
  return months(propose(world, 'Entwurf', first), count);
};
const margin = (world: World) => whatChanged(world, bill(world, 'Entwurf'))!.decider!.after!;

const VAT = set('vat', 'ratePct', 21);
const PENSION = { Rente: set('pension_level', 'levelPct', 51) };
const RENT = set('rent_regulation', 'strictness', 0.7);
const HOMES = { Wohnungsbau: set('public_housing', 'bnPerYear', 4) };
const COUNCILS = { ...HOMES, Mieterräte: set('tenant_councils', 'say', 1) };

describe('a reform that changes the next majority (L10, T4)', () => {
  it('multi-round: a law with a lasting bill to pay turns the party that blocked a tax rise, and a run without it says so', () => {
    const world = play(VAT, PENSION);
    const failed = bill(world, 'Entwurf');
    expect(failed).toMatchObject({ status: 'failed' });
    expect(failed.record.at(-1)).toMatchObject({ kind: 'coalition', passed: false });
    expect(bill(world, 'Rente').status).toBe('enacted');
    const change = whatChanged(world, failed)!;
    expect(change.decider!.id).toBe('CDU');
    expect(change.decider!.before!).toBeLessThan(0);
    expect(attemptVerdict(world, failed, change).passes).toBe(true);
    // The weightiest difference is the red line on taxes, not a better mood.
    expect(change.decider!.parts[0].id).toBe('lines');

    const law = bill(world, 'Rente');
    expect(lawsSince(world, failed).map(entry => entry.id)).toContain(law.id);
    const answer = withoutLaw(world, failed.id, law.id)!;
    expect(answer).toMatchObject({ passes: true, passesWithout: false });
    expect(answer.text).toBe('Ohne „Rente“ wäre die CDU/CSU heute weiter von einem Ja entfernt, und der Entwurf würde scheitern.');

    // What the panel says is what the committee then does.
    const again = months(propose(world, 'Entwurf', VAT), 2);
    expect(bill(again, 'Entwurf').id).not.toBe(failed.id);
    expect(bill(again, 'Entwurf').record[0]).toMatchObject({ kind: 'coalition', passed: true });
  }, 60_000);

  it('multi-round: the tightened rent law stays blocked on every path, and the paths differ', () => {
    // A no law, B homes, C the same homes and a say for the tenants: the Union's no holds, since every step moves the course further from what it wants and tenants' groups have no tie to it.
    const [none, homes, councils] = [{}, HOMES, COUNCILS].map(laws => play(RENT, laws));
    for (const world of [none, homes, councils]) {
      const failed = bill(world, 'Entwurf');
      expect(failed.status).toBe('failed');
      expect(attemptVerdict(world, failed, whatChanged(world, failed)!).passes).toBe(false);
    }
    expect(bill(homes, 'Wohnungsbau').status).toBe('enacted');
    expect(bill(councils, 'Mieterräte').status).toBe('enacted');
    // The say wins the tenants' association members; the homes alone do not.
    const members = (world: World) => world.variables['organisation.members.mieterbund'];
    expect(members(councils)).toBeGreaterThan(1.05 * members(homes));
    expect(new Set([none, homes, councils].map(world => margin(world).toFixed(6))).size).toBe(3);
    // On substance each further step asks more of the Union; its climate, its voters and old disputes move the margin both ways.
    const substance = (world: World) => whatChanged(world, bill(world, 'Entwurf'))!.decider!.parts.find(part => part.id === 'policy')?.value ?? 0;
    expect(substance(homes)).toBeLessThan(substance(none));
    expect(substance(councils)).toBeLessThan(substance(homes));
  }, 60_000);
});

describe('the run without a law (L10, T4)', () => {
  it('multi-round: ends where a game without that law ends, and leaves the played game alone', () => {
    const world = play(RENT, COUNCILS, 14);
    const before = structuredClone(world);
    const answer = withoutLaw(world, bill(world, 'Entwurf').id, bill(world, 'Mieterräte').id)!;
    expect(world).toEqual(before);
    expect(answer.actual).toBe(margin(world));
    const other = rebuildWorld(world, scenario2025('SPD'), { withoutBill: bill(world, 'Mieterräte').id })!;
    // Later bills keep their ids, and the law is on file as fallen.
    expect(other.proposals!.map(proposal => proposal.id).slice(0, 3)).toEqual(world.proposals!.map(proposal => proposal.id).slice(0, 3));
    expect(bill(other, 'Mieterräte').status).toBe('failed');
    expect(other.institutions.tenant_councils.parameters.say).toBe(0);
    expect(other.institutions.public_housing.parameters.bnPerYear).toBe(4);
    expect(answer.without).toBeCloseTo(margin(play(RENT, HOMES, 14)), 9);
  }, 60_000);

  it('asks only about laws passed since, and not where a game cannot be replayed', () => {
    const world = play(RENT, HOMES, 14);
    const failed = bill(world, 'Entwurf');
    expect(lawsSince(world, failed).every(law => law.status === 'enacted')).toBe(true);
    expect(lawsSince(world, bill(world, 'Wohnungsbau'))).toEqual([]);
    const old = structuredClone(world);
    delete (old.meta as Partial<World['meta']>).start;
    expect(lawsSince(old, failed)).toEqual([]);
    expect(withoutLaw(old, failed.id, bill(world, 'Wohnungsbau').id)).toBeNull();
  }, 60_000);
});

it('retries the same rent bill on three paths forked only after a common defeat (L10)', () => {
  const loss = months(propose(governmentState(2, 4).world!, 'Entwurf', RENT), 2);
  const original = bill(loss, 'Entwurf');
  expect(original.status).toBe('failed');
  const paths: Record<string, WorldChange>[] = [{}, HOMES, COUNCILS];
  const [none, homes, councils] = paths.map(laws => {
    // All three branches need the same budget. Under provisional spending an enacted programme may start no homes.
    let path = propose(structuredClone(loss), 'Haushalt', set('budget_law', 'enactedForYear', 2026));
    for (const [title, change] of Object.entries(laws)) path = propose(path, title, change);
    path = months(path, 28);
    for (const title of ['Haushalt', ...Object.keys(laws)]) expect(bill(path, title).status).toBe('enacted');
    const change = whatChanged(path, original)!;
    const second = bill(months(propose(path, 'Entwurf', RENT), 2), 'Entwurf');
    expect(second.id).not.toBe(original.id);
    expect(second.changes).toEqual(original.changes);
    expect(second.record[0].passed).toBe(attemptVerdict(path, original, change).passes);
    expect(second.record[0].votes?.byActor.CDU.vote).toBe('no');
    return path;
  });
  expect(none.variables['housing.completed']).toBe(0);
  expect(homes.variables['housing.completed']).toBeGreaterThan(0);
  expect(councils.variables['housing.completed']).toBeCloseTo(homes.variables['housing.completed'], 8);
  expect(councils.variables['organisation.members.mieterbund']).toBeGreaterThan(homes.variables['organisation.members.mieterbund']);
  expect(margin(councils)).not.toBeCloseTo(margin(homes), 5);
}, 60_000);
