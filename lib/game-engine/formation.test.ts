// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Party } from '../types/enums';
import type { World } from '../types/world';
import { SCENARIO_2025, scenarioId2025 } from '../game-data/scenario-2025';
import { SCENARIOS } from '../game-data/scenarios';
import { DEFAULT_MANDATE } from '../game-data/scenario-2025/negotiation';
import { governmentState } from './test-helpers';
import { createInitialState } from './GameState';
import { openingState } from './government';
import { CAMPAIGN_END_ROUND } from './Campaign';
import { stepWorld } from './world/engine';
import { rebuildWorld } from './world/counterfactual';
import { firstStageFor } from './world/legislation';
import { applyFormation } from './world/formation';
import { exitLine } from './world/coalition-mood';
import { createContext, runDelegation } from './negotiation';
import { formationEntry, formationPlan, formWithoutPlayer, governmentFromTalks, governmentOf, negotiationScenarioFor, talksFor } from './formation';

/** Steps to the next election and stops there. */
const toElection = (world: World): World => {
  const round = world.meta.electionRound!;
  let current = world;
  while (current.meta.round < round) current = stepWorld(current);
  return current;
};
const withSeats = (world: World, seats: Record<string, number>): World => ({
  ...world, variables: { ...world.variables, ...Object.fromEntries(Object.keys(world.variables).filter(id => id.startsWith('seats.')).map(id => [id, 0])), ...Object.fromEntries(Object.entries(seats).map(([party, value]) => [`seats.${party}`, value])) },
});

