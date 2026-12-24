/**
 * What outlasts a law (December 24, 2026; roadmap L10, T6; vision 7.1 and
 * Section 8). Two questions, kept apart:
 *
 * - What became of the rule (`lawFate`): in force, changed or taken back, by
 *   whom and when. Read from the record.
 * - What is different today because of it (`whatRemains`): the same game run
 *   again without the law, compared with the game as it went: who owns homes,
 *   how many members groups have, what groups of households have a month, and
 *   whether the player's failed bills would find a majority today. A rule can
 *   be gone and its homes and members still there, or the reverse.
 *
 * What a party claims as its success is not used here. The comparison is no
 * proof: without the law the others may have decided differently on the way,
 * and that counts too. Nothing is added up to a score.
 */

import type { Proposal, World } from '@/lib/types/world';
import { SCENARIOS } from '@/lib/game-data/scenarios';
import { parameterChangeText } from './world/changes';
import { whatChanged } from './world/attempts';
import { canReplay, rebuildWorld } from './world/counterfactual';
import { DERISKING } from './world/china-trade';
import { HOME_OWNERS, OWNER_LABELS } from './world/housing';
import { decidedRound, isCourtCase } from './world/legislation';
import { actorsOfKind } from './world/model';

export interface RuleFate {
  id: string;
  rule: string;
  /** "Mindestlohn 12,82 → 15 €/h": what the law did. */
  text: string;
  state: 'stands' | 'changed' | 'undone';
  /** Who changed it last and when, if it no longer stands. */
  by?: string;
  round?: number;
}

/** What became of each rule a law set. */
export function lawFate(world: World, law: Proposal): RuleFate[] {
  return law.changes.flatMap((change): RuleFate[] => {
    const institution = world.institutions[change.institution];
    const definition = institution?.parameterDefinitions[change.parameter];
    const changes = (institution?.history ?? []).filter(entry => entry.parameter === change.parameter);
    // The law's own entry: the last one of the month it was decided in, or the one that names it.
    const at = changes.findLastIndex(entry => entry.round <= decidedRound(law));
    // A year in the books (the budget's, an emergency's) is bookkeeping, not a rule.
    if (!definition || definition.unit === 'Jahr' || at < 0) return [];
    const own = changes[at];
    const last = changes.at(-1)!;
    const value = institution.parameters[change.parameter];
    const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
    const base = { id: `${institution.id}.${change.parameter}`, rule: institution.label, text: parameterChangeText(definition.label, definition.unit, own.from, own.to) };
    if (near(value, own.to)) return [{ ...base, state: 'stands' }];
    const later = (world.proposals ?? []).filter(proposal => proposal.status === 'enacted' && proposal.id !== law.id && decidedRound(proposal) === last.round && proposal.changes.some(entry => entry.institution === change.institution && entry.parameter === change.parameter)).at(-1);
    const by = later ? isCourtCase(world, later) ? 'Karlsruhe' : world.actors[later.author]?.displayName ?? later.author : undefined;
    // Back to where it was, or beyond, is undone; a step on the way is a change.
    const undone = own.to > own.from ? value <= own.from + 1e-9 : value >= own.from - 1e-9;
    return [{ ...base, state: undone ? 'undone' : 'changed', ...(by ? { by } : {}), round: last.round }];
  });
}

/** A law's fate in one word: undone only when nothing of it stands. */
export function fateOf(fates: RuleFate[]): RuleFate['state'] {
  if (fates.length && fates.every(fate => fate.state === 'undone')) return 'undone';
  return fates.every(fate => fate.state === 'stands') ? 'stands' : 'changed';
}

export interface Remaining {
  /** Which condition of later majorities it belongs to; never added up. */
  field: 'control' | 'organisation' | 'life' | 'majority';
  label: string;
  /** Today, and in the game without the law. */
  today: number;
  without: number;
  unit: 'homes' | 'members' | 'euros' | 'yesno';
}
export interface WhatRemains {
  law: string;
  fates: RuleFate[];
  remaining: Remaining[];
  /** Other laws that would have gone the other way without it (groups' campaign money, moods and votes are shared among bills; some bills exist in only one of the two games): part of every difference above. */
  otherwise: { title: string; /** Whether it is in the books today. */ enacted: boolean }[];
}

/** Differences too small to name: homes and members (thousands), € a month. */
const SHOWN = { homes: 5, members: 10, euros: 3 } as const;
/** Failed bills judged again and other laws named at most, the latest first. */
const RETRIED = 3;

