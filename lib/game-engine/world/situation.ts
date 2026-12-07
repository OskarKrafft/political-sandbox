/**
 * Behaviour that depends on the situation (owner's design rule, October 2026:
 * "every behavioural parameter is a disposition times the situation").
 *
 * A party's fiscal discipline, the tax increase it tolerates, how firmly it
 * holds a red line, how far a
 * coalition agreement binds, how strongly voters judge by their own wallet and
 * how much a government can push through at once are not constants: a
 * disposition (from manifestos, the agreement, a contested assumption) is
 * scaled each time by what the world shows — budget pressure, crises, the
 * coming election, the coalition climate, the cost of living. Every factor is
 * returned with a label, so that the game can show why a value is what it is.
 */

import type { Actor, Proposal, RedLine, RedLineJudgement, World, WorldChange } from '@/lib/types/world';
import { model } from './settings';
import { clamp } from './math';
import type { Getter } from './model';
import { ministersFactor } from './people-core';
import { rivalryFactor } from './relations';

export interface Factor {
  label: string;
  /** Multiplier applied to the disposition. */
  value: number;
}

export interface Situational {
  /** The disposition before the situation. */
  base: number;
  value: number;
  /** Factors that visibly moved it (by half a percent or more); the value includes all of them. */
  factors: Factor[];
}

const VISIBLE = 0.005;

export function combine(base: number, factors: Factor[]): Situational {
  return {
    base,
    value: factors.reduce((value, factor) => value * factor.value, base),
    factors: factors.filter(factor => Math.abs(factor.value - 1) >= VISIBLE),
  };
}

/** Months until the scenario's election, or null if the world does not know it. */
export function monthsToElection(world: World, round = world.meta.round): number | null {
  return world.meta.electionRound === undefined ? null : Math.max(0, world.meta.electionRound - round);
}

/** 0 more than a year before the election, rising to 1 in its month. */
export function electionCloseness(world: World, round = world.meta.round): number {
  const months = monthsToElection(world, round);
  return months === null ? 0 : clamp((model(world).situation.electionWindow - months) / model(world).situation.electionWindow);
}

/** A recent exogenous crisis (a large shock in the year before, or a deep recession). */
export function recentCrisis(world: World, get: Getter, round = world.meta.round): boolean {
  const shock = world.log.some(entry => entry.kind === 'shock' && entry.round <= round && round - entry.round <= 12 && entry.magnitude >= 0.1);
  return shock || (world.fiscal ? get('macro.outputGap') <= -2.5 : false);
}

const has = (world: World, id: string) => world.variables[id] !== undefined;

/**
 * How strictly a party insists that spending is financed within the debt
 * brake: its disposition, raised by visible budget pressure and by holding
 * the finance ministry, lowered in a crisis and as the election comes closer.
 */
export function fiscalDisciplineNow(world: World, actor: Actor, get: Getter): Situational {
  const s = model(world).situation;
  const base = actor.traits.fiscalDiscipline ?? 0;
  const factors: Factor[] = [];
  if (world.issues.budget_taxes && has(world, 'problem.budget_taxes') && has(world, 'reference.problem.budget_taxes')) {
    const pressure = get('problem.budget_taxes') - get('reference.problem.budget_taxes');
    factors.push({ label: pressure >= 0 ? 'wachsender Haushaltsdruck' : 'nachlassender Haushaltsdruck', value: clamp(1 + s.budgetPressure * pressure, 0.5, 1.5) });
  }
  if (world.meta.ministries.Finanzen === actor.id) factors.push({ label: 'führt das Finanzministerium', value: s.financeMinistry });
  if (has(world, 'eu.excessiveDeficit') && get('eu.excessiveDeficit') >= 0.5) factors.push({ label: 'EU-Defizitverfahren läuft', value: s.excessiveDeficit });
  if (world.fiscal && recentCrisis(world, get)) factors.push({ label: 'Krise', value: s.crisisDiscipline });
  const closeness = electionCloseness(world);
  if (closeness > 0) factors.push({ label: 'Wahl naht', value: 1 - s.electionDiscipline * closeness });
  return combine(base, factors);
}

