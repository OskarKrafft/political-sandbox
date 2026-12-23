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

import type { Institution, Proposal, World } from '@/lib/types/world';
import { distributionImpact, type DistributionEntry } from './world/distribution';
import { assumptionValue, fiscalImpact, monthLabel } from './world/fiscal';
import { climateImpact } from './world/emissions';
import { voteRound } from './world/legislation';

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

export interface LawEffects {
  proposal: string;
  title: string;
  /** The month the last stage decided it. */
  enactedRound: number;
  /** The first month every rule of it is fully in effect. */
  fullRound: number;
  /** How far it is in effect now, 0–1: its rules' progress, the mean. */
  progress: number;
  rules: LawRule[];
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
}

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
  const ramp = institution.ramps[parameter];
  const target = institution.parameters[parameter];
  const own = ramp && Math.abs(ramp.to - target) < 1e-9 ? ramp : undefined;
  const start = own?.startRound ?? enacted;
  const lag = Math.max(0, institution.implementationLag);
  const span = own ? own.to - own.from : 0;
  const progress = !own || Math.abs(span) < 1e-9 ? 1 : Math.min(1, Math.max(0, (institution.effective[parameter] - own.from) / span));
  return { progress, fullRound: start + lag, waiting: progress < 1e-9 && start > enacted && start >= world.meta.round };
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

function problemsOf(world: World, rules: LawRule[]): LawProblem[] {
  const push: Record<string, number> = {};
  for (const rule of rules) {
    for (const effect of world.institutions[rule.institution].problemEffects) {
      if (effect.parameter !== rule.parameter) continue;
      const scale = effect.assumption ? assumptionValue(world, effect.assumption) : 1;
      push[effect.issue] = (push[effect.issue] ?? 0) + effect.perUnit * (rule.to - rule.from) * scale;
    }
  }
  return Object.entries(push).flatMap(([id, value]) => {
    const issue = world.issues[id];
    if (!issue) return [];
    const share = value / Math.max(Math.abs(issue.problemTrend), 0.001);
    return Math.abs(share) >= NOTICEABLE ? [{ issue: id, label: issue.problemLabel ?? issue.label, push: share }] : [];
  }).sort((a, b) => Math.abs(b.push) - Math.abs(a.push));
}

/** What an enacted law does at full effect, and how far it is in effect now; null for a law that changes nothing in force. */
export function lawEffects(world: World, proposal: Proposal): LawEffects | null {
  if (proposal.status !== 'enacted') return null;
  const rules = lawRules(world, proposal);
  if (!rules.length) return null;
  const before = without(world, rules);
  const targets = rules.map(rule => ({ institution: rule.institution, parameter: rule.parameter, from: rule.from, to: rule.to }));
  const fiscal = fiscalImpact(before, targets);
  const climate = climateImpact(before, targets);
  const decided = proposal.record.at(-1);
  return {
    proposal: proposal.id,
    title: proposal.title,
    enactedRound: decided ? voteRound(decided) : world.meta.round,
    fullRound: Math.max(...rules.map(rule => rule.fullRound)),
    progress: rules.reduce((sum, rule) => sum + rule.progress, 0) / rules.length,
    rules,
    households: distributionImpact(before, targets),
    federal: fiscal ? -fiscal.borrowing : null,
    laender: fiscal ? fiscal.laenderRevenue : null,
    problems: problemsOf(world, rules),
    climateMt: climate && Math.abs(climate.changeMt) >= 0.5 ? climate.changeMt : null,
  };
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
  const text = done ? `Wirkt voll seit ${full}` : percent > 0 ? `Wirkt zu ${percent} %, voll ab ${full}` : `Wirkt ab nächstem Monat, voll ab ${full}`;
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
  tone: 'gain' | 'loss';
}

const de = (value: number, digits = 0) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const billions = (value: number) => `${de(Math.abs(value), Math.abs(value) < 10 ? 1 : 0)} Mrd. €`;
const euros = (value: number) => `${value > 0 ? '+' : '−'}${de(Math.abs(Math.round(value)))} € im Monat`;

/** "deutlich weniger Druck": the push against the problem's own drift, said in words. */
export function problemWords(push: number): string {
  const size = Math.abs(push);
  return `${size >= 1 ? 'deutlich ' : size < 0.3 ? 'etwas ' : ''}${push < 0 ? 'weniger' : 'mehr'} Druck`;
}

/**
 * What the law does at full effect, one line each, the money first: the federal budget, the Länder, the household
 * group that gains most and the one that pays most (from 2 € a month), the problems it moves, the emissions.
 */
export function lawEffectLines(effects: LawEffects): LawEffectLine[] {
  const lines: LawEffectLine[] = [];
  if (effects.federal !== null && Math.abs(effects.federal) >= 0.1) {
    lines.push({ label: 'Bundeshaushalt', text: `${effects.federal < 0 ? 'kostet' : 'bringt'} ${billions(effects.federal)} im Jahr`, tone: effects.federal < 0 ? 'loss' : 'gain' });
  }
  if (effects.laender !== null && Math.abs(effects.laender) >= 0.1) {
    lines.push({ label: 'Länderhaushalte', text: `${effects.laender < 0 ? 'kostet' : 'bringt'} ${billions(effects.laender)} im Jahr`, tone: effects.laender < 0 ? 'loss' : 'gain' });
  }
  const sorted = [...effects.households].sort((a, b) => b.euros - a.euros);
  const gainer = sorted[0];
  const payer = sorted.at(-1);
  if (gainer && gainer.euros >= 2) lines.push({ label: gainer.label, text: euros(gainer.euros), tone: 'gain' });
  if (payer && payer !== gainer && payer.euros <= -2) lines.push({ label: payer.label, text: euros(payer.euros), tone: 'loss' });
  for (const problem of effects.problems.slice(0, 2)) lines.push({ label: problem.label, text: problemWords(problem.push), tone: problem.push < 0 ? 'gain' : 'loss' });
  if (effects.climateMt !== null) {
    lines.push({ label: 'Treibhausgase', text: `${effects.climateMt < 0 ? '−' : '+'}${de(Math.abs(effects.climateMt))} Mio. t im Jahr`, tone: effects.climateMt < 0 ? 'gain' : 'loss' });
  }
  return lines;
}
