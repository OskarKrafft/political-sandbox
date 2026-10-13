// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { PersonAction, PersonChoice, World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { concludeCampaign } from '../Campaign';
import { applyActs, stepWorld } from './engine';
import { pressure } from './legislation';
import { rebuildWorld } from './counterfactual';
import { recordPersons } from './gm-records';
import { setModelValue } from './settings';
import { model } from './settings';
import {
  allPersons, personIdeal, personOptions, ruleChoices, ruleConvictions, talentsWithoutConvictions, validChoices,
} from './persons';

const base = (seed = 4): World => structuredClone(governmentState(2, seed).world!);
const WEALTH_TAX = [{ kind: 'set_parameter' as const, institution: 'wealth_tax', parameter: 'ratePct', value: 1 }];
const introduce = (world: World) => applyActs(world, 'SPD', [{ kind: 'propose', changes: WEALTH_TAX }], { id: 'wealth', title: 'Vermögensteuer' }).world;
const log = (world: World, choices: PersonChoice[], convictions?: Record<string, Record<string, number>>) =>
  recordPersons(world, choices, convictions, { model: 'test-model', hash: '00000000' });
const choose = (person: string, action: PersonAction, reason = 'Aus Überzeugung.'): PersonChoice => ({ person, action, reason });
const totalSeats = (world: World) => Object.entries(world.variables).filter(([id]) => id.startsWith('seats.')).reduce((sum, [, value]) => sum + value, 0);

