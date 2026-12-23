/**
 * People, offices and assignments (vision pillar 5: politics as management;
 * data model 2.10). A party is a squad: people with abilities, ambitions and
 * loyalties hold offices, carry out the player's assignments and grow with
 * what they do. Their effects run through the same actors, procedures and
 * mechanics as everything else; no person changes a metric directly.
 */

import type { AllianceDemand } from './alliances';
import type { Party, PolicyCluster } from '../enums';
import type { ActorId, IssueId } from './core';
import type { WorldChange } from './institutions';

export type PersonId = string;

/** What a person is good at (1–20, fractional: abilities grow with practice). */
export type Skill = 'negotiation' | 'media' | 'expertise' | 'organisation';

export interface PersonEvent {
  round: number;
  text: string;
  tone: 'positive' | 'negative' | 'neutral';
}

export interface Person {
  id: PersonId;
  name: string;
  party: Party;
  /**
   * A real politician as they were at the scenario's start, or a fictional
   * talent. What real people do in the game is fiction; the game invents no
   * scandals or private matters about them (owner, October 2026).
   */
  real: boolean;
  /** Role at the scenario's start: public record for real people. */
  background: string;
  /** The wing the person stands close to, if any (for real people a game estimate). */
  wing?: ActorId;
  /** Policy fields the person knows best. */
  fields: PolicyCluster[];
  /** The game office matching what the person held at the start (e.g. `minister:Verteidigung`): they know it already. */
  startOffice?: string;
  /** Abilities, 1–20: game estimates, not judgements of real people, and adjustable. */
  skills: Record<Skill, number>;
  /** Abilities when the person entered the game: what they have developed since. */
  initialSkills?: Record<Skill, number>;
  /** How far abilities can grow (1–20). */
  potential: number;
  /** 1–20: how strongly the person wants high office. */
  ambition: number;
  /** 1–20: how far the person stands by the leadership when passed over. */
  loyalty: number;
  /** 0–100: public standing. */
  popularity: number;
  /** Public standing at the start: it drifts back without new appearances. */
  basePopularity: number;
  /** 0–100: how satisfied the person is with their role and how they are treated. */
  satisfaction: number;
  /** Months in a federal office during the game. */
  monthsInOffice: number;
  /** Round the person last criticised the leadership in public, if ever. */
  lastCriticism?: number;
  history: PersonEvent[];
  /**
   * Persons as actors (G29; owner, October 2026): where the person stands on
   * issues, as offsets from the ideal of their wing (or, without a wing, their
   * party) on the issue's 0–1 scale. For real people a game estimate from
   * their public profile ("Flügel + Schätzung"), labelled and adjustable; for
   * talents who come up during play the Game Master decides (adjustable).
   */
  convictions?: Partial<Record<IssueId, number>>;
  /** A public role outside the player's offices (party chair, group leader, minister-president): record at the start. */
  role?: string;
  /** Chairs their party: a challenge for the leadership is directed at them (for the player's party: at the player). */
  leads?: boolean;
  /** Holds a seat in the Bundestag (only then can they break ranks in a vote or take a seat with them). */
  seat?: boolean;
  /** Members of parliament who follow the person when they break ranks (game estimate). */
  followers?: number;
  /** Left a party during play. */
  left?: { round: number; from: Party };
  /** Round the person last acted on their own (statements excepted), for pacing. */
  lastAct?: number;
  /** Round of the person's last public statement on a bill. */
  lastVoice?: number;
  /**
   * People with history (owner, October 27): how the person stands to others
   * in the squad (−1 rivalry … 1 trust), grown only from what happens in play
   * — never authored, so nothing private is said about real people. Fades.
   */
  relations?: Record<PersonId, number>;
  /** Round of the last scandal (fictional talents only: the game invents none about real people). */
  lastScandal?: number;
  /** The offices the person held during the game, in order (their career; `to` absent while they hold it). */
  career?: { office: string; label: string; from: number; to?: number }[];
}

/**
 * What a person can do on their own initiative in a month (G29). The engine
 * offers only actions with a motive; a model or, without one, the rules
 * choose among them; the world computes the consequences.
 */
