import type { RoundInfo } from './game-state';
import type { Party } from './enums';
import type { ActorAct, GoalEvaluation } from './world';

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

/** How the legislative period ended, and the balance of the player's own goals (no win or loss). */
export interface CampaignResult {
  reason: 'election' | 'coalition_collapse' | 'party_revolt';
  endedAt: RoundInfo;
  voteShares: Record<Party, number>;
  goals: GoalEvaluation[];
}

export interface CampaignState {
  pendingDilemma: PendingDilemma | null;
  decisions: CampaignDecision[];
  result: CampaignResult | null;
}
