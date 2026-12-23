/**
 * Homes as a stock (L10, T2; data model 2.9j): who owns the rented homes,
 * which are bound to an affordable rent, and the projects a programme's money
 * has started. Numbers of homes are in thousands, for Germany as a whole.
 */

import type { ActorId, InstitutionId } from './core';

/** Who owns a rented home: private persons and companies; municipalities, Länder and Bund; cooperatives and non-profits. */
export type HomeOwner = 'private' | 'public' | 'cooperative';

/**
 * A rule whose money builds homes. Its yearly amount starts projects every
 * month; a project is paid over the rule's implementation lag and is complete
 * at its end, so the lag counts once, for the money and for the homes.
 */
export interface HousingDelivery {
  /** The parameter with the yearly amount, € bn. */
  parameter: string;
  /** The parameter with the years a home stays bound to an affordable rent. */
  binding: string;
  /** Homes (thousands) € 1 bn pays for at the binding's reference and with building capacity to spare. */
  homesPerBn: number;
  /** Who owns the new homes: shares that add up to one. */
  owners: Partial<Record<HomeOwner, number>>;
  /** What a household in a bound home pays less than for a comparable one on the market, € a month. */
  rentReliefEur: number;
}

/** A rule by which homes change owner between private landlords and the public, at the same price both ways. */
export interface HousingTransfer {
  /** The parameter with the yearly amount for purchases, € bn. */
  purchase: string;
  /** The parameter with the homes sold a year (thousands). */
  sale: string;
  /** Homes (thousands) € 1 bn buys. */
  homesPerBn: number;
  /** What a household pays less in a public home than in a comparable private one, € a month. */
  rentReliefEur: number;
}

/**
 * A right to take part for those who live in the homes of certain owners: it
 * lowers what organising costs a group there. It makes nobody a member.
 */
export interface ParticipationRight {
  /** The parameter with how far the right goes: 0 none, 1 in full. */
  parameter: string;
  owners: HomeOwner[];
  /** The group that can organise them. */
  group: ActorId;
}

/** The homes one month's money started. */
export interface HousingProject {
  institution: InstitutionId;
  /** The month it was funded. */
  round: number;
  homes: number;
  /** € bn over the whole building time, and what of it is paid. */
  cost: number;
  paid: number;
  /** The month its homes are complete; people move in the month after. */
  done: number;
  /** The month its homes leave the binding. */
  boundUntil: number;
}

export interface HousingState {
  projects: HousingProject[];
  /** Per programme: the yearly amount new projects were last funded at (€ bn), and the first month at that amount. */
  funding: Record<InstitutionId, { rate: number; since: number }>;
}

/** The rented homes at the start (thousands). */
export interface HousingSetup {
  homes: Record<HomeOwner, number>;
  /** Of them bound to an affordable rent (social housing). */
  bound: number;
}
