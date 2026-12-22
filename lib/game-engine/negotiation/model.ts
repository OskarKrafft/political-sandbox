/**
 * Coalition bargaining model.
 *
 * A package (portfolios plus a leading party and strength per policy cluster)
 * is translated into an expected government course per issue. Each actor
 * judges the course with the same ideal points and salience it later governs
 * with, and adds the value of the offices it holds. The fair reference is the
 * asymmetric Nash bargaining solution with seat shares as bargaining weights,
 * which reproduces Gamson's law where nothing can be traded and lets the
 * parties trade what matters little to them for what matters a lot.
 *
 * Everything here is pure and deterministic: no RNG, no clock.
 */

import type { Ministry, Party, PolicyCluster } from '@/lib/types/enums';
import type { Actor, IssueDefinition, RedLine } from '@/lib/types/world';
import type {
  ClusterPriority, CoalitionPackage, MemberVote, NegotiationPrepData, NegotiationReason, PriorityLevel,
} from '@/lib/types/negotiation';
import type { NegotiationParameters, OfficeDefinition } from '@/lib/game-data/scenario-2025/negotiation';
import { clamp, logit, normalise, sigmoid } from '../world/math';

export const CLUSTERS: PolicyCluster[] = [
  'wirtschaft_arbeit_finanzen',
  'klima_umwelt_infrastruktur',
  'staat_gesellschaft_recht',
  'bildung_zukunft_innovation',
  'aussen_europa_verteidigung',
];

const LEVELS: PriorityLevel[] = ['high', 'medium', 'low'];

/** A party (or wing, or delegation) judging packages. */
export interface Evaluator {
  id: string;
  label: string;
  /** Side the evaluator belongs to and its counterpart (for normalisation). */
  party: Party;
  other: Party;
  ideal: Record<string, number>;
  /** Normalised salience. */
  weight: Record<string, number>;
  officeSeeking: number;
  /** Office value per negotiable ministry, normalised to sum to 1. */
  officeWeight: Partial<Record<Ministry, number>>;
  redLines: RedLine[];
  bestLoss: number;
  worstLoss: number;
}

export interface NegotiationScenario {
  issues: IssueDefinition[];
  basePolicy: Record<string, number>;
  offices: OfficeDefinition[];
  params: NegotiationParameters;
  /** Party actors and the player's wings, as the world scenario defines them. */
  actors: Actor[];
  player: Party;
  partner: Party;
}

export interface NegotiationContext {
  scenario: NegotiationScenario;
  player: Party;
  partner: Party;
  /** The party holding the Chancellery (more seats). */
  leading: Party;
  ministries: Ministry[];
  ideals: Partial<Record<Party, Record<string, number>>>;
  partnerEval: Evaluator;
  /** The player's party as the public knows it (platform). */
  playerEval: Evaluator;
  /** The player's delegation: the party weighted by the mandate. */
  mandateEval: Evaluator;
  wings: { actor: Actor; evaluator: Evaluator; share: number }[];
  weights: { player: number; partner: number };
  /** Ministry the player declared non-negotiable. */
  declaredMinistry: Ministry | null;
  /** Negotiating line, 0–1: weight of the members' judgement against the mandate in the delegation's utility. */
  stance: number;
  /**
   * Fair package by the parties' public preferences, and the delegation's
   * target: the best package for its objective that still gives the partner
   * its fair value.
   */
  fair: CoalitionPackage;
  mandateFair: CoalitionPackage;
  fairUtility: { partner: number; player: number; wings: Record<string, number> };
}

// ------------------------------------------------------------------
// Packages
// ------------------------------------------------------------------

export function clonePackage(pkg: CoalitionPackage): CoalitionPackage {
  return {
    ministryAllocation: { ...pkg.ministryAllocation },
    policyPriorities: Object.fromEntries(CLUSTERS.map(cluster => [cluster, { ...pkg.policyPriorities[cluster] }])) as Record<PolicyCluster, ClusterPriority>,
  };
}

export function packageKey(pkg: CoalitionPackage): string {
  return [
    ...Object.keys(pkg.ministryAllocation).sort().map(ministry => `${ministry}=${pkg.ministryAllocation[ministry as Ministry]}`),
    ...CLUSTERS.map(cluster => `${cluster}=${pkg.policyPriorities[cluster].owningParty}:${pkg.policyPriorities[cluster].level}`),
  ].join('|');
}

export function samePackage(a: CoalitionPackage, b: CoalitionPackage): boolean {
  return packageKey(a) === packageKey(b);
}

