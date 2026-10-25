// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { PersonChoice, World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { setModelValue } from './settings';
import { checkInvariants, stepWorld } from './engine';
import { recordPersons } from './gm-records';
import { rebuildWorld } from './counterfactual';
import { personOptions, ruleChoices } from './persons';
import { actingParties, partyGenitive } from './parties';
import { partyDative } from './legislation';
import { foundedParties, foundingFor } from './founding';
import { electionToday } from './elections';
import { partyIds } from './model';

const log = (world: World, choices: PersonChoice[]) => recordPersons(world, choices, undefined, { model: 'test-model', hash: '00000000' });
const totalSeats = (world: World) => partyIds(world).reduce((sum, party) => sum + world.variables[`seats.${party}`], 0);
const pollSum = (world: World) => partyIds(world).reduce((sum, party) => sum + world.variables[`poll.${party}`], 0);

/** The Jusos in revolt behind their chair, who is ambitious, popular and no longer loyal. */
function revolt(seed = 4): World {
  const world = structuredClone(governmentState(2, seed).world!);
  Object.assign(world.people!.persons['spd-tuermer'], { loyalty: 2, satisfaction: 5, ambition: 19, popularity: 55, followers: 12 });
  world.variables['wing.jusos'] = 10;
  return world;
}

/** The same revolt through logged model values only, so that the world replays from its log. */
function loggedRevolt(seed = 4): World {
  let world = governmentState(2, seed).world!;
  const values: [string, number][] = [
    ['persons.splitMood', 100], ['persons.defectSatisfaction', 100], ['persons.foundPopularity', 0],
    ['person.spd-tuermer.loyalty', 1], ['person.spd-tuermer.ambition', 19], ['person.spd-tuermer.followers', 12],
  ];
  for (const [id, value] of values) world = setModelValue(world, id, value);
  return world;
}

