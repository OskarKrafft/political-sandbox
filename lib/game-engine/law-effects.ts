/**
 * What an enacted law does, and from when (persona quick check, December 23, 2026: Jonas saw „Beschlossen“ and then
 * only polls and moods – „ich will sehen, was meine Entscheidungen nach ein paar Monaten wirklich verändern“; vision
 * 11.5, scenario 2: the player can tell the decision from its implementation and explain a consequence).
 *
 * A projection at today's figures: the world with the law against the same world with the law's rules back where they
 * were, each rule at full effect, through the projections the bill workshop uses before a vote (households, budget,
 * emissions) and the rules' own problem effects. The timing comes from the rules' ramps (implementation lag, delays
 * under a provisional budget included). Nothing is written.
 */

import type { Institution, Proposal, World, WorldChange } from '@/lib/types/world';
import { distributionImpact, type DistributionEntry } from './world/distribution';
import { assumptionValue, fiscalImpact, monthLabel } from './world/fiscal';
import { climateImpact } from './world/emissions';
import { voteRound } from './world/legislation';
import { joinsBySay } from './world/organisations';
import { civiliansForecast } from './world/abroad';
import { attackForecast, type AttackForecast } from './world/attack';
import { industryForecast } from './world/china-trade';
import { deNumber } from './world/math';
import { model } from './world/settings';
import { deliveredUnits, deliveryFullRound, homesPerYear, housingProgress, isDelivery, unitsAt, type HousingProgress } from './world/housing';

export interface LawRule {
  institution: string;
  parameter: string;
  from: number;
  to: number;
  /** How far the rule is in effect now, 0–1. */
  progress: number;
  /** The first month it is fully in effect. */
  fullRound: number;
  /** Not begun yet because its start was put off: new spending waits for a budget (Art. 111 GG). */
  waiting: boolean;
}

export interface LawProblem {
  issue: string;
  /** The problem as people feel it („Mietbelastung und Wohnungsmangel“). */
  label: string;
  /** What the law does to it each month at full effect, as a share of the problem's own drift (negative eases it). */
  push: number;
}

/** What a set of rule changes does once each works in full, at today's figures. */
export interface ChangeEffects {
  /** € per household and month at full effect, by household group. */
  households: DistributionEntry[];
  /** The federal budget at full effect, € bn a year: positive when the Bund gains (more revenue or less spending). */
  federal: number | null;
  /** The Länder's revenue at full effect, € bn a year. */
  laender: number | null;
  /** The problems it eases or worsens, the largest first. */
  problems: LawProblem[];
  /** Emissions in the next target year, Mt a year (negative = fewer); null when it moves them less than half a tonne. */
  climateMt: number | null;
  /** Homes a year it builds more or fewer at the amount granted (thousands; L10, T2); absent for a law that builds none. */
  homes?: number;
  /** Homes a year that become public, or private (negative), without one being built (thousands; L10, T2). */
  transferred?: number;
  /** A say where people live or work: the homes it newly covers (none for a right at work) (negative: no longer; thousands), and who can win how many more members a year with it (thousands). */
  say?: { homes: number; group: string; joins: number };
  /** Industrial jobs more or fewer than without it, and after how many months (thousands; T5.2); absent below half a thousand. */
  jobs?: { thousand: number; months: number };
  /** Civilians killed or injured in Ukraine, more or fewer a month than without it, and after how many months (T5.3); absent below five. */
  civilians?: { perMonth: number; months: number };
  /** The chance that Russia attacks in Europe within a year, and civilians killed or injured there if it does (T5.3); absent below a tenth of a point and 50 people. */
  attack?: AttackForecast;
}

