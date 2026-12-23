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
 * A right to take part (`Institution.participation`; T2) lowers what
 * organising costs in the homes it covers: a tenants' council opens doors for
 * outreach and makes taking part cheaper. It makes nobody a member; without
 * outreach nothing grows. How much it helps is contested (`tenant_say`).
 *
 * Stepping stone (G60): only costs, spending and rights move the stocks. A
 * group spreads its outreach evenly instead of going where it wins most.
 * Lived outcomes, relief that demobilises and counter-mobilisation come with T3.
 */

import type { Actor, Driver, Institution, Organisation, World } from '@/lib/types/world';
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

/** Where a group's right to take part applies: the homes (thousands) and how far the right goes there, 0–1. */
export interface Say { homes: number; level: number }

/** The say those a group could organise have where they live, at the rules in force (`values`: at other ones); null without a right. */
export function groupSay(world: World, group: string, values: (institution: Institution) => Record<string, number> = institution => institution.effective): Say | null {
  let homes = 0;
  let weighted = 0;
  for (const institution of Object.values(world.institutions)) {
    const right = institution.participation;
    if (right?.group !== group) continue;
    const level = clamp(values(institution)[right.parameter] ?? 0, 0, 1);
    if (level <= 0) continue;
    const covered = right.owners.reduce((sum, owner) => sum + (world.variables[`housing.homes.${owner}`] ?? 0), 0);
    homes += covered;
    weighted += covered * level;
  }
  return homes > 0 ? { homes, level: weighted / homes } : null;
}

/**
 * How many times more members the same outreach wins with a say than without.
 * It reaches people evenly; where they have a say it reaches more of them and
 * more join. Who joined since the start counts as won there first, so those
 * homes fill up like any others.
 */
function sayFactor(world: World, organisation: Organisation, members: number, say: Say, power: number): number {
  const m = model(world).organisation;
  const { eligible } = organisation;
  const homes = Math.min(say.homes, eligible);
  const strength = say.level * power;
  const cheaper = { ...organisation, participationCost: organisation.participationCost * (1 - m.sayCostCut * strength) };
  const pull = (1 + (m.sayReach - 1) * strength) * takeUp(cheaper) / takeUp(organisation);
  const start = Math.min(members, organisation.members) / eligible;
  const free = Math.max(0, 1 - members / eligible);
  const freeThere = Math.max(0, homes * (1 - start) - Math.max(0, members - organisation.members)) / eligible;
  return free > 0 ? 1 + (pull - 1) * Math.min(1, freeThere / free) : 1;
}

/** New members (thousands) that `outreach` (Mio. €) wins from the people not yet organised. */
const joinsFrom = (organisation: Organisation, members: number, outreach: number) =>
  outreach * 1000 / organisation.recruitmentCost * takeUp(organisation) * Math.max(0, 1 - members / organisation.eligible);

/** The recruitment cost at which a group at its starting size wins as many members as it loses. */
export function balancedRecruitmentCost(organisation: Omit<Organisation, 'recruitmentCost'>): number {
  const outreach = organisingIncome({ ...organisation, recruitmentCost: 1 }, organisation.members) * organisation.outreachShare;
  return joinsFrom({ ...organisation, recruitmentCost: 1 }, organisation.members, outreach) / (organisation.turnover * organisation.members);
}

export interface OrganisationMonth { members: number; joins: number; /** Of the joins, those a say where people live made possible. */ bySay: number; leaves: number; funds: number; contributions: number; outreach: number; services: number }

/**
 * One month of a group's stocks, after `spent` Mio. € on campaigns.
 * Contributions follow the members; outreach is cut when the fund cannot pay
 * for one more campaign; what is left refills the fund up to its target,
 * which grows with the members, and the rest goes into services. The net
 * change of members is bounded a month, and by the people there are.
 */
