/**
 * Negotiation protocol: alternating offers between the player's delegation and
 * the partner, followed by the player party's member vote.
 *
 * The partner is an agent: it accepts an offer that reaches its current
 * aspiration (which starts above the fair value and falls in a Boulware curve
 * towards it), otherwise it counters with the package closest to the offer
 * that it can live with and that gives the player as much as possible. It
 * respects public red lines, the player's declared ministry and the member
 * vote it expects. In the quick mode the player's delegation is the same kind
 * of agent, driven by the player's mandate.
 */

import type { RoundInfo } from '@/lib/types/game-state';
import type { CoalitionAgreement } from '@/lib/types/game-state';
import type {
  AgreementAssessment, CoalitionPackage, MemberVote, NegotiationMove, NegotiationReason, NegotiationSession, NegotiationTurn,
} from '@/lib/types/negotiation';
import { MODEL } from '../world/constants';
import { logit, sigmoid } from '../world/math';
import {
  CLUSTERS, clonePackage, crossedRedLines, expectedCourse, memberVote, proportionalPackage, reasonsAgainst, search, utility,
  type Evaluator, type NegotiationContext,
} from './model';

/** Margin above the vote threshold a proposer keeps to be safe. */
const VOTE_MARGIN = 0.05;
/** Weight of staying close to the other side's last offer (a trade-off strategy, not a fresh proposal). */
const SIMILARITY_WEIGHT = 0.1;
const SHORTFALL_PENALTY = 10;
const HARD_PENALTY = 1000;

export type Side = 'partner' | 'delegation';

function evaluatorOf(ctx: NegotiationContext, side: Side): Evaluator {
  return side === 'partner' ? ctx.partnerEval : ctx.mandateEval;
}

/** Utility a side demands in a round: above its fair value at first, conceding late. */
export function aspiration(ctx: NegotiationContext, side: Side, round: number): number {
  const { rounds, concession } = ctx.scenario.params;
  const t = rounds > 1 ? Math.min(1, Math.max(0, (round - 1) / (rounds - 1))) : 1;
  const fair = side === 'partner' ? ctx.fairUtility.partner : utility(ctx, ctx.mandateEval, ctx.mandateFair);
  return fair + concession.opening * (1 - t ** (1 / concession.boulware)) - concession.closing * t;
}

function similarity(a: CoalitionPackage, b: CoalitionPackage | null, ctx: NegotiationContext): number {
  if (!b) return 0;
  let same = 0;
  for (const ministry of ctx.ministries) if (a.ministryAllocation[ministry] === b.ministryAllocation[ministry]) same++;
  for (const cluster of CLUSTERS) {
    const x = a.policyPriorities[cluster];
    const y = b.policyPriorities[cluster];
    if (x.owningParty === y.owningParty && x.level === y.level) same++;
  }
  return same / (ctx.ministries.length + CLUSTERS.length);
}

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
 * The best package for the other side that the proposer can live with:
 * it reaches the proposer's aspiration, keeps all public constraints and
 * stays close to the other side's last offer.
 */
export function proposal(ctx: NegotiationContext, side: Side, round: number, lastOffer: CoalitionPackage | null, own: CoalitionPackage | null): CoalitionPackage {
  const self = evaluatorOf(ctx, side);
  const other = side === 'partner' ? ctx.playerEval : ctx.partnerEval;
  const target = aspiration(ctx, side, round);
  const starts = [lastOffer, own, side === 'partner' ? ctx.fair : ctx.mandateFair, proportionalPackage(ctx)]
    .filter((pkg): pkg is CoalitionPackage => !!pkg);
  return search(ctx, starts, pkg => {
    const course = expectedCourse(ctx, pkg);
    return utility(ctx, other, pkg, course)
      + SIMILARITY_WEIGHT * similarity(pkg, lastOffer, ctx)
      - SHORTFALL_PENALTY * Math.max(0, target - utility(ctx, self, pkg, course))
      - HARD_PENALTY * violations(ctx, pkg, course);
  });
}

/** The partner accepts an offer that reaches its aspiration and crosses none of its red lines. */
export function partnerAccepts(ctx: NegotiationContext, offer: CoalitionPackage, round: number): boolean {
  const course = expectedCourse(ctx, offer);
  return crossedRedLines(ctx.partnerEval.redLines, course).length === 0
    && utility(ctx, ctx.partnerEval, offer, course) >= aspiration(ctx, 'partner', round) - 1e-9;
}

