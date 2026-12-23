/**
 * Organised power (vision 7.1; L10, T1; G21): an interest group's members and
 * campaign fund as stocks that change month by month, and the strength they
 * give its next campaign.
 *
 * `Actor.weight` stays the group's strength at the start. Members above or
 * below the start raise or lower it (how much is contested:
 * `membership_power`), and a fund that no longer covers a full campaign
 * scales it down. A group without this state — civil society's protest (L7),
 * every group in a game begun before — campaigns with its fixed weight.
 *
 * What the stocks hold is the closed month's: the lobbying mechanic (phase 7)
 * and every preview read them, the `organisations` mechanic (phase 76) books
 * the month's campaigns, contributions, outreach, joins and leaves afterwards.
 * It is the only writer, so a preview costs nothing and a campaign is paid
 * for once.
 *
 * Stepping stone (G60): only costs and spending move the stocks. Lived
 * outcomes, relief that demobilises and counter-mobilisation come with T2 and T3.
 */

import type { Actor, Driver, Organisation, World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import type { AssumptionReader } from './fiscal';
import { clamp } from './math';
import { actorsOfKind } from './model';
import { model } from './settings';

/** The model version (`WorldStart.model`) from which groups carry an organisation; games begun earlier are rebuilt without it. */
export const ORGANISATIONS_SINCE = 2;

const membersId = (group: string) => `organisation.members.${group}`;
const fundsId = (group: string) => `organisation.funds.${group}`;

/** A group's organisation and its state now, or null for a group with a fixed weight. */
export function organisationState(world: World, group: Actor): { organisation: Organisation; members: number; funds: number } | null {
  const members = world.variables[membersId(group.id)];
  const funds = world.variables[fundsId(group.id)];
  return group.organisation && members !== undefined && funds !== undefined ? { organisation: group.organisation, members, funds } : null;
}

export interface CampaignPower {
  /** What the campaign presses with, in units of `Actor.weight`. */
  strength: number;
  /** Mio. € the campaign takes from the fund; absent for a group with a fixed weight. */
  cost?: number;
  /** How the members scale it (1 = as at the start). */
  members?: number;
  /** The share of a full campaign the fund pays for. */
  funded?: number;
}

/**
 * How strongly a group can campaign now, with `committed` Mio. € of its fund
 * already promised to other campaigns of the month; null when the fund does
 * not pay for a campaign worth the name.
 */
export function campaignPower(world: World, group: Actor, assumption: AssumptionReader, committed = 0): CampaignPower | null {
  const state = organisationState(world, group);
  if (!state) return { strength: group.weight };
  const m = model(world).organisation;
  const { organisation } = state;
  const available = Math.max(0, state.funds - committed);
  const funded = organisation.campaignCost > 0 ? Math.min(1, available / organisation.campaignCost) : 1;
  if (funded < m.minFunding) return null;
  const members = clamp((state.members / organisation.members) ** assumption('membership_power'), m.minFactor, m.maxFactor);
  return { strength: group.weight * members * funded, cost: organisation.campaignCost * funded, members, funded };
}

/** Of those a group's outreach reaches, the share that joins at what taking part costs them. */
const takeUp = (organisation: Organisation) => 1 / (1 + organisation.participationCost / organisation.acceptableCost);

/** Mio. € a month the members' contributions leave for outreach and campaigns. */
const organisingIncome = (organisation: Organisation, members: number) => members * organisation.organisingEur / 1000;

/** New members (thousands) that `outreach` (Mio. €) wins from the people not yet organised. */
const joinsFrom = (organisation: Organisation, members: number, outreach: number) =>
  outreach * 1000 / organisation.recruitmentCost * takeUp(organisation) * Math.max(0, 1 - members / organisation.eligible);

/** The recruitment cost at which a group at its starting size wins as many members as it loses. */
export function balancedRecruitmentCost(organisation: Omit<Organisation, 'recruitmentCost'>): number {
  const outreach = organisingIncome({ ...organisation, recruitmentCost: 1 }, organisation.members) * organisation.outreachShare;
  return joinsFrom({ ...organisation, recruitmentCost: 1 }, organisation.members, outreach) / (organisation.turnover * organisation.members);
}

export interface OrganisationMonth { members: number; joins: number; leaves: number; funds: number; contributions: number; outreach: number; services: number }

/**
 * One month of a group's stocks, after `spent` Mio. € on campaigns.
 * Contributions follow the members; outreach is cut when the fund cannot pay
 * for one more campaign; what is left refills the fund up to its target,
 * which grows with the members, and the rest goes into services. The net
 * change of members is bounded a month, and by the people there are.
 */
export function organisationMonth(world: World, organisation: Organisation, members: number, funds: number, spent: number): OrganisationMonth {
  const cash = Math.max(0, funds - spent);
  const contributions = organisingIncome(organisation, members);
  const outreach = contributions * organisation.outreachShare * Math.min(1, organisation.campaignCost > 0 ? cash / organisation.campaignCost : 1);
  const target = organisation.fund * members / organisation.members;
  const refill = Math.min(contributions - outreach, Math.max(0, target - cash));

  const bound = model(world).organisation.maxMonthlyChange * members;
  let joins = joinsFrom(organisation, members, outreach);
  let leaves = organisation.turnover * members;
  joins = Math.min(joins, leaves + bound, leaves + Math.max(0, organisation.eligible - members));
  leaves = Math.min(leaves, joins + bound);
  // Flows that balance leave the stock exactly where it was, not a rounding error beside it.
  const net = Math.abs(joins - leaves) <= 1e-9 * members ? 0 : joins - leaves;
  return { members: members + net, joins, leaves, funds: cash + refill, contributions, outreach, services: contributions - outreach - refill };
}

/** Members join and leave, contributions fill the campaign fund, and the month's campaigns are paid from it (phase 76). */
export const organisationsMechanic: MechanicDefinition = {
  id: 'organisations', label: 'Mitglieder und Mittel der Verbände', phase: 76,
  reads: [], writes: ['organisation.*'], assumptions: [], capabilities: ['trace'],
  run(ctx) {
    const world = ctx.world;
    const round = world.meta.round;
    for (const group of actorsOfKind(world, 'interest_group')) {
      const state = organisationState(world, group);
      if (!state) continue;
      const paid = (world.proposals ?? []).flatMap(proposal => (proposal.campaigns ?? [])
        .filter(campaign => campaign.actor === group.id && campaign.round === round && campaign.cost)
        .map(campaign => ({ id: `campaign:${proposal.id}`, label: `Kampagne ${campaign.stance === 'for' ? 'für' : 'gegen'} „${proposal.title}“`, value: -campaign.cost! })));
      const month = organisationMonth(world, state.organisation, state.members, state.funds, -paid.reduce((sum, driver) => sum + driver.value, 0));
      const book = (metric: string, label: string, before: number, after: number, drivers: Driver[]) => {
        ctx.set(metric, after);
        if (after !== before) ctx.explain({ metric, label: `${group.displayName}: ${label}`, before, after, target: after, drivers });
      };
      book(membersId(group.id), 'Mitglieder', state.members, month.members, [
        { id: 'joins', label: 'Eintritte', value: month.joins }, { id: 'leaves', label: 'Austritte', value: -month.leaves },
      ]);
      book(fundsId(group.id), 'Kampagnenkasse', state.funds, month.funds, [
        ...paid,
        { id: 'contributions', label: 'Beiträge der Mitglieder', value: month.contributions },
        { id: 'outreach', label: 'Werbung um neue Mitglieder', value: -month.outreach },
        { id: 'services', label: 'Beratung und Service für Mitglieder', value: -month.services },
      ]);
    }
  },
};
