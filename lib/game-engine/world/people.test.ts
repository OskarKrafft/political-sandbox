// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { applyActs, enactChanges, stepWorld } from './engine';
import { decideStage, judgeProposal } from './legislation';
import { capacity } from '../bills';
import { rebuildWorld } from './counterfactual';
import { amend, appoint, appointmentPreview, assign, assignmentBlockReason, implementationsInProgress, talkTargets } from './people';
import { effectiveExpertise, ministersFactor, officeOf, recommendedTeam, skillLevel } from './people-core';

const base = (): World => governmentState(2, 4).world!;
const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const months = (world: World, count: number) => { let current = world; for (let i = 0; i < count; i++) current = stepWorld(current); return current; };
const introduce = (world: World, title: string, changes: WorldChange[]) => applyActs(world, 'SPD', [{ kind: 'propose', changes }], { id: title, title }).world;
const holder = (world: World, office: string) => world.people!.offices[office].holder!;

describe('the party as a squad (vision pillar 5, data model 2.10)', () => {
  it('seats a fitting team in the SPD\'s ministries and party offices, and the ministers shape what the government can carry', () => {
    const world = base();
    const people = world.people!;
    const offices = Object.values(people.offices);
    expect(offices.filter(office => office.kind === 'minister').map(office => office.ministry)).toEqual(Object.entries(world.meta.ministries).filter(([, party]) => party === 'SPD').map(([ministry]) => ministry));
    expect(offices.map(office => office.id)).toEqual(expect.arrayContaining(['group_leader', 'general_secretary']));
    // Distinct holders; people who held an office at the start keep it when it exists.
    expect(new Set(offices.map(office => office.holder)).size).toBe(offices.length);
    expect(people.offices['minister:Verteidigung'].holder).toBe('spd-pistorius');
    expect(people.offices.group_leader.holder).toBe('spd-klingbeil');
    expect(people.offices.general_secretary.holder).toBe('spd-miersch');
    expect(Object.values(people.persons).filter(person => !person.real).every(person => person.background.includes('fiktiv'))).toBe(true);
    expect(skillLevel(17)).toBe('herausragend');

    // An inexperienced team in the ministries carries less.
    const good = ministersFactor(world)!;
    let weak = world;
    const talents = Object.values(people.persons).filter(person => !person.real).map(person => person.id);
    offices.filter(office => office.kind === 'minister').forEach((office, index) => { if (talents[index]) weak = appoint(weak, office.id, talents[index]); });
    expect(ministersFactor(weak)!.value).toBeLessThan(good.value);
    expect(capacity(weak).total.value).toBeLessThan(capacity(world).total.value);
    expect(capacity(world).total.factors.map(factor => factor.label)).toContainEqual(expect.stringMatching(/^Fachkenntnis der eigenen Ministerinnen und Minister/));
    // The recommendation takes field knowledge into account.
    expect(recommendedTeam(Object.values(people.persons), [people.offices['minister:Finanzen']])['minister:Finanzen']).toBe('spd-kukies');
  });

  it('lets a talk weigh in the partner\'s decision on that bill only, names its price, and an amendment meets it', () => {
    let world = introduce(base(), 'Schienenoffensive', [set('rail_investment', 'bnPerYear', 15)]);
    world = introduce(world, 'Bildungspaket', [set('education_programme', 'bnPerYear', 12)]);
    const [rail, education] = world.proposals!.slice(-2);
    expect(talkTargets(world, rail).map(target => target.actor)).toEqual(['CDU']);
    expect(judgeProposal(world, rail, 'CDU')!.vote).toBe('no');
    const educationBefore = judgeProposal(world, education, 'CDU');

    const leader = holder(world, 'group_leader');
    const talked = assign(world, leader, { kind: 'talk', proposal: rail.id, actor: 'CDU' });
    const done = talked.people!.assignments.at(-1)!;
    expect(done).toMatchObject({ person: leader, office: 'group_leader', task: { kind: 'talk', actor: 'CDU' } });
    expect(done.price).toBeGreaterThan(0.5);
    expect(done.price).toBeLessThan(1);
    expect(done.outcome).toMatch(/^CDU\/CSU wäre dabei mit Schieneninvestitionen: /);
    const railNow = talked.proposals!.find(entry => entry.id === rail.id)!;
    expect(railNow.talks).toEqual([expect.objectContaining({ actor: 'CDU', person: leader, value: expect.any(Number) })]);
    // The talk weighs on this bill; the other one only feels the slightly better climate of having talked.
    const educationAfter = judgeProposal(talked, talked.proposals!.find(entry => entry.id === education.id)!, 'CDU')!;
    expect(educationAfter.reason).not.toContain('Gespräch mit');
    expect(educationAfter.vote).toBe(educationBefore!.vote);
    expect(talked.actors.CDU.memory.at(-1)).toMatchObject({ kind: 'consultation', from: 'SPD' });

    const amended = amend(talked, rail.id, 'CDU', leader, done.price!);
    const bill = amended.proposals!.find(entry => entry.id === rail.id)!;
    expect(bill.changes[0]).toMatchObject({ institution: 'rail_investment', value: expect.closeTo(15 * done.price!, 1) });
    expect(bill.amendments).toEqual([expect.objectContaining({ actor: 'CDU', scale: done.price, before: [set('rail_investment', 'bnPerYear', 15)] })]);
    expect(judgeProposal(amended, bill, 'CDU')!.vote).toBe('yes');
    const record = decideStage(amended, bill);
    expect(record).toMatchObject({ kind: 'coalition', passed: true });
    expect(record.votes!.byActor.CDU.reason).toContain('Gespräch mit');
    // The same person cannot hold the same talk twice; a second person can.
    expect(assignmentBlockReason(talked, leader, { kind: 'talk', proposal: rail.id, actor: 'CDU' })).toMatch(/schon geführt/);
  });

  it('gives each office holder a few assignments per month, with reasons when not', () => {
    const world = base();
    const secretary = holder(world, 'general_secretary');
    const minister = holder(world, 'minister:Finanzen');
    let next = assign(world, secretary, { kind: 'appearance', issue: 'housing' });
    expect(next.people!.persons[secretary].popularity).toBeGreaterThan(world.people!.persons[secretary].popularity);
    expect(next.narratives.at(-1)).toMatchObject({ subject: 'SPD', issue: 'housing', channel: 'tv' });
    next = assign(next, secretary, { kind: 'base', target: 'jusos' });
    expect(next.actors.jusos.memory.at(-1)).toMatchObject({ kind: 'consultation', from: 'SPD' });
    expect(assignmentBlockReason(next, secretary, { kind: 'base', target: 'members' })).toMatch(/keine freien Aufträge/);
    expect(assignmentBlockReason(next, 'talent-hartwig', { kind: 'appearance', issue: 'housing' })).toMatch(/hat kein Amt/);
    expect(assignmentBlockReason(next, minister, { kind: 'ministry' })).toBe('Im Ressort läuft gerade keine Umsetzung.');
    // Next month the slots are free again.
    expect(assignmentBlockReason(stepWorld(next), secretary, { kind: 'base', target: 'members' })).toBeNull();
    // Practice makes better.
    expect(next.people!.persons[secretary].skills.media).toBeGreaterThan(world.people!.persons[secretary].skills.media);
  });

  it('lets a minister push the implementation of rules in the ministry\'s field', () => {
    const world = enactChanges(base(), [set('rent_regulation', 'strictness', 0.8)], { id: 'rent', title: 'Mieterschutz' }).world;
    const office = world.people!.offices['minister:Wohnen'];
    expect(implementationsInProgress(world, office).map(entry => entry.institution)).toContain('rent_regulation');
    const before = world.institutions.rent_regulation.ramps.strictness.startRound;
    const pushed = assign(world, office.holder!, { kind: 'ministry' });
    expect(pushed.institutions.rent_regulation.ramps.strictness.startRound).toBe(before - 1);
    expect(pushed.people!.assignments.at(-1)!.outcome).toMatch(/^Umsetzung beschleunigt: Mietpreisbremse/);
    expect(stepWorld(pushed).institutions.rent_regulation.effective.strictness).toBeGreaterThan(stepWorld(world).institutions.rent_regulation.effective.strictness);
  });

  it('makes a reshuffle count: the dismissed and their wing remember, a swap keeps everyone in office, the new minister settles in', () => {
    const world = base();
    const finance = world.people!.offices['minister:Finanzen'];
    const previous = world.people!.persons[finance.holder!];
    const preview = appointmentPreview(world, finance.id, 'talent-demir');
    expect(preview.dismissed?.id).toBe(previous.id);
    expect(preview.consequences.join(' ')).toMatch(/verliert das Amt/);
    const reshuffled = stepWorld(appoint(world, finance.id, 'talent-demir'));
    const demir = reshuffled.people!.persons['talent-demir'];
    expect(reshuffled.people!.offices[finance.id].holder).toBe('talent-demir');
    expect(demir.history.map(event => event.text)).toContain('Neu im Amt: Ministerium Finanzen');
    expect(reshuffled.people!.persons[previous.id].satisfaction).toBeLessThan(world.people!.persons[previous.id].satisfaction - 20);
    expect(reshuffled.actors.parlamentarische_linke.memory.some(entry => entry.kind === 'concession' && entry.note.includes('Aylin Demir'))).toBe(true);
    expect(effectiveExpertise(reshuffled, reshuffled.people!.offices[finance.id], demir)).toBeLessThan(demir.skills.expertise);

    // Moving one minister into another ministry swaps the two.
    const defence = world.people!.offices['minister:Verteidigung'];
    const swapped = appoint(world, finance.id, defence.holder!);
    expect(swapped.people!.offices[defence.id].holder).toBe(finance.holder);
    expect(officeOf(swapped.people!, finance.holder!)?.id).toBe(defence.id);
  });

  it('lets people grow in office, makes the passed-over restless, sends a disloyal one public and brings up new talent each January', () => {
    let world = base();
    // A person without office, ambitious and not loyal, already unhappy.
    world = { ...world, people: { ...world.people!, persons: { ...world.people!.persons, 'spd-tuermer': { ...world.people!.persons['spd-tuermer'], satisfaction: 24, loyalty: 8 } } } };
    const minister = holder(world, 'minister:Arbeit & Soziales');
    const year = months(world, 11);
    const before = world.people!.persons;
    const after = year.people!.persons;
    expect(after[minister].skills.expertise).toBeGreaterThan(before[minister].skills.expertise);
    expect(after[minister].skills.expertise).toBeLessThanOrEqual(before[minister].potential);
    expect(after[minister].monthsInOffice).toBe(11);
    expect(after['talent-hartwig'].satisfaction).toBeLessThan(before['talent-hartwig'].satisfaction);
    const criticism = year.log.find(entry => entry.kind === 'decision' && entry.title === 'Philipp Türmer kritisiert die Parteiführung');
    expect(criticism).toBeDefined();
    expect(year.actors.jusos.memory.some(entry => entry.kind === 'unilateral' && entry.note.includes('Türmer'))).toBe(true);
    // January 2026 (round 12): a new fictional talent.
    expect(year.meta.round).toBe(13);
    const talent = Object.values(after).find(person => person.history[0]?.round === 12 && !person.real);
    expect(talent?.background).toMatch(/fiktiv/);
    expect(year.log.some(entry => entry.kind === 'decision' && entry.title === `Neues Talent: ${talent?.name}`)).toBe(true);
  });

  it('shares the month\'s airtime and the members\' patience: one TV slot and one mobilisation per month, free again the next', () => {
    let world = base();
    const secretary = holder(world, 'general_secretary');
    const leader = holder(world, 'group_leader');
    world = assign(world, secretary, { kind: 'appearance', issue: 'labour' });
    expect(assignmentBlockReason(world, leader, { kind: 'appearance', issue: 'migration' })).toMatch(/Sendeplätze dieses Monats sind vergeben/);
    world = assign(world, leader, { kind: 'base', target: 'members' });
    expect(assignmentBlockReason(world, secretary, { kind: 'base', target: 'members' })).toMatch(/schon mobilisiert/);
    // A wing can still be consulted; the caps are model values.
    expect(assignmentBlockReason(world, secretary, { kind: 'base', target: 'jusos' })).toBeNull();
    const next = stepWorld(world);
    expect(assignmentBlockReason(next, leader, { kind: 'appearance', issue: 'migration' })).toBeNull();
    expect(assignmentBlockReason(next, secretary, { kind: 'base', target: 'members' })).toBeNull();
  });

  it('replays assignments, reshuffles and amendments exactly from the log', () => {
    let world = introduce(base(), 'Schienenoffensive', [set('rail_investment', 'bnPerYear', 15)]);
    const rail = world.proposals!.at(-1)!;
    const leader = holder(world, 'group_leader');
    world = assign(world, leader, { kind: 'talk', proposal: rail.id, actor: 'CDU' });
    world = amend(world, rail.id, 'CDU', leader, world.people!.assignments.at(-1)!.price!);
    world = assign(world, holder(world, 'general_secretary'), { kind: 'appearance', issue: 'labour' });
    world = stepWorld(world);
    world = appoint(world, 'minister:Finanzen', 'talent-kraemer');
    world = assign(world, holder(world, 'general_secretary'), { kind: 'base', target: 'members' });
    world = months(world, 3);
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    expect(rebuilt.people).toEqual(world.people);
    expect(rebuilt.proposals).toEqual(world.proposals);
    expect(rebuilt.variables).toEqual(world.variables);
    expect(rebuilt.actors).toEqual(world.actors);
    expect(rebuilt.log).toEqual(world.log);
  });
});
