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
 * A right to take part (`Institution.participation`; T2, T5) lowers what
 * organising costs where it applies: a council in the homes or the firm opens
 * doors for outreach and makes taking part cheaper. It makes nobody a member;
 * without outreach nothing grows. How much it helps is contested
 * (`tenant_say`, `workplace_say`); a council may also stand in for the group.
 *
 * Groups act on their own (T3): each month a group shifts part of its
 * outreach to where it wins most (`organisation.focus.<id>`), and a law it
 * fought over changes who joins for a while: one it lost
 * (`organisation.alarm.<id>`, `threat_mobilisation`) and one it won
 * (`organisation.victory.<id>`, `victory_effect`). Both readings are contested.
 *
 * An alliance with a party (`alliances.ts`) moves part of the fund into
 * outreach for a while.
 *
 * What public building delivered to those a group speaks for changes who
 * joins as well (`experience.ts`), in a direction the player sets.
 */

import type { Actor, Driver, Institution, Organisation, ParticipationRight, World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import { hope } from './experience';
import type { ChangeImpact } from './legislation';
import type { AssumptionReader } from './fiscal';
import { clamp } from './math';
import { actorsOfKind, partyIds } from './model';
import { model } from './settings';

/** The model version (`WorldStart.model`) from which groups carry an organisation; games begun earlier are rebuilt without it. */
export const ORGANISATIONS_SINCE = 2;

/** The model version from which groups choose where to organise and laws they fought over change who joins. */
export const ORGANISING_SINCE = 5;

/** The model version from which a law changes who organises at work (T5). */
export const WORKPLACES_SINCE = 9;

/** Assumptions a drafted rule brought (`gen_…`): a right to take part may rest on one. */
const GROWN_ASSUMPTIONS = 'gen_*';

const membersId = (group: string) => `organisation.members.${group}`;
const fundsId = (group: string) => `organisation.funds.${group}`;
const focusId = (group: string) => `organisation.focus.${group}`;
const alarmId = (group: string) => `organisation.alarm.${group}`;
const victoryId = (group: string) => `organisation.victory.${group}`;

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
  const members = memberFactor(world, organisation, state.members, assumption);
  return { strength: group.weight * members * funded, cost: organisation.campaignCost * funded, members, funded };
}

function memberFactor(world: World, organisation: Organisation, members: number, assumption: AssumptionReader) {
  const m = model(world).organisation;
  return clamp((members / organisation.members) ** assumption('membership_power'), m.minFactor, m.maxFactor);
}

/** Of those a group's outreach reaches, the share that joins at what taking part costs them. */
const takeUp = (organisation: Organisation) => 1 / (1 + organisation.participationCost / organisation.acceptableCost);

/** Mio. € a month the members' contributions leave for outreach and campaigns. */
const organisingIncome = (organisation: Organisation, members: number) => members * organisation.organisingEur / 1000;

/** Where a group's right to take part applies: how many homes or people (thousands), how far the right goes there now and went at the start, 0–1, and how much it helps (contested; below zero it stands in for the group). */
export interface Say { institution: string; right: ParticipationRight; people: number; level: number; start: number; power: number }

/** What a right does for its group: the assumption it rests on, −1 to 1. */
function sayPower(world: World, right: ParticipationRight, assumption: AssumptionReader): number {
  const id = right.assumption ?? 'tenant_say';
  return world.assumptions[id] ? clamp(assumption(id), -1, 1) : 0;
}

/** How far a right goes at a value of its parameter: its place in the parameter's range, 0 none to 1 in full. */
function sayLevel(institution: Institution, value: number | undefined): number {
  const definition = institution.parameterDefinitions[institution.participation!.parameter];
  return definition && definition.max > definition.min ? clamp(((value ?? definition.min) - definition.min) / (definition.max - definition.min), 0, 1) : 0;
}