export interface LawEffects extends ChangeEffects {
  proposal: string;
  title: string;
  /** The month the last stage decided it. */
  enactedRound: number;
  /** The first month every rule of it is fully in effect. */
  fullRound: number;
  /** How far it is in effect now, 0–1: its rules' progress, the mean. */
  progress: number;
  rules: LawRule[];
  /** How far the homes its money builds are: funded, under construction, finished, lived in, still affordable (L10, T2). */
  building?: HousingProgress;
  /**
   * What it does already, with each rule where it stands today (December 23, 2026: Lage said only „Wirkt zu 13 %“, and
   * a law's rules phase in at their own pace: a free ticket costs in full after two months, a tax brings in after a
   * year). Absent before the first rule moves and once every rule works in full.
   */
  now?: ChangeEffects;
}

/**
 * What a package would do once it works in full, before it is decided (vision 3, meaningful agency: the stakes and
 * trade-offs before commitment; persona quick check, December 23, 2026: the start page's first bargain doubled the
 * defence budget and made the Deutschlandticket free for half a wealth tax, about 93 bn € of new debt a year, and
 * nothing said so before „Beschlossen“).
 */
export interface ProjectedEffects extends ChangeEffects {
  /** Months from the last decision until its slowest rule works in full (the rules' implementation lag). */
  lag: number;
}

interface RuleChange { institution: string; parameter: string; from: number; to: number }

/** The annual budget is the government's routine, not a law to watch take effect. */
const ROUTINE = new Set(['budget_law']);
/** A problem push below this share of the problem's own drift is too small to mention. */
const NOTICEABLE = 0.1;

/** The rules a law set, as they stand: those a later law changed again are no longer its own. */
function lawRules(world: World, proposal: Proposal): LawRule[] {
  const rules: LawRule[] = [];
  for (const institution of Object.values(world.institutions)) {
    if (ROUTINE.has(institution.id)) continue;
    const parameters = new Set(institution.history.filter(entry => entry.sourceLogId === proposal.sourceLogId).map(entry => entry.parameter));
    for (const parameter of parameters) {
      const own = institution.history.filter(entry => entry.parameter === parameter && entry.sourceLogId === proposal.sourceLogId);
      const last = institution.history.findLast(entry => entry.parameter === parameter);
      if (!last || last.sourceLogId !== proposal.sourceLogId) continue;
      const from = own[0].from;
      const to = institution.parameters[parameter];
      if (Math.abs(to - from) < 1e-9) continue;
      rules.push({ institution: institution.id, parameter, from, to, ...rampOf(world, institution, parameter, last.round) });
    }
  }
  return rules;
}

function rampOf(world: World, institution: Institution, parameter: string, enacted: number): { progress: number; fullRound: number; waiting: boolean } {
  if (isDelivery(world, institution, parameter)) return buildingOf(world, institution, enacted);
  const ramp = institution.ramps[parameter];
  const target = institution.parameters[parameter];
  const own = ramp && Math.abs(ramp.to - target) < 1e-9 ? ramp : undefined;
  const start = own?.startRound ?? enacted;
  const lag = Math.max(0, institution.implementationLag);
  const span = own ? own.to - own.from : 0;
  const progress = !own || Math.abs(span) < 1e-9 ? 1 : Math.min(1, Math.max(0, (institution.effective[parameter] - own.from) / span));
  return { progress, fullRound: start + lag, waiting: progress < 1e-9 && start > enacted && start >= world.meta.round };
}

/**
 * Money that builds homes works when they are finished: the homes finished this month against those the enacted amount
 * builds, from what was built before the law. New projects wait while no budget is in force.
 */
function buildingOf(world: World, institution: Institution, enacted: number): { progress: number; fullRound: number; waiting: boolean } {
  const { parameter } = institution.delivery!;
  const fullRound = deliveryFullRound(world, institution);
  const from = unitsAt(world, institution, institution.history.findLast(entry => entry.parameter === parameter)?.from ?? 0);
  const span = unitsAt(world, institution, institution.parameters[parameter]) - from;
  const done = Math.abs(span) < 1e-9 || world.meta.round >= fullRound;
  const rate = world.housing!.funding[institution.id]?.rate ?? 0;
  return {
    progress: done ? 1 : Math.min(1, Math.max(0, (deliveredUnits(world, institution) - from) / span)),
    fullRound, waiting: world.meta.round > enacted && institution.parameters[parameter] > rate + 1e-9,
  };
}

