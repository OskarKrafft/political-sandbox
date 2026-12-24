/**
 * Who wins and who loses (vision Section 7: "every change shows who wins and
 * who loses"; L2). Rules declare which households they reach through a
 * distribution channel (consumption, top incomes, wealth, transfers, rents,
 * public services, …); voter segments declare, as households, how strongly
 * they are exposed to each channel. The result is a change in net household
 * income per month for every segment, measured from the start.
 */

import type { Actor, Institution, World } from '@/lib/types/world';
import { actorsOfKind } from './model';
import { model } from './settings';
import { revenueAmount, type AssumptionReader, worldAssumptions } from './fiscal';
import { ruleGain } from './power';
import { campaignPower, type CampaignPower } from './organisations';
import { INDUSTRY_CHANNEL, tradeAmounts } from './china-trade';
import { rentsSaved } from './housing';

const DEFAULT_HOUSEHOLDS_MILLION = 41.3;

/** € per household per month that an amount in € bn per year corresponds to. */
export function perHouseholdMonth(world: World, bnPerYear: number): number {
  return bnPerYear * 1e9 / ((world.fiscal?.householdsMillion ?? DEFAULT_HOUSEHOLDS_MILLION) * 1e6) / 12;
}

/** Segments that are modelled as households. */
export const householdSegments = (world: World): Actor[] =>
  actorsOfKind(world, 'voter_segment').filter(segment => !!segment.household);

/**
 * How a channel's amount is shared among segments: each segment's exposure
 * relative to the population average, so that the weighted average is one.
 * A channel no segment declares reaches every household alike.
 */
export function channelShare(world: World, channel: string): Record<string, number> {
  const segments = householdSegments(world);
  const weight = segments.reduce((sum, segment) => sum + segment.weight, 0) || 1;
  const average = segments.reduce((sum, segment) => sum + segment.weight * (segment.household!.exposure[channel] ?? 0), 0) / weight;
  return Object.fromEntries(segments.map(segment => [segment.id, average > 0 ? (segment.household!.exposure[channel] ?? 0) / average : 1]));
}

/** Per channel: € per average household per month the rules add at the given values, measured from the start. */
export function channelAmounts(world: World, values: (institution: Institution) => Record<string, number>, gdp: number, assumption: AssumptionReader): Record<string, number> {
  const amounts: Record<string, number> = {};
  const add = (channel: string, value: number) => { if (value) amounts[channel] = (amounts[channel] ?? 0) + value; };
  // The pension rate above the start: the employees' half from wages, the employers' half from business incomes (October 26);
  // the retirement age in force above 67: fewer years of pension for those near retirement.
  const rate = world.variables['pension.rate'];
  if (rate !== undefined) {
    const points = rate - (world.variables['reference.pension.rate'] ?? rate);
    const p = model(world).pensions;
    add('wages', -points * p.employeeEurPerPoint / 12);
    add('business', -points * p.employerEurPerPoint / 12);
    add('pensions', -((world.variables['pension.retirementAge'] ?? 67) - 67) * p.ageEurPerYear / 12);
  }
  // The health and care insurance's rates above the start, on about the same wage base and also in halves (October 28).
  if (world.variables['health.rate'] !== undefined) {
    const points = world.variables['health.rate'] - (world.variables['reference.health.rate'] ?? 0) + (world.variables['care.rate'] ?? 0) - (world.variables['reference.care.rate'] ?? 0);
    const p = model(world).pensions;
    add('wages', -points * p.employeeEurPerPoint / 12);
    add('business', -points * p.employerEurPerPoint / 12);
  }
  // Households in the bound homes built since the start, and in homes the public bought, pay less rent. The same whatever `values` say: a preview promises no homes that are not built.
  add('rent', perHouseholdMonth(world, rentsSaved(world)));
  // Cheaper or dearer goods from China, and the industrial jobs they cost or duties keep (T5.2).
  if (world.industry) {
    const trade = tradeAmounts(world, values, assumption);
    add('consumption', perHouseholdMonth(world, trade.consumption));
    add(INDUSTRY_CHANNEL, perHouseholdMonth(world, trade.industry));
  }
  for (const institution of Object.values(world.institutions)) {
    const current = values(institution);
    for (const cost of institution.costs) {
      if (!cost.channel) continue;
      const units = current[cost.parameter] - institution.parameterDefinitions[cost.parameter].reference;
      const bn = cost.perGdpPercent ? units * gdp / 100 * cost.bnPerUnit : units * cost.bnPerUnit;
      add(cost.channel, perHouseholdMonth(world, bn));
    }
    for (const revenue of institution.revenues ?? []) {
      if (!revenue.channel) continue;
      add(revenue.channel, -perHouseholdMonth(world, revenueAmount(institution, revenue, current, assumption)));
    }
    for (const effect of institution.incidence ?? []) {
      const units = current[effect.parameter] - institution.parameterDefinitions[effect.parameter].reference;
      add(effect.channel, units * effect.eurPerUnit / 12 * (effect.assumption ? assumption(effect.assumption) : 1));
    }
  }
  return amounts;
}