describe('persons as actors (G29; vision pillars 5 and 6)', () => {
  it('lets the other parties\' leading figures act too, from their wing or party and their own convictions', () => {
    const world = base();
    const people = world.people!;
    expect(Object.keys(people.figures!)).toEqual(expect.arrayContaining(['cdu-merz', 'csu-soeder', 'gruene-brantner', 'linke-reichinnek', 'afd-weidel', 'bsw-wagenknecht']));
    expect(Object.keys(people.persons).some(id => id.startsWith('cdu-'))).toBe(false);
    expect(allPersons(world).length).toBe(Object.keys(people.persons).length + Object.keys(people.figures!).length);
    // Convictions are offsets from the wing's (or party's) ideal: Mützenich stands further from armament than his wing.
    const muetzenich = people.persons['spd-muetzenich'];
    const wing = world.actors[muetzenich.wing!].preferences.ideal.security_defence;
    expect(personIdeal(world, muetzenich, 'security_defence')).toBeCloseTo(Math.max(0, wing - 0.2), 6);
  });

  it('offers statements on a bill to those it touches, and the rules let one voice per party and side speak, weighing in its decision', () => {
    const world = introduce(base());
    const proposal = world.proposals!.at(-1)!;
    const options = personOptions(world, world.meta.round + 1);
    expect(options['cdu-merz']).toContainEqual(expect.objectContaining({ ref: `statement:${proposal.id}:against` }));
    expect(options['linke-reichinnek']).toContainEqual(expect.objectContaining({ ref: `statement:${proposal.id}:for` }));
    // The partner decides the bill now: its figures have the stronger motive to speak.
    expect(options['csu-soeder'][0].motive).toBeGreaterThan(options['afd-weidel'][0].motive);

    const choices = ruleChoices(world, world.meta.round + 1);
    const parties = choices.map(choice => allPersons(world).find(person => person.id === choice.person)!.party);
    expect(new Set(parties).size).toBe(parties.length);
    expect(choices.length).toBeLessThanOrEqual(model(world).persons.statementsPerMonth);

    const next = stepWorld(world);
    const voices = next.proposals!.find(entry => entry.id === proposal.id)!.voices!;
    expect(voices.map(voice => voice.person)).toEqual(choices.map(choice => choice.person).sort());
    const union = voices.find(voice => voice.actor === 'CDU')!;
    expect(union).toMatchObject({ stance: 'against', round: next.meta.round });
    // The voice presses on the Union's judgement of the bill and is named.
    const withVoice = pressure(world, { ...proposal, voices }, 'CDU');
    const without = pressure(world, proposal, 'CDU');
    expect(withVoice.value).toBeCloseTo(without.value - union.weight, 9);
    expect(withVoice.reason).toContain('Stimmen aus den eigenen Reihen');
    expect(next.log.some(entry => entry.kind === 'decision' && entry.id.startsWith(`person:${next.meta.round}:${union.person}`))).toBe(true);
    expect(next.narratives.some(narrative => narrative.id === `person:${next.meta.round}:${union.person}`)).toBe(true);
  });

  it('holds a model\'s choices to the offered actions and the month\'s limits, and nobody else acts when a model chose', () => {
    const world = introduce(base());
    const id = world.proposals!.at(-1)!.id;
    const round = world.meta.round + 1;
    const choices = [
      choose('cdu-merz', { kind: 'statement', proposal: id, stance: 'against' }, 'Eine Substanzsteuer schadet dem Mittelstand.'),
      choose('cdu-merz', { kind: 'leadership', stance: 'criticise' }),
      choose('cdu-spahn', { kind: 'statement', proposal: id, stance: 'against' }),
      choose('spd-scholz', { kind: 'challenge' }),
      choose('linke-reichinnek', { kind: 'statement', proposal: id, stance: 'for' }),
      choose('gruene-banaszak', { kind: 'statement', proposal: id, stance: 'for' }),
      { person: 'afd-weidel', action: null, reason: 'Abwarten.' },
    ];
    const valid = validChoices(world, round, choices);
    // The model's order counts: Merz's first choice; Spahn not (the Union already spoke against it); Scholz's challenge was not offered; two statements a month.
    expect(valid.map(choice => choice.person)).toEqual(['cdu-merz', 'linke-reichinnek']);

    const next = stepWorld(log(world, choices));
    const voices = next.proposals!.find(entry => entry.id === id)!.voices!;
    expect(voices.map(voice => voice.person).sort()).toEqual(['cdu-merz', 'linke-reichinnek']);
    const merz = next.log.find(entry => entry.kind === 'decision' && entry.id.startsWith(`person:${next.meta.round}:cdu-merz`));
    expect(merz && merz.kind === 'decision' && merz.description).toContain('Eine Substanzsteuer schadet dem Mittelstand.');

    // A logged month in which nobody wanted to act: the rules do not step in.
    const quiet = stepWorld(log(world, []));
    expect(quiet.proposals!.find(entry => entry.id === id)!.voices ?? []).toEqual([]);
  });

  it('lets members break ranks in a Bundestag vote with their followers, and the vote counts them apart', () => {
    const world = introduce(base());
    const proposals = [...world.proposals!];
    const index = proposals.length - 1;
    const procedure = world.procedures![proposals[index].procedure];
    const bundestag = procedure.stages.findIndex(stage => stage.kind === 'bundestag');
    // The coalition has agreed; the bill is due in the Bundestag next month.
    proposals[index] = { ...proposals[index], stage: bundestag, stageStartedRound: world.meta.round + 1 - procedure.stages[bundestag].months, agreedBy: ['CDU'] };
    const ready = { ...world, proposals };
    const id = proposals[index].id;
    const options = personOptions(ready, ready.meta.round + 1);
    expect(options['csu-soeder']).toContainEqual(expect.objectContaining({ ref: `dissent:${id}` }));
    // Office holders are bound by cabinet and group discipline.
    expect(options[ready.people!.offices.group_leader.holder!]?.some(option => option.action.kind === 'dissent') ?? false).toBe(false);

    const next = stepWorld(log(ready, [choose('csu-soeder', { kind: 'dissent', proposal: id }, 'Mit Bayern nicht zu machen.')]));
    const decided = next.proposals!.find(entry => entry.id === id)!;
    expect(decided.dissent).toEqual([expect.objectContaining({ person: 'csu-soeder', party: 'CDU', seats: 20, vote: 'no' })]);
    const record = decided.record.find(entry => entry.kind === 'bundestag')!;
    expect(record.votes!.byActor['dissent:csu-soeder']).toMatchObject({ vote: 'no', weight: 20 });
    expect(record.votes!.byActor.CDU.weight).toBe(ready.variables['seats.CDU'] - 20);
  });

  it('lets an office holder resign: the office falls vacant and the wing remembers', () => {
    const world = base();
    world.people!.persons['spd-kukies'].satisfaction = 0;
    const options = personOptions(world, world.meta.round + 1);
    expect(options['spd-kukies']).toContainEqual(expect.objectContaining({ ref: 'resign' }));
    const next = stepWorld(log(world, [choose('spd-kukies', { kind: 'resign' }, 'Ich stehe für diesen Kurs nicht mehr zur Verfügung.')]));
    expect(next.people!.offices['minister:Finanzen'].holder).toBeNull();
    expect(next.people!.persons['spd-kukies'].history.at(-1)!.text).toMatch(/^Rücktritt: /);
    expect(next.log.some(entry => entry.kind === 'decision' && entry.title.startsWith('Jörg Kukies tritt zurück'))).toBe(true);
  });

  it('lets an ambitious rival challenge the chair: when the wings are fed up, the player loses the leadership and the campaign ends', () => {
    const state = governmentState(2, 4);
    const prepare = (mood: number) => {
      const world = structuredClone(state.world!);
      Object.assign(world.people!.persons['spd-wiese'], { ambition: 18, popularity: 50, loyalty: 6 });
      world.variables['members.SPD'] = 25;
      for (const id of Object.keys(world.variables).filter(key => key.startsWith('wing.'))) world.variables[id] = mood;
      return world;
    };
    const fedUp = prepare(10);
    expect(personOptions(fedUp, fedUp.meta.round + 1)['spd-wiese']).toContainEqual(expect.objectContaining({ ref: 'challenge' }));
    const lost = stepWorld(log(fedUp, [choose('spd-wiese', { kind: 'challenge' })]));
    expect(lost.meta.leadershipLostTo).toEqual({ person: 'spd-wiese', round: lost.meta.round });
    expect(concludeCampaign({ ...state, world: lost }).campaign.result?.reason).toBe('party_revolt');

    // Content wings stay with the leadership: the challenger loses and is the unhappier for it.
    const content = prepare(80);
    const held = stepWorld(log(content, [choose('spd-wiese', { kind: 'challenge' })]));
    expect(held.meta.leadershipLostTo).toBeUndefined();
    expect(held.people!.persons['spd-wiese'].history.at(-1)!.text).toBe('Kampfkandidatur um den Vorsitz verloren');
  });

  it('lets a disaffected member leave the party: seats move with a wing in revolt, and the Bundestag keeps its size', () => {
    const world = base();
    Object.assign(world.people!.persons['spd-tuermer'], { loyalty: 2, satisfaction: 5 });
    world.variables['wing.jusos'] = 10;
    const option = personOptions(world, world.meta.round + 1)['spd-tuermer'].find(entry => entry.action.kind === 'defect')!;
    // The Jusos' chair stands closest to the Linke; a regional minority party is no destination.
    expect(option.action).toEqual({ kind: 'defect', party: 'LINKE' });
    const next = stepWorld(log(world, [{ person: 'spd-tuermer', action: option.action, reason: 'Die SPD hat ihren Kompass verloren.' }]));
    expect(next.people!.persons['spd-tuermer']).toBeUndefined();
    expect(next.people!.figures!['spd-tuermer']).toMatchObject({ party: 'LINKE', left: { round: next.meta.round, from: 'SPD' } });
    expect(next.variables['seats.SPD']).toBe(world.variables['seats.SPD'] - 8);
    expect(next.variables['seats.LINKE']).toBe(world.variables['seats.LINKE'] + 8);
    expect(totalSeats(next)).toBe(totalSeats(world));
  });

  it('gives talents convictions: the Game Master\'s within the spread, else the rules\' (adjustable)', () => {
    const world = base();
    const talents = talentsWithoutConvictions(world).map(person => person.id);
    expect(talents).toContain('talent-hartwig');
    const spread = model(world).persons.talentSpread;

    const byModel = stepWorld(log(world, [], { 'talent-hartwig': { climate_energy: 0.9, unknown_issue: 0.1, housing: -0.05 } }));
    expect(byModel.people!.persons['talent-hartwig'].convictions).toEqual({ climate_energy: spread, housing: -0.05 });
    // Without the Game Master's word, the rules decide, deterministically and within the spread.
    const demir = byModel.people!.persons['talent-demir'].convictions!;
    expect(demir).toEqual(ruleConvictions(world, world.people!.persons['talent-demir']));
    expect(Object.values(demir).every(value => Math.abs(value!) <= spread)).toBe(true);
    expect(talentsWithoutConvictions(byModel)).toEqual([]);

    // The player can give the decision to the rules.
    const ruled = stepWorld(log(setModelValue(world, 'persons.talentsByGm', 0), [], { 'talent-hartwig': { climate_energy: 0.1 } }));
    expect(ruled.people!.persons['talent-hartwig'].convictions).toEqual(ruleConvictions(world, world.people!.persons['talent-hartwig']));
  });

  it('replays the persons\' logged choices without asking a model again', () => {
    let world = introduce(base(3));
    const id = world.proposals!.at(-1)!.id;
    world = log(world, [choose('cdu-merz', { kind: 'statement', proposal: id, stance: 'against' })], { 'talent-hartwig': { climate_energy: 0.1 } });
    world = stepWorld(world);
    for (let month = 0; month < 5; month++) {
      const choices = ruleChoices(world, world.meta.round + 1).map(choice => ({ ...choice, reason: 'Modellbegründung' }));
      world = stepWorld(log(world, choices));
    }
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    expect(rebuilt.variables).toEqual(world.variables);
    expect(rebuilt.people).toEqual(world.people);
    expect(rebuilt.proposals).toEqual(world.proposals);
  });

  it('keeps a game of rules-only persons within its limits over two years', () => {
    let world = base(3);
    const seats = totalSeats(world);
    const caps = model(world).persons;
    for (let month = 0; month < 24; month++) {
      world = stepWorld(world);
      const acts = world.log.filter(entry => entry.kind === 'decision' && entry.round === world.meta.round && entry.id.startsWith('person:'));
      const dramatic = acts.filter(entry => /:(resign|challenge|defect)$/.test(entry.id));
      const statements = acts.filter(entry => entry.id.endsWith(':statement'));
      expect(dramatic.length).toBeLessThanOrEqual(caps.dramaticPerMonth);
      expect(statements.length).toBeLessThanOrEqual(caps.statementsPerMonth);
      expect(totalSeats(world)).toBe(seats);
    }
    expect(world.log.some(entry => entry.kind === 'decision' && entry.id.startsWith('person:'))).toBe(true);
    for (const person of allPersons(world)) {
      for (const issue of Object.keys(world.issues)) {
        const ideal = personIdeal(world, person, issue);
        if (ideal !== null) expect(ideal).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