/** The world as it would be without the law's rules: each back where the law found it, in force as it was. */
function without(world: World, rules: LawRule[]): World {
  const institutions = { ...world.institutions };
  for (const rule of rules) {
    const institution = institutions[rule.institution];
    institutions[rule.institution] = {
      ...institution,
      parameters: { ...institution.parameters, [rule.parameter]: rule.from },
      effective: { ...institution.effective, [rule.parameter]: rule.from },
    };
  }
  return { ...world, institutions };
}

/** A rule's value in the units its problem effects count: what the money really builds, where it builds homes. */
const units = (world: World, rule: RuleChange, value: number): number => {
  const institution = world.institutions[rule.institution];
  return isDelivery(world, institution, rule.parameter) ? unitsAt(world, institution, value) : value;
};

function problemsOf(world: World, rules: RuleChange[], noticeable = NOTICEABLE): LawProblem[] {
  const push: Record<string, number> = {};
  for (const rule of rules) {
    for (const effect of world.institutions[rule.institution].problemEffects) {
      if (effect.parameter !== rule.parameter) continue;
      const scale = effect.assumption ? assumptionValue(world, effect.assumption) : 1;
      push[effect.issue] = (push[effect.issue] ?? 0) + effect.perUnit * (units(world, rule, rule.to) - units(world, rule, rule.from)) * scale;
    }
  }
  return Object.entries(push).flatMap(([id, value]) => {
    const issue = world.issues[id];
    if (!issue) return [];
    const share = value / Math.max(Math.abs(issue.problemTrend), 0.001);
    return Math.abs(share) >= noticeable ? [{ issue: id, label: issue.problemLabel ?? issue.label, push: share }] : [];
  }).sort((a, b) => Math.abs(b.push) - Math.abs(a.push));
}

/** What an enacted law does at full effect, and how far it is in effect now; null for a law that changes nothing in force. */
export function lawEffects(world: World, proposal: Proposal): LawEffects | null {
  if (proposal.status !== 'enacted') return null;
  const rules = lawRules(world, proposal);
  if (!rules.length) return null;
  const decided = proposal.record.at(-1);
  const before = without(world, rules);
  const progress = rules.reduce((sum, rule) => sum + rule.progress, 0) / rules.length;
  // Each rule where it stands today: its effective value, between where the law found it and where it set it.
  const today = rules.map(rule => ({ ...rule, to: world.institutions[rule.institution].effective[rule.parameter] ?? rule.from }));
  // Money for homes flows before the first is finished: the budget line says so while the progress still stands at zero.
  const partly = progress < 1 - 1e-9 && (progress > 1e-9 || today.some(rule => Math.abs(rule.to - rule.from) > 1e-9));
  const builder = rules.find(rule => world.institutions[rule.institution].delivery?.parameter === rule.parameter);
  const building = builder ? housingProgress(world, builder.institution) : null;
  return {
    proposal: proposal.id,
    title: proposal.title,
    enactedRound: decided ? voteRound(decided) : world.meta.round,
    fullRound: Math.max(...rules.map(rule => rule.fullRound)),
    progress,
    rules,
    ...effectsOf(before, rules),
    ...(building ? { building } : {}),
    ...(partly ? { now: { ...effectsOf(before, today, true), ...(builder ? { problems: problemsOf(before, today.map(rule => deliveredRule(world, rule)), 0) } : {}) } } : {}),
  };
}

/** A rule at what it has built by now: its problem effects follow the homes finished, not the money paid so far. */
function deliveredRule(world: World, rule: LawRule): RuleChange {
  const institution = world.institutions[rule.institution];
  if (institution.delivery?.parameter !== rule.parameter || !world.housing) return rule;
  const full = unitsAt(world, institution, institution.parameters[rule.parameter]) || 1;
  return { ...rule, to: institution.parameters[rule.parameter] * deliveredUnits(world, institution) / full };
}

