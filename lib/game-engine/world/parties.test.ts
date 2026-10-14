// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { PartyAction, PartyChoice, Proposal, StageRecord, World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { applyActs, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { recordPersons } from './gm-records';
import { model, setModelValue } from './settings';
import { limitOf, personOptions } from './persons';
import { lineBlockReason, motionView } from '../motions';
import { partyDative } from './legislation';
import {
  actingParties, isOppositionMotion, partiesLimit, partyGenitive, partyOptions, rulePartyChoices, validPartyChoices,
} from './parties';

const base = (seed = 4): World => structuredClone(governmentState(2, seed).world!);
const PROVENANCE = { model: 'test-model', hash: '00000000' };
const log = (world: World, parties: PartyChoice[]) => recordPersons(world, [], undefined, PROVENANCE, parties);
const billOf = (world: World, party: string, round = world.meta.round + 1): Extract<PartyAction, { kind: 'bill' }> => {
  const option = (partyOptions(world, round)[party] ?? []).find(entry => entry.action.kind === 'bill');
  expect(option, `${party} has a bill to table`).toBeDefined();
  return option!.action as Extract<PartyAction, { kind: 'bill' }>;
};
const authored = (world: World, party: string): Proposal => world.proposals!.filter(proposal => proposal.author === party).at(-1)!;
const find = (world: World, id: string): Proposal => world.proposals!.find(proposal => proposal.id === id)!;

/** Steps the world until the proposal's stage of this kind is decided (or six months passed). */
function untilDecided(world: World, id: string, kind: StageRecord['kind']): { world: World; record: StageRecord } {
  let current = world;
  for (let month = 0; month < 6; month++) {
    current = stepWorld(current);
    const record = find(current, id).record.find(entry => entry.kind === kind);
    if (record) return { world: current, record };
  }
  throw new Error(`${id}: no ${kind} decision within six months`);
}

/** An opposition motion tabled by a logged choice, with its id. */
function motion(world: World, party: string): { world: World; id: string } {
  const action = billOf(world, party);
  const next = stepWorld(log(world, [{ party, action, reason: 'Unser Antrag.' }]));
  return { world: next, id: authored(next, party).id };
}

