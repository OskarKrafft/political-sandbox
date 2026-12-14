import type { RoundInfo } from './game-state';
import type { Party } from './enums';
import type { ActorAct, ElectionRecord, GoalEvaluation } from './world';

export interface DilemmaChoice {
  id: string;
  title: string;
  description: string;
  /** Facts the choice creates; consequences are computed by the world. */
  acts: ActorAct[];
}

/** When a situation arises — from the calendar, the state of the world, or another actor. */
export type DilemmaTrigger =
  | { kind: 'calendar'; round: number }
  | { kind: 'issue'; issue: string }
  | { kind: 'metric_below'; metric: 'stability' | 'members'; threshold: number; cooldown: number }
  | { kind: 'initiative'; actor: Party; item: string }
  /** The annual budget draft (Art. 110 GG); its amounts come from the world's projection. */
  | { kind: 'budget'; year: number };

export interface CampaignDilemma {
  id: string;
  title: string;
  description: string;
  trigger: DilemmaTrigger;
  choices: DilemmaChoice[];
  /** The player parties the situation is written for (its texts and acts presume their position); absent: any. */
  players?: Party[];
}

export interface PendingDilemma {
  instanceId: string;
  dilemmaId: string;
  round: number;
  /** Numbers fixed when the situation arose (e.g. the projected budget gap), so that it reads the same until resolved. */
  params?: Record<string, number>;
}

export interface CampaignDecision {
  instanceId: string;
  dilemmaId: string;
  choiceId: string;
  round: number;
  title: string;
  choiceTitle: string;
}

/**
 * How the game ended, and the balance of the player's own goals (no win or
 * loss): at an election, when the player chose to stop there; when the player
 * stepped down in the middle of a term (`resignation`, December 14, 2026: the
 * era's balance whenever the player wants it); or when the party took the
 * leadership away. (`coalition_collapse` ended the game in
 * saves from before several terms; since then a broken coalition calls an
 * early election.)
 */
export interface CampaignResult {
  reason: 'election' | 'coalition_collapse' | 'party_revolt' | 'resignation';
  endedAt: RoundInfo;
  voteShares: Record<Party, number>;
  goals: GoalEvaluation[];
}

/** A legislative term that ended with an election (several terms, vision Section 8). */
export interface TermRecord {
  /** 1 for the term from the 2025 election. */
  number: number;
  /** The round the term began (the formation of its government). */
  from: number;
  /** The election that ended it. */
  election: ElectionRecord;
  /** Who governed at its end, and who led. */
  government: Party[];
  chancellor: Party;
  /** Whether the player's party governed at its end. */
  governing: boolean;
  /** The player's goals for the term, measured at the election. */
  goals: GoalEvaluation[];
}

export interface CampaignState {
  pendingDilemma: PendingDilemma | null;
  decisions: CampaignDecision[];
  result: CampaignResult | null;
  /** The terms behind the player, oldest first; absent before the first election. */
  terms?: TermRecord[];
}
