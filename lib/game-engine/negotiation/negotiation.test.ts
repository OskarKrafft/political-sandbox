// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Ministry, PolicyCluster } from '@/lib/types/enums';
import type { CoalitionPackage, NegotiationPrepData } from '@/lib/types/negotiation';
import { roundDate } from '../Campaign';
import { OFFICES } from '@/lib/game-data/scenario-2025/negotiation';
import {
  acceptOffer, agreementPackage, aspiration, assessAgreement, CLUSTERS, crossedRedLines, expectedCourse, makeOffer, memberVote,
  membersUtility, negotiationContext, officeShare, partnerAccepts, runDelegation, settleAgreement, startSession, toAgreement, utility,
} from './index';

function mandate(ministries: Ministry[], ambitions: number[] = [70, 70, 70, 70, 70], stance = 50): NegotiationPrepData {
  return {
    ministryPriority: ministries,
    clusterPositions: Object.fromEntries(CLUSTERS.map((cluster, index) => [cluster, { ambition: ambitions[index], guideline: '' }])) as NegotiationPrepData['clusterPositions'],
    leadNegotiators: {} as NegotiationPrepData['leadNegotiators'],
    generalStrategy: '',
    stance,
  };
}

const DEFAULT = mandate(['Arbeit & Soziales', 'Umwelt', 'Gesundheit']);
const MOODS = { wings: { jusos: 70, seeheimer: 60, parlamentarische_linke: 65 } };

/** One party gets every portfolio and leads every cluster strongly. */
function everythingTo(party: 'SPD' | 'CDU'): CoalitionPackage {
  const ctx = negotiationContext(null);
  return {
    ministryAllocation: { Kanzleramt: 'CDU', ...Object.fromEntries(ctx.ministries.map(ministry => [ministry, party])) },
    policyPriorities: Object.fromEntries(CLUSTERS.map(cluster => [cluster, { level: 'high', owningParty: party }])) as Record<PolicyCluster, { level: 'high'; owningParty: typeof party }>,
  };
}

describe('coalition bargaining model', () => {
  it('derives a fair package from seats and preferences, close to proportional portfolios', () => {
    const ctx = negotiationContext(null);
    expect(ctx.leading).toBe('CDU');
    expect(ctx.weights.player).toBeCloseTo(120 / 328);
    expect(ctx.fair.ministryAllocation.Kanzleramt).toBe('CDU');
    for (const ministry of ctx.ministries) expect(['SPD', 'CDU']).toContain(ctx.fair.ministryAllocation[ministry]);
    // Gamson's law holds roughly: the SPD's share of the general office value is near its seat share
    // (calibrated to 2025: 7 portfolios worth 44 % at 37 % of the seats).
    const total = OFFICES.reduce((sum, office) => sum + office.weight, 0);
    const spd = OFFICES.filter(office => ctx.fair.ministryAllocation[office.ministry] === 'SPD');
    expect(spd.reduce((sum, office) => sum + office.weight, 0) / total).toBeGreaterThan(0.35);
    expect(spd.reduce((sum, office) => sum + office.weight, 0) / total).toBeLessThan(0.5);
    expect(spd).toHaveLength(7);
    // At least five of the portfolios the SPD actually got in 2025.
    const real = ['Finanzen', 'Arbeit & Soziales', 'Verteidigung', 'Umwelt', 'Wohnen', 'Justiz', 'Entwicklung'];
    expect(spd.filter(office => real.includes(office.ministry)).length).toBeGreaterThanOrEqual(5);
    // A fair deal gets the member vote the 2025 deal got.
    expect(memberVote(ctx, ctx.fair).yes).toBeCloseTo(0.846, 3);
    expect(crossedRedLines(ctx.partnerEval.redLines, expectedCourse(ctx, ctx.fair))).toEqual([]);
  });

  it('turns a package into a course: the leading party and the minister pull towards their positions', () => {
    const ctx = negotiationContext(null);
    const spd = expectedCourse(ctx, everythingTo('SPD'));
    const cdu = expectedCourse(ctx, everythingTo('CDU'));
    expect(spd.labour).toBeGreaterThan(ctx.scenario.basePolicy.labour);
    expect(cdu.labour).toBeLessThan(ctx.scenario.basePolicy.labour);
    expect(cdu.migration).toBeLessThan(spd.migration);
    expect(utility(ctx, ctx.playerEval, everythingTo('SPD'))).toBeCloseTo(1);
    expect(utility(ctx, ctx.partnerEval, everythingTo('SPD'))).toBeCloseTo(0);
  });
});