/** The package in which one party gets every portfolio and leads every cluster strongly. */
function extremePackage(ctx: Pick<NegotiationContext, 'ministries' | 'leading'>, party: Party): CoalitionPackage {
  return {
    ministryAllocation: { Kanzleramt: ctx.leading, ...Object.fromEntries(ctx.ministries.map(ministry => [ministry, party])) },
    policyPriorities: Object.fromEntries(CLUSTERS.map(cluster => [cluster, { level: 'high', owningParty: party }])) as Record<PolicyCluster, ClusterPriority>,
  };
}

/** Portfolios split by office value in proportion to seats, clusters at medium strength by seat order. */
export function proportionalPackage(ctx: Pick<NegotiationContext, 'ministries' | 'leading' | 'player' | 'partner' | 'weights' | 'scenario'>): CoalitionPackage {
  const allocation: Partial<Record<Ministry, Party>> = { Kanzleramt: ctx.leading };
  const offices = [...ctx.scenario.offices].sort((a, b) => b.weight - a.weight);
  const total = offices.reduce((sum, office) => sum + office.weight, 0);
  let playerValue = 0;
  for (const office of offices) {
    const playerShare = playerValue / total;
    const party = playerShare + office.weight / total / 2 <= ctx.weights.player ? ctx.player : ctx.partner;
    allocation[office.ministry] = party;
    if (party === ctx.player) playerValue += office.weight;
  }
  const priorities = Object.fromEntries(CLUSTERS.map((cluster, index) => [cluster, {
    level: 'medium', owningParty: index % 2 === 0 ? ctx.leading : (ctx.leading === ctx.player ? ctx.partner : ctx.player),
  }])) as Record<PolicyCluster, ClusterPriority>;
  return { ministryAllocation: allocation, policyPriorities: priorities };
}

/** Every package that swaps one portfolio of each party: a trade that keeps the number of portfolios. */
export function swaps(ctx: NegotiationContext, pkg: CoalitionPackage): CoalitionPackage[] {
  const result: CoalitionPackage[] = [];
  const mine = ctx.ministries.filter(ministry => pkg.ministryAllocation[ministry] === ctx.player);
  const theirs = ctx.ministries.filter(ministry => pkg.ministryAllocation[ministry] !== ctx.player);
  for (const give of mine) {
    for (const take of theirs) {
      const next = clonePackage(pkg);
      next.ministryAllocation[give] = ctx.partner;
      next.ministryAllocation[take] = ctx.player;
      result.push(next);
    }
  }
  return result;
}

/** Every package that differs in exactly one portfolio or one cluster. */
export function neighbours(ctx: NegotiationContext, pkg: CoalitionPackage): CoalitionPackage[] {
  const result: CoalitionPackage[] = [];
  for (const ministry of ctx.ministries) {
    const next = clonePackage(pkg);
    next.ministryAllocation[ministry] = pkg.ministryAllocation[ministry] === ctx.player ? ctx.partner : ctx.player;
    result.push(next);
  }
  for (const cluster of CLUSTERS) {
    for (const owningParty of [ctx.player, ctx.partner]) {
      for (const level of LEVELS) {
        const current = pkg.policyPriorities[cluster];
        if (current.owningParty === owningParty && current.level === level) continue;
        const next = clonePackage(pkg);
        next.policyPriorities[cluster] = { level, owningParty };
        result.push(next);
      }
    }
  }
  return result;
}

// ------------------------------------------------------------------
// Course and utilities
// ------------------------------------------------------------------

/** Expected government course per issue under a package. */
export function expectedCourse(ctx: Pick<NegotiationContext, 'scenario' | 'ideals' | 'leading'>, pkg: CoalitionPackage): Record<string, number> {
  const { issues, basePolicy, params } = ctx.scenario;
  const course: Record<string, number> = {};
  for (const issue of issues) {
    const base = basePolicy[issue.id];
    const priority = pkg.policyPriorities[issue.cluster];
    const holder = pkg.ministryAllocation[issue.ministry as Ministry] ?? ctx.leading;
    const ownerIdeal = ctx.ideals[priority.owningParty]?.[issue.id] ?? base;
    const holderIdeal = ctx.ideals[holder]?.[issue.id] ?? base;
    course[issue.id] = clamp(base
      + params.priorityShift[priority.level] * (ownerIdeal - base)
      + params.ministerialDiscretion * (holderIdeal - base));
  }
  return course;
}

