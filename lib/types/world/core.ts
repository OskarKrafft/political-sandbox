/**
 * World meta-model — core kinds (data model, Sections 1–2 and 6).
 *
 * The grammar in these files is canonical. Scenarios and the Game Master add
 * instances (issues, actors, institutions, assumptions), never new kinds.
 */

import type { AssignmentTask, PeopleState, PersonChoice, PersonId } from './people';
import type { Party, PolicyCluster } from '../enums';
import type { Actor } from './actors';
import type { Institution } from './institutions';
import type { ActorAct } from './acts';
import type { Goal } from './goals';
import type { Procedure, Proposal } from './procedures';
import type { BudgetLineDefinition } from './fiscal';
import type { EmissionsSetup } from './emissions';
import type { HousingState } from './housing';
import type { Alliance } from './alliances';
import type { VotersState } from './voters';
import type { GeneratedMechanic, GmProvenance, GmReading, RedLineJudgement, RuleDraft } from './game-master';
import type { PartyChoice } from './parties';
import type { CrisisTemplate, IndustrySector, SupplierProject, WarState, AttackState } from './foreign';

export type IssueId = string;
export type ActorId = string;
export type VariableId = string;
export type InstitutionId = string;
export type AssumptionId = string;

/**
 * A policy dimension: the coordinate system in which actors hold ideal
 * positions (0 = low pole, 1 = high pole) and in which problems accumulate.
 */
export interface IssueDefinition {
  id: IssueId;
  label: string;
  lowPole: string;
  highPole: string;
  problemLabel: string;
  cluster: PolicyCluster;
  /** Ministry most associated with the issue; drives responsibility attribution. */
  ministry: string;
  /** Scenario trend: how much the problem grows per month if nothing changes. */
  problemTrend: number;
  /**
   * 'eu': the course is set by EU-level rules (e.g. monetary policy); a national
   * government cannot move it by itself, so the coalition talks leave it out.
   */
  level?: 'national' | 'eu';
  /** 'generated': opened during play by the Game Master's rule smith for an idea no issue of the world captured (M4). */
  provenance?: 'generated';
  /**
   * 'agenda': voters weigh the issue only as far as it is on the agenda (the
   * `attention.<issue>` variable), as with a generated issue. A scenario uses
   * it for a conflict line it opens after the start's calibration, so that
   * naming it changes nobody's vote (December 14: Ukraine and Russia).
   */
  attention?: 'agenda';
}

export type VariableKind = 'state' | 'derived' | 'calibration';

export interface VariableDefinition {
  id: VariableId;
  label: string;
  unit: string;
  min: number;
  max: number;
  kind: VariableKind;
  /** Mechanic that writes the variable, if derived. */
  derivedBy?: string;
  provenance: 'core' | 'scenario' | 'generated';
}

export interface AssumptionOption {
  id: string;
  label: string;
  value: number;
  rationale: string;
  sources: string[];
}

/** A contested relationship; the player chooses the option (vision pillar 4). */
export interface Assumption {
  id: AssumptionId;
  question: string;
  usedBy: string[];
  options: AssumptionOption[];
  defaultOption: string;
  current: string;
}

export type NarrativeFrame =
  | 'profile'
  | 'promise'
  | 'achievement'
  | 'conflict'
  | 'unity'
  | 'accountability'
  | 'listening'
  | 'crisis'
  | 'mobilisation';

export type MediaChannel = 'press' | 'tv' | 'social' | 'party';

/** A story in the media space. Tones are computed by the engine per outlet. */
export interface Narrative {
  id: string;
  round: number;
  title: string;
  issue: IssueId | null;
  /** 'government' or a party id. */
  subject: ActorId;
  frame: NarrativeFrame;
  stance: number | null;
  channel: MediaChannel;
  /** Current attention, 0–1; decays every month. */
  intensity: number;
  /**
   * For a story about a change (a bill's announcement, a campaign or a voice
   * on it, the ECB's warning against it): the course on `issue` it moves away
   * from, while `stance` is where it would end. An outlet with an editorial
   * line judges such a story by its direction as well as by its end point
   * (`outletAgreement`). Absent for a story about a position, and in older saves.
   */
  from?: number | null;
  /**
   * For a story whose subject stands against its stance (a party that blocked
   * a bill, or refused it): how an outlet's tone towards the subject follows
   * its agreement with the stance, `base + perAgreement × agreement`, in place
   * of the frame's rule (`outletTone`). Lets a platform's users read such a
   * story by their own view as well (`segmentReading`). Absent: the frame's
   * rule, as in older saves.
   */
  toneRule?: { base: number; perAgreement: number };
  /** Outlet id → tone towards the subject, −1 to 1. */
  tones: Record<ActorId, number>;
  sourceLogId?: string;
}