describe('the partner as a negotiating agent', () => {
  it('opens above its fair value and concedes late (Boulware), never below the fair value', () => {
    const ctx = negotiationContext(DEFAULT);
    const curve = [1, 2, 3, 4, 5].map(round => aspiration(ctx, 'partner', round));
    for (let index = 1; index < curve.length; index++) expect(curve[index]).toBeLessThan(curve[index - 1]);
    expect(curve[0] - curve[1]).toBeLessThan(curve[3] - curve[4]);
    expect(curve[4]).toBeCloseTo(ctx.fairUtility.partner);
    expect(partnerAccepts(ctx, ctx.fair, 1)).toBe(false);
    expect(partnerAccepts(ctx, ctx.fair, 5)).toBe(true);
  });

  it('counters a greedy offer close to it, keeping the declared ministry, red lines and the member vote', () => {
    const ctx = negotiationContext(mandate(['Finanzen', 'Arbeit & Soziales', 'Umwelt']));
    const session = startSession(ctx, everythingTo('SPD'));
    const counter = session.turns.at(-1)!;
    expect(counter).toMatchObject({ by: 'CDU', move: 'counter' });
    expect(counter.package.ministryAllocation.Finanzen).toBe('SPD');
    expect(counter.vote.yes).toBeGreaterThanOrEqual(0.5);
    expect(crossedRedLines(ctx.partnerEval.redLines, expectedCourse(ctx, counter.package))).toEqual([]);
    // Every change it makes is a gain for the partner, and it says what it changed.
    expect(counter.reasons.length).toBeGreaterThan(0);
    for (const reason of counter.reasons.filter(entry => entry.kind !== 'red_line')) expect(reason.value).toBeGreaterThan(0);
  });

  it('makes its last offer final, and the player can still accept it', () => {
    const ctx = negotiationContext(DEFAULT);
    let session = startSession(ctx, everythingTo('SPD'));
    for (let round = 2; round <= ctx.scenario.params.rounds; round++) session = makeOffer(ctx, session, everythingTo('SPD'));
    expect(session.status).toBe('final_offer');
    expect(session.turns.at(-1)!.move).toBe('final');
    expect(makeOffer(ctx, session, everythingTo('SPD'))).toBe(session);
    const agreed = acceptOffer(ctx, session);
    expect(agreed.status).toBe('agreed');
    expect(agreed.vote!.passed).toBe(true);
  });

  it('renegotiates once when the members reject the deal', () => {
    const ctx = negotiationContext(DEFAULT);
    // The delegation gives everything away; the partner gladly accepts.
    const session = startSession(ctx, everythingTo('CDU'));
    expect(session.turns.some(turn => turn.by === 'CDU' && turn.move === 'accept')).toBe(true);
    expect(session.vote!.passed).toBe(false);
    expect(session.status).toBe('final_offer');
    const renegotiated = session.turns.at(-1)!;
    expect(renegotiated.move).toBe('renegotiate');
    expect(renegotiated.reasons[0].kind).toBe('member_vote');
    const agreed = acceptOffer(ctx, session);
    expect(agreed.status).toBe('agreed');
    expect(agreed.vote!.yes).toBeGreaterThanOrEqual(0.5);
  });
});

