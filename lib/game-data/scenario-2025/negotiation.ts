import type { Ministry, Party } from '@/lib/types/enums';
import type { NegotiationPrepData, PriorityLevel } from '@/lib/types/negotiation';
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
}

export const NEGOTIATION_2025: NegotiationParameters = {
  // Bundeswahlleiterin, final result of 23 February 2025.
  seats: { CDU: 208, SPD: 120 },
  rounds: 5,
  priorityShift: { high: 0.45, medium: 0.25, low: 0.1 },
  ministerialDiscretion: 0.2,
  officeSeeking: { CDU: 0.4, SPD: 0.4 },
  officeConcavity: 0.5,
  concession: { opening: 0.12, closing: 0, boulware: 0.5 },
  sensitivity: 6,
  // SPD member vote on the 2025 coalition agreement: 84.6 % yes (SPD, 30 April 2025).
  memberVote: { party: 'SPD', threshold: 0.5, baseline: 0.846, source: 'SPD-Mitgliedervotum 2025: 84,6 % Zustimmung' },
  fairPartnerSatisfaction: 55,
  freshCoalitionStability: 0.55,
  priorityBoost: [3, 2.5, 2, 1.7, 1.4],
};

/** The preparation screen's starting mandate (also used by tests and simulations). */
export const DEFAULT_MANDATE: NegotiationPrepData = {
  ministryPriority: ['Arbeit & Soziales', 'Umwelt', 'Gesundheit'],
  clusterPositions: {
    wirtschaft_arbeit_finanzen: { ambition: 70, guideline: '' },
    klima_umwelt_infrastruktur: { ambition: 70, guideline: '' },
    staat_gesellschaft_recht: { ambition: 70, guideline: '' },
    bildung_zukunft_innovation: { ambition: 70, guideline: '' },
    aussen_europa_verteidigung: { ambition: 70, guideline: '' },
  },
  leadNegotiators: {
    wirtschaft_arbeit_finanzen: 'spd-klingbeil',
    klima_umwelt_infrastruktur: 'spd-esken',
    staat_gesellschaft_recht: 'spd-heil',
    bildung_zukunft_innovation: 'spd-scholz',
    aussen_europa_verteidigung: 'spd-kuhnert',
  },
  generalStrategy: '',
};
