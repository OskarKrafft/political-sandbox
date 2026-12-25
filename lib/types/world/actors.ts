/**
 * Actors — everyone who decides (data model, Section 2.2).
 */

import type { Party } from '../enums';
import type { ActorId, IssueId } from './core';

export type ActorKind = 'party' | 'wing' | 'voter_segment' | 'media_outlet' | 'land_government' | 'court' | 'interest_group' | 'central_bank' | 'member_state'
  /** A body that decides at a stage of a procedure (M4, owner October 26): a citizens' council drawn by lot, a council the parties appoint. */
  | 'assembly'
  /** The European Commission: it alone proposes EU legislation (Art. 17 Abs. 2 EUV; owner October 26). */
  | 'eu_commission'
  /** A political group of the European Parliament, voting as a bloc with its seats. */
  | 'ep_group'
  /**
   * A government outside the EU that acts on its own motives (vision pillar 6:
   * "foreign governments"; December 14, 2026): the United States, Russia,
   * China, Ukraine. What it does each month — tariffs, offensives, sabotage,
   * export controls, pressure for burden sharing — the `geopolitics`
   * mechanic computes from the world and from what Germany's government did
   * towards it (its memory).
   */
  | 'foreign_power';

export type InteractionKind =
  | 'concession'
  | 'cooperation'
  | 'consultation'
  | 'public_conflict'
  | 'unilateral'
  | 'discipline';

/** A concrete interaction an actor remembers. Effects come from the receiver's traits. */
export interface MemoryEntry {
  id: string;
  round: number;
  from: ActorId;
  kind: InteractionKind;
  size: 1 | 2 | 3;
  issue?: IssueId;
  note: string;
  /**
   * Settled by a coalition agreement: every `formation` marks what the governing parties remember at that moment, also
   * when the same parties form again. The coalition's mood (the partners' grudges, the offers from outside) counts only
   * unsettled acts, as its course and poll count from the formation; the parties still remember the rest. Absent: counts.
   */
  settled?: boolean;
}

export interface IssuePreferences {
  /** Ideal position per issue, 0–1. */
  ideal: Record<IssueId, number>;
  /** Relative importance per issue (normalised by the mechanics). */
  salience: Record<IssueId, number>;
}

/**
 * The head of a Land government (G38): the minister-president's approval in
 * the Land decides the personal vote they bring their party at a Landtag
 * election. Standing of real people is a game estimate from the Länder polls
 * at the scenario's start, adjustable.
 */
export interface LandHead {
  /** Named where the world knows who it is; a head after a change of government is unnamed. */
  name?: string;
  party: Party;
  /** Approval of their work in the Land (percent). */
  standing: number;
  /** A person of the world (the player's squad or another party's figures): one who takes a federal office or leaves the party leaves the Land. */
  person?: string;
  /** Has announced not to run again; the successor, if declared, runs instead. */
  retiring?: boolean;
  /** Standing when the world first saw them in office, and since when (October 27: standing moves with the record). */
  baseStanding?: number;
  since?: number;
  successor?: { name: string; standing: number };
}

/**
 * A line a party will not cross: drawn on an issue's government course (most
 * lines) or on a rule's parameter (e.g. "no wealth tax at all").
 */
export interface RedLine {
  issue?: IssueId;
  institution?: string;
  parameter?: string;
  direction: 'above' | 'below';
  threshold: number;
  label: string;
}

/**
 * An interest group as an organisation (vision 7.1; L10, T1): who could join,
 * who has, what taking part costs and what the group can spend. The values
 * are the start and the terms; the stocks that move are the variables
 * `organisation.members.<id>` and `organisation.funds.<id>`.
 */
export interface Organisation {
  /** What a member is: people, households or firms. */
  unit: 'Personen' | 'Haushalte' | 'Unternehmen';
  /** Members at the start (thousands); `Actor.weight` is the group's strength at this size. */
  members: number;
  /** Who could be a member (thousands). */
  eligible: number;
  /** € a member's contributions leave per month for outreach and campaigns, after the group's services. */
  organisingEur: number;
  /** Share of that the group spends on winning members. */
  outreachShare: number;
  /** What taking part costs a member per month, dues and time (€). */
  participationCost: number;
  /** The cost at which half of those approached would join (€ per month). */
  acceptableCost: number;
  /** Outreach per new member if everyone approached were willing (€). */
  recruitmentCost: number;
  /** Share of the members who leave in a month. */
  turnover: number;
  /** What a campaign at full strength costs (Mio. €). */
  campaignCost: number;
  /** The campaign fund at the start, and the size the group refills it to (Mio. €; grows with the members). */
  fund: number;
}

export interface MemberElection {
  next: number;
  term: number;
  /** Party family → weight in the cabinet. */
  cabinet: Record<string, number>;
  /** Synthetic electoral shares, updated after each vote. */
  shares: Record<string, number>;
  last?: { round: number; before: string; seats: number; climate: number };
}

export interface Actor {
  id: ActorId;
  kind: ActorKind;
  displayName: string;
  /** Qualitative identity: motives, beliefs, style. */
  identity: string;
  /** Parent party for wings; own id for parties. */
  party?: Party;
  /** Population share (segments), member share (wings), reach (outlets). */
  weight: number;
  preferences: IssuePreferences;
  /** Segments: baseline propensity per party. */
  affinity?: Partial<Record<Party, number>>;
  /** Segments: exposure to media outlets (sums to 1). */
  mediaDiet?: Record<ActorId, number>;
  /** Behavioural parameters of this actor's decision rules. */
  traits: Record<string, number>;
  /** Response to interactions aimed at this actor. */
  reactions?: Partial<Record<InteractionKind, number>>;
  /** Wings: response to their own leadership's interactions with the coalition partner. */
  observedReactions?: Partial<Record<InteractionKind, number>>;
  redLines?: RedLine[];
  /** Länder governments: the parties in government (they decide the Land's Bundesrat votes). */
  government?: Party[];
  /** Länder governments: who heads them, and their standing at a Landtag election (G38, October 27). */
  head?: LandHead;
  /**
   * Voter segments as households (vision Section 7: distribution): net
   * household income per month at the start, and how strongly the segment is
   * exposed to each distribution channel relative to other households.
   */
  household?: { netIncomeEur: number; exposure: Record<string, number> };
  /**
   * Interest groups: which distribution channels they speak for (positive:
   * they want the channel's households to gain; negative: to pay). Their
   * party ties are their `affinity`.
   */
  interests?: Record<string, number>;
  /** Interest groups: members and means that change (L10, T1). Absent: the group campaigns with its fixed `weight`, as in older saves. */
  organisation?: Organisation;
  /**
   * Assemblies: who sits in them. `lot`: drawn from the population, the seats
   * shared among the voter segments by their weight, each member judging by
   * their segment's interests; `parties`: appointed by the parties in
   * proportion to their seats in the Bundestag.
   */
  assembly?: { members: 'lot' | 'parties'; size: number };
  /**
   * EU actors: how they stand on the national issues — as these German
   * parties do, in these shares (a member state by its governing parties'
   * European families, a group of the European Parliament by its German
   * members' family, the Commission by its majority). An estimate that maps
   * the European party families onto the German ones.
   */
  election?: MemberElection;
  analogue?: Partial<Record<Party, number>>;
  memory: MemoryEntry[];
}