/** Every right a group's people have, at the rules in force (`values`: at other ones), where it exists or existed at the start. */
export function groupSays(world: World, group: string, assumption: AssumptionReader, values: (institution: Institution) => Record<string, number> = institution => institution.effective): Say[] {
  return Object.values(world.institutions).flatMap(institution => {
    const right = institution.participation;
    if (right?.group !== group) return [];
    const level = sayLevel(institution, values(institution)[right.parameter]);
    const start = sayLevel(institution, institution.parameterDefinitions[right.parameter]?.reference);
    const people = right.owners ? right.owners.reduce((sum, owner) => sum + (world.variables[`housing.homes.${owner}`] ?? 0), 0) : right.people ?? 0;
    return people > 0 && (level > 0 || start > 0) ? [{ institution: institution.id, right, people, level, start, power: sayPower(world, right, assumption) }] : [];
  });
}

/** How many times more members the same outreach wins with the group's rights than without, or than at the start where they are older. */
function sayFactor(world: World, organisation: Organisation, members: number, says: Say[], focus = 0): number {
  const { spread, focused } = sayYields(world, organisation, members, says);
  return (1 - focus) * spread + focus * focused;
}

/**
 * What outreach wins compared with the start (1): spread evenly over everyone,
 * and kept to where a right does most for the group. With a say outreach
 * reaches more people and more join; who joined since the start counts as won
 * there first, so those places fill up like any others. A right as old as the
 * game is in the group's members already: only what changes counts.
 */
function sayYields(world: World, organisation: Organisation, members: number, says: Say[]): { spread: number; focused: number } {
  const m = model(world).organisation;
  const { eligible } = organisation;
  const free = Math.max(0, 1 - members / eligible);
  if (free <= 0) return { spread: 1, focused: 0 };
  const start = Math.min(members, organisation.members) / eligible;
  const pullAt = (strength: number) => (1 + (m.sayReach - 1) * strength) * takeUp({ ...organisation, participationCost: organisation.participationCost * (1 - m.sayCostCut * strength) }) / takeUp(organisation);
  let spread = 1;
  let focused = 0;
  for (const say of says) {
    if (say.level === say.start) continue;
    const people = Math.min(say.people, eligible);
    const pull = pullAt(say.level * say.power) / pullAt(say.start * say.power);
    const freeThere = Math.max(0, people * (1 - start) - Math.max(0, members - organisation.members)) / eligible;
    spread += (pull - 1) * Math.min(1, freeThere / free);
    focused = Math.max(focused, pull * freeThere / (people / eligible) / free);
  }
  return { spread: Math.max(0, spread), focused };
}

/** The focus a group chooses for next month: a step towards the places with a say while its outreach wins more there than spread evenly, a step back otherwise. */
function nextFocus(world: World, organisation: Organisation, members: number, says: Say[], focus: number): number {
  const { focusStep, maxFocus } = model(world).organisation;
  const { spread, focused } = sayYields(world, organisation, members, says);
  const next = clamp(focused > spread + 1e-9 ? focus + focusStep : focus - focusStep, 0, maxFocus);
  return next < 1e-9 ? 0 : next;
}

/** What the rights of a group are called („Mieterräte“, „Betriebsräte“), and where it recruits with them. */
const bodiesOf = (says: Say[]) => [...new Set(says.map(say => say.right.body ?? 'Mieterräte'))].join(' und ');
const placeOf = (right: ParticipationRight | undefined) => right?.place ?? 'in Häusern mit Mieterrat';
/** Where a group that keeps its outreach together does so: where its right was extended most. */
function focusPlace(world: World, group: string): string {
  const says = groupSays(world, group, () => 1).sort((a, b) => (b.level - b.start) * b.people - (a.level - a.start) * a.people);
  return placeOf(says[0]?.right);
}

/** Why a right brings the group more or fewer joins, in words. */
function sayLabel(says: Say[], joins: number): string {
  const moved = says.filter(say => say.level !== say.start && say.power !== 0);
  const bodies = bodiesOf(moved.length ? moved : says);
  const less = moved.every(say => say.level < say.start);
  if (joins > 0) return less ? `Eintritte, wo ${bodies} weniger mitreden` : `Eintritte, die ${bodies} möglich machen`;
  return less ? `Ausbleibende Eintritte, wo ${bodies} weniger mitreden` : `Ausbleibende Eintritte, weil ${bodies} den Verband ersetzen`;
}