export type PersonAction =
  /** Speaks for or against a pending bill: weighs in the decisions of their party (or wing) and makes news. */
  | { kind: 'statement'; proposal: string; stance: 'for' | 'against' }
  /** Backs or criticises their party's leadership in public. */
  | { kind: 'leadership'; stance: 'support' | 'criticise' }
  /** Breaks ranks with their followers at a bill's next vote in the Bundestag. */
  | { kind: 'dissent'; proposal: string }
  /** Gives up their office or role. */
  | { kind: 'resign' }
  /** Challenges the party's chair (in the player's party: announced, the delegates decide a month later). */
  | { kind: 'challenge' }
  /** Leaves the party for another; a seat goes with them. */
  | { kind: 'defect'; party: Party }
  /** Leaves the party and founds a new one with their wing's programme; the followers' seats go with them (vision L5). */
  | { kind: 'found' };

export interface PersonChoice {
  person: PersonId;
  /** Null: the person does nothing this month. */
  action: PersonAction | null;
  /** Why, in the person's voice (German); shown to the player. */
  reason: string;
}

/**
 * The party chair is a squad position like the others (owner, October 14: the
 * player is the party's manager, not a person in the squad). The manager fills
 * it at the start and when it falls vacant; a chair in office is elected by
 * the party conference and can only be removed by a challenge.
 */
export type OfficeKind = 'party_chair' | 'minister' | 'group_leader' | 'general_secretary';

export interface Office {
  id: string;
  kind: OfficeKind;
  label: string;
  /** Ministers: the ministry (as in `WorldMeta.ministries`). */
  ministry?: string;
  holder: PersonId | null;
  /** Round the holder took office, or the office fell vacant (the party fills a vacant party office itself after a while). */
  since: number;
  /** Filled by a reshuffle during the game (the holder still settles in), not at the government's formation. */
  appointed?: boolean;
  /** Assignments the holder can carry out per month. */
  slots: number;
}

/** What the player asks a person in office to do this month. */
export type AssignmentTask =
  /** Talk to an actor who decides a stage of a pending bill. */
  | { kind: 'talk'; proposal: string; actor: ActorId }
  /**
   * Appear in the media on an issue: the month's prominent TV slot. With
   * `answers` it is a live interview (December 2026, press screen): each
   * answer is a message of its own on its question's issue, in the line the
   * player chose; without, the person states the party's platform.
   */
  | { kind: 'appearance'; issue: IssueId; answers?: InterviewAnswer[] }
  /**
   * A statement to the press on a story (December 2026, press screen): a
   * message on one issue in the chosen line, on the press channel. Any
   * person in office with a free assignment can give one; it does not take
   * the month's TV slot and reaches less far than prime time.
   */
  | { kind: 'statement'; issue: IssueId; line: InterviewAnswer['line'] }
  /** Work with a wing of the party, or mobilise the members. */
  | { kind: 'base'; target: ActorId | 'members' }
  /** Offer an interest group an alliance for a year: it organises, the party brings the law it wants (L10, T3). */
  | { kind: 'alliance'; group: ActorId; demand: AllianceDemand }
  /** Push the implementation of enacted rules in the ministry's fields. */
  | { kind: 'ministry' }
  /**
   * In opposition: talks with another party's parliamentary group. Courting
   * the government's junior partner gives it a way out of its coalition
   * (the coalition mechanic's `courted`); any other group remembers the
   * cooperation (December 2026, opposition as a full role).
   */
  | { kind: 'group'; party: ActorId }
  /**
   * In opposition: a parliamentary question (Kleine Anfrage) the group files
   * on an issue: the government has to answer, and the press reports its
   * course on the issue critically (a conflict story about the government).
   */
  | { kind: 'inquiry'; issue: IssueId }
  /**
   * An Aussprache (December 2026, team screen): the party's chair or general
   * secretary brings two people of the squad together — or talks it out
   * with one of them. Their relation moves towards trust by the mediator's
   * negotiation skill; tension over a bill stays (convictions do not move),
   * but it no longer turns into a rivalry so easily.
   */
  | { kind: 'reconcile'; a: PersonId; b: PersonId }
  /**
   * The leadership's answer to the pending party-conference motion
   * (December 2026): the chair speaks at the lectern ('speech'), a person
   * moves an amendment that keeps the goal without binding the leadership
   * ('amend'), or the chair or general secretary refers it to the executive
   * committee ('refer'). One answer per motion.
   */
  | { kind: 'conference'; move: ConferenceMove };

/**
 * One answer in a TV interview: the issue the question was about and the
 * line taken. 'course' states the party's platform; 'bridge' meets the
 * partner the answer reaches out to halfway (a stance between both ideals,
 * told as unity); 'sharpen' stakes out a position further from the partner
 * than the platform, to mobilise the party's own people.
 */