function policyLoss(evaluator: Pick<Evaluator, 'ideal' | 'weight'>, course: Record<string, number>): number {
  let loss = 0;
  for (const [issue, weight] of Object.entries(evaluator.weight)) loss += weight * (evaluator.ideal[issue] - course[issue]) ** 2;
  return loss;
}

export function officeShare(evaluator: Evaluator, pkg: CoalitionPackage): number {
  let share = 0;
  for (const [ministry, weight] of Object.entries(evaluator.officeWeight)) {
    if (pkg.ministryAllocation[ministry as Ministry] === evaluator.party) share += weight ?? 0;
  }
  return share;
}

/** Diminishing returns: the first portfolios matter most (a party needs a visible presence in cabinet). */
export function officeValue(ctx: Pick<NegotiationContext, 'scenario'>, evaluator: Evaluator, pkg: CoalitionPackage): number {
  return Math.pow(officeShare(evaluator, pkg), ctx.scenario.params.officeConcavity);
}

export function policyScore(evaluator: Evaluator, course: Record<string, number>): number {
  const span = evaluator.worstLoss - evaluator.bestLoss;
  return span > 0 ? (evaluator.worstLoss - policyLoss(evaluator, course)) / span : 0.5;
}

/** Utility on a 0–1 scale: 0 = the counterpart gets everything, 1 = the evaluator gets everything. */
export function utility(ctx: NegotiationContext, evaluator: Evaluator, pkg: CoalitionPackage, course = expectedCourse(ctx, pkg)): number {
  return (1 - evaluator.officeSeeking) * policyScore(evaluator, course) + evaluator.officeSeeking * officeValue(ctx, evaluator, pkg);
}

export function crossedRedLines(redLines: RedLine[], course: Record<string, number>): RedLine[] {
  // A package moves issue courses, not rules: lines drawn on a rule's parameter are not at stake in the talks.
  return redLines.filter(line => line.issue !== undefined && (line.direction === 'above' ? course[line.issue] > line.threshold : course[line.issue] < line.threshold));
}

/** Member vote of the player's party: each wing compares the deal with the fair one. */
export function memberVote(ctx: NegotiationContext, pkg: CoalitionPackage, course = expectedCourse(ctx, pkg)): MemberVote {
  const { baseline, threshold } = ctx.scenario.params.memberVote;
  const byWing: Record<string, number> = {};
  let yes = 0;
  for (const wing of ctx.wings) {
    const share = sigmoid(logit(baseline) + ctx.scenario.params.sensitivity * (utility(ctx, wing.evaluator, pkg, course) - ctx.fairUtility.wings[wing.actor.id]));
    byWing[wing.actor.id] = share;
    yes += wing.share * share;
  }
  return { yes, byWing, threshold, passed: yes >= threshold };
}

// ------------------------------------------------------------------
// Evaluators
// ------------------------------------------------------------------

function makeEvaluator(
  ctx: Pick<NegotiationContext, 'scenario' | 'ideals' | 'leading' | 'ministries'>,
  spec: {
    id: string; label: string; party: Party; other: Party; ideal: Record<string, number>; salience: Record<string, number>;
    officeSeeking: number; officeBoost?: Partial<Record<Ministry, number>>; redLines?: RedLine[];
    /** Policy span to normalise with (wings use their party's, so that their judgements share one currency). */
    span?: number;
  },
): Evaluator {
  const issueIds = ctx.scenario.issues.map(issue => issue.id);
  const rawOffice = Object.fromEntries(ctx.scenario.offices.map(office => [office.ministry, office.weight * (spec.officeBoost?.[office.ministry] ?? 1)]));
  const evaluator: Evaluator = {
    id: spec.id, label: spec.label, party: spec.party, other: spec.other,
    ideal: spec.ideal, weight: normalise(spec.salience, issueIds), officeSeeking: spec.officeSeeking,
    officeWeight: normalise(rawOffice, Object.keys(rawOffice)) as Partial<Record<Ministry, number>>,
    redLines: spec.redLines ?? [], bestLoss: 0, worstLoss: 1,
  };
  evaluator.worstLoss = policyLoss(evaluator, expectedCourse(ctx, extremePackage(ctx, spec.other)));
  evaluator.bestLoss = spec.span !== undefined
    ? evaluator.worstLoss - spec.span
    : policyLoss(evaluator, expectedCourse(ctx, extremePackage(ctx, spec.party)));
  return evaluator;
}