/** The gap under the debt brake (the stricter of this year and next), percent of GDP; 0 without one. */
export function budgetGapShare(world: World, get: Getter): number {
  if (!world.fiscal || !has(world, 'budget.plannedRoom')) return 0;
  return Math.max(0, -Math.min(get('budget.room'), get('budget.plannedRoom'))) / get('macro.gdp') * 100;
}

/**
 * The tax increase a party still tolerates in one bill (percent of GDP): its
 * disposition, widened by a gap under the debt brake and in a crisis,
 * narrowed before an election. Null for parties without such a limit.
 */
export function taxIncreaseLimitNow(world: World, actor: Actor, get: Getter): Situational | null {
  const s = model(world).situation;
  const base = actor.traits.taxIncreaseLimitPct;
  if (base === undefined) return null;
  const factors: Factor[] = [];
  const gap = budgetGapShare(world, get);
  if (gap > 0.01) factors.push({ label: 'Lücke unter der Schuldenbremse', value: 1 + s.gapTolerance * gap });
  if (world.fiscal && recentCrisis(world, get)) factors.push({ label: 'Krise', value: s.crisisTaxTolerance });
  const closeness = electionCloseness(world);
  if (closeness > 0) factors.push({ label: 'Wahl naht', value: 1 - s.electionTaxTolerance * closeness });
  return combine(base, factors);
}

/**
 * How far a bill may move the field's main issue and still count as covered
 * by the coalition agreement: the priority's band, wider in a good coalition
 * climate and after concessions, narrower after disputes and before an election.
 */
export function agreementBandNow(world: World, level: 'high' | 'medium' | 'low', climate: { goodwill: number; reciprocity: number }): Situational {
  const s = model(world).situation;
  const factors: Factor[] = [];
  const mood = clamp(1 + s.bandClimate * climate.goodwill + s.bandReciprocity * climate.reciprocity, 0.5, 1.5);
  factors.push({ label: mood >= 1 ? 'gutes Koalitionsklima' : 'angespanntes Koalitionsklima', value: mood });
  const closeness = electionCloseness(world);
  if (closeness > 0) factors.push({ label: 'Wahl naht', value: 1 - s.electionBand * closeness });
  return combine(model(world).legislation.agreementBand[level], factors);
}

/** A red line on the budget: on the budget issue, or on a rule of that issue or with revenue. */
export function fiscalRedLine(world: World, line: RedLine): boolean {
  if (line.issue) return line.issue === 'budget_taxes';
  const institution = line.institution ? world.institutions[line.institution] : undefined;
  return !!institution && (institution.issue === 'budget_taxes' || !!institution.revenues?.length);
}

/**
 * How firmly a party holds a red line now (1 = as firm as its promise):
 * softer in a crisis and, for lines on the budget, under a gap in the debt
 * brake; harder as the election comes closer. The coalition climate is not a
 * factor here: it already makes the partner more willing in general, and
 * counting it twice would let goodwill alone buy any line. `line` is null for
 * the limit on tax increases, whose threshold already widens with the gap and
 * the crisis. A crossed line rankles less if the party carried the law itself.
 */
export function redLineFirmness(world: World, line: RedLine | null, get: Getter, consented = false, judgement: RedLineJudgement | null = null): Situational {
  const s = model(world).situation;
  const factors: Factor[] = [];
  if (consented) factors.push({ label: 'selbst mitgetragen', value: s.consentedResentment });
  if (line && world.fiscal && recentCrisis(world, get)) factors.push({ label: 'Krise', value: s.crisisFirmness });
  if (line && fiscalRedLine(world, line)) {
    const gap = budgetGapShare(world, get);
    if (gap > 0.01) factors.push({ label: 'Lücke unter der Schuldenbremse', value: 1 / (1 + s.gapFirmness * gap) });
  }
  const closeness = electionCloseness(world);
  if (closeness > 0) factors.push({ label: 'Wahl naht', value: 1 + s.electionFirmness * closeness });
  // What the rules cannot see — symbolism, the bill's design, room to save face — the Game Master judges, within bounds (M3).
  if (judgement) factors.push({ label: 'Einschätzung des Game Masters', value: gmFactor(world, judgement.factor) });
  return combine(1, factors);
}