/** Homes a year the changes build more or fewer (thousands), at the binding they set. */
function homesOf(before: World, rules: RuleChange[]): { homes?: number } {
  const building = new Set(rules.filter(rule => isDelivery(before, before.institutions[rule.institution], rule.parameter)).map(rule => rule.institution));
  if (!building.size) return {};
  const change = [...building].reduce((sum, institution) =>
    sum + homesPerYear(before, institution, Object.fromEntries(rules.filter(rule => rule.institution === institution).map(rule => [rule.parameter, rule.to]))) - homesPerYear(before, institution), 0);
  return Math.abs(change) < 0.05 ? {} : { homes: change };
}

/** Homes a year the changes move from private to public owners, less those they sell (thousands). */
function transferredOf(before: World, rules: RuleChange[]): { transferred?: number } {
  const change = rules.reduce((sum, rule) => {
    const transfer = before.housing && before.institutions[rule.institution].transfer;
    if (!transfer) return sum;
    return sum + (rule.parameter === transfer.purchase ? transfer.homesPerBn : rule.parameter === transfer.sale ? -1 : 0) * (rule.to - rule.from);
  }, 0);
  return Math.abs(change) < 0.05 ? {} : { transferred: change };
}

/** What a right for tenants or employees covers, and how many more members it lets their association win. */
function sayOf(before: World, rules: RuleChange[]): { say?: ChangeEffects['say'] } {
  const rule = rules.find(entry => {
    const right = before.institutions[entry.institution].participation;
    return right?.parameter === entry.parameter && (right.people || before.housing);
  });
  if (!rule) return {};
  const institution = before.institutions[rule.institution];
  const { owners, group } = institution.participation!;
  const covered = (owners ?? []).reduce((sum, owner) => sum + before.variables[`housing.homes.${owner}`], 0);
  return { say: {
    homes: ((rule.to > 1e-9 ? 1 : 0) - (rule.from > 1e-9 ? 1 : 0)) * covered,
    group: before.actors[group]?.displayName ?? group,
    joins: joinsBySay(before, institution, rule.from, rule.to, id => assumptionValue(before, id)),
  } };
}

/** What aid and deterrence do for civilians in Ukraine, by the simulation's own steps (T5.3). */
function civiliansIn(before: World, targets: { institution: string; parameter: string; to: number }[]): Pick<ChangeEffects, 'civilians'> {
  const perMonth = civiliansForecast(before, targets);
  return Math.abs(perMonth) >= 5 ? { civilians: { perMonth, months: model(before).abroad.forecastMonths } } : {};
}

/** The smallest change in the yearly risk (points) and in civilian harm (people) a law's preview names. */
const RISK_SHOWN = 0.1;
const TOLL_SHOWN = 50;

/** What preparing for a Russian attack changes: its chance, and what people suffer if it comes (T5.3). */
function attackIn(before: World, targets: { institution: string; parameter: string; to: number }[]): Pick<ChangeEffects, 'attack'> {
  const attack = attackForecast(before, targets);
  return attack && (Math.abs(attack.risk) >= RISK_SHOWN || Math.abs(attack.toll) >= TOLL_SHOWN) ? { attack } : {};
}

/** What the rules on trade with China do to industrial jobs, by the simulation's own steps (T5.2). */
function jobsIn(before: World, targets: { institution: string; parameter: string; to: number }[]): Pick<ChangeEffects, 'jobs'> {
  const thousand = industryForecast(before, targets);
  return Math.abs(thousand) >= 0.5 ? { jobs: { thousand, months: model(before).chinaTrade.forecastMonths } } : {};
}

/**
 * The projection both use: `before` is the world without the changes, each change at full effect against it, through
 * the projections the bill workshop shows before a vote (households, budget, emissions) and the rules' problem effects.
 */
