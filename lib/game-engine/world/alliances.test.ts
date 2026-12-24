// @vitest-environment node
/**
 * L10, T3, second part: alliances between parties and interest groups. A
 * party promises to bring a law; the group puts part of its campaign fund
 * into organising for a year. The group weighs the offer by its own interest
 * and can accept, ask for more or decline. Rivals use the same rules. An
 * alliance creates no members and no votes: it moves the group's money.
 */
import { describe, expect, it } from 'vitest';
import type { AssignmentTask, World, WorldChange } from '@/lib/types/world';
import { scenario2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { applyActs, createWorld, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { allianceAnswer, allianceDemands, retryAlliances } from './alliances';
import { assign, assignmentBlockReason } from './people';
import { partyOptions } from './parties';

const demand = (institution: string, parameter: string, value: number) => ({ institution, parameter, value });
const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const base = (seed = 4): World => governmentState(2, seed).world!;
const months = (world: World, count: number): World => { let next = world; for (let i = 0; i < count; i++) next = stepWorld(next); return next; };
const RENT = demand('rent_regulation', 'strictness', 0.8);
const offer = (group: string, wish: ReturnType<typeof demand>): AssignmentTask => ({ kind: 'alliance', group, demand: wish });
/** The first person of the team who can still take this on. */
const send = (world: World, task: AssignmentTask): World => {
  const person = Object.values(world.people!.offices).flatMap(office => office.holder ?? []).find(id => !assignmentBlockReason(world, id, task));
  if (!person) throw new Error('nobody free');
  return assign(world, person, task);
};
const members = (world: World, group: string) => world.variables[`organisation.members.${group}`];
const funds = (world: World, group: string) => world.variables[`organisation.funds.${group}`];
const propose = (world: World, change: WorldChange) => applyActs(world, 'SPD', [{ kind: 'propose', changes: [change], title: 'Mietrecht' }], { id: `p:${world.meta.round}`, title: 'Mietrecht' }).world;

describe('a group weighs an offer by its own interest (L10, T3)', () => {
  it('accepts what helps its members, asks for more where it is too little, and declines what harms them', () => {
    const world = base();
    expect(allianceAnswer(world, 'SPD', 'mieterbund', RENT).answer).toBe('accept');
    const little = allianceAnswer(world, 'SPD', 'mieterbund', demand('rent_regulation', 'strictness', 0.45));
    expect(little.answer).toBe('bargain');
    expect(little.demand!.value).toBeGreaterThan(0.45);
    // What it asks for is what it signs.
    expect(allianceAnswer(world, 'SPD', 'mieterbund', little.demand!).answer).toBe('accept');
    expect(allianceAnswer(world, 'SPD', 'eigentuemer', RENT)).toMatchObject({ answer: 'decline' });
    // Civil society's protest binds itself to no party.
    expect(allianceAnswer(world, 'SPD', 'zivilgesellschaft', RENT).answer).toBe('decline');
  });

  it('keeps its money for a fight of its own that is on', () => {
    let world = base();
    world = structuredClone(world);
    world.variables['organisation.funds.mieterbund'] = 0.7;
    const answer = allianceAnswer(world, 'SPD', 'mieterbund', RENT);
    expect(answer.answer).toBe('decline');
    expect(answer.reason).toMatch(/Kasse/);
  });

  it('offers the player only laws the group would sign', () => {
    const world = base();
    const wishes = allianceDemands(world, 'SPD', 'mieterbund');
    expect(wishes.length).toBeGreaterThan(1);
    for (const wish of wishes) expect(allianceAnswer(world, 'SPD', 'mieterbund', wish.demand).answer).toBe('accept');
  });
});

describe('an alliance moves the group’s own means (L10, T3)', () => {
  it('multi-round: the group organises for a year out of its fund, grows faster and campaigns weaker meanwhile', () => {
    const start = base();
    const signed = send(start, offer('mieterbund', RENT));
    expect(signed.alliances).toHaveLength(1);
    // Signing alone changes no member, no euro, no vote.
    expect(signed.variables).toEqual(start.variables);
    const [allied, alone] = [signed, start].map(world => months(world, 8));
    expect(members(allied, 'mieterbund')).toBeGreaterThan(members(alone, 'mieterbund') * 1.01);
    expect(funds(allied, 'mieterbund')).toBeLessThan(funds(alone, 'mieterbund') * 0.8);
    // The effort never touches the reserve for one fight of its own, and the members stay when it ends.
    const year = months(allied, 4);
    expect(funds(year, 'mieterbund')).toBeGreaterThanOrEqual(year.actors.mieterbund.organisation!.campaignCost - 1e-9);
    const [later, laterAlone] = [months(year, 6), months(alone, 10)];
    expect(members(later, 'mieterbund')).toBeGreaterThan(members(laterAlone, 'mieterbund') * 1.01);
    expect(funds(later, 'mieterbund')).toBeGreaterThan(funds(year, 'mieterbund'));
    // Nobody else's members move because of it by more than a trace.
    expect(members(allied, 'eigentuemer') / members(alone, 'eigentuemer')).toBeCloseTo(1, 2);
  }, 60_000);

  it('multi-round: a promise kept leaves goodwill, a promise broken ends the alliance and the group refuses for a while', () => {
    const signed = send(base(), offer('mieterbund', RENT));
    const kept = months(propose(signed, set('rent_regulation', 'strictness', 0.8)), 2);
    expect(kept.alliances![0].status).toBe('kept');
    // Less than promised does not count.
    const less = months(propose(signed, set('rent_regulation', 'strictness', 0.5)), 2);
    expect(less.alliances![0].status).toBe('running');
    const broken = months(signed, 14);
    expect(broken.alliances![0].status).toBe('broken');
    expect(broken.log.some(entry => entry.kind === 'decision' && entry.actor === 'mieterbund' && /Wort/.test(entry.title))).toBe(true);
    const again = allianceAnswer(broken, 'SPD', 'mieterbund', RENT);
    expect(again.answer).toBe('decline');
    expect(again.reason).toMatch(/Wort/);
    // It holds it against this party only.
    expect(allianceAnswer(broken, 'LINKE', 'mieterbund', RENT).reason).not.toMatch(/Wort/);
  }, 60_000);

  it('a group in one alliance signs no second', () => {
    const signed = send(base(), offer('mieterbund', RENT));
    expect(allianceAnswer(signed, 'GRUNE', 'mieterbund', RENT).answer).toBe('decline');
  });
});

describe('rivals ally by the same rules (L10, T3)', () => {
  it('multi-round: a party whose motion failed offers the group that gains by it an alliance, and brings the law again', () => {
    let world = base();
    let seen: World['alliances'] = [];
    for (let i = 0; i < 40 && !(seen ?? []).some(entry => entry.party !== 'SPD' && entry.status === 'kept'); i++) { world = stepWorld(world); seen = world.alliances; }
    const rival = (seen ?? []).find(entry => entry.party !== 'SPD' && entry.status === 'kept');
    expect(rival).toBeDefined();
    const bills = world.proposals!.filter(entry => entry.author === rival!.party && entry.changes.some(change => 'parameter' in change && change.institution === rival!.demand.institution && change.parameter === rival!.demand.parameter));
    expect(bills.some(bill => bill.status === 'failed' && bill.createdRound < rival!.round)).toBe(true);
    expect(bills.some(bill => bill.createdRound >= rival!.round)).toBe(true);
  }, 120_000);

  it('offers only what the group would sign', () => {
    const world = months(base(), 10);
    for (const [party, options] of Object.entries(partyOptions(world, world.meta.round + 1))) {
      for (const { action } of options) if (action.kind === 'alliance') expect(allianceAnswer(world, party, action.group, action.demand).answer).toBe('accept');
    }
  }, 60_000);
});

describe('replay and older games (L10, T3)', () => {
  it('a rebuild repeats the alliance; a game begun before has none', () => {
    const played = months(send(base(), offer('mieterbund', RENT)), 5);
    const rebuilt = rebuildWorld(played, scenario2025('SPD'))!;
    expect(rebuilt.alliances).toEqual(played.alliances);
    expect(rebuilt.variables).toEqual(played.variables);
    const old = createWorld(scenario2025('SPD'), { ...structuredClone(base().meta.start!), model: 5 });
    expect(old.alliances).toBeUndefined();
    const person = Object.values(old.people!.offices).find(office => office.holder)!.holder!;
    expect(assignmentBlockReason(old, person, offer('mieterbund', RENT))).toMatch(/älteren Spielstand/);
    expect(months(old, 6).alliances).toBeUndefined();
  }, 60_000);

  it('a law of its ally’s enacted against its resistance makes the group leave', () => {
    const signed = send(base(), offer('mieterbund', RENT));
    const fought = stepWorld(propose(signed, set('public_home_trade', 'saleThousand', 150)));
    const bill = fought.proposals!.find(entry => entry.title === 'Mietrecht')!;
    expect(bill.campaigns!.some(campaign => campaign.actor === 'mieterbund' && campaign.stance === 'against')).toBe(true);
    expect(fought.alliances![0].status).toBe('running');
    // Whether the coalition carries the sale is its procedure's matter; here it did, in the coming month.
    const enacted = structuredClone(fought);
    Object.assign(enacted.proposals!.find(entry => entry.id === bill.id)!, { status: 'enacted', record: [...bill.record, { round: fought.meta.round + 1, stage: bill.stage, kind: 'bundestag', passed: true }] });
    const left = stepWorld(enacted);
    expect(left.alliances![0].status).toBe('left');
    // It stops organising for it: the fund fills up again.
    expect(funds(stepWorld(left), 'mieterbund')).toBeGreaterThan(funds(left, 'mieterbund'));
  }, 60_000);
});

it('keeps the original and the counteroffers apart after defeat, and a bound group cannot sign twice', () => {
  const loss = months(propose(base(), set('rent_regulation', 'strictness', 0.7)), 2);
  const bill = loss.proposals!.find(p => p.title === 'Mietrecht')!;
  const offers = retryAlliances(loss, bill);
  expect(offers[0]).toMatchObject({ task: { group: 'mieterbund', demand: { value: 0.7 } }, counter: false });
  expect(offers.some(option => option.counter && option.task.demand.value > 0.7)).toBe(true);
  for (const { task } of offers) {
    expect(allianceAnswer(loss, 'SPD', task.group, task.demand).answer).toBe('accept');
    expect(retryAlliances(send(loss, task), bill).some(option => option.task.group === task.group)).toBe(false);
  }
  expect(retryAlliances({ ...loss, alliances: undefined }, bill)).toEqual([]);
  expect(retryAlliances(loss, { ...bill, author: 'CDU' })).toEqual([]);
});