describe('forming a government after an election (vision Sections 4.2 and 8)', () => {
  it('finds the 2025 arithmetic by itself: the Union explores, only CDU/CSU and SPD have a majority without a firewall', () => {
    const plan = formationPlan(governmentState(2, 42).world!);
    expect(plan.formateur).toBe('CDU');
    expect(plan.chosen.parties).toEqual(['CDU', 'SPD']);
    expect(plan.player).toMatchObject({ invited: true, leads: false });
    // The arithmetic a viewer tries and the parties refuse.
    expect(plan.ruledOut.map(entry => entry.parties.join('+'))).toEqual(expect.arrayContaining(['CDU+AFD']));
    expect(plan.options.every(option => !option.parties.includes('AFD'))).toBe(true);
  });

  it('lets the strongest party choose, ranks coalitions by its course and offices, and asks partners whether they would join', () => {
    const world = withSeats(governmentState(2, 42).world!, { SPD: 220, CDU: 180, GRUNE: 110, AFD: 120 });
    const plan = formationPlan(world);
    expect(plan.formateur).toBe('SPD');
    expect(plan.player).toMatchObject({ leads: true, invited: false });
    expect(plan.player.choices.map(option => option.parties.join('+'))).toEqual(expect.arrayContaining(['SPD+CDU', 'SPD+GRUNE']));
    // Closer to the SPD's ideals: the Greens before the Union.
    expect(plan.player.choices[0].parties).toEqual(['SPD', 'GRUNE']);
    expect(plan.player.choices[0].score).toBeGreaterThan(plan.player.choices.find(option => option.parties.includes('CDU'))!.score);
    // Without the SPD: CDU and Greens fall short and the AfD is refused, so the largest bloc that works together governs as a minority.
    expect(plan.without).toMatchObject({ parties: ['CDU', 'GRUNE'], minority: true });
  });

  it('sends the SPD into opposition: the others govern, its ministers leave office, its own bills go straight to the Bundestag', () => {
    const elected = toElection(governmentState(2, 42).world!);
    const plan = formationPlan(elected);
    const opposition = formWithoutPlayer(elected);
    expect(opposition.meta.governingParties).toEqual(plan.without.parties);
    expect(opposition.meta.governingParties).not.toContain('SPD');
    expect(opposition.meta.partner).toBeNull();
    expect(opposition.meta.formationPending).toBeUndefined();
    expect(Object.values(opposition.meta.ministries)).not.toContain('SPD');
    expect(Object.values(opposition.people!.offices).map(office => office.kind).sort()).toEqual(['general_secretary', 'group_leader', 'party_chair']);
    expect(Object.values(opposition.people!.persons).some(person => person.history.some(entry => /^Verliert das Amt mit der Regierungsbildung/.test(entry.text)))).toBe(true);
    const law = opposition.procedures!.federal_law;
    expect(firstStageFor(opposition, 'SPD', law)).toBe(law.stages.findIndex(stage => stage.kind === 'bundestag'));
    expect(firstStageFor(opposition, opposition.meta.governingParties[0], law)).toBe(0);
    expect(opposition.log.some(entry => entry.kind === 'decision' && /^Neue Regierung ohne die SPD: /.test(entry.title))).toBe(true);

    // A year in opposition (multi-round): the government governs, the SPD votes by its own judgement.
    let world = opposition;
    for (let month = 0; month < 12; month++) world = stepWorld(world);
    const decided = (world.proposals ?? []).filter(proposal => proposal.createdRound > elected.meta.round && proposal.record.some(record => record.kind === 'bundestag'));
    expect(decided.length).toBeGreaterThan(0);
    for (const proposal of decided) {
      const spd = proposal.record.find(record => record.kind === 'bundestag')!.votes!.byActor.SPD;
      if (spd) expect(spd.reason).not.toMatch(/Koalitionsdisziplin/);
    }
    expect(world.meta.governingParties).toEqual(opposition.meta.governingParties);
  });

  it('starts a new coalition with the SPD where its agreement puts it, and reseats the ministries', () => {
    const elected = toElection(governmentState(2, 42).world!);
    const option = { parties: ['GRUNE', 'SPD'] as Party[], leader: 'SPD' as Party };
    const { government, agreement } = governmentOf(elected, option);
    const formed = applyFormation(elected, formationEntry(elected, government, agreement, { partnerSatisfaction: 62, stability: 70 }));
    expect(formed.meta).toMatchObject({ governingParties: ['GRUNE', 'SPD'], partner: 'GRUNE', chancellorParty: 'SPD', coalitionEndedBy: null, governmentSince: elected.meta.round });
    expect(formed.variables['satisfaction.GRUNE']).toBe(62);
    expect(formed.variables['coalition.stability']).toBe(70);
    expect(formed.variables['months.inOffice']).toBe(0);
    expect(formed.meta.ministries.Kanzleramt).toBe('SPD');
    // The SPD leads: the Chancellery is one of its offices too.
    const ministries = Object.entries(formed.meta.ministries).filter(([, party]) => party === 'SPD').map(([ministry]) => ministry);
    expect(ministries).toContain('Kanzleramt');
    expect(Object.values(formed.people!.offices).filter(office => office.kind === 'minister').map(office => office.ministry).sort()).toEqual(ministries.sort());
    expect(Object.values(formed.people!.offices).every(office => office.holder)).toBe(true);
    // The new partner judges the course from here: a step later its mood follows the world, not the 2025 baseline.
    const next = stepWorld(formed);
    expect(Number.isFinite(next.variables['satisfaction.GRUNE'])).toBe(true);
    expect(Math.abs(next.variables['coalition.stability'] - 70)).toBeLessThan(15);
  });

  it('negotiates a new term with the world as it is: today\'s course, today\'s seats, the partner the formation brought', () => {
    const elected = toElection(governmentState(2, 42).world!);
    const scenario = negotiationScenarioFor(elected, 'GRUNE');
    expect(scenario.params.seats).toEqual({ SPD: elected.variables['seats.SPD'], GRUNE: elected.variables['seats.GRUNE'] });
    expect(scenario.basePolicy.housing).toBe(elected.variables['policy.housing']);
    const ctx = createContext({ scenario, mandate: null });
    expect(ctx.partner).toBe('GRUNE');
    const session = runDelegation(ctx);
    expect(['agreed', 'failed']).toContain(session.status);
  });

  it('forms a coalition of four only where no two or three make a majority, and governs a year with it (multi-round)', () => {
    // The 2025 seats: two parties suffice, nobody explores four.
    expect(formationPlan(governmentState(2, 42).world!).options.every(option => option.parties.length <= 3)).toBe(true);
    // Seven parties in, as in a self-play election of March 2029: Union, SPD and Greens hold 312 of 630, four short.
    const elected = withSeats(toElection(governmentState(2, 42).world!), { AFD: 163, CDU: 133, SPD: 111, LINKE: 81, GRUNE: 68, BSW: 40, FDP: 34 });
    const plan = formationPlan(elected);
    expect(plan.formateur).toBe('CDU');
    expect(plan.options.map(option => option.parties.join('+'))).toEqual(expect.arrayContaining(['CDU+SPD+GRUNE+BSW', 'CDU+SPD+GRUNE+FDP', 'CDU+SPD+BSW+FDP']));
    expect(plan.options).toHaveLength(3);
    expect(plan.chosen.minority).toBeFalsy();
    expect(plan.chosen.parties).toHaveLength(4);
    expect(plan.player).toMatchObject({ invited: true, leads: false });
    // Without the SPD no four make a majority either: the largest bloc that works together governs as a minority.
    expect(plan.without.minority).toBe(true);

    // Invited, the SPD talks with the Union; the two further members take their ministries by seats beforehand.
    const talks = talksFor(elected, plan.chosen);
    expect(talks.partner).toBe('CDU');
    expect(talks.others).toHaveLength(2);
    const taken = talks.others.flatMap(other => other.ministries);
    expect(talks.others.every(other => other.ministries.length > 0)).toBe(true);
    expect(talks.scenario.offices.some(office => taken.includes(office.ministry))).toBe(false);
    // A delegation that insists on a ministry a further member already took insists on the first one still on the table.
    const insisting = createContext({ scenario: talks.scenario, mandate: { ...DEFAULT_MANDATE, ministryPriority: [taken[0], ...DEFAULT_MANDATE.ministryPriority] } });
    expect(taken).not.toContain(insisting.declaredMinistry);
    expect(insisting.declaredMinistry).not.toBeNull();
    const fromTalks = governmentFromTalks(elected, plan.chosen, talks, {});
    for (const other of talks.others) for (const ministry of other.ministries) expect(fromTalks.ministryAllocation[ministry]).toBe(other.party);
    expect(fromTalks.ministryAllocation.Kanzleramt).toBe('CDU');

    const { government, agreement } = governmentOf(elected, plan.chosen);
    const formed = applyFormation(elected, formationEntry(elected, government, agreement));
    expect(formed.meta.governingParties).toEqual(plan.chosen.parties);
    expect(new Set(Object.values(formed.meta.ministries))).toEqual(new Set(plan.chosen.parties));
    let world = formed;
    for (let month = 0; month < 12; month++) world = stepWorld(world);
    expect(world.meta.governingParties.length === 4 || world.meta.coalitionEndedBy).toBeTruthy();
    const polls = Object.keys(world.variables).filter(id => id.startsWith('poll.')).reduce((sum, id) => sum + world.variables[id], 0);
    expect(polls).toBeCloseTo(100, 4);
    const decided = (world.proposals ?? []).filter(proposal => proposal.createdRound > elected.meta.round && proposal.record.some(record => record.kind === 'coalition'));
    expect(decided.length).toBeGreaterThan(0);
  }, 120_000);

  it('lets nobody leave the outgoing government in the election month, so no early election follows the new one', () => {
    let world = governmentState(2, 42).world!;
    const round = world.meta.electionRound!;
    while (world.meta.round < round - 1) world = stepWorld(world);
    // The coalition at its breaking point on the eve of the election.
    world = { ...world, variables: { ...world.variables, 'coalition.stability': 1 } };
    const elected = stepWorld(world);
    expect(elected.meta.formationPending).toBe(true);
    expect(elected.variables['coalition.stability']).toBeLessThan(exitLine(elected, 'CDU').value);
    expect(elected.meta.coalitionEndedBy).toBeFalsy();
    expect(elected.log.some(entry => entry.id === `decision:exit:${round}`)).toBe(false);
    expect(elected.meta.electionRound).toBe(round + 48);
    expect(formWithoutPlayer(elected).meta.electionRound).toBe(round + 48);
  }, 60_000);

  it('starts a coalition where its agreement puts it: a new agreement settles the old accounts, new grudges and offers count (multi-round)', () => {
    const opened = openingState(createInitialState(), 'LINKE', 42).world!;
    const round = opened.meta.round;
    // Old accounts from before the formation (in the election month itself, so they carry the formation's round): a
    // quarrel both ways and the Left's offers to the SPD.
    const before = round;
    const burdened = structuredClone(opened);
    burdened.actors.SPD.memory.push(
      { id: 'old:conflict:1', round: before, from: 'CDU', kind: 'public_conflict', size: 2, note: 'Streit vor der Wahl' },
      { id: 'old:conflict:2', round: before, from: 'CDU', kind: 'public_conflict', size: 2, note: 'Streit vor der Wahl' },
      { id: 'old:offer:1', round: before, from: 'LINKE', kind: 'cooperation', size: 2, note: 'Angebot der Linken' },
      { id: 'old:offer:2', round: before, from: 'LINKE', kind: 'cooperation', size: 2, note: 'Angebot der Linken' },
    );
    burdened.actors.CDU.memory.push({ id: 'old:conflict:3', round: before, from: 'SPD', kind: 'public_conflict', size: 2, note: 'Streit vor der Wahl' });
    const fresh = formWithoutPlayer(opened);
    let plain = fresh;
    let formed = formWithoutPlayer(burdened);
    expect(formed.meta.governingParties).toEqual(['CDU', 'SPD']);
    const start = formed.variables['satisfaction.SPD'];
    expect(start).toBe(plain.variables['satisfaction.SPD']);
    for (let month = 0; month < 3; month++) {
      plain = stepWorld(plain);
      formed = stepWorld(formed);
    }
    // The old accounts no longer pull the new coalition down (they did: the SPD fell from 55 to 31 of 100 in three months) …
    expect(formed.actors.SPD.memory.filter(entry => entry.id.startsWith('old:')).every(entry => entry.settled)).toBe(true);
    expect(formed.actors.CDU.memory.find(entry => entry.id === 'old:conflict:3')?.settled).toBe(true);
    // (The parties still remember, and act on it elsewhere: a fraction of a point apart.)
    expect(Math.abs(formed.variables['satisfaction.SPD'] - plain.variables['satisfaction.SPD'])).toBeLessThan(1);
    expect(Math.abs(formed.variables['coalition.stability'] - plain.variables['coalition.stability'])).toBeLessThan(1);
    // … while a quarrel and an offer after the agreement do, also in the formation's own month (the player moves after
    // the formation within it), and a pull from the Left still unsettles the partner.
    const sameMonth = structuredClone(fresh);
    sameMonth.actors.SPD.memory.push({ id: 'new:offer:0', round, from: 'LINKE', kind: 'cooperation', size: 3, note: 'Angebot gleich nach der Bildung' });
    expect(stepWorld(sameMonth).variables['satisfaction.SPD']).toBeLessThan(stepWorld(fresh).variables['satisfaction.SPD'] - 1);
    const quarrel = structuredClone(formed);
    quarrel.actors.SPD.memory.push({ id: 'new:conflict', round: quarrel.meta.round, from: 'CDU', kind: 'public_conflict', size: 3, note: 'Neuer Streit' });
    expect(stepWorld(quarrel).variables['satisfaction.SPD']).toBeLessThan(stepWorld(formed).variables['satisfaction.SPD'] - 2);
    const courted = structuredClone(formed);
    courted.actors.SPD.memory.push({ id: 'new:offer', round: courted.meta.round, from: 'LINKE', kind: 'cooperation', size: 3, note: 'Neues Angebot' });
    expect(stepWorld(courted).variables['satisfaction.SPD']).toBeLessThan(stepWorld(formed).variables['satisfaction.SPD'] - 1);
    // Replay rebuilds the same coalition from the logged formation (the injected old accounts are no logged input, so the plain world).
    const rebuilt = rebuildWorld(plain, SCENARIOS[scenarioId2025('LINKE')])!;
    expect(rebuilt.actors.SPD.memory).toEqual(plain.actors.SPD.memory);
    expect(rebuilt.actors.CDU.memory).toEqual(plain.actors.CDU.memory);
    expect(rebuilt.variables['satisfaction.SPD']).toBeCloseTo(plain.variables['satisfaction.SPD'], 10);
  }, 60_000);

  it('replays across an election and a formation exactly (pillar 9)', () => {
    const elected = toElection(governmentState(2, 42).world!);
    let world = formWithoutPlayer(elected);
    for (let month = 0; month < 3; month++) world = stepWorld(world);
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    expect(rebuilt.meta.governingParties).toEqual(world.meta.governingParties);
    expect(rebuilt.meta.elections).toEqual(world.meta.elections);
    expect(rebuilt.variables).toEqual(world.variables);
    expect(rebuilt.people!.offices).toEqual(world.people!.offices);
  }, 60_000);

  it('runs two terms — in government, then in opposition, then a second election — within the world\'s bounds', () => {
    let world = toElection(governmentState(2, 7).world!);
    world = formWithoutPlayer(world);
    const second = toElection(world);
    expect(second.meta.elections).toHaveLength(2);
    expect(second.meta.round).toBe(CAMPAIGN_END_ROUND + 48);
    const polls = Object.keys(second.variables).filter(id => id.startsWith('poll.')).reduce((sum, id) => sum + second.variables[id], 0);
    expect(polls).toBeCloseTo(100, 4);
    const plan = formationPlan(second);
    expect(plan.chosen.parties.length).toBeGreaterThan(0);
  }, 30_000);
});