function effectsOf(before: World, rules: RuleChange[], exact = false): ChangeEffects {
  const targets = rules.map(rule => ({ institution: rule.institution, parameter: rule.parameter, from: rule.from, to: rule.to }));
  const fiscal = fiscalImpact(before, targets);
  const climate = climateImpact(before, targets);
  // `exact`: every problem and any emission change, for a share of the full effect (a part of a noticeable push may be small).
  return {
    households: distributionImpact(before, targets),
    federal: fiscal ? -fiscal.borrowing : null,
    laender: fiscal ? fiscal.laenderRevenue : null,
    problems: problemsOf(before, rules, exact ? 0 : NOTICEABLE),
    climateMt: climate && (exact || Math.abs(climate.changeMt) >= 0.5) ? climate.changeMt : null,
    ...homesOf(before, rules),
    ...transferredOf(before, rules),
    ...sayOf(before, rules),
    ...jobsIn(before, targets),
    ...civiliansIn(before, targets),
    ...attackIn(before, targets),
  };
}

/**
 * What a package would do once it works in full, before it is decided: the same projection as an enacted law's,
 * against the rules as enacted today. Null when it changes no rule. Nothing is written.
 */
export function projectedEffects(world: World, changes: WorldChange[]): ProjectedEffects | null {
  const rules = new Map<string, RuleChange>();
  for (const change of changes) {
    if (change.kind !== 'set_parameter' || ROUTINE.has(change.institution)) continue;
    const from = world.institutions[change.institution]?.parameters[change.parameter];
    if (from === undefined || Math.abs(change.value - from) < 1e-9) continue;
    rules.set(`${change.institution}.${change.parameter}`, { institution: change.institution, parameter: change.parameter, from, to: change.value });
  }
  if (!rules.size) return null;
  const list = [...rules.values()];
  return { ...effectsOf(world, list), lag: Math.max(0, ...list.map(rule => world.institutions[rule.institution].implementationLag)) };
}

/**
 * The player's own laws still taking effect, the latest first (Lage, „Das läuft gerade“): enacted with the player as
 * their author and not yet fully in effect, or fully in effect only since this month.
 */
export function lawsTakingEffect(world: World, party: string = world.meta.player): LawEffects[] {
  return [...(world.proposals ?? [])].filter(proposal => proposal.status === 'enacted' && proposal.author === party)
    .sort((a, b) => (b.record.at(-1)?.round ?? 0) - (a.record.at(-1)?.round ?? 0) || b.id.localeCompare(a.id))
    .flatMap(proposal => {
      const effects = lawEffects(world, proposal);
      return effects && (effects.progress < 1 || effects.fullRound >= world.meta.round) ? [effects] : [];
    });
}

export interface LawTiming {
  /** "Wirkt zu 13 %, voll ab August 2026", "Wirkt voll seit November 2025". */
  text: string;
  /** Fully in effect only after the next Bundestag election: voters will not see it work in full before they vote. */
  afterElection: boolean;
  /** "Deutschlandticket wartet auf einen Haushalt: …", when a rule's start is put off. */
  waiting: string | null;
}

export function lawTiming(world: World, effects: LawEffects, electionRound: number): LawTiming {
  const full = monthLabel(world, effects.fullRound);
  const done = effects.progress >= 1 - 1e-9;
  const percent = Math.round(effects.progress * 100);
  // Money that builds homes: nothing works by halves until the first are finished.
  const { building } = effects;
  const first = building?.firstDone;
  const text = !done && percent === 0 && building && building.funded > 0 && first
    ? `Gebaut wird schon, die ersten Wohnungen sind im ${monthLabel(world, first)} fertig`
    : done ? `Wirkt voll seit ${full}` : percent > 0 ? `Wirkt zu ${percent} %, voll ab ${full}` : `Wirkt ab nächstem Monat, voll ab ${full}`;
  const waiting = effects.rules.filter(rule => rule.waiting).map(rule => world.institutions[rule.institution]?.label ?? rule.institution);
  return {
    text,
    afterElection: !done && effects.fullRound > electionRound,
    waiting: waiting.length ? `${waiting.join(', ')} ${waiting.length === 1 ? 'wartet' : 'warten'} auf einen Haushalt: Ohne beschlossenen Haushalt beginnen neue Ausgaben nicht (Art. 111 GG).` : null,
  };
}