/** New members (thousands) that `outreach` (Mio. €) wins from the people not yet organised. */
const joinsFrom = (organisation: Organisation, members: number, outreach: number) =>
  outreach * 1000 / organisation.recruitmentCost * takeUp(organisation) * Math.max(0, 1 - members / organisation.eligible);

/** The recruitment cost at which a group at its starting size wins as many members as it loses. */
export function balancedRecruitmentCost(organisation: Omit<Organisation, 'recruitmentCost'>): number {
  const outreach = organisingIncome({ ...organisation, recruitmentCost: 1 }, organisation.members) * organisation.outreachShare;
  return joinsFrom({ ...organisation, recruitmentCost: 1 }, organisation.members, outreach) / (organisation.turnover * organisation.members);
}

export interface OrganisationMonth { members: number; joins: number; /** Of the joins, those a say where people live or work made possible (negative: kept away). */ bySay: number; /** Of the joins, those a law lost and a law won added (or kept away). */ byAlarm: number; byVictory: number; byHope: number; leaves: number; funds: number; contributions: number; outreach: number; services: number }

/** Mio. € a month a group takes from its fund for organising under an alliance in force (alliances.ts). */
export const allianceEffort = (world: World, group: string): number => (world.alliances ?? [])
  .filter(alliance => alliance.group === group && alliance.round < world.meta.round && alliance.until >= world.meta.round && (alliance.status === 'running' || alliance.status === 'kept'))
  .reduce((sum, alliance) => sum + alliance.effort, 0);

/** What changes how many a month's outreach wins. */
export interface OrganisingConditions {
  says?: Say[];
  /** The share of outreach kept to the places with a say. */
  focus?: number;
  /** More or fewer joins (shares) after laws lost and won. */
  alarm?: number;
  victory?: number;
  /** … and after homes were delivered, or announced and missing (experience.ts). */
  hope?: number;
  /** Mio. € an alliance takes from the fund for outreach this month; meanwhile the fund is refilled up to the reserve only. */
  effort?: number;
}

/**
 * One month of a group's stocks, after `spent` Mio. € on campaigns.
 * Contributions follow the members; outreach is cut when the fund cannot pay
 * for one more campaign; what is left refills the fund up to its target,
 * which grows with the members, and the rest goes into services. The net
 * change of members is bounded a month, and by the people there are.
 */
export function organisationMonth(world: World, organisation: Organisation, members: number, funds: number, spent: number, { says = [], focus = 0, alarm = 0, victory = 0, hope = 0, effort = 0 }: OrganisingConditions = {}): OrganisationMonth {
  const left = Math.max(0, funds - spent);
  // Under an alliance the group keeps a reserve: a fight of its own that drains the fund pauses the effort.
  const reserve = model(world).alliances.reserve * organisation.campaignCost;
  const extra = Math.min(effort, Math.max(0, left - reserve));
  const cash = left - extra;
  const contributions = organisingIncome(organisation, members);
  const regular = contributions * organisation.outreachShare * Math.min(1, organisation.campaignCost > 0 ? cash / organisation.campaignCost : 1);
  const target = effort > 0 ? reserve : organisation.fund * members / organisation.members;
  const refill = Math.min(contributions - regular, Math.max(0, target - cash));
  const outreach = regular + extra;

  const bound = model(world).organisation.maxMonthlyChange * members;
  const usual = joinsFrom(organisation, members, outreach);
  const bySay = says.some(say => say.power !== 0) ? usual * (sayFactor(world, organisation, members, says, focus) - 1) : 0;
  // A law lost or won changes how many of those reached join, wherever they live.
  const byAlarm = (usual + bySay) * alarm;
  const byVictory = (usual + bySay) * victory;
  const byHope = (usual + bySay) * hope;
  const willing = Math.max(0, usual + bySay + byAlarm + byVictory + byHope);
  let joins = willing;
  let leaves = organisation.turnover * members;
  joins = Math.min(joins, leaves + bound, leaves + Math.max(0, organisation.eligible - members));
  leaves = Math.min(leaves, joins + bound);
  // Where people or the monthly bound hold the joins back, every cause counts in the same proportion.
  const held = willing > 0 ? joins / willing : 0;
  // Flows that balance leave the stock exactly where it was, not a rounding error beside it.
  const net = Math.abs(joins - leaves) <= 1e-9 * members ? 0 : joins - leaves;
  return { members: members + net, joins, bySay: bySay * held, byAlarm: byAlarm * held, byVictory: byVictory * held, byHope: byHope * held, leaves, funds: cash + refill, contributions, outreach, services: contributions - regular - refill };
}

