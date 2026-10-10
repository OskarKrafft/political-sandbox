import type { GameEffect, RoundInfo } from './game-state';
import type { Party } from './enums';

export interface DelayedConsequence {
  afterRounds: number;
  title: string;
  description: string;
  effects: GameEffect[];
}

export interface DilemmaChoice {
  id: string;
  title: string;
  description: string;
  effects: GameEffect[];
  delayed?: DelayedConsequence;
}

export interface CampaignDilemma {
  id: string;
  title: string;
  description: string;
  choices: DilemmaChoice[];
}

export interface PendingDilemma {
  instanceId: string;
  dilemmaId: string;
  round: number;
}

export interface CampaignDecision {
  instanceId: string;
  dilemmaId: string;
  choiceId: string;
  round: number;
  title: string;
  choiceTitle: string;
}

export interface ScheduledConsequence {
  id: string;
  dueRound: number;
  title: string;
  description: string;
  effects: GameEffect[];
}

export interface CampaignResult {
  reason: 'election' | 'coalition_collapse' | 'party_revolt';
  won: boolean;
  endedAt: RoundInfo;
  voteShares: Record<Party, number>;
}

export interface CampaignState {
  pendingDilemma: PendingDilemma | null;
  decisions: CampaignDecision[];
  scheduledConsequences: ScheduledConsequence[];
  result: CampaignResult | null;
}