describe('the delegation in quick mode', () => {
  it('reaches a ratified agreement deterministically, within the rounds, honouring the mandate', () => {
    const ctx = negotiationContext(mandate(['Finanzen', 'Arbeit & Soziales', 'Umwelt', 'Gesundheit'], [60, 70, 70, 70, 70]));
    const first = runDelegation(ctx);
    const second = runDelegation(negotiationContext(mandate(['Finanzen', 'Arbeit & Soziales', 'Umwelt', 'Gesundheit'], [60, 70, 70, 70, 70])));
    expect(second).toEqual(first);
    expect(first.status).toBe('agreed');
    expect(first.round).toBeLessThanOrEqual(ctx.scenario.params.rounds);
    expect(first.vote!.passed).toBe(true);
    expect(first.onTable.ministryAllocation.Finanzen).toBe('SPD');
    expect(first.turns[0]).toMatchObject({ round: 1, by: 'SPD', move: 'offer' });
  });

  it('lets the mandate shape the outcome: a social mandate buys a more social course than an office mandate', () => {
    const social = negotiationContext(mandate(['Arbeit & Soziales', 'Gesundheit', 'Wohnen'], [100, 100, 50, 50, 50]));
    const offices = negotiationContext(mandate(['Finanzen', 'Inneres', 'Auswärtiges', 'Verteidigung', 'Wirtschaft']));
    const socialDeal = runDelegation(social).onTable;
    const officeDeal = runDelegation(offices).onTable;
    const socialCourse = expectedCourse(social, socialDeal);
    const officeCourse = expectedCourse(offices, officeDeal);
    expect(socialCourse.labour + socialCourse.pensions_social + socialCourse.housing)
      .toBeGreaterThan(officeCourse.labour + officeCourse.pensions_social + officeCourse.housing);
    expect(officeShare(offices.playerEval, officeDeal)).toBeGreaterThan(officeShare(social.playerEval, socialDeal));
  });

  it('lets the negotiating line trade the mandate against the members', () => {
    // An office mandate the wings care little about: the line decides who wins.
    const ministries: Ministry[] = ['Finanzen', 'Inneres', 'Auswärtiges', 'Verteidigung', 'Wirtschaft'];
    const hard = negotiationContext(mandate(ministries, undefined, 0));
    const soft = negotiationContext(mandate(ministries, undefined, 100));
    expect(hard.stance).toBe(0);
    expect(soft.stance).toBe(1);
    const hardDeal = runDelegation(hard);
    const softDeal = runDelegation(soft);
    expect(hardDeal.status).toBe('agreed');
    expect(softDeal.status).toBe('agreed');
    // Bringing the members along wins more of them; pushing the mandate wins more of the mandate.
    expect(membersUtility(soft, softDeal.onTable)).toBeGreaterThan(membersUtility(hard, hardDeal.onTable));
    expect(utility(hard, hard.mandateEval, hardDeal.onTable)).toBeGreaterThan(utility(soft, soft.mandateEval, softDeal.onTable));
    expect(softDeal.vote!.yes).toBeGreaterThan(hardDeal.vote!.yes);
  });
});

describe('how the agreement starts the government', () => {
  it('keeps moods at their level for a fair deal and shifts them with a better or worse one', () => {
    const ctx = negotiationContext(null);
    const fair = assessAgreement(ctx, ctx.fair, MOODS);
    expect(fair.partnerSatisfaction).toBeCloseTo(55);
    expect(fair.wingApproval.jusos).toBeCloseTo(70);
    expect(fair.memberApproval).toBeCloseTo(0.3 * 70 + 0.3 * 60 + 0.4 * 65);
    const generous = assessAgreement(ctx, everythingTo('CDU'), MOODS);
    expect(generous.partnerSatisfaction).toBeGreaterThan(fair.partnerSatisfaction);
    expect(generous.memberApproval).toBeLessThan(fair.memberApproval);
    const greedy = assessAgreement(ctx, everythingTo('SPD'), MOODS);
    expect(greedy.partnerSatisfaction).toBeLessThan(fair.partnerSatisfaction);
    expect(greedy.stability).toBeLessThan(fair.stability);
  });

  it('stores protocol, vote and assessment, and the store recomputes the assessment itself', () => {
    const ctx = negotiationContext(DEFAULT);
    const session = runDelegation(ctx);
    const agreement = toAgreement(ctx, session, MOODS, roundDate(1));
    expect(agreement.protocol).toEqual(session.turns);
    expect(agreement.memberVote!.passed).toBe(true);
    expect(agreement.ministryAllocation).toEqual(session.onTable.ministryAllocation);
    expect(agreementPackage(agreement)).toEqual(session.onTable);
    const tampered = { ...agreement, stabilityAtSigning: 99, assessment: { ...agreement.assessment!, partnerSatisfaction: 99 } };
    const settled = settleAgreement(tampered, MOODS);
    expect(settled.stabilityAtSigning).toBe(agreement.stabilityAtSigning);
    expect(settled.assessment!.partnerSatisfaction).toBeCloseTo(agreement.assessment!.partnerSatisfaction);
    const { protocol: _protocol, ...withoutProtocol } = tampered;
    void _protocol;
    expect(settleAgreement(withoutProtocol, MOODS)).toBe(withoutProtocol);
  });
});