/** How many more households, persons or firms (thousands) join a group in a year at one level of a right than at another, at the members and homes of today. */
export function joinsBySay(world: World, institution: Institution, from: number, to: number, assumption: AssumptionReader): number {
  const right = institution.participation;
  const group = right && world.actors[right.group];
  const state = group ? organisationState(world, group) : null;
  if (!right || !state) return 0;
  const start = sayLevel(institution, institution.parameterDefinitions[right.parameter]?.reference);
  // The group will move its outreach there as the right grows (T3); one that cannot choose spreads it.
  const chooses = world.variables[focusId(right.group)] !== undefined && sayPower(world, right, assumption) > 0;
  const joins = (value: number) => organisationMonth(world, state.organisation, state.members, state.funds, 0, {
    says: groupSays(world, right.group, assumption, other => other.id === institution.id ? { ...other.parameters, [right.parameter]: value } : other.parameters),
    focus: chooses && start < 1 ? model(world).organisation.maxFocus * clamp((sayLevel(institution, value) - start) / (1 - start), 0, 1) : 0,
  }).joins;
  return 12 * (joins(to) - joins(from));
}

/**
 * Strategic interest in a future campaign, separate from pressure on today's vote (L10).
 * Estimate one year's extra recruits at today's stock, as in the law preview. Hold funding
 * fixed. A party compares its tie with the group's average tie to parliamentary parties.
 * This is a judgement only. No campaign, cash or membership is booked here.
 * G60: participation rights only. No forecast of a future alliance or of a group's tactics.
 */
export function organisingStake(world: World, party: string, impact: ChangeImpact, assumption: AssumptionReader) {
  const empty = { value: 0, reason: '' };
  if ((world.meta.start?.model ?? 1) < 14 || !impact.parameters.some(p => world.institutions[p.institution]?.participation?.parameter === p.parameter)) return empty;
  const weight = model(world).legislation.organisingWeight;
  if (!weight || !assumption('membership_power')) return empty;
  const represented = partyIds(world).filter(id => world.variables['seats.' + id] > 0);
  if (!represented.length) return empty;
  const targets = new Map<string, number>();
  for (const p of impact.parameters) {
    if (world.institutions[p.institution]?.participation?.parameter === p.parameter) targets.set(p.institution, p.to);
  }
  const growth = new Map<string, number>();
  for (const [id, to] of targets) {
    const rule = world.institutions[id];
    const { group, parameter } = rule.participation!;
    const extra = joinsBySay(world, rule, rule.parameters[parameter], to, assumption);
    growth.set(group, (growth.get(group) ?? 0) + extra);
  }
  let value = 0;
  const reasons: string[] = [];
  for (const [id, extra] of growth) {
    const group = world.actors[id];
    const state = group && organisationState(world, group);
    if (!extra || !state) continue;
    const { members, organisation } = state;
    const tie = (key: string) => group.affinity?.[key] ?? 0;
    const proximity = tie(party) - represented.reduce((sum, p) => sum + tie(p), 0) / represented.length;
    const strength = (n: number) => group.weight * memberFactor(world, organisation, n, assumption);
    const change = strength(clamp(members + extra, 0, organisation.eligible)) - strength(members);
    const stake = weight * change * proximity;
    if (Math.abs(stake) < 1e-9) continue;
    value += stake;
    const tieWords = proximity > 0 ? 'der Partei näher' : 'anderen Parteien näher';
    const direction = change > 0 ? 'mehr' : 'weniger';
    reasons.push(`${group.displayName} (${tieWords}): voraussichtlich ${direction} Einfluss durch ${extra > 0 ? 'mehr' : 'weniger'} Mitglieder, spricht ${stake > 0 ? 'dafür' : 'dagegen'}`);
  }
  return { value, reason: reasons.join(' · ') };
}