describe('a new party out of a wing in revolt (vision L5: no authored split)', () => {
  it('offers the founding only to someone who wants to lead, with a wing in revolt behind them', () => {
    const world = revolt();
    const options = personOptions(world, world.meta.round + 1)['spd-tuermer'];
    const found = options.find(option => option.action.kind === 'found')!;
    expect(found.label).toBe('Eine eigene Partei gründen („Bündnis Philipp Türmer“, mit 12 Abgeordneten)');
    // Both ways out are open; the rules take the stronger motive — leading one's own party rather than joining the Linke.
    expect(options.some(option => option.action.kind === 'defect')).toBe(true);
    expect(ruleChoices(world, world.meta.round + 1).find(choice => choice.person === 'spd-tuermer')?.action).toEqual({ kind: 'found' });
    // A calm wing, or a chair without ambition, does not split.
    const calm = revolt();
    calm.variables['wing.jusos'] = 40;
    expect(personOptions(calm, calm.meta.round + 1)['spd-tuermer']?.some(option => option.action.kind === 'found') ?? false).toBe(false);
    const modest = revolt();
    modest.people!.persons['spd-tuermer'].ambition = 10;
    expect(personOptions(modest, modest.meta.round + 1)['spd-tuermer']?.some(option => option.action.kind === 'found') ?? false).toBe(false);
  });

  it('founds the party: the wing\'s programme, the followers\' seats, voters who come by their own judgement (multi-round, replayed exactly)', () => {
    const world = loggedRevolt();
    const founding = foundingFor(world, world.people!.persons['spd-tuermer']);
    expect(founding).toMatchObject({ id: 'BPT', displayName: 'Bündnis Philipp Türmer', from: 'SPD', wing: 'jusos', seats: 12 });
    let next = stepWorld(log(world, [{ person: 'spd-tuermer', action: { kind: 'found' }, reason: 'Die SPD hat ihre Jugend verloren.' }]));
    const party = next.actors.BPT;
    expect(party).toMatchObject({ kind: 'party', displayName: 'Bündnis Philipp Türmer', redLines: [] });
    expect(party.preferences.ideal).toEqual(world.actors.jusos.preferences.ideal);
    expect(party.traits.forbearance).toBe(world.actors.SPD.traits.forbearance);
    expect(Object.keys(party.traits).some(trait => trait.startsWith('cooperation_'))).toBe(false);
    expect(foundedParties(next)).toEqual(['BPT']);
    expect(next.people!.figures!['spd-tuermer']).toMatchObject({ party: 'BPT', leads: true, left: { from: 'SPD' } });
    expect(next.variables['seats.BPT']).toBe(12);
    expect(next.variables['seats.SPD']).toBe(world.variables['seats.SPD'] - 12);
    expect(totalSeats(next)).toBe(totalSeats(world));
    expect(next.log.find(entry => entry.id === 'found:BPT')).toMatchObject({ kind: 'decision', actor: 'SPD', title: 'Philipp Türmer verlässt die SPD und gründet eine eigene Partei: Bündnis Philipp Türmer – mit 12 Abgeordneten' });

    // The voters move to it month by month through the opinion mechanic; the SPD loses most of them.
    const firstPoll = next.variables['poll.BPT'];
    expect(firstPoll).toBeGreaterThan(0);
    for (let month = 0; month < 6; month++) next = stepWorld(next);
    expect(next.variables['poll.BPT']).toBeGreaterThan(firstPoll);
    expect(next.variables['poll.BPT']).toBeLessThan(15);
    expect(next.variables['poll.SPD']).toBeLessThan(world.variables['poll.SPD']);
    expect(pollSum(next)).toBeCloseTo(100, 6);
    checkInvariants(next);

    expect(partyGenitive(next, 'BPT')).toBe('des Bündnisses Philipp Türmer');
    expect(partyDative(next, 'BPT')).toBe('dem Bündnis Philipp Türmer');
    // A party like any other: it stands at the election (a founder few know draws few voters).
    expect(Object.keys(electionToday(next).shares)).toContain('BPT');
    // Replayed from the log, the founding happens again, exactly.
    const rebuilt = rebuildWorld(next, SCENARIO_2025)!;
    expect(rebuilt.actors.BPT).toEqual(next.actors.BPT);
    expect(rebuilt.variables).toEqual(next.variables);
  });

  it('draws further defectors from the wing to the new party, now that it stands closest to their convictions', () => {
    const world = revolt();
    let founded = stepWorld(log(world, [{ person: 'spd-tuermer', action: { kind: 'found' }, reason: 'Aufbruch.' }]));
    // Once it polls as a party that plays a role nationally.
    for (let month = 0; month < 3; month++) founded = stepWorld(founded);
    expect(founded.variables['poll.BPT']).toBeGreaterThanOrEqual(2);
    // A popular founder's party plays a role nationally: it acts like any other party.
    expect(actingParties(founded).map(actor => actor.id)).toContain('BPT');
    const follower = Object.values(founded.people!.persons).find(person => person.wing === 'jusos' && person.id !== 'spd-tuermer')!;
    Object.assign(follower, { loyalty: 2, satisfaction: 5, ambition: 8 });
    const options = personOptions(founded, founded.meta.round + 1)[follower.id] ?? [];
    expect(options).toContainEqual(expect.objectContaining({ ref: 'defect:BPT' }));
  });

  it('does not split the same party again soon', () => {
    const founded = stepWorld(log(revolt(), [{ person: 'spd-tuermer', action: { kind: 'found' }, reason: 'Aufbruch.' }]));
    const other = Object.values(founded.people!.persons).find(person => person.wing === 'jusos')!;
    Object.assign(other, { loyalty: 2, satisfaction: 5, ambition: 19, popularity: 60, followers: 8 });
    expect((personOptions(founded, founded.meta.round + 1)[other.id] ?? []).some(option => option.action.kind === 'found')).toBe(false);
  });
});