// ------------------------------------------------------------------
// In words (money in euros, the problems in words: design system, *Goals in words*)
// ------------------------------------------------------------------

export interface LawEffectLine {
  label: string;
  text: string;
  /** Good or bad for whom it names; neutral for a shift of ownership or power, which is a gain or a loss depending on where one stands. */
  tone: 'gain' | 'loss' | 'neutral';
  /** What the line measures: a budget, a household group, homes, who controls them, a problem, the emissions. */
  kind: 'budget' | 'households' | 'homes' | 'control' | 'jobs' | 'civilians' | 'attack' | 'problem' | 'climate';
  /** Its size, for ranking lines of a kind (€ bn, € a month, homes, the push, Mt). */
  size: number;
  /** While the law phases in: how much of it works already, 0–1 (the same measure today against at full effect). */
  share?: number;
  /** While the law phases in: what works already, in the line's money („23 Mrd. €“, „−25 €“); problems have none. */
  now?: string;
}

const de = (value: number, digits = 0) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const billions = (value: number) => `${de(Math.abs(value), Math.abs(value) < 10 ? 1 : 0)} Mrd. €`;
const euros = (value: number) => `${value > 0 ? '+' : '−'}${de(Math.abs(Math.round(value)))} € im Monat`;
/** What a household group gets or pays already: „−14 €“, „0 €“ before its rule begins. */
const eurosNow = (value: number) => (Math.round(value) === 0 ? '0 €' : euros(value).replace(' im Monat', ''));

/** Thousands of homes (or jobs) in words, rounded to what a reader can use: „40.000“, „3.300“. */
const homeCount = (thousands: number) => { const homes = thousands * 1000; const step = homes >= 10_000 ? 1000 : 100; return de(Math.round(homes / step) * step); };
/** „13.000 fertig, 60.000 im Bau“; and how many of the finished are still affordable once bindings end. */
export function buildingWords(building: HousingProgress): string {
  return [
    building.completed > 0 ? `${homeCount(building.completed)} fertig` : '',
    building.completed - building.affordable > 0.05 ? `davon ${homeCount(building.affordable)} noch mit Mietbindung` : '',
    building.building > 0.05 ? `${homeCount(building.building)} im Bau` : '',
  ].filter(Boolean).join(', ');
}

/** "deutlich weniger Druck": the push against the problem's own drift, said in words. */
export function problemWords(push: number): string {
  const size = Math.abs(push);
  return `${size >= 1 ? 'deutlich ' : size < 0.3 ? 'etwas ' : ''}${push < 0 ? 'weniger' : 'mehr'} Druck`;
}

/**
 * What a law or a package does at full effect, one line each, the money first: the federal budget, the Länder, the
 * household group that gains most and the one that pays most (from 2 € a month), the problems it moves, the emissions.
 */