/** What the player sees of a group's power: its size against the start, what its fund pays for, and what moves it now. */
export interface GroupStanding {
  id: string;
  name: string;
  unit: Organisation['unit'];
  /** Thousands. */
  members: number;
  /** Change since the start, 1 = as then. */
  growth: number;
  /** Full campaigns the fund pays for today. */
  campaigns: number;
  /** The share of outreach it keeps to where people have a say, and where that is. */
  focus: number;
  place: string;
  /** Rights outside homes that go further or less far than at the start: what they created („Betriebsräte“) and by how much (−1 to 1). */
  says: { body: string; change: number }[];
  /** A law it lost or won still changes who joins: more (positive) or fewer, as a share. */
  echo: number;
}

/** Every group with members and a fund, the one that changed most first. */
export function groupStandings(world: World, assumption: AssumptionReader): GroupStanding[] {
  const reads = (id: string) => (world.assumptions[id] ? assumption(id) : 0);
  const response = model(world).organisation.lawResponse;
  return actorsOfKind(world, 'interest_group').flatMap(group => {
    const state = organisationState(world, group);
    if (!state) return [];
    const { organisation, members, funds } = state;
    return [{
      id: group.id, name: group.displayName, unit: organisation.unit, members, growth: members / organisation.members,
      campaigns: organisation.campaignCost > 0 ? funds / organisation.campaignCost : 0,
      focus: world.variables[focusId(group.id)] ?? 0, place: focusPlace(world, group.id),
      says: groupSays(world, group.id, assumption).filter(say => say.right.people && Math.abs(say.level - say.start) >= 0.005).map(say => ({ body: bodiesOf([say]), change: say.level - say.start })),
      echo: response * (reads('threat_mobilisation') * (world.variables[alarmId(group.id)] ?? 0) + reads('victory_effect') * (world.variables[victoryId(group.id)] ?? 0)),
    }];
  }).sort((a, b) => Math.abs(b.growth - 1) - Math.abs(a.growth - 1) || a.name.localeCompare(b.name));
}