/** The delegation's utility: the party's preferences weighted by the player's mandate. */
function mandateSpec(party: Actor, mandate: NegotiationPrepData | null, issues: IssueDefinition[], boosts: number[], interest: Partial<Record<Ministry, number>>) {
  const salience = { ...party.preferences.salience };
  const officeBoost: Partial<Record<Ministry, number>> = { ...interest };
  if (mandate) {
    for (const issue of issues) {
      const ambition = mandate.clusterPositions[issue.cluster]?.ambition;
      if (ambition !== undefined) salience[issue.id] = salience[issue.id] * Math.max(0, ambition) / 70;
    }
    mandate.ministryPriority.forEach((ministry, index) => { officeBoost[ministry] = (interest[ministry] ?? 1) * (boosts[index] ?? 1); });
  }
  return { salience, officeBoost };
}

// ------------------------------------------------------------------
// Search
// ------------------------------------------------------------------

/**
 * Steepest-ascent search over single changes (and, with `trades`, portfolio
 * swaps, which cross a constraint that single changes cannot); deterministic,
 * returns a local optimum.
 */
export function climb(ctx: NegotiationContext, start: CoalitionPackage, objective: (pkg: CoalitionPackage) => number, maxSteps = 200, trades = false): CoalitionPackage {
  let current = clonePackage(start);
  let value = objective(current);
  for (let step = 0; step < maxSteps; step++) {
    let best: CoalitionPackage | null = null;
    let bestValue = value;
    const candidates = trades ? [...neighbours(ctx, current), ...swaps(ctx, current)] : neighbours(ctx, current);
    for (const candidate of candidates) {
      const candidateValue = objective(candidate);
      if (candidateValue > bestValue + 1e-12) { best = candidate; bestValue = candidateValue; }
    }
    if (!best) break;
    current = best;
    value = bestValue;
  }
  return current;
}

/** Best of several climbs from different starting packages. */
export function search(ctx: NegotiationContext, starts: CoalitionPackage[], objective: (pkg: CoalitionPackage) => number, trades = false): CoalitionPackage {
  let best: CoalitionPackage | null = null;
  let bestValue = -Infinity;
  for (const start of starts) {
    const result = climb(ctx, start, objective, 200, trades);
    const value = objective(result);
    if (value > bestValue + 1e-12) { best = result; bestValue = value; }
  }
  return best!;
}

type PackageUtility = (pkg: CoalitionPackage, course: Record<string, number>) => number;

/**
 * Asymmetric Nash bargaining solution between the partner and the player's
 * side. `constrained` keeps the public constraints of the talks (red lines,
 * the declared ministry, the member vote); `trades` adds portfolio swaps to the search.
 */
export function nashPackage(
  ctx: NegotiationContext, playerUtility: PackageUtility, starts: CoalitionPackage[],
  options: { trades?: boolean; constrained?: boolean } = {},
): CoalitionPackage {
  const { player, partner } = ctx.weights;
  return search(ctx, starts, pkg => {
    const course = expectedCourse(ctx, pkg);
    const up = playerUtility(pkg, course);
    const uq = utility(ctx, ctx.partnerEval, pkg, course);
    if (up <= 1e-6 || uq <= 1e-6) return -1e6;
    return player * Math.log(up) + partner * Math.log(uq) - (options.constrained ? 1000 * violations(ctx, pkg, course) : 0);
  }, options.trades);
}

/** The members' judgement of a package: the wings' utilities weighted by their size. */
export function membersUtility(ctx: NegotiationContext, pkg: CoalitionPackage, course = expectedCourse(ctx, pkg)): number {
  return ctx.wings.reduce((sum, wing) => sum + wing.share * utility(ctx, wing.evaluator, pkg, course), 0);
}

/**
 * What the delegation maximises: the mandate, weighed against the members'
 * judgement by the negotiating line the player chose.
 */
export function delegationUtility(ctx: NegotiationContext, pkg: CoalitionPackage, course = expectedCourse(ctx, pkg)): number {
  return (1 - ctx.stance) * utility(ctx, ctx.mandateEval, pkg, course) + ctx.stance * membersUtility(ctx, pkg, course);
}

/** Margin above the vote threshold every proposer keeps to be safe. */
export const VOTE_MARGIN = 0.05;