export function lawEffectLines(effects: ChangeEffects & { now?: ChangeEffects; building?: HousingProgress; progress?: number }): LawEffectLine[] {
  const lines: LawEffectLine[] = [];
  const now = effects.now;
  // How much of a line works already: today's value against the value at full effect, in the same measure.
  const partly = (full: number, today: number | undefined, words?: (value: number) => string): Pick<LawEffectLine, 'share' | 'now'> => {
    if (!now) return {};
    const value = today ?? 0;
    const share = Math.abs(full) < 1e-9 ? 1 : Math.min(1, Math.max(0, value / full));
    return { share, ...(words ? { now: words(value) } : {}) };
  };
  const budget = (label: string, value: number | null, today: number | null | undefined) => {
    if (value === null || Math.abs(value) < 0.1) return;
    lines.push({ label, text: `${value < 0 ? 'kostet' : 'bringt'} ${billions(value)} im Jahr`, tone: value < 0 ? 'loss' : 'gain', kind: 'budget', size: Math.abs(value), ...partly(value, today ?? 0, billions) });
  };
  budget('Bundeshaushalt', effects.federal, now?.federal);
  budget('Länderhaushalte', effects.laender, now?.laender);
  const sorted = [...effects.households].sort((a, b) => b.euros - a.euros);
  const gainer = sorted[0];
  const payer = sorted.at(-1);
  const group = (entry: DistributionEntry) => now?.households.find(other => other.segment === entry.segment)?.euros;
  if (gainer && gainer.euros >= 2) lines.push({ label: gainer.label, text: euros(gainer.euros), tone: 'gain', kind: 'households', size: Math.abs(gainer.euros), ...partly(gainer.euros, group(gainer), eurosNow) });
  if (payer && payer !== gainer && payer.euros <= -2) lines.push({ label: payer.label, text: euros(payer.euros), tone: 'loss', kind: 'households', size: Math.abs(payer.euros), ...partly(payer.euros, group(payer), eurosNow) });
  if (effects.homes !== undefined) {
    const { building, homes } = effects;
    lines.push({
      label: 'Neue bezahlbare Wohnungen', text: `${homeCount(Math.abs(homes))} ${homes < 0 ? 'weniger ' : ''}im Jahr`, tone: homes < 0 ? 'loss' : 'gain', kind: 'homes', size: Math.abs(homes),
      ...(building && building.funded > 0 ? { now: buildingWords(building) } : {}),
    });
  }
  if (effects.transferred !== undefined) {
    const { transferred } = effects;
    const share = partly(transferred, now ? now.transferred ?? 0 : undefined, value => homeCount(Math.abs(value)));
    lines.push({ label: 'Öffentliche Wohnungen', text: `${homeCount(Math.abs(transferred))} ${transferred > 0 ? 'mehr' : 'weniger'} im Jahr`, tone: 'neutral', kind: 'control', size: Math.abs(transferred), ...share });
  }
  if (effects.say) {
    const { homes, group, joins } = effects.say;
    if (Math.abs(homes) > 0.05) lines.push({ label: 'Wohnungen mit Mieterrat', text: `${(Math.abs(homes) / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Mio. ${homes > 0 ? 'mehr' : 'weniger'}`, tone: 'neutral', kind: 'control', size: 0 });
    const words = (value: number) => homeCount(Math.abs(value));
    if (Math.abs(joins) > 0.05) lines.push({ label: group, text: `${words(joins)} Eintritte ${joins > 0 ? 'mehr' : 'weniger'} im Jahr`, tone: 'neutral', kind: 'control', size: Math.abs(joins), ...partly(joins, now ? now.say?.joins ?? 0 : undefined, words) });
  }
  if (effects.jobs) {
    // No share of it „now“: jobs follow orders over years, long after the rule itself works.
    const { thousand, months } = effects.jobs;
    lines.push({ label: 'Stellen in der Industrie', text: `${homeCount(Math.abs(thousand))} ${thousand > 0 ? 'mehr' : 'weniger'} nach ${months === 24 ? 'zwei Jahren' : `${months} Monaten`}`, tone: thousand > 0 ? 'gain' : 'loss', kind: 'jobs', size: Math.abs(thousand) });
  }
  if (effects.civilians) {
    const { perMonth, months } = effects.civilians;
    lines.push({ label: 'Getötete und verletzte Zivilisten in der Ukraine', text: `rund ${deNumber(Math.round(Math.abs(perMonth) / 5) * 5, 0)} ${perMonth > 0 ? 'mehr' : 'weniger'} im Monat nach ${months === 12 ? 'einem Jahr' : `${months} Monaten`}`, tone: perMonth > 0 ? 'loss' : 'gain', kind: 'civilians', size: Math.abs(perMonth) });
  }
  if (effects.attack) {
    const { risk, riskBefore, toll, under } = effects.attack;
    if (Math.abs(risk) >= RISK_SHOWN) lines.push({ label: 'Risiko eines russischen Angriffs', text: `${risk > 0 ? 'steigt' : 'sinkt'} in zwei Jahren von ${deNumber(riskBefore, 1)} auf ${deNumber(riskBefore + risk, 1)} % im Jahr`, tone: risk > 0 ? 'loss' : 'gain', kind: 'attack', size: Math.abs(risk) * 1000 });
    if (Math.abs(toll) >= TOLL_SHOWN) lines.push({ label: under ? 'Krieg im Baltikum' : 'Falls Russland im Baltikum angreift', text: `rund ${deNumber(Math.round(Math.abs(toll) / 50) * 50, 0)} ${toll > 0 ? 'mehr' : 'weniger'} getötete oder verletzte Zivilisten im ${under ? 'nächsten' : 'ersten'} Jahr`, tone: toll > 0 ? 'loss' : 'gain', kind: 'attack', size: Math.abs(toll) });
  }
  for (const problem of effects.problems.slice(0, 2)) {
    // Today's push on the problem, counted even below the noticeable share (problemsOf leaves those out).
    const today = now ? pushOf(now, problem.issue) : undefined;
    lines.push({ label: problem.label, text: problemWords(problem.push), tone: problem.push < 0 ? 'gain' : 'loss', kind: 'problem', size: Math.abs(problem.push), ...partly(problem.push, today) });
  }
  if (effects.climateMt !== null) {
    lines.push({ label: 'Treibhausgase', text: `${effects.climateMt < 0 ? '−' : '+'}${de(Math.abs(effects.climateMt))} Mio. t im Jahr`, tone: effects.climateMt < 0 ? 'gain' : 'loss', kind: 'climate', size: Math.abs(effects.climateMt), ...partly(effects.climateMt, now?.climateMt ?? 0) });
  }
  return lines;
}