describe('parties as actors (M3, third slice; vision pillar 6, G15, G17)', () => {
  it('lets every party but the player\'s act, with bills from the whole rule set and campaigns against the course', () => {
    const world = base();
    const acting = actingParties(world).map(party => party.id);
    expect(acting).not.toContain('SPD');
    expect(acting).toEqual(expect.arrayContaining(['CDU', 'GRUNE', 'LINKE', 'AFD']));
    // Below the threshold of relevance a party does not act (the SSW polls well under two per cent).
    expect(acting).not.toContain('SSW');

    const options = partyOptions(world, world.meta.round + 1);
    const motions = (options.GRUNE ?? []).filter(option => option.action.kind === 'bill');
    expect(motions.length).toBeGreaterThan(0);
    for (const option of motions) {
      const action = option.action as Extract<PartyAction, { kind: 'bill' }>;
      expect(world.institutions[action.institution].parameterDefinitions[action.parameter]).toBeDefined();
      expect(option.label.startsWith('Antrag der Grünen:')).toBe(true);
      // Never the budget cycle's own parameters.
      expect(`${action.institution}.${action.parameter}`).not.toBe('budget_law.enactedForYear');
    }
    // The partner waits for the government to settle in before its first initiative.
    expect((options.CDU ?? []).some(option => option.action.kind === 'bill')).toBe(false);
    const later = partyOptions(world, model(world).parties.initiativeStart);
    expect((later.CDU ?? []).some(option => option.action.kind === 'bill' && option.label.startsWith('Initiative der CDU/CSU:'))).toBe(true);
    expect(partyGenitive(world, 'LINKE')).toBe('der Linken');
    expect(partyGenitive(world, 'BSW')).toBe('des BSW');
  });

  it('scales what the parties do with the situation, and the rules and a model\'s choices keep to it', () => {
    const world = base();
    const calm = partiesLimit(world);
    expect(calm.base).toBe(model(world).parties.actsPerMonth);
    const unhappy = structuredClone(world);
    unhappy.variables['satisfaction.CDU'] = 20;
    const tense = partiesLimit(unhappy);
    expect(tense.factors.find(factor => factor.label === 'Unmut des Koalitionspartners')!.value).toBe(model(world).parties.partnerTension);
    expect(tense.value).toBeGreaterThan(calm.value);

    const round = world.meta.round + 1;
    const options = partyOptions(world, round);
    const rules = rulePartyChoices(world, round, options);
    expect(rules.length).toBeLessThanOrEqual(limitOf(calm));
    expect(new Set(rules.map(choice => choice.party)).size).toBe(rules.length);

    const grune = options.GRUNE[0].action;
    const linke = options.LINKE[0].action;
    const accepted = validPartyChoices(world, round, [
      { party: 'GRUNE', action: { kind: 'campaign', issue: 'no_such_issue' }, reason: 'Nicht angeboten.' },
      { party: 'LINKE', action: linke, reason: 'Zuerst.' },
      { party: 'LINKE', action: linke, reason: 'Doppelt.' },
      { party: 'GRUNE', action: grune, reason: 'Danach.' },
      { party: 'AFD', action: null, reason: 'Abwarten.' },
    ], options);
    // Offered actions only, one per party, the model's order kept, within the month's limit.
    expect(accepted.map(choice => choice.party)).toEqual(['LINKE', 'GRUNE'].slice(0, limitOf(calm)));
  });

  it('sends an opposition motion straight to the Bundestag, where the coalition rejects it together unless the player decides otherwise', () => {
    const tabled = motion(base(), 'GRUNE');
    const proposal = find(tabled.world, tabled.id);
    expect(isOppositionMotion(tabled.world, proposal)).toBe(true);
    expect(proposal.title.startsWith('Antrag der Grünen:')).toBe(true);
    expect(tabled.world.procedures![proposal.procedure].stages[proposal.stage].kind).toBe('bundestag');
    expect(tabled.world.log.some(entry => entry.kind === 'decision' && entry.id === `party:${tabled.world.meta.round}:GRUNE:bill`)).toBe(true);

    const { record } = untilDecided(tabled.world, tabled.id, 'bundestag');
    const votes = record.votes!.byActor;
    expect(votes.GRUNE).toMatchObject({ vote: 'yes', reason: 'eigener Antrag' });
    expect(votes.SPD.vote).toBe('no');
    expect(votes.SPD.reason).toContain('ohne andere Entscheidung der Parteiführung');
    expect(votes.CDU.vote).toBe('no');
    expect(record.passed).toBe(false);
  });

  it('lets the player set the SPD\'s line: a yes is a shifting majority the partner remembers, a free vote splits the group by wings', () => {
    const tabled = motion(base(), 'GRUNE');
    const yes = applyActs(tabled.world, 'SPD', [{ kind: 'line', proposal: tabled.id, vote: 'yes' }], { id: 'vote', title: 'Abstimmung' }).world;
    expect(find(yes, tabled.id).lines).toEqual({ SPD: 'yes' });
    const voted = untilDecided(yes, tabled.id, 'bundestag');
    expect(voted.record.votes!.byActor.SPD).toMatchObject({ vote: 'yes', reason: 'Entscheidung der Parteiführung: Zustimmung' });
    expect(voted.record.votes!.byActor.CDU.vote).toBe('no');
    expect(voted.world.actors.CDU.memory.some(entry => entry.from === 'SPD' && entry.size === 2 && entry.note.startsWith('Wechselnde Mehrheit'))).toBe(true);

    const free = applyActs(tabled.world, 'SPD', [{ kind: 'line', proposal: tabled.id, vote: 'free' }], { id: 'vote', title: 'Abstimmung' }).world;
    const split = untilDecided(free, tabled.id, 'bundestag').record.votes!.byActor;
    expect(split.SPD).toBeUndefined();
    const rows = Object.keys(split).filter(actor => actor.startsWith('free:SPD:'));
    expect(rows.length).toBeGreaterThan(0);
    const seats = rows.reduce((sum, actor) => sum + split[actor].weight, 0)
      + Object.entries(split).filter(([actor]) => actor.startsWith('dissent:spd')).reduce((sum, [, vote]) => sum + vote.weight, 0);
    expect(seats).toBe(free.variables['seats.SPD']);
  });

  it('keeps the firewall: the Union votes for no motion of the AfD, nor does the SPD – not even in a free vote', () => {
    const tabled = motion(base(), 'AFD');
    // Nobody from the Union or the SPD speaks up for it either.
    const offered = personOptions(tabled.world, tabled.world.meta.round + 1);
    const backers = Object.entries(offered).filter(([, list]) => list.some(option => option.ref === `statement:${tabled.id}:for`)).map(([person]) => person);
    expect(backers.filter(person => /^(cdu|csu|spd)-/.test(person))).toEqual([]);
    const { record } = untilDecided(tabled.world, tabled.id, 'bundestag');
    expect(record.votes!.byActor.CDU).toMatchObject({ vote: 'no', reason: 'keine Zusammenarbeit mit der AfD' });
    expect(Object.keys(record.votes!.byActor).some(actor => actor.startsWith('dissent:'))).toBe(false);

    // The manager is offered only the coalition line; a line set anyway does not get around the norm.
    expect(lineBlockReason(tabled.world, tabled.id, 'free')).toMatch(/^Die SPD stimmt keinem Antrag der AfD zu/);
    expect(lineBlockReason(tabled.world, tabled.id, 'no')).toBeNull();
    expect(motionView(tabled.world, find(tabled.world, tabled.id)).options.map(option => option.vote)).toEqual(['no']);
    const forced = applyActs(tabled.world, 'SPD', [{ kind: 'line', proposal: tabled.id, vote: 'free' }], { id: 'vote', title: 'Abstimmung' }).world;
    const votes = untilDecided(forced, tabled.id, 'bundestag').record.votes!.byActor;
    expect(votes.SPD).toMatchObject({ vote: 'no', reason: 'keine Zusammenarbeit mit der AfD' });
    expect(Object.keys(votes).some(actor => actor.startsWith('free:'))).toBe(false);

    // The norm is a setting: without it, the leadership's line counts.
    const open = setModelValue(forced, 'trait.SPD.cooperation_AFD', 1);
    expect(open).not.toBe(forced);
    expect(lineBlockReason(open, tabled.id, 'yes')).toBeNull();
  });

  it('names the firewall in plain German: the Union works with neither the AfD nor the Left', () => {
    const tabled = motion(base(), 'LINKE');
    const { record } = untilDecided(tabled.world, tabled.id, 'bundestag');
    expect(record.votes!.byActor.CDU).toMatchObject({ vote: 'no', reason: 'keine Zusammenarbeit mit der Linken' });
    expect(partyDative(tabled.world, 'GRUNE')).toBe('den Grünen');
    expect(partyDative(tabled.world, 'BSW')).toBe('dem BSW');
  });

  it('puts the partner\'s initiative to the coalition committee, where the player\'s line decides and a block is remembered', () => {
    const world = setModelValue(base(), 'parties.initiativeStart', 0);
    const action = billOf(world, 'CDU');
    const tabled = stepWorld(log(world, [{ party: 'CDU', action, reason: 'Unser Vorhaben.' }]));
    const proposal = authored(tabled, 'CDU');
    expect(proposal.title.startsWith('Initiative der CDU/CSU:')).toBe(true);
    expect(tabled.procedures![proposal.procedure].stages[proposal.stage].kind).toBe('coalition');

    const blocked = applyActs(tabled, 'SPD', [{ kind: 'line', proposal: proposal.id, vote: 'no' }], { id: 'answer', title: 'Antwort' }).world;
    const { world: after, record } = untilDecided(blocked, proposal.id, 'coalition');
    expect(record.passed).toBe(false);
    expect(record.votes!.byActor.SPD).toMatchObject({ vote: 'no', reason: 'Entscheidung der Parteiführung: abgelehnt' });
    expect(after.actors.CDU.memory.some(entry => entry.from === 'SPD' && entry.note.includes('blockiert'))).toBe(true);

    // A softened yes scales the bill before it moves on.
    const softened = applyActs(tabled, 'SPD', [{ kind: 'line', proposal: proposal.id, vote: 'yes', scale: 0.5 }], { id: 'answer', title: 'Antwort' }).world;
    const compromise = find(softened, proposal.id);
    expect(compromise.title.endsWith('(Kompromiss)')).toBe(true);
    const from = world.institutions[action.institution].parameters[action.parameter];
    const change = compromise.changes[0] as Extract<Proposal['changes'][number], { kind: 'set_parameter' }>;
    expect(Math.abs(change.value - from)).toBeLessThan(Math.abs(action.value - from));
  });

  it('acts by the rules over a campaign: motions and campaigns follow from the world, within the limits', () => {
    let world = base(8);
    for (let month = 0; month < 12; month++) world = stepWorld(world);
    const acts = world.log.filter(entry => entry.kind === 'decision' && entry.id.startsWith('party:'));
    expect(acts.length).toBeGreaterThan(3);
    expect(acts.some(entry => entry.id.endsWith(':bill'))).toBe(true);
    expect(acts.some(entry => entry.id.endsWith(':campaign'))).toBe(true);
    // At most one act per party and month.
    const keys = acts.map(entry => entry.id.split(':').slice(1, 3).join(':'));
    expect(new Set(keys).size).toBe(keys.length);
    // Every motion is the opposition's and failed or waits; none is the player's.
    for (const proposal of world.proposals!.filter(entry => entry.title.startsWith('Antrag '))) {
      expect(isOppositionMotion(world, proposal)).toBe(true);
    }
  });

  it('replays a model\'s choices for the parties and the player\'s line from the logged inputs', () => {
    const tabled = motion(base(), 'LINKE');
    let played = applyActs(tabled.world, 'SPD', [{ kind: 'line', proposal: tabled.id, vote: 'free' }], { id: 'vote', title: 'Abstimmung' }).world;
    played = untilDecided(played, tabled.id, 'bundestag').world;
    const replayed = rebuildWorld(played, SCENARIO_2025)!;
    expect(replayed.proposals).toEqual(played.proposals);
    expect(replayed.variables).toEqual(played.variables);
    expect(replayed.actors).toEqual(played.actors);
  });
});