/** A Game Master factor held within the model's bounds (`gm.minFactor`–`gm.maxFactor`). */
export function gmFactor(world: World, factor: number): number {
  const bounds = model(world).gm;
  return Number.isFinite(factor) ? Math.min(bounds.maxFactor, Math.max(bounds.minFactor, factor)) : 1;
}

/** The latest judgement of one actor's line among a bill's judgements. */
export function judgementFor(judgements: RedLineJudgement[] | undefined, actor: string, line: string): RedLineJudgement | null {
  if (!judgements?.length) return null;
  for (let index = judgements.length - 1; index >= 0; index--) {
    if (judgements[index].actor === actor && judgements[index].line === line) return judgements[index];
  }
  return null;
}

/** The enacted law that last changed the rule a red line is about (lines on an issue's course have none). */
export function crossingLaw(world: World, line: RedLine): Proposal | null {
  if (!line.institution || !line.parameter) return null;
  return [...(world.proposals ?? [])].reverse().find(proposal => proposal.status === 'enacted'
    && proposal.changes.some(change => 'institution' in change && change.institution === line.institution && 'parameter' in change && change.parameter === line.parameter)) ?? null;
}

/**
 * Whether the party itself carried the law that put a rule beyond its red
 * line (it authored it or consented in the coalition committee). Lines on an
 * issue's course have no single law to attribute and count as not consented.
 */
export function consentedCrossing(world: World, party: string, line: RedLine): boolean {
  const law = crossingLaw(world, line);
  if (!law) return false;
  return law.author === party || (law.agreedBy ?? []).includes(party)
    || law.record.some(record => record.kind === 'coalition' && record.votes?.byActor[party]?.vote === 'yes');
}

/** Average net household income of the household segments, weighted by population. */
function averageIncome(world: World): number {
  let weight = 0;
  let sum = 0;
  for (const actor of Object.values(world.actors)) {
    if (actor.kind !== 'voter_segment' || !actor.household) continue;
    weight += actor.weight;
    sum += actor.weight * actor.household.netIncomeEur;
  }
  return weight ? sum / weight : 0;
}

/**
 * How strongly a segment judges the government by a change in its own income:
 * the assumption's level, stronger the tighter the segment's budget, twice as
 * strong for losses as for gains (loss aversion), stronger when the cost of
 * living is pressing and as the election comes closer.
 */
export function pocketbookWeight(world: World, segment: Actor, level: number, share: number, get: Getter): Situational {
  const s = model(world).situation;
  const factors: Factor[] = [];
  const average = averageIncome(world);
  if (segment.household && average > 0) {
    const tightness = Math.sqrt(average / segment.household.netIncomeEur);
    factors.push({ label: tightness >= 1 ? 'knappes Budget' : 'finanzielles Polster', value: tightness });
  }
  if (share < 0) factors.push({ label: 'Verluste wiegen schwerer als Gewinne', value: s.lossAversion });
  if (world.issues.money && has(world, 'reference.problem.money')) {
    const pressure = get('problem.money') - get('reference.problem.money');
    factors.push({ label: pressure >= 0 ? 'Teuerung drückt' : 'Teuerung lässt nach', value: clamp(1 + s.costOfLiving * pressure, 0.5, 2) });
  }
  const closeness = electionCloseness(world);
  if (closeness > 0) factors.push({ label: 'Wahl naht', value: 1 + s.electionPocketbook * closeness });
  return combine(level, factors);
}