/** Reasons for a move: the changes against the previous package, valued by the mover. */
function moveReasons(ctx: NegotiationContext, evaluator: Evaluator, pkg: CoalitionPackage, previous: CoalitionPackage | null): NegotiationReason[] {
  const reasons: NegotiationReason[] = previous ? reasonsAgainst(ctx, evaluator, pkg, previous).sort((a, b) => b.value - a.value) : [];
  for (const line of crossedRedLines(evaluator.redLines, expectedCourse(ctx, pkg))) {
    reasons.push({ kind: 'red_line', label: line.label, value: -1 });
  }
  return reasons;
}

function turn(ctx: NegotiationContext, round: number, by: 'player' | 'partner', move: NegotiationMove, pkg: CoalitionPackage, reasons: NegotiationReason[]): NegotiationTurn {
  return { round, by: by === 'player' ? ctx.player : ctx.partner, move, package: clonePackage(pkg), reasons, vote: memberVote(ctx, pkg) };
}

/** Both sides agree: the player's party votes. A failed vote makes the partner renegotiate once. */
function conclude(ctx: NegotiationContext, session: NegotiationSession, pkg: CoalitionPackage): NegotiationSession {
  const vote = memberVote(ctx, pkg);
  if (vote.passed) return { ...session, onTable: clonePackage(pkg), status: 'agreed', vote };
  // The partner now knows the members' limit and offers the best package for itself that passes.
  const renegotiated = search(ctx, [pkg, ctx.fair], candidate => {
    const course = expectedCourse(ctx, candidate);
    return utility(ctx, ctx.partnerEval, candidate, course) - HARD_PENALTY * violations(ctx, candidate, course);
  });
  if (violations(ctx, renegotiated) > 0) return { ...session, status: 'vote_failed', vote };
  const reasons: NegotiationReason[] = [
    { kind: 'member_vote', label: `Mitgliedervotum gescheitert (${Math.round(vote.yes * 100)} % Ja)`, value: vote.yes - vote.threshold },
    ...moveReasons(ctx, ctx.playerEval, renegotiated, pkg),
  ];
  return {
    ...session,
    turns: [...session.turns, turn(ctx, session.round, 'partner', 'renegotiate', renegotiated, reasons)],
    onTable: clonePackage(renegotiated), tabledBy: ctx.partner, status: 'final_offer', vote,
  };
}

function partnerRespond(ctx: NegotiationContext, session: NegotiationSession, offer: CoalitionPackage, round: number): NegotiationSession {
  if (partnerAccepts(ctx, offer, round)) {
    const accepted = { ...session, turns: [...session.turns, turn(ctx, round, 'partner', 'accept', offer, [])] };
    return conclude(ctx, accepted, offer);
  }
  const previousOwn = [...session.turns].reverse().find(entry => entry.by === ctx.partner)?.package ?? null;
  const counter = proposal(ctx, 'partner', round, offer, previousOwn);
  const final = round >= session.maxRounds;
  const reasons = moveReasons(ctx, ctx.partnerEval, counter, offer);
  return {
    ...session,
    turns: [...session.turns, turn(ctx, round, 'partner', final ? 'final' : 'counter', counter, reasons)],
    onTable: counter, tabledBy: ctx.partner, status: final ? 'final_offer' : 'open',
  };
}

/** Opens the talks with the delegation's first offer (from the mandate) or a given one. */
export function startSession(ctx: NegotiationContext, opening?: CoalitionPackage): NegotiationSession {
  const first = opening ?? proposal(ctx, 'delegation', 1, null, null);
  const session: NegotiationSession = {
    round: 1, maxRounds: ctx.scenario.params.rounds, turns: [turn(ctx, 1, 'player', 'offer', first, moveReasons(ctx, ctx.mandateEval, first, null))],
    onTable: first, tabledBy: ctx.player, status: 'open', vote: null,
  };
  return partnerRespond(ctx, session, first, 1);
}

/** The player tables a new offer in the next round. */
export function makeOffer(ctx: NegotiationContext, session: NegotiationSession, offer: CoalitionPackage): NegotiationSession {
  if (session.status !== 'open') return session;
  const round = session.round + 1;
  const previous = session.tabledBy === ctx.partner ? session.onTable : null;
  const next: NegotiationSession = {
    ...session, round,
    turns: [...session.turns, turn(ctx, round, 'player', 'offer', offer, moveReasons(ctx, ctx.mandateEval, offer, previous))],
    onTable: clonePackage(offer), tabledBy: ctx.player,
  };
  return partnerRespond(ctx, next, offer, round);
}

