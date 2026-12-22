// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { billBlockReason, draftableInstitutions } from '../bills';
import { statuteViews, teamWarnings } from '../team';
import { enactChanges, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { procedureFor } from './legislation';
import { parameterChangeText } from './changes';
import { splitNumbers, withoutNumbers } from '@/lib/text/model-numbers';
import { appoint, appointmentBlockReason, appointmentPreview, assign, assignmentBlockReason, talkValue, taskOffice } from './people';
import { personOptions } from './persons';
import { chairInCabinet, createPeople, effectiveExpertise, freeSlots, officesFor, officesOf, secondOffice, separationBars, validTeam } from './people-core';

const base = (): World => governmentState(2, 4).world!;
const chairOf = (world: World) => world.people!.offices.party_chair.holder!;
const months = (world: World, count: number) => { let current = world; for (let i = 0; i < count; i++) current = stepWorld(current); return current; };
const separate = (world: World, values: Record<string, number>) => enactChanges(world, Object.entries(values).map(([parameter, value]) => ({ kind: 'set_parameter' as const, institution: 'office_separation_spd', parameter, value })), { id: 'parteitag', title: 'Parteitag' }).world;

describe('office and mandate: the parties\' statutes (owner, October 15)', () => {
  it('starts with each party\'s statute as it stood in February 2025, changeable only by the party\'s own conference', () => {
    const world = base();
    const statute = (party: string) => world.institutions[`office_separation_${party.toLowerCase()}`];
    expect(statute('SPD').parameters).toEqual({ government: 0, groupChair: 0, transition: 0 });
    expect(statute('CDU').parameters).toEqual({ government: 0, groupChair: 0, transition: 0 });
    expect(statute('AFD').parameters).toEqual({ government: 0, groupChair: 0, transition: 0 });
    expect(statute('LINKE').description).toMatch(/mehrheitlich nicht aus Mandatsträgern/);
    expect(statute('GRUNE')).toMatchObject({ party: 'GRUNE', legalLevel: 'party_statute', amendment: 'party_statute', parameters: { government: 1, groupChair: 1, transition: 8 } });
    expect(separationBars(world, 'SPD', 'minister')).toBe(false);
    expect(separationBars(world, 'GRUNE', 'minister')).toBe(true);
    expect(separationBars(world, 'GRUNE', 'group_leader')).toBe(true);

    // The player reads every party's rule; the SPD's own comes first.
    const views = statuteViews(world);
    expect(views.map(view => view.party)).toEqual(['SPD', 'AFD', 'CDU', 'LINKE', 'GRUNE']);
    expect(views[0]).toMatchObject({ own: true, rule: 'Keine Trennung: Vorsitz, Fraktionsvorsitz und Regierungsamt dürfen zusammenfallen' });
    expect(views.find(view => view.party === 'GRUNE')!.rule).toBe('Vorsitz getrennt von Regierungsamt und Fraktionsvorsitz · 8 Monate Übergangsfrist');

    // The SPD's own statute goes to the SPD's party conference; another party's statute is not the SPD's to change.
    expect(procedureFor(world, [{ kind: 'set_parameter', institution: 'office_separation_spd', parameter: 'government', value: 1 }])!.id).toBe('party_statute');
    const state = governmentState(2, 4);
    expect(billBlockReason(state, { changes: [{ institution: 'office_separation_grune', parameter: 'government', value: 0 }] })).toMatch(/Satzung einer anderen Partei/);
    expect(billBlockReason(state, { changes: [{ institution: 'office_separation_spd', parameter: 'government', value: 1 }] })).toBeNull();
    expect(draftableInstitutions(world).map(institution => institution.id).filter(id => id.startsWith('office_separation_'))).toEqual(['office_separation_spd']);
  });

  it('lets the SPD chair also run a ministry, at a price: one diary, part of the week for the ministry, more weight with the partner', () => {
    const world = base();
    const chair = chairOf(world);
    const finance = 'minister:Finanzen';
    const minister = world.people!.offices[finance].holder!;
    expect(appointmentBlockReason(world, 'general_secretary', chair)).toMatch(/zugleich gehen nicht/);
    expect(appointmentBlockReason(world, finance, chair)).toBeNull();
    expect(appointmentPreview(world, finance, chair).consequences.join(' ')).toMatch(/bleibt Parteivorsitz: zwei Ämter, ein Kalender/);

    const doubled = appoint(world, finance, chair);
    const people = doubled.people!;
    expect(officesOf(people, chair).map(office => office.id)).toEqual(['party_chair', finance]);
    expect(secondOffice(people, chair)!.id).toBe(finance);
    expect(chairInCabinet(people, chair)).toBe(true);
    expect(officesOf(people, minister)).toEqual([]);
    // Two offices, one diary: each office allows one assignment fewer (at least one).
    expect(freeSlots(doubled, people.offices.party_chair)).toBe(1);
    expect(freeSlots(doubled, people.offices[finance])).toBe(1);
    // The ministry gets part of the week.
    const solo: World = { ...doubled, people: { ...people, offices: { ...people.offices, party_chair: { ...people.offices.party_chair, holder: null } } } };
    expect(effectiveExpertise(doubled, people.offices[finance], people.persons[chair]))
      .toBeCloseTo(effectiveExpertise(solo, solo.people!.offices[finance], people.persons[chair]) * 0.85, 6);

    // Talks with the coalition partner weigh more from the cabinet table; ministry work runs through the ministry.
    const bill = { ...doubled, proposals: [{ id: 'p', title: 'Test', author: 'SPD', changes: [], procedure: 'federal_law', stage: 0, stageStartedRound: 2, status: 'pending' as const, createdRound: 2, sourceLogId: '', agreedBy: ['SPD'], record: [] }] };
    const proposal = bill.proposals[0];
    expect(talkValue(bill, people.persons[chair], proposal, 'CDU')).toBeCloseTo(talkValue(bill, people.persons[chair], proposal, 'GRUNE') * 1.25, 6);
    expect(taskOffice(doubled, chair, { kind: 'ministry' })!.id).toBe(finance);
    expect(taskOffice(doubled, chair, { kind: 'appearance', issue: 'labour' })!.id).toBe('party_chair');
    let busy = assign(doubled, chair, { kind: 'appearance', issue: 'labour' });
    busy = assign(busy, chair, { kind: 'base', target: 'members' });
    expect(busy.people!.assignments.slice(-2).map(entry => entry.office)).toEqual(['party_chair', finance]);
    expect(assignmentBlockReason(busy, chair, { kind: 'appearance', issue: 'climate_energy' })).toMatch(/zwei Ämter, ein Kalender/);

    // Someone else takes the ministry: the chair hands it over and keeps the party, without the bitterness of a dismissal.
    const satisfaction = people.persons[chair].satisfaction;
    const handed = appoint(doubled, finance, minister);
    expect(officesOf(handed.people!, chair).map(office => office.id)).toEqual(['party_chair']);
    expect(handed.people!.persons[chair].satisfaction).toBe(satisfaction);
    expect(handed.people!.persons[chair].history.at(-1)!.text).toMatch(/^Gibt das Ministerium Finanzen ab, bleibt Parteivorsitz/);

    // The replay puts the chair into both offices again from the log.
    const rebuilt = rebuildWorld(months(doubled, 2), SCENARIO_2025)!;
    expect(officesOf(rebuilt.people!, chair).map(office => office.id)).toEqual(['party_chair', finance]);
  });

  it('forms a government with the chair in the cabinet where the statute allows it, and not where it does not', () => {
    const world = base();
    const offices = officesFor(world);
    const team = Object.fromEntries(offices.map(office => [office.id, office.holder ?? world.people!.offices[office.id].holder!]));
    const chair = team.party_chair;
    const combined = { ...team, 'minister:Finanzen': chair };
    expect(validTeam(world, combined, offices)).toBe(true);
    expect(validTeam(world, { ...team, general_secretary: chair }, offices)).toBe(false);
    const people = createPeople(world, SCENARIO_2025.people!, combined, undefined)!;
    expect(officesOf(people, chair).map(office => office.id)).toEqual(['party_chair', 'minister:Finanzen']);
    expect(people.persons[chair].history[0].text).toBe('Ämter bei Regierungsbildung: Parteivorsitz und Ministerium Finanzen');
    const separated = separate(world, { government: 1 });
    expect(validTeam(separated, combined, offices)).toBe(false);
  });

  it('enforces a separation the SPD\'s conference adopts: the chair gives up the ministry by the end of the transition period', () => {
    const chair = chairOf(base());
    let world = appoint(base(), 'minister:Finanzen', chair);
    world = separate(world, { government: 1, transition: 3 });
    expect(appointmentBlockReason(world, 'minister:Arbeit & Soziales', chair)).toMatch(/Satzung der SPD trennt Parteivorsitz und Regierungsamt/);

    world = stepWorld(world);
    expect(world.people!.incompatibility).toMatchObject({ person: chair, office: 'minister:Finanzen', deadline: world.meta.round + 3 });
    expect(world.log.some(entry => entry.kind === 'decision' && entry.title.startsWith(`Satzung: `) && /muss ein Amt abgeben/.test(entry.title))).toBe(true);
    expect(teamWarnings(world)[0]).toMatchObject({ text: expect.stringMatching(/muss ein Amt abgeben$/), detail: expect.stringMatching(/^Die Satzung trennt Parteivorsitz und Regierungsamt\. Bis /) });
    world = months(world, 2);
    expect(chairInCabinet(world.people!, chair)).toBe(true);
    world = months(world, 1);
    expect(officesOf(world.people!, chair).map(office => office.id)).toEqual(['party_chair']);
    expect(world.people!.offices['minister:Finanzen'].holder).toBeNull();
    expect(world.people!.incompatibility).toBeUndefined();
    expect(world.log.some(entry => entry.kind === 'decision' && /gibt das Ministerium Finanzen ab/.test(entry.title))).toBe(true);

    // Without a transition period the ministry falls vacant in the next month.
    let strict = separate(appoint(base(), 'minister:Finanzen', chair), { government: 1 });
    strict = stepWorld(strict);
    expect(strict.people!.offices['minister:Finanzen'].holder).toBeNull();
  });

  it('lets unhappy members turn on a chair who carries the coalition\'s compromises at the cabinet table', () => {
    const plain = base();
    const chair = chairOf(plain);
    // An ambitious, popular, not very loyal rival (the scenario's people are loyal at the start).
    const rival = Object.values(plain.people!.persons).find(person => person.id !== chair && person.real)!;
    const world = { ...plain, people: { ...plain.people!, persons: { ...plain.people!.persons, [rival.id]: { ...rival, ambition: 16, popularity: 45, loyalty: 10, lastAct: undefined } } } };
    const unhappy = (w: World): World => ({ ...w, variables: { ...w.variables, [`members.SPD`]: 20 } });
    const motives = (w: World) => Object.values(personOptions(unhappy(w), w.meta.round + 1)).flat().filter(option => option.ref === 'challenge').map(option => option.motive);
    const outside = motives(world);
    const inside = motives(appoint(world, 'minister:Finanzen', chair));
    expect(inside.length).toBeGreaterThan(0);
    expect(inside.length).toBe(outside.length);
    inside.forEach((motive, index) => expect(motive).toBeCloseTo(outside[index] + 0.5, 6));
  });
});

describe('the wording of a parameter change', () => {
  it('says a year as the number alone, a scale in words with its numbers and range on tap, and other units after the value', () => {
    expect(parameterChangeText('Beschlossen bis einschließlich', 'Jahr', 2024, 2030)).toBe('Beschlossen bis einschließlich 2024 → 2030');
    // Owner's ballot (December 3): model values in words, the numbers on tap; talks and motions still read "0,5 → 0,6 (0–1)" until December 22.
    const scale = parameterChangeText('Großzügigkeit', '0–1', 0.5, 0.6);
    expect(withoutNumbers(scale)).toBe('Großzügigkeit etwas höher');
    expect(splitNumbers(scale).find(part => part.kind === 'numbers')?.text).toBe('0,5 → 0,6, 0–1');
    expect(withoutNumbers(parameterChangeText('Regulierungsstärke', 'Index 0–1', 0.4, 0.4))).toBe('Regulierungsstärke 0,4 → 0,4 (Index 0–1)');
    expect(parameterChangeText('Anteil', '% des BIP', 2, 2.5)).toMatch(/ % des BIP$/);
    expect(parameterChangeText('Steuersatz', '%', 0, 1)).toBe('Steuersatz 0 → 1 %');
  });
});
