/**
 * People, offices and assignments (vision pillar 5: politics as management;
 * data model 2.10). A party is a squad: people with abilities, ambitions and
 * loyalties hold offices, carry out the player's assignments and grow with
 * what they do. Their effects run through the same actors, procedures and
 * mechanics as everything else; no person changes a metric directly.
 */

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
}

export type OfficeKind = 'minister' | 'group_leader' | 'general_secretary';

export interface Office {
  id: string;
  kind: OfficeKind;
  label: string;
  /** Ministers: the ministry (as in `WorldMeta.ministries`). */
  ministry?: string;
  holder: PersonId | null;
  /** Round the holder took office. */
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
  /** Appear in the media on an issue. */
  | { kind: 'appearance'; issue: IssueId }
  /** Work with a wing of the party, or mobilise the members. */
  | { kind: 'base'; target: ActorId | 'members' }
  /** Push the implementation of enacted rules in the ministry's fields. */
  | { kind: 'ministry' };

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
  persons: Record<PersonId, Person>;
  offices: Record<string, Office>;
  assignments: Assignment[];
  /** Names from which fictional talents who come up during the game are drawn (from the scenario). */
  talentPool?: TalentPool;
}

export interface TalentPool {
  first: string[];
  last: string[];
  backgrounds: string[];
}

/** A person as a scenario defines them, before the game starts. */
export type PersonDefinition = Omit<Person, 'satisfaction' | 'monthsInOffice' | 'history' | 'basePopularity' | 'lastCriticism' | 'initialSkills'>;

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