/** The player accepts the partner's package on the table. */
export function acceptOffer(ctx: NegotiationContext, session: NegotiationSession): NegotiationSession {
  if (session.tabledBy !== ctx.partner || (session.status !== 'open' && session.status !== 'final_offer')) return session;
  const accepted = { ...session, turns: [...session.turns, turn(ctx, session.round, 'player', 'accept', session.onTable, [])] };
  return conclude(ctx, accepted, session.onTable);
}

/** Quick mode: the delegation negotiates on its own, guided by the mandate. */
export function runDelegation(ctx: NegotiationContext): NegotiationSession {
  let session = startSession(ctx);
  for (let guard = 0; guard < 4 * ctx.scenario.params.rounds && (session.status === 'open' || session.status === 'final_offer'); guard++) {
    if (session.status === 'final_offer') {
      session = acceptOffer(ctx, session);
      continue;
    }
    const nextRound = session.round + 1;
    if (utility(ctx, ctx.mandateEval, session.onTable) >= aspiration(ctx, 'delegation', nextRound) - 1e-9) {
      session = acceptOffer(ctx, session);
    } else {
      const ownLast = [...session.turns].reverse().find(entry => entry.by === ctx.player && entry.move === 'offer')?.package ?? null;
      session = makeOffer(ctx, session, proposal(ctx, 'delegation', nextRound, session.onTable, ownLast));
    }
  }
  return session;
}

// ------------------------------------------------------------------
// The signed agreement
// ------------------------------------------------------------------

export interface StartingMoods {
  wings: Record<string, number>;
}

/**
 * How the agreement starts the government. A deal better or worse than the
 * fair one shifts the partner's and the wings' moods; stability follows from
 * both with the weights the world's coalition mechanic uses.
 */
export function assessAgreement(ctx: NegotiationContext, pkg: CoalitionPackage, moods: StartingMoods): AgreementAssessment {
  const { sensitivity, fairPartnerSatisfaction, freshCoalitionStability } = ctx.scenario.params;
  const course = expectedCourse(ctx, pkg);
  const partnerUtility = utility(ctx, ctx.partnerEval, pkg, course);
  const playerUtility = utility(ctx, ctx.playerEval, pkg, course);
  const partnerSatisfaction = 100 * sigmoid(logit(fairPartnerSatisfaction / 100) + sensitivity * (partnerUtility - ctx.fairUtility.partner));
  const wingApproval: Record<string, number> = {};
  let memberApproval = 0;
  for (const wing of ctx.wings) {
    const before = moods.wings[wing.actor.id] ?? 50;
    const approval = 100 * sigmoid(logit(before / 100) + sensitivity * (utility(ctx, wing.evaluator, pkg, course) - ctx.fairUtility.wings[wing.actor.id]));
    wingApproval[wing.actor.id] = approval;
    memberApproval += wing.share * approval;
  }
  const stability = 100 * sigmoid(logit(freshCoalitionStability)
    + MODEL.stabilityPartnerWeight * (partnerSatisfaction - 50) / 50
    + MODEL.stabilityMembersWeight * (memberApproval - 50) / 50);
  return {
    partnerUtility, partnerFairUtility: ctx.fairUtility.partner, playerUtility, playerFairUtility: ctx.fairUtility.player,
    partnerSatisfaction, wingApproval, memberApproval, stability,
  };
}

/** The coalition agreement as the game stores it. */
export function toAgreement(ctx: NegotiationContext, session: NegotiationSession, moods: StartingMoods, signedAt: RoundInfo): CoalitionAgreement {
  const assessment = assessAgreement(ctx, session.onTable, moods);
  return {
    id: `agreement-${signedAt.year}-${signedAt.month}`,
    parties: [ctx.leading, ctx.leading === ctx.player ? ctx.partner : ctx.player],
    signedAt,
    policyPriorities: clonePackage(session.onTable).policyPriorities,
    ministryAllocation: { ...session.onTable.ministryAllocation },
    negotiationRounds: session.round,
    stabilityAtSigning: Math.round(assessment.stability),
    assessment,
    memberVote: session.vote ?? memberVote(ctx, session.onTable),
    protocol: session.turns,
  };
}
