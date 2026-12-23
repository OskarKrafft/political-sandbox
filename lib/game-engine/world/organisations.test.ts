// @vitest-environment node
/**
 * L10, T1: organisations with resources that matter (vision 7.1, G21). A
 * group's campaign is as strong as the members and the campaign fund it has
 * built by then; only a real campaign spends the fund, once; a preview
 * agrees with the launch. A group without this state (an older save, civil
 * society's protest) campaigns with its fixed weight, as before.
 */
import { describe, expect, it } from 'vitest';
import type { Actor, Organisation, Proposal, World, WorldChange } from '@/lib/types/world';
import { scenario2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { applyActs, createWorld, setAssumption, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { draftProposal, expectedCampaigns, lobbyPressure, withReactions } from './legislation';
import { latestExplanation } from './explain';

const base = (seed = 4): World => governmentState(2, seed).world!;
const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const introduce = (world: World, title: string, ...changes: WorldChange[]) => applyActs(world, 'SPD', [{ kind: 'propose', changes, title }], { id: title, title }).world;
const months = (world: World, count: number): World => { let next = world; for (let i = 0; i < count; i++) next = stepWorld(next); return next; };
const bill = (world: World, title: string): Proposal => world.proposals!.find(proposal => proposal.title === title)!;
const campaignOf = (world: World, title: string, group: string) => bill(world, title).campaigns?.find(campaign => campaign.actor === group);
const members = (world: World, group: string) => world.variables[`organisation.members.${group}`];
const funds = (world: World, group: string) => world.variables[`organisation.funds.${group}`];

/** The world with its own organisation for some groups (a copy; the original is untouched). */
function withOrganisation(world: World, group: string, change: Partial<Organisation>): World {
  const actor = world.actors[group];
  return { ...world, actors: { ...world.actors, [group]: { ...actor, organisation: { ...actor.organisation!, ...change } } } };
}

/** Two tenants' associations alike in everything but what taking part and winning a member cost. */
function twins(): World {
  const world = base();
  const twin = (id: string, organisation: Partial<Organisation>): Actor => {
    const actor = structuredClone(world.actors.mieterbund);
    return { ...actor, id, displayName: id, organisation: { ...actor.organisation!, ...organisation } };
  };
  const { participationCost, recruitmentCost } = world.actors.mieterbund.organisation!;
  return {
    ...world,
    actors: {
      ...world.actors,
      open: twin('open', { participationCost: participationCost / 2, recruitmentCost: recruitmentCost / 2 }),
      closed: twin('closed', { participationCost: participationCost * 2, recruitmentCost: recruitmentCost * 2 }),
    },
    variables: {
      ...world.variables,
      ...Object.fromEntries(['open', 'closed'].flatMap(id => [[`organisation.members.${id}`, members(world, 'mieterbund')], [`organisation.funds.${id}`, funds(world, 'mieterbund')]])),
    },
  };
}

describe('organised power changes with members and resources (L10, T1)', () => {
  it('multi-round: two groups start alike; the one that is cheaper to join and to build campaigns stronger two years later', () => {
    const start = twins();
    const today = expectedCampaigns(start, [set('rent_regulation', 'strictness', 0.8)], 'SPD');
    const strength = (list: typeof today, id: string) => list.find(entry => entry.group === id)!.strength;
    expect(strength(today, 'open')).toBe(strength(today, 'closed'));

    const later = months(start, 24);
    expect(members(later, 'open')).toBeGreaterThan(members(start, 'open') * 1.02);
    expect(members(later, 'closed')).toBeLessThan(members(start, 'closed') * 0.98);

    const launched = stepWorld(introduce(later, 'Mietengesetz', set('rent_regulation', 'strictness', 0.8)));
    const open = campaignOf(launched, 'Mietengesetz', 'open')!;
    const closed = campaignOf(launched, 'Mietengesetz', 'closed')!;
    expect(open.stance).toBe('for');
    expect(open.strength).toBeGreaterThan(closed.strength * 1.02);
    // The difference reaches the deciders: the same tie, more pressure.
    expect(lobbyPressure(launched, { campaigns: [open] }, 'SPD').value).toBeGreaterThan(lobbyPressure(launched, { campaigns: [closed] }, 'SPD').value);
  });

  it('keeps the baseline where flows balance: members and strength stay exactly as they were', () => {
    const start = base();
    // Alliances after a party's defeat move a group's fund into organising (alliances.test.ts); here no group has one.
    const later = months({ ...start, alliances: undefined }, 12);
    for (const group of Object.values(start.actors).filter(actor => actor.organisation)) {
      expect(members(later, group.id), group.id).toBe(members(start, group.id));
    }
    const launched = stepWorld(introduce(start, 'Mindestlohngesetz', set('minimum_wage', 'hourlyEur', 15)));
    for (const campaign of bill(launched, 'Mindestlohngesetz').campaigns!) expect(campaign.strength).toBe(start.actors[campaign.actor].weight);
  });

  it('stores the strength at launch: what happens to the group afterwards never reprices a past campaign', () => {
    const launched = stepWorld(introduce(base(), 'Mietengesetz', set('rent_regulation', 'strictness', 0.8)));
    const before = campaignOf(launched, 'Mietengesetz', 'mieterbund')!;
    const weakened = { ...launched, variables: { ...launched.variables, 'organisation.members.mieterbund': 100, 'organisation.funds.mieterbund': 0 } };
    expect(campaignOf(stepWorld(weakened), 'Mietengesetz', 'mieterbund')).toEqual(before);
  });
});

describe('a preview agrees with the campaign it foresees (L10, T1)', () => {
  it('costs nothing, however often it is asked, and names the strength of the launch', () => {
    const world = months(twins(), 12);
    const snapshot = JSON.stringify(world);
    const changes = [set('rent_regulation', 'strictness', 0.8)];
    const previews = [1, 2, 3].map(() => draftProposal(world, 'SPD', changes, 'Mietengesetz')!.campaigns!);
    expect(previews[1]).toEqual(previews[0]);
    expect(previews[2]).toEqual(previews[0]);
    expect(JSON.stringify(world)).toBe(snapshot);

    const introduced = introduce(world, 'Mietengesetz', ...changes);
    const anticipated = withReactions(introduced, bill(introduced, 'Mietengesetz')).campaigns!;
    const launched = bill(stepWorld(introduced), 'Mietengesetz').campaigns!;
    const plain = (list: Proposal['campaigns']) => list!.map(({ actor, stance, strength, cost }) => ({ actor, stance, strength, cost }));
    expect(plain(previews[0])).toEqual(plain(launched));
    expect(plain(anticipated)).toEqual(plain(launched));
  });

  it('shares one fund among bills of the same month, in the order they were introduced, in the preview as at the launch', () => {
    const start = base();
    const cost = start.actors.gewerkschaften.organisation!.campaignCost;
    // Enough for one campaign and a half.
    let world: World = { ...start, variables: { ...start.variables, 'organisation.funds.gewerkschaften': 1.5 * cost } };
    const bills: [string, WorldChange][] = [['Eins', set('minimum_wage', 'hourlyEur', 15)], ['Zwei', set('minimum_wage', 'hourlyEur', 16)], ['Drei', set('minimum_wage', 'hourlyEur', 17)]];
    const foreseen: (number | undefined)[] = [];
    for (const [title, change] of bills) {
      foreseen.push(draftProposal(world, 'SPD', [change], title)!.campaigns?.find(campaign => campaign.actor === 'gewerkschaften')?.strength);
      world = introduce(world, title, change);
    }
    const anticipated = bills.map(([title]) => withReactions(world, bill(world, title)).campaigns?.find(campaign => campaign.actor === 'gewerkschaften')?.strength);
    const launched = stepWorld(world);
    const strengths = bills.map(([title]) => campaignOf(launched, title, 'gewerkschaften')?.strength);
    const weight = start.actors.gewerkschaften.weight;
    expect(strengths[0]).toBeCloseTo(weight, 9);
    expect(strengths[1]).toBeCloseTo(weight / 2, 9);
    // Nothing is left for the third: the unions sit it out.
    expect(strengths[2]).toBeUndefined();
    expect(foreseen).toEqual(strengths);
    expect(anticipated).toEqual(strengths);
    const spent = bills.reduce((sum, [title]) => sum + (campaignOf(launched, title, 'gewerkschaften')?.cost ?? 0), 0);
    expect(spent).toBeCloseTo(1.5 * cost, 9);
  });

  it('multi-round: over a year and a half with several bills a month, every pending bill draws the campaigns foreseen', () => {
    const rules: [string, string, number, number][] = [['minimum_wage', 'hourlyEur', 14, 0.5], ['rent_regulation', 'strictness', 0.5, 0.03], ['wealth_tax', 'ratePct', 0.5, 0.1]];
    let world = base();
    let compared = 0;
    let scaled = 0;
    for (let month = 0; month < 18; month++) {
      for (const [institution, parameter, from, step] of rules) world = introduce(world, `${institution} ${month}`, set(institution, parameter, Math.round((from + step * (month % 6)) * 100) / 100));
      const plain = (proposal: Proposal) => (proposal.campaigns ?? []).map(({ actor, stance, strength, cost }) => ({ actor, stance, strength, cost }));
      const foreseen = new Map(world.proposals!.filter(proposal => proposal.status === 'pending').map(proposal => [proposal.id, plain(withReactions(world, proposal))]));
      world = stepWorld(world);
      for (const proposal of world.proposals!) {
        const before = foreseen.get(proposal.id);
        if (!before) continue;
        expect(plain(proposal), proposal.title).toEqual(before);
        compared += before.length;
        scaled += proposal.campaigns?.filter(campaign => campaign.round === world.meta.round && (campaign.funded ?? 1) < 1).length ?? 0;
      }
    }
    expect(compared).toBeGreaterThan(50);
    // The funds really ran short in this run, so the shared fund was put to the test.
    expect(scaled).toBeGreaterThan(5);
  }, 60_000);
});

describe('a campaign is paid for once, from what the group has (L10, T1)', () => {
  it('spends the fund in the month of the launch, never again for the same bill, and members refill it', () => {
    const start = base();
    const launched = stepWorld(introduce(start, 'Mietengesetz', set('rent_regulation', 'strictness', 0.8)));
    expect(funds(launched, 'mieterbund')).toBeLessThan(funds(start, 'mieterbund'));
    const story = latestExplanation(launched, 'organisation.funds.mieterbund')!;
    expect(story.label).toBe('Deutscher Mieterbund: Kampagnenkasse');
    const campaign = story.drivers.find(driver => driver.id.startsWith('campaign:'))!;
    expect(campaign.label).toBe('Kampagne für „Mietengesetz“');
    expect(campaign.value).toBeCloseTo(-campaignOf(launched, 'Mietengesetz', 'mieterbund')!.cost!, 9);
    expect(story.drivers.reduce((sum, driver) => sum + driver.value, 0)).toBeCloseTo(story.after - story.before, 9);

    const next = stepWorld(launched);
    expect(funds(next, 'mieterbund')).toBeGreaterThan(funds(launched, 'mieterbund'));
    expect(latestExplanation(next, 'organisation.funds.mieterbund')!.drivers.some(driver => driver.id.startsWith('campaign:'))).toBe(false);
  });

  it('names who joined and who left, and the group, when membership moves', () => {
    const later = months(twins(), 3);
    const story = latestExplanation(later, 'organisation.members.open')!;
    expect(story.label).toBe('open: Mitglieder');
    expect(story.drivers.map(driver => driver.label)).toEqual(['Eintritte', 'Austritte']);
    expect(story.drivers.reduce((sum, driver) => sum + driver.value, 0)).toBeCloseTo(story.after - story.before, 9);
  });

  it('stays within people and money over ten years, whatever joining costs', () => {
    let world = base();
    world = withOrganisation(world, 'mieterbund', { participationCost: 0, recruitmentCost: 0.01 });
    world = withOrganisation(world, 'gewerkschaften', { participationCost: 1e6 });
    const { eligible } = world.actors.mieterbund.organisation!;
    const start = members(world, 'mieterbund');
    for (let month = 0; month < 120; month++) {
      const before = world;
      world = stepWorld(world);
      for (const group of ['mieterbund', 'gewerkschaften']) {
        expect(funds(world, group)).toBeGreaterThanOrEqual(0);
        expect(Math.abs(members(world, group) / members(before, group) - 1)).toBeLessThanOrEqual(0.02 + 1e-9);
      }
      expect(members(world, 'mieterbund')).toBeLessThanOrEqual(eligible);
    }
    expect(members(world, 'mieterbund')).toBeGreaterThan(start);
    // However large a group grows, its voice is bounded.
    const [tenants] = expectedCampaigns(world, [set('rent_regulation', 'strictness', 0.8)], 'SPD').filter(entry => entry.group === 'mieterbund');
    expect(tenants.strength).toBeLessThanOrEqual(2 * world.actors.mieterbund.weight + 1e-9);
  }, 60_000);

  it('leaves it to the player whether members make a campaign strong (contested assumption)', () => {
    const grown = months(twins(), 24);
    const strength = (world: World, id: string) => expectedCampaigns(world, [set('rent_regulation', 'strictness', 0.8)], 'SPD').find(entry => entry.group === id)!.strength;
    const none = setAssumption(grown, 'membership_power', 'none');
    expect(strength(none, 'open')).toBe(strength(none, 'closed'));
    const strong = setAssumption(grown, 'membership_power', 'strong');
    expect(strength(strong, 'open') / strength(strong, 'closed')).toBeGreaterThan(strength(grown, 'open') / strength(grown, 'closed'));
  });
});

describe('older games and replay (L10, T1)', () => {
  /** A world as a build before T1 started it: the start names no model version. */
  function legacy(): World {
    const start = structuredClone(base().meta.start!);
    delete start.model;
    return createWorld(scenario2025('SPD'), start);
  }

  it('a game begun before organisations campaigns with fixed weights, and its rebuild does too', () => {
    const start = legacy();
    expect(Object.keys(start.variables).filter(id => id.startsWith('organisation.'))).toEqual([]);
    expect(Object.values(start.actors).some(actor => actor.organisation)).toBe(false);
    let world = start;
    for (const [title, wage] of [['Eins', 15], ['Zwei', 16], ['Drei', 17], ['Vier', 18]] as const) world = introduce(world, title, set('minimum_wage', 'hourlyEur', wage));
    world = months(world, 3);
    for (const title of ['Eins', 'Zwei', 'Drei', 'Vier']) {
      expect(campaignOf(world, title, 'gewerkschaften')).toEqual({ actor: 'gewerkschaften', stance: 'for', strength: start.actors.gewerkschaften.weight, round: start.meta.round + 1 });
    }
    const rebuilt = rebuildWorld(world, scenario2025('SPD'))!;
    expect(rebuilt.variables).toEqual(world.variables);
    expect(rebuilt.proposals).toEqual(world.proposals);
  });

  it('save, reload and rebuild give the same members, funds and campaigns', () => {
    const played = months(introduce(months(base(), 2), 'Mietengesetz', set('rent_regulation', 'strictness', 0.8)), 4);
    const reloaded = JSON.parse(JSON.stringify(played)) as World;
    expect(stepWorld(reloaded).variables).toEqual(stepWorld(played).variables);
    const rebuilt = rebuildWorld(reloaded, scenario2025('SPD'))!;
    expect(rebuilt.variables).toEqual(played.variables);
    expect(rebuilt.proposals).toEqual(played.proposals);
  });
});