/** Change of net household income per month for every household segment (€), measured from the start. */
export function householdIncomes(world: World, values: (institution: Institution) => Record<string, number>, gdp: number, assumption: AssumptionReader): Record<string, number> {
  const amounts = channelAmounts(world, values, gdp, assumption);
  const incomes: Record<string, number> = Object.fromEntries(householdSegments(world).map(segment => [segment.id, 0]));
  for (const [channel, amount] of Object.entries(amounts)) {
    const shares = channelShare(world, channel);
    for (const id of Object.keys(incomes)) incomes[id] += amount * (shares[id] ?? 0);
  }
  return incomes;
}

export interface DistributionEntry {
  segment: string;
  label: string;
  /** € per household per month. */
  euros: number;
  /** Percent of the segment's net household income. */
  percent: number;
}

/**
 * Who would win and who would lose if a set of parameter changes were fully
 * in force: the difference to the rules as enacted now, per segment.
 */
export function distributionImpact(world: World, parameters: { institution: string; parameter: string; to: number }[]): DistributionEntry[] {
  if (!world.fiscal || !parameters.length) return [];
  const assumption = worldAssumptions(world);
  const gdp = world.variables['macro.gdp'] ?? 0;
  const changed: Record<string, Record<string, number>> = {};
  for (const change of parameters) {
    changed[change.institution] = { ...(changed[change.institution] ?? world.institutions[change.institution]?.parameters ?? {}), [change.parameter]: change.to };
  }
  const before = householdIncomes(world, institution => institution.parameters, gdp, assumption);
  const after = householdIncomes(world, institution => changed[institution.id] ?? institution.parameters, gdp, assumption);
  return householdSegments(world).map(segment => {
    const euros = after[segment.id] - before[segment.id];
    return { segment: segment.id, label: segment.displayName, euros, percent: euros / segment.household!.netIncomeEur * 100 };
  });
}

/** One line for previews: the biggest winner and loser, if anyone gains or loses more than a few euros. */
export function formatDistribution(entries: DistributionEntry[], threshold = 2): string | null {
  const sorted = [...entries].sort((a, b) => b.euros - a.euros);
  const winner = sorted[0];
  const loser = sorted[sorted.length - 1];
  const euros = (value: number) => `${value > 0 ? '+' : '−'}${Math.abs(Math.round(value)).toLocaleString('de-DE')} €`;
  const parts: string[] = [];
  if (winner && winner.euros >= threshold) parts.push(`gewinnt am meisten: ${winner.label} ${euros(winner.euros)}`);
  if (loser && loser.euros <= -threshold) parts.push(`verliert am meisten: ${loser.label} ${euros(loser.euros)}`);
  return parts.length ? `Pro Haushalt und Monat ${parts.join(', ')}` : null;
}

/** What a set of parameter changes would do to each channel once fully in force (€ per average household and month). */
export function channelImpact(world: World, parameters: { institution: string; parameter: string; to: number }[], assumption: AssumptionReader = worldAssumptions(world)): Record<string, number> {
  if (!parameters.length) return {};
  const gdp = world.variables['macro.gdp'] ?? 0;
  const changed: Record<string, Record<string, number>> = {};
  for (const change of parameters) {
    changed[change.institution] = { ...(changed[change.institution] ?? world.institutions[change.institution]?.parameters ?? {}), [change.parameter]: change.to };
  }
  const before = channelAmounts(world, institution => institution.parameters, gdp, assumption);
  const after = channelAmounts(world, institution => changed[institution.id] ?? institution.parameters, gdp, assumption);
  const channels = new Set([...Object.keys(before), ...Object.keys(after)]);
  return Object.fromEntries([...channels].map(channel => [channel, (after[channel] ?? 0) - (before[channel] ?? 0)]).filter(([, value]) => Math.abs(value as number) > 1e-9));
}

/** How much an interest group gains (positive) or loses from a channel impact, weighted by what it speaks for. */
export function groupStake(group: Actor, impact: Record<string, number>): number {
  return Object.entries(group.interests ?? {}).reduce((sum, [channel, weight]) => sum + weight * (impact[channel] ?? 0), 0);
}

/** What changes put at stake for a group: its clientele's money and the ground it organises on, in the campaign threshold's units. */
export function groupInterest(world: World, group: Actor, parameters: { institution: string; parameter: string; to: number; from?: number }[], assumption: AssumptionReader = worldAssumptions(world), channels = channelImpact(world, parameters, assumption)): { money: number; ground: number } {
  const own = group.interests?.[TENANT_CONTROL] ?? 0;
  const { controlStake } = model(world).lobby;
  return { money: groupStake(group, channels), ground: (own ? own * controlStake * controlImpact(world, parameters) : 0) + controlStake * sayImpact(world, group.id, parameters) };
}