/** A problem's push in a set of effects, 0 where it has none. */
const pushOf = (effects: ChangeEffects, issue: string): number => effects.problems.find(problem => problem.issue === issue)?.push ?? 0;

/**
 * Three lines, one of each kind where it can: the largest budget, the household group most affected, the homes it
 * builds, who controls them, the largest problem; then the rest in order. Kept in the order of `lawEffectLines` (Lage's card, the builder, a route's option).
 */
export function weightiestLines(lines: LawEffectLine[], count = 3): LawEffectLine[] {
  const largest = (kind: LawEffectLine['kind']) => lines.filter(line => line.kind === kind).sort((a, b) => b.size - a.size)[0];
  const first = [largest('budget'), largest('households'), largest('homes'), largest('control'), largest('jobs'), largest('civilians'), largest('problem'), largest('attack')].filter((line): line is LawEffectLine => !!line).slice(0, count);
  return [...first, ...lines.filter(line => !first.includes(line))].slice(0, count).sort((a, b) => lines.indexOf(a) - lines.indexOf(b));
}

const MONTH_WORDS = ['', 'einen Monat', 'zwei Monate', 'drei Monate', 'vier Monate', 'fünf Monate', 'sechs Monate', 'sieben Monate', 'acht Monate', 'neun Monate', 'zehn Monate', 'elf Monate', 'ein Jahr'];

/** "rund ein Jahr nach dem Beschluss": how long the slowest rule takes, in words. */
export function lagWords(lag: number): string {
  if (lag <= 0) return 'gleich mit dem Beschluss';
  const span = lag < MONTH_WORDS.length ? MONTH_WORDS[lag] : lag === 18 ? 'anderthalb Jahre' : lag % 12 === 0 ? `${lag / 12} Jahre` : `${lag} Monate`;
  return `${lag === 1 ? '' : 'rund '}${span} nach dem Beschluss`;
}

export interface ProjectedTiming {
  /** "Voll wirksam rund ein Jahr nach dem Beschluss". */
  text: string;
  /** At the usual pace of its procedure, it would work in full only after the next Bundestag election. */
  afterElection: boolean;
}

/** When a package would work in full: its slowest rule's lag after a decision about `months` from now. */
export function projectedTiming(world: World, effects: ProjectedEffects, months: number, electionRound: number): ProjectedTiming {
  return {
    text: `Voll wirksam ${lagWords(effects.lag)}`,
    afterElection: world.meta.round + Math.max(0, months) + effects.lag > electionRound,
  };
}