export interface Driver {
  id: string;
  /** Optional; explanations resolve labels from ids so saves stay small. */
  label?: string;
  /** Contribution to this round's change, in the metric's unit. */
  value: number;
}

export interface MetricExplanation {
  metric: string;
  label: string;
  before: number;
  after: number;
  target: number;
  drivers: Driver[];
}

export interface TraceRound {
  round: number;
  metrics: Record<string, MetricExplanation>;
}

export type LogEntry =
  | {
    id: string;
    round: number;
    kind: 'action';
    actor: ActorId;
    sourceId: string;
    title: string;
    acts: ActorAct[];
    facts: string[];
  }
  | {
    id: string;
    round: number;
    kind: 'shock';
    issue: IssueId;
    title: string;
    description: string;
    magnitude: number;
    /** A foreign crisis (December 14): its template id, and the foreign power whose act it is. */
    crisis?: string;
    power?: ActorId;
  }
  | {
    id: string;
    round: number;
    kind: 'decision';
    actor: ActorId;
    title: string;
    description: string;
    /** How the decision reads for the player; absent = a crisis. */
    tone?: 'positive' | 'negative' | 'neutral';
    /** For an election: the vote shares (percent), for the record and the comparison with the real world. */
    shares?: Record<string, number>;
  }
  | {
    /** The player changed a contested assumption (an input, replayed like an act). */
    id: string;
    round: number;
    kind: 'assumption';
    assumption: AssumptionId;
    option: string;
  }
  | {
    /** The player changed a model value (a coefficient or an actor's trait); an input, replayed like an assumption. */
    id: string;
    round: number;
    kind: 'setting';
    setting: string;
    value: number;
    /** The value before the change (the first entry for a setting holds the scenario's value). */
    from: number;
  }
  | {
    /** The player gave a person in office an assignment (an input). */
    id: string;
    round: number;
    kind: 'assignment';
    person: PersonId;
    office: string;
    task: AssignmentTask;
  }
  | {
    /** The player put a person into an office (an input). */
    id: string;
    round: number;
    kind: 'appointment';
    office: string;
    person: PersonId;
    /** Who held the office before. */
    from: PersonId | null;
  }
  | {
    /** The player accepted an actor's price for a pending bill: its changes are scaled (an input). */
    id: string;
    round: number;
    kind: 'amendment';
    proposal: string;
    actor: ActorId;
    person: PersonId;
    scale: number;
  }
  | {
    /** The manager backs a side in a pending challenge for the party chair, or stays neutral (an input). */
    id: string;
    round: number;
    kind: 'backing';
    person: PersonId | null;
  }
  | ({
    /**
     * The Game Master read the player's intent (vision Section 5): the text as
     * typed, the validated reading and where it came from. It changes nothing
     * by itself; the moves the player then takes are their own inputs. Kept so
     * that replays and the history show what was asked and answered, and so
     * that the gaps the world could not represent are recorded (M4's work list).
     */
    id: string;
    round: number;
    kind: 'intent';
    text: string;
    reading: GmReading;
  } & GmProvenance)
  | ({
    /**
     * What persons (and, since the third slice of M3, parties) chose to do
     * on their own this month (G29; owner: "immer KI"): the choices of a
     * model among the actions the engine offered, and the convictions it set
     * for new talents. An input: the `persons`
     * mechanic applies it at the start of the next step; without such an
     * entry the rules choose.
     */
    id: string;
    round: number;
    kind: 'persons';
    choices: PersonChoice[];
    convictions?: Record<PersonId, Partial<Record<IssueId, number>>>;
    /** What the other parties chose to do this month (M3, third slice); absent: the rules choose. */
    parties?: PartyChoice[];
  } & GmProvenance)
  | ({
    /**
     * The world grew by a rule (M4, first slice): the Game Master's rule smith
     * drafted it for an idea the world could not represent, and the player
     * took it into the world. An input: the institution is added from the
     * logged draft, live and on replay, without asking a model again.
     */
    id: string;
    round: number;
    kind: 'extension';
    /** The idea the rule was drafted for, in the player's words. */
    intent: string;
    draft: RuleDraft;
  } & GmProvenance)
  | {
    /**
     * A government was formed after an election (several legislative terms):
     * who governs, the coalition agreement's priorities, how the agreement
     * starts the coalition and who takes the player's offices. An input:
     * applied live and on replay; when the player's party stays out, the
     * other parties' coalition as the formation computed it.
     */
    id: string;
    round: number;
    kind: 'formation';
    government: GovernmentSetup;
    agreement: { policyPriorities: Partial<Record<PolicyCluster, { level: 'high' | 'medium' | 'low'; owningParty: Party }>> } | null;
    /** How the agreement starts the coalition (the negotiation's assessment); absent: the defaults of a fair deal. */
    targets?: { partnerSatisfaction?: number; stability?: number };
    /** The player's offices (office id → person); absent: the incumbents and the best fit. */
    team?: Record<string, PersonId>;
  }
  | ({
    /**
     * The Game Master judged how firm red lines are for a pending bill (an
     * input: its factors enter the bill's decisions, replayed without a model).
     */
    id: string;
    round: number;
    kind: 'judgement';
    proposal: string;
    judgements: RedLineJudgement[];
  } & GmProvenance);