export interface InterviewAnswer {
  issue: IssueId;
  line: 'course' | 'bridge' | 'sharpen';
  /** Whom a 'bridge' or 'sharpen' answer is measured against (a party); defaults to the player's main partner or rival. */
  partner?: ActorId;
}

export interface Assignment {
  id: string;
  round: number;
  person: PersonId;
  office: string;
  task: AssignmentTask;
  /** What came of it, computed. */
  outcome: string;
  tone: 'positive' | 'negative' | 'neutral';
  /** Talks: the share of the bill's changes at which the actor would agree (1 = as drafted, 0 = not at all). */
  price?: number;
}

export interface PeopleState {
  /** The player's party. */
  persons: Record<PersonId, Person>;
  /** Leading figures of the other parties (G29): they act too, but hold none of the player's offices. */
  figures?: Record<PersonId, Person>;
  offices: Record<string, Office>;
  assignments: Assignment[];
  /** Names from which fictional talents who come up during the game are drawn (from the scenario). */
  talentPool?: TalentPool;
  /** A challenge for an office of the party that the delegates have yet to decide (G29). */
  contest?: Contest;
  /** A motion a wing filed for the next party conference, on one of the party's own pending bills (December 2026). */
  motion?: ConferenceMotion;
  /** The round of the last party-conference motion (filed), for the cooldown. */
  lastMotion?: number;
  /**
   * The party chair holds a second office the party's statute bars (after the
   * statute changed, or a challenger won the chair): by `deadline` one of the
   * two must go, or the second office falls vacant (owner, October 15).
   */
  incompatibility?: { person: PersonId; office: string; deadline: number };
}

/**
 * A challenge for the party chair (owner, October 14: announced, with a month
 * for the manager to act): the challenger, the holder, when it was announced
 * and in which step the party conference decides, and whom the manager backs.
 */
export interface Contest {
  office: string;
  challenger: PersonId;
  /** The office the challenger held when announcing (an office offered since may make them withdraw). */
  challengerOffice: string | null;
  holder: PersonId;
  announced: number;
  /** The round in whose step the delegates decide. */
  decides: number;
  /** The manager's public backing: a person, or null for staying neutral; absent until the manager says. */
  backing?: PersonId | null;
}

/**
 * A motion to the party conference (December 2026, concept art round 5,
 * "Parteitag"): a wing that wants one of the party's own pending bills and
 * distrusts the leadership moves to bind it — no compromise below the bill
 * as drafted. The delegates vote in the step of `decides`, wing by wing; the
 * leadership can answer before (`response`, an assignment): the chair speaks,
 * someone moves an amendment that keeps the goal and frees the way, or the
 * leadership refers it to the executive committee.
 */
export interface ConferenceMotion {
  id: string;
  wing: ActorId;
  /** A person of that wing in the squad who moves it, if there is one. */
  mover: PersonId | null;
  proposal: string;
  title: string;
  filed: number;
  /** The round in whose step the delegates decide. */
  decides: number;
  response?: { move: ConferenceMove; person: PersonId };
}

export type ConferenceMove = 'speech' | 'amend' | 'refer';

export interface TalentPool {
  first: string[];
  last: string[];
  backgrounds: string[];
}

/** A person as a scenario defines them, before the game starts. */
export type PersonDefinition = Omit<Person, 'satisfaction' | 'monthsInOffice' | 'history' | 'basePopularity' | 'lastCriticism' | 'initialSkills' | 'left' | 'lastAct' | 'lastVoice'>;

/** A talk about a bill with one of its deciders: weighs in that actor's decision until the bill is decided. */
export interface Talk {
  actor: ActorId;
  person: PersonId;
  round: number;
  /** Added to the actor's assessment of this bill. */
  value: number;
}

/** A pending bill changed after a talk: its changes scaled towards the status quo. */
export interface Amendment {
  round: number;
  /** The actor whose price it meets. */
  actor: ActorId;
  person: PersonId;
  /** Share of the original change that remains. */
  scale: number;
  before: WorldChange[];
}

/** A person's public stand on a pending bill: it weighs in the decisions of their party (or wing). */
export interface Voice {
  person: PersonId;
  /** Whose decision it moves: the person's party or, at a party conference, their wing. */
  actor: ActorId;
  stance: 'for' | 'against';
  /** Decision units (from the person's standing). */
  weight: number;
  round: number;
}

/** Members of parliament who break ranks with their group at a bill's Bundestag vote. */
export interface Dissent {
  person: PersonId;
  party: Party;
  seats: number;
  /** How they vote. */
  vote: 'yes' | 'no';
  round: number;
}
