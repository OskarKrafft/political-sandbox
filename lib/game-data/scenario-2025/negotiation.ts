import type { Ministry, Party } from '@/lib/types/enums';
import type { NegotiationPrepData, PriorityLevel } from '@/lib/types/negotiation';
import type { PersonDefinition } from '@/lib/types/world';
import { MINISTRIES } from '../ministries';

/*
 * Coalition negotiation after the February 2025 election.
 *
 * Authored estimates unless a source is given. The bargaining model itself
 * lives in lib/game-engine/negotiation; this file only holds the vocabulary of
 * the scenario: portfolios, seats and how strongly an agreement binds.
 */

export interface OfficeDefinition {
  ministry: Ministry;
  /** Relative value of holding the portfolio (posts, budget, visibility). */
  weight: number;
  description: string;
}

/**
 * Negotiable portfolios with their office value (the ministries' power rating).
 * The Chancellery goes to the chancellor's party and is not traded.
 */
export const OFFICES: OfficeDefinition[] = MINISTRIES
  .filter(ministry => ministry.id !== 'Kanzleramt')
  .map(ministry => ({ ministry: ministry.id, weight: ministry.powerRating, description: ministry.description }));

export interface NegotiationParameters {
  /** Bundestag seats; the bargaining weights follow the seat shares within the coalition. */
  seats: Partial<Record<Party, number>>;
  rounds: number;
  /** Share of the way from the inherited course to the leading party's position, by priority level. */
  priorityShift: Record<PriorityLevel, number>;
  /** Additional share a minister moves the issues of the own portfolio towards the party's position. */
  ministerialDiscretion: number;
  /** Weight of offices against policy in a party's utility (office- vs. policy-seeking). */
  officeSeeking: Partial<Record<Party, number>>;
  /** Exponent of the office share in the utility (below 1: diminishing returns). */
  officeConcavity: number;
  /** Boulware concession: the partner opens above the fair value and concedes late. */
  concession: { opening: number; closing: number; boulware: number };
  /** How strongly a better or worse deal than the fair one moves moods (logit per utility point). */
  sensitivity: number;
  memberVote: { party: Party; threshold: number; baseline: number; source: string };
  /** Partner satisfaction for a fair deal, before the first month. */
  fairPartnerSatisfaction: number;
  /** Stability of a fresh coalition with a satisfied partner and neutral members (calibrated to the alpha's start). */
  freshCoalitionStability: number;
  /** Multipliers of the office value for the delegation's ranked ministry priorities. */
  priorityBoost: number[];
  /** Party-specific interest in portfolios (multiplier on the office value; 1 = only the portfolio's general weight). */
  officeInterest: Partial<Record<Party, Partial<Record<Ministry, number>>>>;
}

/*
 * Calibration (October 2026): office seeking, ministerial discretion and the
 * portfolio interests were grid-searched so that the 2025 talks land near the
 * real outcome. Targets: the SPD held 7 of the 16 negotiable portfolios
 * (Finanzen, Arbeit & Soziales, Verteidigung, Umwelt, Wohnen, Justiz,
 * Entwicklung; 44 % of the office value at 37 % of the coalition's seats) and
 * 84.6 % of its members approved the agreement. Result: the fair package gives
 * the SPD 7 portfolios worth 44 % of the office value, 5 of them the real ones
 * (Verkehr and Gesundheit instead of Umwelt and Entwicklung); the default quick
 * game ends with 7 SPD portfolios and 83 % approval. The portfolio interests
 * stand for what the parties revealed in 2025 (the SPD's claim to the Finance
 * Ministry, Pistorius in Defence; the CDU's return to the Foreign Office and
 * Economy, the CSU's Interior, Agriculture and Research). Because the scenario
 * is calibrated to this outcome, reproducing it is not evidence for the model.
 */
export const NEGOTIATION_2025: NegotiationParameters = {
  // Bundeswahlleiterin, final result of 23 February 2025.
  seats: { CDU: 208, SPD: 120 },
  rounds: 5,
  priorityShift: { high: 0.45, medium: 0.25, low: 0.1 },
  ministerialDiscretion: 0.1,
  officeSeeking: { CDU: 0.4, SPD: 0.5 },
  officeConcavity: 0.5,
  concession: { opening: 0.12, closing: 0, boulware: 0.5 },
  sensitivity: 6,
  // SPD member vote on the 2025 coalition agreement: 84.6 % yes (SPD, 30 April 2025).
  memberVote: { party: 'SPD', threshold: 0.5, baseline: 0.846, source: 'SPD-Mitgliedervotum 2025: 84,6 % Zustimmung' },
  fairPartnerSatisfaction: 55,
  freshCoalitionStability: 0.55,
  priorityBoost: [3, 2.5, 2, 1.7, 1.4],
  officeInterest: {
    SPD: { Finanzen: 3, Verteidigung: 2 },
    CDU: { Wirtschaft: 2, Auswärtiges: 2, Inneres: 2, Landwirtschaft: 1.5, Forschung: 1.5 },
  },
};