/** How a world was started: enough to rebuild it from the scenario and replay its log. */
export interface WorldStart {
  seed: number;
  /** Game round at which the world starts. */
  round: number;
  coalition: { partners: Party[]; leadingParty: Party; ministryAllocation: Partial<Record<string, Party>> };
  agreement?: { policyPriorities: Partial<Record<PolicyCluster, { level: 'high' | 'medium' | 'low'; owningParty: Party }>> } | null;
  /** Starting values the calibration reproduces exactly. */
  targets: {
    polls: Record<Party, number>;
    approval: number;
    members: number;
    wings: Record<string, number>;
    stability: number;
    partnerSatisfaction?: number;
  };
  /** Who holds which office at the start (office id → person); absent: the recommended team. */
  team?: Record<string, PersonId>;
  /**
   * The world starts before the new government is formed (Level 5: a player
   * who leads a party other than the SPD plays the 2025 formation from the
   * election on); the coalition above is the caretaker government.
   */
  pendingFormation?: boolean;
  /**
   * The version of the model the game began under, so that a rebuild uses the
   * rules it was played with (L10, T1). Absent: before organisations had
   * members and funds. 2: they do. 3: homes are a stock (T2).
   */
  model?: number;
}

/** An exogenous event the world can draw; consequences flow through the mechanics. */
export interface ShockTemplate {
  id: string;
  issue: IssueId;
  title: string;
  description: string;
  /** Relative likelihood among shocks. */
  weight: number;
  /**
   * A shock that changes the world's state rather than one month's problem:
   * it raises a state variable by `by` (at the strongest magnitude; a weaker
   * draw raises it less), which then fades as its mechanic says (L6: a
   * tariff, an energy price).
   */
  persistent?: { variable: string; by: number };
}

export interface WorldMeta {
  schemaVersion: 1;
  scenarioId: string;
  seed: number;
  /** Current state of the seeded generator. */
  rng: number;
  round: number;
  startRound: number;
  player: Party;
  partner: Party | null;
  chancellorParty: Party;
  governingParties: Party[];
  /** Ministry short name → party running it. */
  ministries: Record<string, Party>;
  /** Coalition agreement priorities per policy cluster; legitimises moves on agreed issues. */
  agreement: Partial<Record<PolicyCluster, { level: 'high' | 'medium' | 'low'; owningParty: Party }>>;
  /** Set when an actor ends the coalition; read by the campaign rules. */
  coalitionEndedBy: Party | null;
  /** Round of the next general election (situational behaviour before it); absent in older saves. */
  electionRound?: number;
  /** The start the world was created from (absent in saves from before replay from the log). */
  start?: WorldStart;
  /**
   * The general elections held during play (several legislative terms, vision
   * Section 8), oldest first; absent before the first.
   */
  elections?: ElectionRecord[];
  /** Set by an election until a new government is formed (a `formation` input clears it). */
  formationPending?: boolean;
  /** The round the government in office was formed (its time in office counts from here); absent: the start. */
  governmentSince?: number;
}