/**
 * What a bill binds of the government's capacity: its procedure's weight plus
 * its size. A package that needs several procedures ("federal_law+party_statute")
 * binds the weight of each.
 */
export function billCost(world: World, procedure: string | null, course: Record<string, number>): number {
  const s = model(world).situation;
  const size = Math.max(0, ...Object.values(course).map(Math.abs));
  const weight = (id: string) => s.procedureCost[id as keyof typeof s.procedureCost] ?? s.procedureCost.federal_law;
  // The parts of a package, without the variants rules in force shape and the stages bodies add.
  const procedures = procedure ? procedure.split('@')[0].split('~')[0].split('+') : ['federal_law'];
  const cost = procedures.reduce((sum, id) => sum + weight(id), 0) + Math.min(s.sizeCostCap, s.sizeCost * size);
  // An opposition motion is the parliamentary group's paper, not a ministry's draft through a coalition (quick check 14:
  // one wedge motion bound 42 of 60 and blocked every other bill).
  return world.meta.governingParties.includes(world.meta.player) ? cost : cost * s.oppositionMotionShare;
}

export interface Capacity {
  /** What the government can carry at once (Gestaltungskraft). */
  total: Situational;
  /** Bound by bills still in their procedures. */
  bound: number;
  free: number;
  /** The player's pending bills and what each binds. */
  pending: { id: string; title: string; cost: number }[];
}

/**
 * The government's capacity to push bills (Gestaltungskraft): larger the more
 * ministries the player's party runs and the more stable the coalition, bound
 * by every bill of the player's party still in its procedure.
 */
export function agendaCapacity(world: World, impactOf: (changes: WorldChange[]) => { procedure: string | null; course: Record<string, number> }): Capacity {
  const s = model(world).situation;
  const player = world.meta.player;
  const ministries = Object.values(world.meta.ministries);
  const share = ministries.length ? ministries.filter(party => party === player).length / ministries.length : 0.5;
  const governs = world.meta.governingParties.includes(player);
  // In opposition the parliamentary group drafts the motions: no ministries, no coalition to hold together.
  const factors: Factor[] = [
    governs ? { label: `${Math.round(share * 100)} % der Ministerien`, value: s.ministryBase + s.ministryWeight * share } : { label: 'Opposition: Entwürfe aus der Fraktion', value: s.ministryBase },
  ];
  if (governs && world.meta.partner && has(world, 'coalition.stability')) {
    factors.push({ label: 'Stabilität der Koalition', value: clamp(s.stabilityBase + (1 - s.stabilityBase) * world.variables['coalition.stability'] / s.stabilityReference, 0.4, 1.2) });
  }
  // Who runs the ministries matters (pillar 5): their expertise in office, field knowledge and settling in.
  const ministers = ministersFactor(world);
  if (ministers) factors.push(ministers);
  // Rivals in office together (October 27): turf wars cost the government its reach.
  const rivalry = governs ? rivalryFactor(world) : null;
  if (rivalry) factors.push(rivalry);
  const total = combine(s.capacity, factors);
  const pending = (world.proposals ?? [])
    .filter(proposal => proposal.status === 'pending' && proposal.author === player)
    .map(proposal => {
      const impact = impactOf(proposal.changes);
      return { id: proposal.id, title: proposal.title, cost: billCost(world, proposal.procedure ?? impact.procedure, impact.course) };
    });
  const bound = pending.reduce((sum, entry) => sum + entry.cost, 0);
  return { total, bound, free: Math.max(0, total.value - bound), pending };
}

/** "wachsender Haushaltsdruck ×1,2 · Wahl naht ×0,8" */
export const formatFactors = (factors: Factor[]): string =>
  factors.map(factor => `${factor.label} ×${factor.value.toLocaleString('de-DE', { maximumFractionDigits: 2 })}`).join(' · ');
