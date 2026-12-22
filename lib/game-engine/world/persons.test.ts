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
  allPersons, decideContest, limitOf, personIdeal, personOptions, personsLimits, ruleChoices, ruleConvictions, talentsWithoutConvictions, vacancyCandidates, vacancyRanking, validChoices,
} from './persons';
import { officesOf } from './people-core';
import { personRisks } from '../team';
import { teamTiers } from '../team-screen';
import { situationReport } from '../situation-report';
import { appoint, appointmentBlockReason, backContest, backingBlockReason } from './people';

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
    expect(Object.keys(people.figures!)).toEqual(expect.arrayContaining(['cdu-berger', 'csu-huber', 'gruene-hellwig', 'linke-lehmann', 'afd-brenner', 'bsw-wendland']));
    expect(Object.keys(people.persons).some(id => id.startsWith('cdu-'))).toBe(false);
    expect(allPersons(world).length).toBe(Object.keys(people.persons).length + Object.keys(people.figures!).length);
    // Convictions are offsets from the wing's (or party's) ideal: Albers stands further from armament than his wing.
    const muetzenich = people.persons['spd-albers'];
    const wing = world.actors[muetzenich.wing!].preferences.ideal.security_defence;
    expect(personIdeal(world, muetzenich, 'security_defence')).toBeCloseTo(Math.max(0, wing - 0.2), 6);
  });

  it('offers statements on a bill to those it touches, and the rules let one voice per party and side speak, weighing in its decision', () => {
    const world = introduce(base());
    const proposal = world.proposals!.at(-1)!;
    const options = personOptions(world, world.meta.round + 1);
    expect(options['cdu-berger']).toContainEqual(expect.objectContaining({ ref: `statement:${proposal.id}:against` }));
    expect(options['linke-lehmann']).toContainEqual(expect.objectContaining({ ref: `statement:${proposal.id}:for` }));
    // The partner decides the bill now: its figures have the stronger motive to speak.
    expect(options['csu-huber'][0].motive).toBeGreaterThan(options['afd-brenner'][0].motive);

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
      choose('cdu-berger', { kind: 'statement', proposal: id, stance: 'against' }, 'Eine Substanzsteuer schadet dem Mittelstand.'),
      choose('cdu-berger', { kind: 'leadership', stance: 'criticise' }),
      choose('cdu-reuter', { kind: 'statement', proposal: id, stance: 'against' }),
      choose('spd-hartmann', { kind: 'challenge' }),
      choose('linke-lehmann', { kind: 'statement', proposal: id, stance: 'for' }),
      choose('gruene-jaspers', { kind: 'statement', proposal: id, stance: 'for' }),
      { person: 'afd-brenner', action: null, reason: 'Abwarten.' },
    ];
    const valid = validChoices(world, round, choices);
    // The model's order counts: Berger's first choice; Reuter not (the Union already spoke against it); Hartmann's challenge was not offered; two statements a month.
    expect(valid.map(choice => choice.person)).toEqual(['cdu-berger', 'linke-lehmann']);

    const next = stepWorld(log(world, choices));
    const voices = next.proposals!.find(entry => entry.id === id)!.voices!;
    expect(voices.map(voice => voice.person).sort()).toEqual(['cdu-berger', 'linke-lehmann']);
    const merz = next.log.find(entry => entry.kind === 'decision' && entry.id.startsWith(`person:${next.meta.round}:cdu-berger`));
    expect(merz && merz.kind === 'decision' && merz.description).toContain('Eine Substanzsteuer schadet dem Mittelstand.');

    // A logged month in which nobody wanted to act: the rules do not step in.
    const quiet = stepWorld(log(world, []));
    expect(quiet.proposals!.find(entry => entry.id === id)!.voices ?? []).toEqual([]);

    // Asked again within the month (a follow-up after the player's moves): both answers count, the earlier first, within the same limits.
    const twice = stepWorld(log(log(world, [choices[4]]), [choices[0], choices[5]]));
    expect(twice.proposals!.find(entry => entry.id === id)!.voices!.map(voice => voice.person).sort()).toEqual(['cdu-berger', 'linke-lehmann']);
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
    expect(options['csu-huber']).toContainEqual(expect.objectContaining({ ref: `dissent:${id}` }));
    // Office holders are bound by cabinet and group discipline.
    expect(options[ready.people!.offices.group_leader.holder!]?.some(option => option.action.kind === 'dissent') ?? false).toBe(false);

    const next = stepWorld(log(ready, [choose('csu-huber', { kind: 'dissent', proposal: id }, 'Mit Bayern nicht zu machen.')]));
    const decided = next.proposals!.find(entry => entry.id === id)!;
    expect(decided.dissent).toEqual([expect.objectContaining({ person: 'csu-huber', party: 'CDU', seats: 20, vote: 'no' })]);
    const record = decided.record.find(entry => entry.kind === 'bundestag')!;
    expect(record.votes!.byActor['dissent:csu-huber']).toMatchObject({ vote: 'no', weight: 20 });
    expect(record.votes!.byActor.CDU.weight).toBe(ready.variables['seats.CDU'] - 20);
  });

  it('lets an office holder resign: the office falls vacant and the wing remembers', () => {
    const world = base();
    world.people!.persons['spd-ostermann'].satisfaction = 0;
    const options = personOptions(world, world.meta.round + 1);
    expect(options['spd-ostermann']).toContainEqual(expect.objectContaining({ ref: 'resign' }));
    const next = stepWorld(log(world, [choose('spd-ostermann', { kind: 'resign' }, 'Ich stehe für diesen Kurs nicht mehr zur Verfügung.')]));
    expect(next.people!.offices['minister:Finanzen'].holder).toBeNull();
    expect(next.people!.persons['spd-ostermann'].history.at(-1)!.text).toMatch(/^Rücktritt: /);
    expect(next.log.some(entry => entry.kind === 'decision' && entry.title.startsWith('Jens Ostermann tritt zurück'))).toBe(true);
  });

  it('lets an ambitious rival challenge the chair: announced, a month for the manager, then the delegates decide — and the game goes on', () => {
    const state = governmentState(2, 4);
    const moods = (world: World, mood: number) => {
      const next = structuredClone(world);
      for (const id of Object.keys(next.variables).filter(key => key.startsWith('wing.'))) next.variables[id] = mood;
      return next;
    };
    const prepare = (mood: number) => {
      const world = moods(state.world!, mood);
      Object.assign(world.people!.persons['spd-dietrich'], { ambition: 18, popularity: 50, loyalty: 6 });
      world.variables['members.SPD'] = 25;
      return world;
    };
    const fedUp = prepare(10);
    // The chair is a squad position (owner: the player is the manager, not a person in the squad).
    expect(fedUp.people!.offices.party_chair).toMatchObject({ holder: 'spd-kessler', label: 'Parteivorsitz' });
    expect(personOptions(fedUp, fedUp.meta.round + 1)['spd-dietrich']).toContainEqual(expect.objectContaining({ ref: 'challenge', label: 'Gegen Miriam Kessler um den Parteivorsitz kandidieren' }));
    const announced = stepWorld(log(fedUp, [choose('spd-dietrich', { kind: 'challenge' })]));
    const round = announced.meta.round;
    expect(announced.people!.contest).toEqual({ office: 'party_chair', challenger: 'spd-dietrich', challengerOffice: null, holder: 'spd-kessler', announced: round, decides: round + 1 });
    expect(announced.people!.offices.party_chair.holder).toBe('spd-kessler');
    expect(announced.log.some(entry => entry.kind === 'decision' && entry.title === 'Sven Dietrich kandidiert gegen Miriam Kessler um den Parteivorsitz')).toBe(true);

    // Fed-up wings follow the challenger: the chair changes hands; the manager stays and the campaign goes on.
    const forecast = decideContest(moods(announced, 10), announced.people!.contest!);
    expect(forecast).toMatchObject({ holderWins: false, withdraws: false, void: false });
    expect(forecast.factors.map(factor => factor.label)).toEqual(['Stimmung der Flügel zur Parteiführung', 'Die eigenen Flügel der beiden', 'Beliebtheit']);
    const lost = stepWorld(moods(announced, 10));
    expect(lost.people!.contest).toBeUndefined();
    expect(lost.people!.offices.party_chair.holder).toBe('spd-dietrich');
    expect(lost.people!.persons['spd-kessler'].history.map(event => event.text)).toContain('Parteivorsitz an Sven Dietrich verloren');
    expect(concludeCampaign({ ...state, world: lost }).campaign.result).toBeNull();

    // Content wings stay with the chair: the challenger loses and is the unhappier for it.
    const held = stepWorld(moods(announced, 80));
    expect(held.people!.offices.party_chair.holder).toBe('spd-kessler');
    expect(held.people!.persons['spd-dietrich'].history.map(event => event.text)).toContain('Kampfkandidatur um den Parteivorsitz verloren');
    expect(held.people!.persons['spd-dietrich'].satisfaction).toBeLessThan(announced.people!.persons['spd-dietrich'].satisfaction);
  });

  it('gives the manager a month: backing a side moves the delegates, an office makes the challenger withdraw, and both replay', () => {
    const world = base();
    Object.assign(world.people!.persons['spd-dietrich'], { ambition: 18, popularity: 50, loyalty: 6 });
    world.variables['members.SPD'] = 25;
    const announced = stepWorld(log(world, [choose('spd-dietrich', { kind: 'challenge' })]));
    const contest = announced.people!.contest!;
    // A close conference: find the mood at which the delegates are nearly split, then back the side that would lose.
    const at = (mood: number) => {
      const next = structuredClone(announced);
      for (const id of Object.keys(next.variables).filter(key => key.startsWith('wing.'))) next.variables[id] = mood;
      return next;
    };
    let mood = 50;
    while (Math.abs(decideContest(at(mood), contest).support) >= model(world).persons.backingWeight && mood < 90) mood += 1;
    const close = at(mood);
    const before = decideContest(close, contest);
    expect(Math.abs(before.support)).toBeLessThan(model(world).persons.backingWeight);
    const underdog = before.holderWins ? 'spd-dietrich' : 'spd-kessler';
    const backed = backContest(close, underdog);
    expect(backed.people!.contest!.backing).toBe(underdog);
    expect(backed.log.at(-1)).toMatchObject({ kind: 'backing', person: underdog });
    expect(decideContest(backed, backed.people!.contest!).holderWins).toBe(!before.holderWins);
    expect(decideContest(backed, backed.people!.contest!).factors.at(-1)!.label).toBe('Deine Unterstützung');
    // The side not backed takes it badly; one may only take a side once.
    const other = underdog === 'spd-dietrich' ? 'spd-kessler' : 'spd-dietrich';
    expect(backed.people!.persons[other].satisfaction).toBeLessThan(close.people!.persons[other].satisfaction);
    expect(backingBlockReason(backed, null)).toBe('Du hast dich in dieser Kampfkandidatur schon festgelegt.');
    const decided = stepWorld(backed);
    expect(decided.people!.offices.party_chair.holder).toBe(underdog);
    expect(decided.log.find(entry => entry.kind === 'decision' && entry.id.endsWith(':contest:decided'))).toMatchObject({ tone: 'positive' });

    // An office for the challenger: they withdraw, the chair stays.
    const offered = appoint(announced, 'general_secretary', 'spd-dietrich');
    const withdrawn = stepWorld(offered);
    expect(withdrawn.people!.contest).toBeUndefined();
    expect(withdrawn.people!.offices.party_chair.holder).toBe('spd-kessler');
    expect(withdrawn.log.some(entry => entry.kind === 'decision' && entry.title === 'Sven Dietrich zieht die Kandidatur zurück')).toBe(true);
  });

  it('replays a contest from logged inputs only: model values, the model\'s choice and the manager\'s backing', () => {
    let world = base(3);
    // Becker, far more popular than the chair, made ambitious and less loyal by the player's model values.
    world = setModelValue(world, 'person.spd-becker.ambition', 18);
    world = setModelValue(world, 'person.spd-becker.loyalty', 6);
    world = stepWorld(log(world, [choose('spd-becker', { kind: 'challenge' }, 'Die Partei braucht einen Neuanfang.')]));
    expect(world.people!.contest).toMatchObject({ challenger: 'spd-becker', challengerOffice: 'minister:Verteidigung', holder: 'spd-kessler' });
    world = backContest(world, 'spd-kessler');
    world = stepWorld(world);
    world = stepWorld(world);
    expect(world.people!.contest).toBeUndefined();
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    expect(rebuilt.people).toEqual(world.people);
    expect(rebuilt.variables).toEqual(world.variables);
  });

  it('lets the manager fill the chair only at the start and when it falls vacant', () => {
    const world = base();
    expect(appointmentBlockReason(world, 'party_chair', 'talent-hartwig')).toMatch(/^Den Parteivorsitz wählt der Parteitag/);
    expect(appointmentBlockReason(world, 'general_secretary', 'spd-kessler')).toMatch(/führt die Partei/);
    world.people!.persons['spd-kessler'].satisfaction = 0;
    const resigned = stepWorld(log(world, [choose('spd-kessler', { kind: 'resign' })]));
    expect(resigned.people!.offices.party_chair.holder).toBeNull();
    expect(appointmentBlockReason(resigned, 'party_chair', 'talent-hartwig')).toBeNull();
    expect(appoint(resigned, 'party_chair', 'talent-hartwig').people!.offices.party_chair.holder).toBe('talent-hartwig');
  });

  it('lets the party fill a vacant office itself when the manager does not: the conference after two months, the group with a seat, the board from the chair\'s wing (multi-round)', () => {
    const world = base();
    world.people!.persons['spd-kessler'].satisfaction = 0;
    const resigned = stepWorld(log(world, [choose('spd-kessler', { kind: 'resign' })]));
    expect(resigned.people!.offices.party_chair).toMatchObject({ holder: null, since: resigned.meta.round });
    // The team says when the conference decides, and whom it would elect.
    const warning = personRisks(resigned).find(risk => risk.office === 'party_chair')!;
    expect(warning.detail).toMatch(/Im Team neu besetzen – sonst wählt der Parteitag im \S+ \d{4} selbst, wohl .+\.$/);
    expect(teamTiers(resigned).top.find(tile => tile.office?.kind === 'party_chair')!.selfFill).toMatch(/^der Parteitag im \S+ \d{4} selbst, wohl .+$/);
    const later = stepWorld(resigned);
    expect(later.people!.offices.party_chair.holder).toBeNull();
    expect(personRisks(later).find(risk => risk.office === 'party_chair')!.detail).toMatch(/wählt der Parteitag im nächsten Monat selbst/);
    const elected = stepWorld(later);
    const chair = elected.people!.offices.party_chair.holder!;
    expect(chair).toBe(vacancyRanking(later, later.people!.offices.party_chair)[0].person.id);
    expect(chair).not.toBe('spd-kessler');
    expect(elected.people!.persons[chair]).toMatchObject({ party: 'SPD' });
    expect(elected.people!.persons[chair].history.at(-1)!.text).toBe('Vom Parteitag an die Spitze gewählt');
    const entry = elected.log.find(item => item.id === `personnel:${elected.meta.round}:elected:party_chair`)!;
    expect(entry.kind === 'decision' && entry.title).toMatch(/^Sonderparteitag: Die SPD wählt .+ an ihre Spitze$/);
    expect(entry.kind === 'decision' && entry.description).toMatch(/^Der Parteivorsitz war seit \S+ \d{4} unbesetzt, und du hast niemanden eingesetzt\. Die Delegierten wählen nach Flügeln, Beliebtheit und Eignung: /);
    expect(elected.narratives.some(story => story.id === `person:${elected.meta.round}:elected:party_chair`)).toBe(true);
    // Deterministic, and replayed from the log alone.
    expect(stepWorld(stepWorld(resigned)).people!.offices.party_chair.holder).toBe(chair);
    expect(rebuildWorld(elected, SCENARIO_2025)!.people!.offices.party_chair.holder).toBe(chair);
    // The manager can still choose in the meantime; then nobody else does.
    const chosen = stepWorld(stepWorld(appoint(resigned, 'party_chair', 'talent-hartwig')));
    expect(chosen.people!.offices.party_chair.holder).toBe('talent-hartwig');
    expect(chosen.log.some(item => item.id.includes(':elected:party_chair'))).toBe(false);

    // The group elects only a member of the Bundestag; the board looks for the chair's wing first.
    const vacated = base();
    const seated = (id: string | null) => !!id && !!vacated.people!.persons[id]?.seat;
    for (const id of ['group_leader', 'general_secretary']) vacated.people!.offices[id] = { ...vacated.people!.offices[id], holder: null, since: vacated.meta.round };
    let month = vacated;
    for (let step = 0; step < 2; step++) month = stepWorld(month);
    const leader = month.people!.offices.group_leader.holder;
    expect(leader && seated(leader)).toBe(true);
    const secretary = month.people!.persons[month.people!.offices.general_secretary.holder!];
    expect(secretary.wing).toBe(month.people!.persons[month.people!.offices.party_chair.holder!].wing);
    expect(officesOf(month.people!, secretary.id)).toHaveLength(1);
    expect(vacancyCandidates(month, month.people!.offices.general_secretary).every(person => !officesOf(month.people!, person.id).length)).toBe(true);
    // A head of a Land government may chair the party, but runs neither its headquarters nor its group.
    const landHead = month.actors['land.mv'].head!.person!;
    expect(vacancyCandidates(month, month.people!.offices.general_secretary).map(person => person.id)).not.toContain(landHead);
    expect(month.log.some(item => item.kind === 'decision' && /^Vorstand beruft .+ ins Generalsekretariat$/.test(item.title))).toBe(true);
    expect(month.log.some(item => item.kind === 'decision' && /^Fraktion: .+ führt die SPD im Bundestag$/.test(item.title))).toBe(true);
  });

  it('lets a disaffected member leave the party: seats move with a wing in revolt, and the Bundestag keeps its size', () => {
    const world = base();
    Object.assign(world.people!.persons['spd-haddad'], { loyalty: 2, satisfaction: 5 });
    world.variables['wing.jusos'] = 10;
    const option = personOptions(world, world.meta.round + 1)['spd-haddad'].find(entry => entry.action.kind === 'defect')!;
    // The Jusos' chair stands closest to the Linke; a regional minority party is no destination.
    expect(option.action).toEqual({ kind: 'defect', party: 'LINKE' });
    const next = stepWorld(log(world, [{ person: 'spd-haddad', action: option.action, reason: 'Die SPD hat ihren Kompass verloren.' }]));
    expect(next.people!.persons['spd-haddad']).toBeUndefined();
    expect(next.people!.figures!['spd-haddad']).toMatchObject({ party: 'LINKE', left: { round: next.meta.round, from: 'SPD' } });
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
    world = log(world, [choose('cdu-berger', { kind: 'statement', proposal: id, stance: 'against' })], { 'talent-hartwig': { climate_energy: 0.1 } });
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

  it('lets the situation set how much public conflict a month carries (owner: "vom Kontext abhängig")', () => {
    const world = base();
    const calm = personsLimits(world);
    // No bill on the table: few statements; members content: criticism and drama at their base.
    expect(calm.statements.factors).toContainEqual({ label: '0 strittige Entwürfe', value: 0.5 });
    expect(limitOf(calm.statements)).toBe(1);
    const busy = personsLimits(applyActs(introduce(world), 'SPD', [{ kind: 'propose', changes: [{ kind: 'set_parameter', institution: 'minimum_wage', parameter: 'hourlyEur', value: 16 }] }], { id: 'wage', title: 'Mindestlohn' }).world);
    expect(busy.statements.value).toBeGreaterThan(calm.statements.value);
    const unrest = structuredClone(world);
    unrest.variables['members.SPD'] = 25;
    const restless = personsLimits(unrest);
    expect(restless.criticisms.value).toBeGreaterThan(calm.criticisms.value);
    expect(restless.dramatic.factors).toContainEqual({ label: 'Unruhe in der Partei', value: model(world).persons.turmoilFactor });
    expect(limitOf(restless.dramatic)).toBeGreaterThan(limitOf(calm.dramatic));
    // The election raises the temperature.
    const late = personsLimits(world, undefined, world.meta.electionRound! - 1);
    expect(late.criticisms.factors.find(factor => factor.label === 'Wahl naht')!.value).toBeGreaterThan(1);
    // The same limits hold for the rules and a model's answer, and "Verhalten nach Lage" shows them with their factors.
    const report = situationReport(unrest).find(section => section.id === 'persons')!;
    expect(report.rows.map(row => row.subject)).toEqual(['Stellungnahmen', 'Öffentliche Kritik', 'Dramatische Schritte']);
    expect(report.rows[2].now).toMatch(/→ höchstens \d+$/);
  });

  it('keeps a game of rules-only persons within its limits over two years', () => {
    let world = base(3);
    const seats = totalSeats(world);
    const criticism = new Set<number>();
    for (let month = 0; month < 24; month++) {
      const limits = personsLimits(world);
      world = stepWorld(world);
      const acts = world.log.filter(entry => entry.kind === 'decision' && entry.round === world.meta.round && entry.id.startsWith('person:'));
      const dramatic = acts.filter(entry => /:(resign|challenge|defect)$/.test(entry.id));
      const statements = acts.filter(entry => entry.id.endsWith(':statement'));
      // The month's limits as the situation set them before the step (the step itself moves only the clock before persons act).
      expect(dramatic.length).toBeLessThanOrEqual(limitOf(limits.dramatic));
      expect(statements.length).toBeLessThanOrEqual(limitOf(limits.statements));
      criticism.add(Math.round(limits.criticisms.value * 100));
      expect(totalSeats(world)).toBe(seats);
    }
    // The limits moved with the situation over two years (the members' mood, the polls, the election).
    expect(criticism.size).toBeGreaterThan(1);
    expect(world.log.some(entry => entry.kind === 'decision' && entry.id.startsWith('person:'))).toBe(true);
    for (const person of allPersons(world)) {
      for (const issue of Object.keys(world.issues)) {
        const ideal = personIdeal(world, person, issue);
        if (ideal !== null) expect(ideal).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