/**
 * The preparation screen's starting mandate (also used by tests and simulations):
 * five of the portfolios the SPD held after the 2025 talks, Finance first.
 */
export const DEFAULT_MANDATE: NegotiationPrepData = {
  ministryPriority: ['Finanzen', 'Arbeit & Soziales', 'Verteidigung', 'Wohnen', 'Umwelt'],
  clusterPositions: {
    wirtschaft_arbeit_finanzen: { ambition: 70, guideline: '' },
    klima_umwelt_infrastruktur: { ambition: 70, guideline: '' },
    staat_gesellschaft_recht: { ambition: 70, guideline: '' },
    bildung_zukunft_innovation: { ambition: 70, guideline: '' },
    aussen_europa_verteidigung: { ambition: 70, guideline: '' },
  },
  leadNegotiators: {
    wirtschaft_arbeit_finanzen: 'spd-klingbeil',
    klima_umwelt_infrastruktur: 'spd-miersch',
    staat_gesellschaft_recht: 'spd-wiese',
    bildung_zukunft_innovation: 'spd-esken',
    aussen_europa_verteidigung: 'spd-pistorius',
  },
  generalStrategy: '',
  stance: 50,
};

/**
 * How the player's party approves a coalition agreement (Level 5): the share
 * of a fair deal's approval and the threshold. The SPD's member vote is the
 * calibrated case; the Union's small party conference is an estimate from
 * its approval on 28 April 2025 with few votes against; other parties get a
 * party conference's approval of a fair deal (estimate).
 */
const MEMBER_VOTES: Partial<Record<Party, NegotiationParameters['memberVote']>> = {
  SPD: NEGOTIATION_2025.memberVote,
  CDU: { party: 'CDU', threshold: 0.5, baseline: 0.95, source: 'Kleiner Parteitag der CDU am 28. April 2025: Zustimmung bei wenigen Gegenstimmen (Schätzung des Spiels)' },
};

/** How the player's party approves an agreement (an estimate for parties without a record). */
export function memberVoteFor(party: Party): NegotiationParameters['memberVote'] {
  return MEMBER_VOTES[party] ?? { party, threshold: 0.5, baseline: 0.85, source: 'Zustimmung eines Parteitags zu einem fairen Vertrag (Schätzung des Spiels)' };
}

/**
 * A starting mandate for the player's party: the ministries it wants most
 * (its 2025 interests, then the heavy portfolios), even ambitions, and for
 * each policy field the best negotiator among its people who knows it.
 * The SPD's is the one calibrated on the 2025 talks.
 */
export function defaultMandateFor(party: Party, people: Pick<PersonDefinition, 'id' | 'fields' | 'skills' | 'real'>[]): NegotiationPrepData {
  if (party === 'SPD') return DEFAULT_MANDATE;
  const interest = NEGOTIATION_2025.officeInterest[party] ?? {};
  const ministryPriority = [...OFFICES]
    .sort((a, b) => b.weight * (interest[b.ministry] ?? 1) - a.weight * (interest[a.ministry] ?? 1) || a.ministry.localeCompare(b.ministry))
    .slice(0, 5).map(office => office.ministry);
  const used = new Set<string>();
  const clusters = Object.keys(DEFAULT_MANDATE.clusterPositions) as (keyof NegotiationPrepData['clusterPositions'])[];
  const candidates = people.filter(person => person.real).sort((a, b) => b.skills.negotiation - a.skills.negotiation || a.id.localeCompare(b.id));
  const leadNegotiators = Object.fromEntries(clusters.map(cluster => {
    const pick = candidates.find(person => !used.has(person.id) && person.fields.includes(cluster)) ?? candidates.find(person => !used.has(person.id)) ?? candidates[0];
    if (pick) used.add(pick.id);
    return [cluster, pick?.id ?? ''];
  })) as NegotiationPrepData['leadNegotiators'];
  return { ...structuredClone(DEFAULT_MANDATE), ministryPriority, leadNegotiators };
}