export interface CampaignStance extends CampaignPower {
  group: string;
  label: string;
  stance: 'for' | 'against';
  /** Weighted € per average household and month at stake for the group's clientele (for civil society: the author's advantage in the rules of competition, decision units). */
  stake: number;
  /** The group fights over who has control rather than over money (L10, T3). */
  about?: 'control';
}

/** What tenants' and owners' groups speak for besides rents: who owns the homes and who has a say in them (L10, T3). */
export const TENANT_CONTROL = 'tenant_control';

/**
 * How far changes shift control over public homes towards tenants, 1 = a full
 * say in all of them or all of them bought anew within four years; negative
 * for a right withdrawn or homes sold.
 */
export function controlImpact(world: World, parameters: { institution: string; parameter: string; to: number; from?: number }[]): number {
  const homes = world.variables['housing.homes.public'] ?? 0;
  if (homes <= 0) return 0;
  return parameters.reduce((sum, change) => {
    const institution = world.institutions[change.institution];
    const delta = change.to - (change.from ?? institution?.parameters[change.parameter] ?? change.to);
    const { participation, transfer } = institution ?? {};
    if (participation?.owners && participation.parameter === change.parameter) return sum + delta;
    if (transfer?.purchase === change.parameter) return sum + 4 * delta * transfer.homesPerBn / homes;
    if (transfer?.sale === change.parameter) return sum - 4 * delta / homes;
    return sum;
  }, 0);
}

/**
 * How far changes to rights to take part outside homes (L10, T5) give a group
 * ground (positive) or take it: 1 = a full say, from none, for a share of the
 * people its beneficiary could organise that a right in all public homes would
 * reach (`organisation.sayGround`) or more.
 */
export function sayImpact(world: World, group: string, parameters: { institution: string; parameter: string; to: number; from?: number }[]): number {
  return parameters.reduce((sum, change) => {
    const institution = world.institutions[change.institution];
    const right = institution?.participation;
    if (!right?.people || right.parameter !== change.parameter) return sum;
    const side = right.group === group ? 1 : right.against?.includes(group) ? -1 : 0;
    const eligible = world.actors[right.group]?.organisation?.eligible ?? 0;
    if (!side || eligible <= 0) return sum;
    const reach = Math.min(1, right.people / eligible / model(world).organisation.sayGround);
    const { min, max } = institution.parameterDefinitions[right.parameter];
    return sum + side * reach * (change.to - (change.from ?? institution.parameters[change.parameter])) / (max - min);
  }, 0);
}

/** A stance as the campaign a bill keeps on record. */
export const campaignRecord = ({ group, stance, strength, cost, members, funded }: CampaignStance, round: number) =>
  ({ actor: group, stance, strength, round, ...(cost !== undefined ? { cost, members, funded } : {}) });

/** What civil society speaks for: not a distribution channel, but the rules of competition (L7). */
export const RULES_OF_COMPETITION = 'rules_of_competition';

/**
 * The interest groups whose stake in a set of parameter changes is large
 * enough to campaign, and on which side. Civil society protests a bill that
 * gives its author (when known) an advantage in the rules of competition, as
 * strongly as the advantage is large (L7, October 26). Every other group
 * weighs what the bill does to its clientele's money and to the ground it
 * organises on (`controlImpact`, `sayImpact`), and campaigns with the members and the fund it has now (`campaignPower`), less
 * what it has `committed` to other bills of the month (Mio. € per group).
 */
export function campaignStances(world: World, parameters: { institution: string; parameter: string; to: number; from?: number }[], assumption: AssumptionReader = worldAssumptions(world), author?: string, committed: Record<string, number> = {}): CampaignStance[] {
  if (!world.fiscal || !parameters.length) return [];
  const channels = channelImpact(world, parameters, assumption);
  const n = model(world).norms;
  return actorsOfKind(world, 'interest_group').flatMap(group => {
    const civic = group.interests?.[RULES_OF_COMPETITION] ?? 0;
    if (civic > 0) {
      const changes = parameters.flatMap(change => change.from === undefined ? [] : [{ ...change, from: change.from }]);
      const gain = author && world.actors[author]?.kind === 'party' ? civic * ruleGain(world, author, { parameters: changes }) : 0;
      return gain >= n.protestThreshold ? [{ group: group.id, label: group.displayName, stance: 'against' as const, stake: gain, strength: group.weight * (1 + n.protestScale * gain) }] : [];
    }
    const { money, ground } = groupInterest(world, group, parameters, assumption, channels);
    const stake = money + ground;
    if (Math.abs(stake) < model(world).lobby.threshold) return [];
    const power = campaignPower(world, group, assumption, committed[group.id]);
    return power ? [{ group: group.id, label: group.displayName, stance: stake > 0 ? 'for' as const : 'against' as const, stake, ...(Math.abs(ground) > Math.abs(money) ? { about: 'control' as const } : {}), ...power }] : [];
  });
}