/** Size of the violations of public constraints: red lines, the declared ministry and the expected member vote. */
export function violations(ctx: NegotiationContext, pkg: CoalitionPackage, course = expectedCourse(ctx, pkg), vote?: MemberVote): number {
  let size = crossedRedLines(ctx.partnerEval.redLines, course).length + crossedRedLines(ctx.playerEval.redLines, course).length;
  if (ctx.declaredMinistry && pkg.ministryAllocation[ctx.declaredMinistry] !== ctx.player) size += 1;
  const { threshold } = ctx.scenario.params.memberVote;
  const yes = (vote ?? memberVote(ctx, pkg, course)).yes;
  if (yes < threshold + VOTE_MARGIN) size += 1 + (threshold + VOTE_MARGIN - yes);
  return size;
}

/**
 * The delegation's reference package: the Nash bargaining solution between
 * the partner and the delegation's objective (mandate weighed against the
 * members). The solutions for the pure mandate and the pure members' view
 * seed the mixed one, so that moving the negotiating line moves the result
 * along the trade-off rather than between local optima.
 */
function delegationTarget(ctx: NegotiationContext, starts: CoalitionPackage[]): CoalitionPackage {
  const options = { trades: true, constrained: true };
  const forMandate = nashPackage(ctx, (pkg, course) => utility(ctx, ctx.mandateEval, pkg, course), starts, options);
  const forMembers = nashPackage(ctx, (pkg, course) => membersUtility(ctx, pkg, course), [forMandate, ...starts], options);
  return nashPackage(ctx, (pkg, course) => delegationUtility(ctx, pkg, course), [forMandate, forMembers], options);
}

// ------------------------------------------------------------------
// Context
// ------------------------------------------------------------------

export interface ContextInput {
  scenario: NegotiationScenario;
  mandate: NegotiationPrepData | null;
}

export function createContext({ scenario, mandate: given }: ContextInput): NegotiationContext {
  const { player, partner, params } = scenario;
  // Only the ministries on the table count: in a coalition of three or four the further members took theirs by seats
  // beforehand, and a delegation cannot insist on one of those.
  const mandate = given ? { ...given, ministryPriority: given.ministryPriority.filter(ministry => scenario.offices.some(office => office.ministry === ministry)) } : null;
  const actor = (id: string) => {
    const found = scenario.actors.find(candidate => candidate.id === id);
    if (!found) throw new Error(`Negotiation needs actor ${id}`);
    return found;
  };
  const playerActor = actor(player);
  const partnerActor = actor(partner);
  const seatsPlayer = params.seats[player] ?? 1;
  const seatsPartner = params.seats[partner] ?? 1;
  const leading = seatsPartner > seatsPlayer ? partner : player;
  const ministries = scenario.offices.map(office => office.ministry);
  const ideals = { [player]: playerActor.preferences.ideal, [partner]: partnerActor.preferences.ideal } as Partial<Record<Party, Record<string, number>>>;
  const base = { scenario, ideals, leading, ministries };
  const officeSeeking = (party: Party) => params.officeSeeking[party] ?? 0.4;
  const interest = (party: Party) => params.officeInterest[party] ?? {};

  const partnerEval = makeEvaluator(base, {
    id: partner, label: partnerActor.displayName, party: partner, other: player,
    ideal: partnerActor.preferences.ideal, salience: partnerActor.preferences.salience, officeSeeking: officeSeeking(partner),
    officeBoost: interest(partner), redLines: partnerActor.redLines,
  });
  const playerEval = makeEvaluator(base, {
    id: player, label: playerActor.displayName, party: player, other: partner,
    ideal: playerActor.preferences.ideal, salience: playerActor.preferences.salience, officeSeeking: officeSeeking(player),
    officeBoost: interest(player), redLines: playerActor.redLines,
  });
  const mandated = mandateSpec(playerActor, mandate, scenario.issues, params.priorityBoost, interest(player));
  const mandateEval = makeEvaluator(base, {
    id: `${player}:mandate`, label: `${playerActor.displayName}-Delegation`, party: player, other: partner,
    ideal: playerActor.preferences.ideal, salience: mandated.salience, officeSeeking: officeSeeking(player), officeBoost: mandated.officeBoost, redLines: playerActor.redLines,
  });
  const wingActors = scenario.actors.filter(candidate => candidate.kind === 'wing' && candidate.party === player);
  const wingTotal = wingActors.reduce((sum, wing) => sum + wing.weight, 0) || 1;
  const wings = wingActors.map(wing => ({
    actor: wing, share: wing.weight / wingTotal,
    evaluator: makeEvaluator(base, {
      id: wing.id, label: wing.displayName, party: player, other: partner,
      ideal: wing.preferences.ideal, salience: wing.preferences.salience, officeSeeking: officeSeeking(player),
      officeBoost: interest(player), span: playerEval.worstLoss - playerEval.bestLoss,
    }),
  }));

  const ctx: NegotiationContext = {
    scenario, player, partner, leading, ministries, ideals, partnerEval, playerEval, mandateEval, wings,
    weights: { player: seatsPlayer / (seatsPlayer + seatsPartner), partner: seatsPartner / (seatsPlayer + seatsPartner) },
    declaredMinistry: mandate?.ministryPriority[0] ?? null,
    stance: clamp((mandate?.stance ?? 50) / 100),
    fair: null as unknown as CoalitionPackage, mandateFair: null as unknown as CoalitionPackage,
    fairUtility: { partner: 0, player: 0, wings: {} },
  };
  const starts = [proportionalPackage(ctx), extremePackage(ctx, player), extremePackage(ctx, partner)];
  ctx.fair = nashPackage(ctx, (pkg, course) => utility(ctx, playerEval, pkg, course), starts);
  const fairCourse = expectedCourse(ctx, ctx.fair);
  ctx.fairUtility = {
    partner: utility(ctx, partnerEval, ctx.fair, fairCourse),
    player: utility(ctx, playerEval, ctx.fair, fairCourse),
    wings: Object.fromEntries(wings.map(wing => [wing.actor.id, utility(ctx, wing.evaluator, ctx.fair, fairCourse)])),
  };
  // The partner's fair value is set by seats; within it, mandate and line decide what the SPD takes.
  ctx.mandateFair = delegationTarget(ctx, [ctx.fair, ...starts]);
  return ctx;
}