/** What is different today because of a law; null where the game cannot be replayed. */
export function whatRemains(world: World, lawId: string): WhatRemains | null {
  const scenario = SCENARIOS[world.meta.scenarioId];
  const law = world.proposals?.find(proposal => proposal.id === lawId);
  if (!law || law.status !== 'enacted' || !canReplay(world, scenario)) return null;
  const other = rebuildWorld(world, scenario, { withoutBill: lawId });
  if (!other) return null;
  const compare = (field: Remaining['field'], unit: keyof typeof SHOWN, label: string, id: string): Remaining[] => {
    const [today, without] = [world.variables[id], other.variables[id]];
    return today !== undefined && without !== undefined && Math.abs(today - without) >= SHOWN[unit] ? [{ field, unit, label, today, without }] : [];
  };
  const largest = (entries: Remaining[], count: number) => entries.sort((a, b) => Math.abs(b.today - b.without) - Math.abs(a.today - a.without)).slice(0, count);
  const homes = HOME_OWNERS.flatMap(owner => compare('control', 'homes', OWNER_LABELS[owner], `housing.homes.${owner}`));
  const members = largest(actorsOfKind(world, 'interest_group').flatMap(group => compare('organisation', 'members', group.displayName, `organisation.members.${group.id}`)), 3);
  const incomes = largest(actorsOfKind(world, 'voter_segment').flatMap(group => compare('life', 'euros', group.displayName, `income.${group.id}`)), 3);
  const failed = (world.proposals ?? []).filter(bill => bill.status === 'failed' && bill.author === world.meta.player).sort((a, b) => decidedRound(b) - decidedRound(a)).slice(0, RETRIED);
  const majorities = failed.flatMap((bill): Remaining[] => {
    const same = other.proposals?.find(proposal => proposal.id === bill.id && proposal.title === bill.title);
    const [today, without] = [whatChanged(world, bill), same ? whatChanged(other, same) : null];
    if (!today || !without || !!today.blocked === !!without.blocked) return [];
    return [{ field: 'majority', unit: 'yesno', label: bill.title, today: today.blocked ? 0 : 1, without: without.blocked ? 0 : 1 }];
  });
  // Bills are matched by author, title and occurrence: a bill can exist in one of the two games only.
  const decidedBills = (game: World) => {
    const seen = new Map<string, number>();
    return new Map((game.proposals ?? []).filter(bill => bill.id !== lawId && bill.status !== 'pending' && !isCourtCase(game, bill)).map(bill => {
      const name = `${bill.author}:${bill.title}`;
      seen.set(name, (seen.get(name) ?? 0) + 1);
      return [`${name}:${seen.get(name)}`, bill] as const;
    }));
  };
  const [here, there] = [decidedBills(world), decidedBills(other)];
  const otherwise = [...new Set([...here.keys(), ...there.keys()])]
    .filter(key => (here.get(key)?.status === 'enacted') !== (there.get(key)?.status === 'enacted'))
    .map(key => ({ title: (here.get(key) ?? there.get(key))!.title, enacted: here.get(key)?.status === 'enacted', round: decidedRound((here.get(key) ?? there.get(key))!) }))
    .sort((a, b) => a.round - b.round || a.title.localeCompare(b.title)).slice(0, RETRIED).map(({ title, enacted }) => ({ title, enacted }));
  return { law: lawId, fates: lawFate(world, law), remaining: [...homes, ...members, ...incomes, ...majorities], otherwise };
}

/** One condition of later majorities, at the start of the game and today: whoever changed it. */
export interface ConditionShift {
  field: 'control' | 'organisation' | 'dependence';
  id: string;
  label: string;
  from: number;
  to: number;
  unit: 'homes' | 'members' | 'share';
}

/** Groups named at most, those that changed most first. */
const GROUPS = 3;

/** How who owns, who is organised and what the country depends on have moved since the start. Only what moved. */
export function conditionShifts(world: World): ConditionShift[] {
  const v = world.variables;
  const homes = HOME_OWNERS.map((owner): ConditionShift => ({ field: 'control', id: `housing.homes.${owner}`, label: OWNER_LABELS[owner], from: v[`reference.housing.homes.${owner}`], to: v[`housing.homes.${owner}`], unit: 'homes' }));
  const groups = actorsOfKind(world, 'interest_group')
    .flatMap((group): ConditionShift[] => (group.organisation ? [{ field: 'organisation', id: `organisation.members.${group.id}`, label: group.displayName, from: group.organisation.members, to: v[`organisation.members.${group.id}`], unit: 'members' }] : []))
    .sort((a, b) => Math.abs(b.to / b.from - 1) - Math.abs(a.to / a.from - 1) || a.id.localeCompare(b.id));
  const suppliers: ConditionShift = { field: 'dependence', id: 'geo.suppliers', label: 'Kritische Rohstoffe, die nicht aus China kommen müssen', from: world.institutions[DERISKING]?.parameterDefinitions.level?.reference ?? 0, to: v['geo.suppliers'], unit: 'share' };
  const notable = { homes: 5, members: 10, share: 0.01 } as const;
  const moved = (entry: ConditionShift) => Number.isFinite(entry.from) && Number.isFinite(entry.to) && Math.abs(entry.to - entry.from) >= notable[entry.unit];
  return [...homes.filter(moved), ...groups.filter(moved).slice(0, GROUPS), ...[suppliers].filter(moved)];
}

export interface LawLeft { id: string; title: string; round: number; state: RuleFate['state']; fates: RuleFate[] }
export interface EraRemains {
  /** The player's laws, the latest first. */
  laws: LawLeft[];
  shifts: ConditionShift[];
  /** The player's bills that failed, the latest first, and whether each would pass today. */
  failed: { id: string; title: string; passes: boolean }[];
}

/** What the player's years leave behind, read from the record; what a single law changed is asked with `whatRemains`. */
export function eraRemains(world: World): EraRemains {
  const own = (world.proposals ?? []).filter(proposal => proposal.author === world.meta.player && !isCourtCase(world, proposal)).sort((a, b) => decidedRound(b) - decidedRound(a));
  const laws = own.filter(proposal => proposal.status === 'enacted').flatMap((proposal): LawLeft[] => {
    const fates = lawFate(world, proposal);
    return fates.length ? [{ id: proposal.id, title: proposal.title, round: decidedRound(proposal), state: fateOf(fates), fates }] : [];
  });
  const failed = own.filter(proposal => proposal.status === 'failed').slice(0, RETRIED).flatMap(proposal => {
    const change = whatChanged(world, proposal);
    return change ? [{ id: proposal.id, title: proposal.title, passes: !change.blocked }] : [];
  });
  return { laws, shifts: conditionShifts(world), failed };
}