/** A general election as the world computed it: shares of the second votes, seats by the electoral law in force. */
export interface ElectionRecord {
  round: number;
  /** Second-vote shares in percent (the polls on election day, normalised). */
  shares: Record<string, number>;
  seats: Record<string, number>;
  totalSeats: number;
  /** The threshold that applied (Bundeswahlgesetz in force). */
  threshold: number;
  /** Called early after a coalition broke (Art. 68 GG). */
  early: boolean;
}

/** A government as a formation sets it up: who governs, who leads, who runs which ministry. */
export interface GovernmentSetup {
  partners: Party[];
  leadingParty: Party;
  ministryAllocation: Partial<Record<string, Party>>;
}

/** Per-metric bookkeeping needed to explain the next change. */
export type TermCache = Record<string, Record<string, number[]>>;

export interface World {
  meta: WorldMeta;
  issues: Record<IssueId, IssueDefinition>;
  variables: Record<VariableId, number>;
  /** Keys are exact variable ids or families ending in '.*' (longest match wins). */
  variableDefinitions: Record<string, VariableDefinition>;
  actors: Record<ActorId, Actor>;
  institutions: Record<InstitutionId, Institution>;
  assumptions: Record<AssumptionId, Assumption>;
  narratives: Narrative[];
  shocks: ShockTemplate[];
  /** Foreign crises the world can draw (December 14): acts of foreign powers whose chance follows the world; absent in older saves. */
  crises?: CrisisTemplate[];
  log: LogEntry[];
  trace: TraceRound[];
  history: Record<VariableId, number[]>;
  termCache: TermCache;
  /** The player's own goals (Section 2.8 of the data model); undefined until the player has set them. */
  goals?: Goal[];
  /** How decisions are made (Section 2.4); absent in saves from before the legislative process. */
  procedures?: Record<string, Procedure>;
  /** Changes on their way through a procedure, and the ones already decided (Section 3). */
  proposals?: Proposal[];
  /** Mechanics the Game Master wrote as formulas, each with the rule it belongs to (M4; architecture B.7); absent in older saves. */
  mechanics?: GeneratedMechanic[];
  /** Public finances (Section 7): the federal budget's lines and calendar; absent in saves from before the fiscal core. */
  fiscal?: { calendarYear: number; lines: BudgetLineDefinition[]; householdsMillion?: number };
  /** Greenhouse gas emissions by sector (October 28): the sectors, their trends and the base year; absent in older saves. */
  emissions?: EmissionsSetup;
  /** Homes as a stock (L10, T2): the projects under way and finished; absent in games begun before. */
  housing?: HousingState;
  /** Alliances between parties and interest groups, running and past (L10, T3); absent in games begun before. */
  alliances?: Alliance[];
  /** What each party's own voters care about and want, at the start and now (L10, T4). Absent in games begun before December 24, 2026: parties do not weigh it. */
  voters?: VotersState;
  /** Industry by branch, and the second suppliers being built (T5.2, December 24, 2026). Absent in games begun before: trade with China works as it did. */
  industry?: IndustrySector[];
  suppliers?: SupplierProject[];
  /** The war in Ukraine: fighting or a truce, and talks (T5.3, December 24, 2026). Absent in games begun before: the war is one number. */
  war?: WarState;
  /** A Russian attack in Europe, once it has come (T5.3). */
  attack?: AttackState;
  international?: import('./foreign').InternationalState;
  /** Uses of the extra fund, model 16. Absent in older campaigns. */
  freight?: import('./freight').FreightLedger;
  /**
   * The player's own model values (owner, October 2026: "everything adjustable
   * and clear"): overrides of the model's coefficients by path, e.g.
   * `situation.crisisFirmness`. Actor traits are changed on the actors. Every
   * change is a logged input (`kind: 'setting'`), replayed like an assumption.
   */
  settings?: Record<string, number>;
  /** The player's party as a squad: people, offices, assignments (data model 2.10); absent in older saves. */
  people?: PeopleState;
}