/** Members join and leave, contributions fill the campaign fund, and the month's campaigns are paid from it (phase 76). */
export const organisationsMechanic: MechanicDefinition = {
  id: 'organisations', label: 'Mitglieder und Mittel der Verbände', phase: 76,
  reads: ['housing.*', 'expectation.*'], writes: ['organisation.*'], assumptions: ['tenant_say', 'workplace_say', 'threat_mobilisation', 'victory_effect', 'relief_organising', GROWN_ASSUMPTIONS], capabilities: ['trace', 'log'],
  run(ctx) {
    const world = ctx.world;
    const round = world.meta.round;
    const m = model(world).organisation;
    const threat = world.assumptions.threat_mobilisation ? ctx.assumption('threat_mobilisation') : 0;
    const success = world.assumptions.victory_effect ? ctx.assumption('victory_effect') : 0;
    const relief = world.assumptions.relief_organising ? model(world).experience.joins * ctx.assumption('relief_organising') : 0;
    for (const group of actorsOfKind(world, 'interest_group')) {
      const state = organisationState(world, group);
      if (!state) continue;
      const paid = (world.proposals ?? []).flatMap(proposal => (proposal.campaigns ?? [])
        .filter(campaign => campaign.actor === group.id && campaign.round === round && campaign.cost)
        .map(campaign => ({ id: `campaign:${proposal.id}`, label: `Kampagne ${campaign.stance === 'for' ? 'für' : 'gegen'} „${proposal.title}“`, value: -campaign.cost! })));
      const says = groupSays(world, group.id, id => ctx.assumption(id));
      const chooses = world.variables[focusId(group.id)] !== undefined;
      const [focus, alarm, victory] = chooses ? [focusId, alarmId, victoryId].map(id => ctx.get(id(group.id))) : [0, 0, 0];
      const month = organisationMonth(world, state.organisation, state.members, state.funds, -paid.reduce((sum, driver) => sum + driver.value, 0), {
        says, focus, alarm: m.lawResponse * threat * alarm, victory: m.lawResponse * success * victory, hope: relief ? relief * hope(world, group, id => ctx.get(id)) : 0, effort: allianceEffort(world, group.id),
      });
      const book = (metric: string, label: string, before: number, after: number, drivers: Driver[]) => {
        ctx.set(metric, after);
        if (after !== before) ctx.explain({ metric, label: `${group.displayName}: ${label}`, before, after, target: after, drivers });
      };
      book(membersId(group.id), 'Mitglieder', state.members, month.members, [
        { id: 'joins', label: 'Eintritte', value: month.joins - month.bySay - month.byAlarm - month.byVictory - month.byHope },
        ...(month.byAlarm ? [{ id: 'alarm', label: 'Eintritte nach einem Gesetz, das der Verband verhindern wollte', value: month.byAlarm }] : []),
        ...(month.byVictory ? [{ id: 'victory', label: month.byVictory > 0 ? 'Eintritte nach einem gewonnenen Gesetz' : 'Ausbleibende Eintritte nach einem gewonnenen Gesetz', value: month.byVictory }] : []),
        ...(month.byHope ? [{ id: 'hope', label: month.byHope > 0 ? 'Eintritte nach dem, was öffentliches Bauen gebracht hat' : 'Ausbleibende Eintritte nach dem, was öffentliches Bauen gebracht hat', value: month.byHope }] : []),
        ...(month.bySay ? [{ id: 'say', label: sayLabel(says, month.bySay), value: month.bySay }] : []),
        { id: 'leaves', label: 'Austritte', value: -month.leaves },
      ]);
      book(fundsId(group.id), 'Kampagnenkasse', state.funds, month.funds, [
        ...paid,
        { id: 'contributions', label: 'Beiträge der Mitglieder', value: month.contributions },
        { id: 'outreach', label: 'Werbung um neue Mitglieder', value: -month.outreach },
        { id: 'services', label: 'Beratung und Service für Mitglieder', value: -month.services },
      ]);
      if (!chooses) continue;
      const shifted = nextFocus(world, state.organisation, month.members, says, focus);
      ctx.set(focusId(group.id), shifted);
      if ((focus > 0) !== (shifted > 0)) ctx.appendLog({
        id: `focus:${group.id}:${round}`, round, kind: 'decision', actor: group.id, tone: 'neutral',
        title: shifted > 0 ? `${group.displayName}: Werbung gezielt ${focusPlace(world, group.id)}` : `${group.displayName}: wirbt wieder überall gleich`,
        description: shifted > 0
          ? 'Dort findet der Verband leichter Gehör und gewinnt mit demselben Aufwand mehr Mitglieder. Entschieden hat das der Verband selbst.'
          : 'Gezielte Werbung bringt dem Verband nicht mehr Mitglieder als Werbung überall.',
      });
      // The laws decided this month that the group fought over echo in who joins from the next month on.
      const fade = 0.5 ** (1 / m.lawHalfLife);
      const fought = (stance: 'for' | 'against') => (world.proposals ?? []).filter(proposal => proposal.status === 'enacted' && proposal.record.at(-1)?.round === round
        && proposal.campaigns?.some(campaign => campaign.actor === group.id && campaign.stance === stance)).length;
      ctx.set(alarmId(group.id), Math.min(2, alarm * fade + fought('against')));
      ctx.set(victoryId(group.id), Math.min(2, victory * fade + fought('for')));
    }
  },
};