// ------------------------------------------------------------------
// Reasons
// ------------------------------------------------------------------

/** How strongly a party shapes a field, in plain words ("prägt … stark"). */
const LEVEL_LABEL: Record<PriorityLevel, string> = { high: 'stark', medium: 'deutlich', low: 'etwas' };

export function partyName(ctx: NegotiationContext, party: Party): string {
  return ctx.scenario.actors.find(actor => actor.id === party)?.displayName ?? party;
}

export function clusterLabel(ctx: NegotiationContext, cluster: PolicyCluster): string {
  const labels: Record<PolicyCluster, string> = {
    wirtschaft_arbeit_finanzen: 'Wirtschaft, Arbeit & Finanzen',
    klima_umwelt_infrastruktur: 'Klima, Umwelt & Infrastruktur',
    staat_gesellschaft_recht: 'Staat, Gesellschaft & Recht',
    bildung_zukunft_innovation: 'Bildung, Zukunft & Innovation',
    aussen_europa_verteidigung: 'Außen, Europa & Verteidigung',
  };
  void ctx;
  return labels[cluster];
}

export function describeMinistry(ctx: NegotiationContext, ministry: Ministry, party: Party): string {
  return `${ministry} an ${partyName(ctx, party)}`;
}

export function describeCluster(ctx: NegotiationContext, cluster: PolicyCluster, priority: ClusterPriority): string {
  return `${partyName(ctx, priority.owningParty)} prägt ${clusterLabel(ctx, cluster)} ${LEVEL_LABEL[priority.level]}`;
}

/**
 * Why an evaluator likes or dislikes a package compared with a reference:
 * the utility change of switching each differing element to the package's value.
 */
export function reasonsAgainst(ctx: NegotiationContext, evaluator: Evaluator, pkg: CoalitionPackage, reference: CoalitionPackage): NegotiationReason[] {
  const reasons: NegotiationReason[] = [];
  const base = utility(ctx, evaluator, reference);
  for (const ministry of ctx.ministries) {
    const holder = pkg.ministryAllocation[ministry];
    if (!holder || holder === reference.ministryAllocation[ministry]) continue;
    const changed = clonePackage(reference);
    changed.ministryAllocation[ministry] = holder;
    reasons.push({ kind: 'ministry', label: describeMinistry(ctx, ministry, holder), value: utility(ctx, evaluator, changed) - base });
  }
  for (const cluster of CLUSTERS) {
    const priority = pkg.policyPriorities[cluster];
    const current = reference.policyPriorities[cluster];
    if (priority.owningParty === current.owningParty && priority.level === current.level) continue;
    const changed = clonePackage(reference);
    changed.policyPriorities[cluster] = { ...priority };
    reasons.push({ kind: 'cluster', label: describeCluster(ctx, cluster, priority), value: utility(ctx, evaluator, changed) - base });
  }
  return reasons.sort((a, b) => a.value - b.value);
}
