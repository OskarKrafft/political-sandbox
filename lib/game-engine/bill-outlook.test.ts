// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { billOutlook, billVerdict, missingVotes } from './bill-outlook';
import { finalVoteRound, stageVoteRound } from './world/legislation';
import { monthLabel } from './world/fiscal';
import { governmentState } from './test-helpers';
import type { Proposal, StageRecord } from '../types/world';

const world = governmentState(3).world!;
const bill = (procedure: string) => ({ id: 'bill:test', title: 'Testgesetz', author: world.meta.player, procedure, stage: 0, record: [], changes: [], status: 'pending' } as unknown as Proposal);
const record = (stage: number, kind: StageRecord['kind'], votes?: Partial<NonNullable<StageRecord['votes']>>): StageRecord =>
  ({ stage, kind, round: world.meta.round, passed: false, note: '', votes: votes ? { byActor: {}, yes: 0, no: 0, abstain: 0, required: 0, total: 0, ...votes } : undefined });

describe('a pending bill in one word (screen audit 2)', () => {
  it('says "Mehrheit" while every stage passes today', () => {
    expect(billOutlook(world, bill('consent_law'), undefined)).toEqual({ word: 'Mehrheit', passes: true });
  });

  it('says "knapp" only within a few votes of what the failing stage needs', () => {
    const consent = bill('consent_law');
    // Bundestag (stage 2), more yes than no: 308 of the 615 yes and no votes, so three members changing sides carry it.
    expect(billOutlook(world, consent, record(2, 'bundestag', { yes: 305, no: 310, required: 308, total: 630 })).word).toBe('knapp');
    // The Greens' minimum wage in July 2025: 149 yes against 480 no is no majority, not a close call; 166 members would
    // have to change sides (315 of the 629 votes cast).
    expect(billOutlook(world, consent, record(2, 'bundestag', { yes: 149, no: 480, required: 315, total: 630 })).word).toBe('keine Mehrheit');
    expect(missingVotes(world, consent, record(2, 'bundestag', { yes: 149, no: 480, required: 315, total: 630 }))).toBe(166);
    // Bundesrat consent (stage 3): 35 of 69 needed, so up to 3 votes short is close.
    expect(billOutlook(world, consent, record(3, 'bundesrat', { yes: 32, required: 35, total: 69 })).word).toBe('knapp');
    expect(billOutlook(world, consent, record(3, 'bundesrat', { yes: 26, required: 35, total: 69 })).word).toBe('keine Mehrheit');
  });

  it('counts an objection law by the objecting votes over the line', () => {
    // Budget law, Bundesrat objection (stage 3): 36 objecting votes against a line of 35 are 2 votes to win over.
    expect(missingVotes(world, bill('budget_law'), record(3, 'bundesrat', { no: 36, required: 35, total: 69 }))).toBe(2);
    expect(billOutlook(world, bill('budget_law'), record(3, 'bundesrat', { no: 36, required: 35, total: 69 })).word).toBe('knapp');
  });

  it('says "blockiert" where a body decides without a count', () => {
    expect(billOutlook(world, bill('consent_law'), record(0, 'coalition'))).toEqual({ word: 'blockiert', passes: false });
  });

  it('says in one sentence whether a bill carries, and names the month its last stage votes as the stage track dates it', () => {
    // A consent law introduced this month: coalition committee now, cabinet, two months in the Bundestag, the Bundesrat.
    const fresh = { ...bill('consent_law'), stageStartedRound: world.meta.round, createdRound: world.meta.round };
    const stages = world.procedures!.consent_law.stages;
    expect(finalVoteRound(world, fresh)).toBe(stageVoteRound(world, fresh) + stages.slice(1).reduce((sum, stage) => sum + stage.months, 0));
    expect(billVerdict(world, fresh, [])).toEqual({ passes: true, text: `Nach heutigem Stand trägt die Mehrheit durch alle Stufen. Beschluss frühestens im ${monthLabel(world, finalVoteRound(world, fresh))}.` });
    const blocked = { ...record(0, 'coalition'), note: 'CDU/CSU blockiert: gegen ihre Linie' };
    expect(billVerdict(world, fresh, [blocked])).toEqual({ passes: false, text: 'Nach heutigem Stand scheitert der Entwurf im Koalitionsausschuss: CDU/CSU blockiert: gegen ihre Linie' });
  });
});