export function organisationMonth(world: World, organisation: Organisation, members: number, funds: number, spent: number, say: Say | null = null, power = 0): OrganisationMonth {
  const cash = Math.max(0, funds - spent);
  const contributions = organisingIncome(organisation, members);
  const outreach = contributions * organisation.outreachShare * Math.min(1, organisation.campaignCost > 0 ? cash / organisation.campaignCost : 1);
  const target = organisation.fund * members / organisation.members;
  const refill = Math.min(contributions - outreach, Math.max(0, target - cash));

  const bound = model(world).organisation.maxMonthlyChange * members;
  const usual = joinsFrom(organisation, members, outreach);
  let joins = say && power > 0 ? usual * sayFactor(world, organisation, members, say, power) : usual;
  let leaves = organisation.turnover * members;
  joins = Math.min(joins, leaves + bound, leaves + Math.max(0, organisation.eligible - members));
  leaves = Math.min(leaves, joins + bound);
  const bySay = Math.max(0, joins - usual);
  // Flows that balance leave the stock exactly where it was, not a rounding error beside it.
  const net = Math.abs(joins - leaves) <= 1e-9 * members ? 0 : joins - leaves;
  return { members: members + net, joins, bySay, leaves, funds: cash + refill, contributions, outreach, services: contributions - outreach - refill };
}

/** How many more households, persons or firms (thousands) join a group in a year at one level of a right than at another, at the members and homes of today. */
export function joinsBySay(world: World, institution: Institution, from: number, to: number, assumption: AssumptionReader): number {
  const right = institution.participation;
  const group = right && world.actors[right.group];
  const state = group ? organisationState(world, group) : null;
  if (!right || !state || !world.assumptions.tenant_say) return 0;
  const joins = (level: number) => organisationMonth(world, state.organisation, state.members, state.funds, 0,
    groupSay(world, right.group, other => other.id === institution.id ? { ...other.parameters, [right.parameter]: level } : other.parameters), assumption('tenant_say')).joins;
  return 12 * (joins(to) - joins(from));
}

/** Members join and leave, contributions fill the campaign fund, and the month's campaigns are paid from it (phase 76). */
export const organisationsMechanic: MechanicDefinition = {
  id: 'organisations', label: 'Mitglieder und Mittel der Verbände', phase: 76,
  reads: ['housing.*'], writes: ['organisation.*'], assumptions: ['tenant_say'], capabilities: ['trace'],
  run(ctx) {
    const world = ctx.world;
    const round = world.meta.round;
    const power = world.assumptions.tenant_say ? ctx.assumption('tenant_say') : 0;
    for (const group of actorsOfKind(world, 'interest_group')) {
      const state = organisationState(world, group);
      if (!state) continue;
      const paid = (world.proposals ?? []).flatMap(proposal => (proposal.campaigns ?? [])
        .filter(campaign => campaign.actor === group.id && campaign.round === round && campaign.cost)
        .map(campaign => ({ id: `campaign:${proposal.id}`, label: `Kampagne ${campaign.stance === 'for' ? 'für' : 'gegen'} „${proposal.title}“`, value: -campaign.cost! })));
      const month = organisationMonth(world, state.organisation, state.members, state.funds, -paid.reduce((sum, driver) => sum + driver.value, 0), power > 0 ? groupSay(world, group.id) : null, power);
      const book = (metric: string, label: string, before: number, after: number, drivers: Driver[]) => {
        ctx.set(metric, after);
        if (after !== before) ctx.explain({ metric, label: `${group.displayName}: ${label}`, before, after, target: after, drivers });
      };
      book(membersId(group.id), 'Mitglieder', state.members, month.members, [
        { id: 'joins', label: 'Eintritte', value: month.joins - month.bySay },
        ...(month.bySay > 0 ? [{ id: 'say', label: 'Eintritte, die Mieterräte möglich machen', value: month.bySay }] : []),
        { id: 'leaves', label: 'Austritte', value: -month.leaves },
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
