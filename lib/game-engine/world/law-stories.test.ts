// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { GameLoop } from '../GameLoop';
import { governmentState } from '../test-helpers';
import { pressItems } from '../press-screen';
import { defeatStory, lawStory } from './law-stories';
import { changeImpact } from './legislation';
import { makeNarrative } from './engine';
import { model } from './settings';
import type { GameState } from '@/lib/types/game-state';
import type { Proposal, ProcedureStage } from '@/lib/types/world';
import type { BillChange } from '../bills';

const loop = new GameLoop();
const WAGE: BillChange[] = [{ institution: 'minimum_wage', parameter: 'hourlyEur', value: 14 }];
const WEALTH: BillChange[] = [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }, { institution: 'wealth_tax', parameter: 'exemptionMEur', value: 5 }];
const COALITION: ProcedureStage = { kind: 'coalition', label: 'Koalitionsausschuss', rule: 'unanimity', months: 1 };
/** Both stories off: the press as it was before December 22, 2026. */
const SILENT = { 'legislation.lawStory': 0, 'legislation.defeatStory': 0 };

/** The SPD in government with its bill just introduced (October 2025), optionally with model settings. */
function introduced(changes: BillChange[], settings: Record<string, number> = {}): { state: GameState; bill: Proposal } {
  const start = governmentState(4);
  const state = loop.introduceBill({ ...start, world: { ...start.world!, settings: { ...start.world!.settings, ...settings } } }, { changes });
  return { state, bill: state.world!.proposals!.find(proposal => proposal.author === 'SPD' && proposal.status === 'pending')! };
}

/** Months go by without the player doing anything else (the situations that come up are left unanswered). */
function months(state: GameState, count: number): GameState {
  let next = state;
  for (let month = 0; month < count; month++) {
    next = loop.advanceRound(next);
    next = { ...next, campaign: { ...next.campaign, pendingDilemma: null } };
  }
  return next;
}

describe('the press on a bill\'s fate (G55, G58, December 22, 2026)', () => {
  it('reports a law that passed as its author\'s success, which each outlet judges by its line', () => {
    const { state, bill } = introduced(WAGE);
    const world = state.world!;
    const story = lawStory(world, bill, changeImpact(world, bill.changes), 9, 'decision:9:0')!;
    expect(story).toMatchObject({ id: `law:${bill.id}:9`, subject: 'SPD', frame: 'achievement', channel: 'press', issue: 'labour', sourceLogId: 'decision:9:0' });
    expect(story.title).toBe(`Beschlossen: ${bill.title}`);
    // The course starts where the world stands and ends where the law takes it.
    expect(story.from).toBe(world.variables['policy.labour']);
    expect(story.stance!).toBeGreaterThan(story.from!);
    expect(story.intensity).toBeCloseTo(model(world).legislation.lawStory);
    // The taz wants a higher minimum wage and cheers, the FAZ doubts it.
    expect(story.tones.taz).toBeGreaterThan(0.5);
    expect(story.tones.faz).toBeLessThan(0);
    expect(story.tones.taz).toBeGreaterThan(story.tones.faz);
  });

  it('reports a governing party\'s failed bill as its defeat: critical everywhere, milder where the outlet wanted the bill', () => {
    const { state, bill } = introduced(WEALTH);
    const world = state.world!;
    const story = defeatStory(world, bill, COALITION, changeImpact(world, bill.changes), 5, 'decision:5:0')!;
    expect(story).toMatchObject({ id: `defeat:${bill.id}:5:coalition`, subject: 'SPD', frame: 'conflict', issue: 'budget_taxes' });
    expect(story.title).toBe(`Gescheitert (Koalitionsausschuss): ${bill.title}`);
    for (const tone of Object.values(story.tones)) expect(tone).toBeLessThan(0);
    // The taz wanted a wealth tax, the FAZ did not: the failure reads as a pity in one, a botch in the other.
    expect(story.tones.taz).toBeGreaterThan(story.tones.faz);
    const p = model(world).legislation;
    expect(story.tones.faz).toBeGreaterThanOrEqual(p.defeatTone - p.defeatToneAgreement - 1e-9);
    expect(story.tones.taz).toBeLessThanOrEqual(p.defeatTone + p.defeatToneAgreement + 1e-9);
  });

  it('leaves out an opposition bill that fails and a party statute: routine, and the party conference\'s business', () => {
    const { state, bill } = introduced(WEALTH);
    const world = state.world!;
    const impact = changeImpact(world, bill.changes);
    expect(defeatStory(world, { ...bill, author: 'GRUNE' }, COALITION, impact, 5, 'x')).toBeNull();
    expect(lawStory(world, { ...bill, procedure: 'party_statute' }, impact, 5, 'x')).toBeNull();
    expect(defeatStory(world, { ...bill, procedure: 'party_statute' }, COALITION, impact, 5, 'x')).toBeNull();
    // An opposition law that does pass is its author's success.
    expect(lawStory(world, { ...bill, author: 'GRUNE' }, impact, 5, 'x')?.subject).toBe('GRUNE');
  });

  it('is worth less news while the same kind of story about the party on the issue still runs', () => {
    const { state, bill } = introduced(WAGE);
    const world = state.world!;
    const impact = changeImpact(world, bill.changes);
    const first = lawStory(world, bill, impact, 9, 'a')!;
    const running = { ...world, narratives: [...world.narratives, makeNarrative(world, { ...first, id: 'law:earlier:8' })] };
    expect(lawStory(running, bill, impact, 9, 'b')!.intensity).toBeLessThan(first.intensity);
  });

  it('over the months, a law that passes lifts its party and a bill that fails costs it (multi-round)', () => {
    // The minimum wage passes in June 2026 (month 9): the papers report it, and the SPD polls higher than without the story.
    const wage = introduced(WAGE);
    const passed = months(wage.state, 6);
    const silent = months(introduced(WAGE, SILENT).state, 6);
    expect(passed.world!.proposals!.find(proposal => proposal.id === wage.bill.id)!.status).toBe('enacted');
    const law = passed.world!.narratives.find(story => story.id.startsWith(`law:${wage.bill.id}:`))!;
    expect(law.tones.taz).toBeGreaterThan(0);
    const item = pressItems(passed.world!, [], 20).find(entry => entry.id === law.id)!;
    expect(item.fact).toBe(`SPD setzt „${wage.bill.title}“ durch`);
    expect(passed.world!.variables['poll.SPD']).toBeGreaterThan(silent.world!.variables['poll.SPD'] + 0.15);
    expect(passed.world!.variables['gov.approval']).toBeGreaterThan(silent.world!.variables['gov.approval']);

    // The wealth tax fails in the coalition committee a month later: the SPD's defeat, which costs it.
    const wealth = introduced(WEALTH);
    const failed = months(wealth.state, 2);
    const quiet = months(introduced(WEALTH, SILENT).state, 2);
    expect(failed.world!.proposals!.find(proposal => proposal.id === wealth.bill.id)!.status).toBe('failed');
    const defeat = failed.world!.narratives.find(story => story.id.startsWith(`defeat:${wealth.bill.id}:`))!;
    expect(defeat.id.endsWith(':coalition')).toBe(true);
    expect(pressItems(failed.world!, [], 20).find(entry => entry.id === defeat.id)!.fact).toBe(`SPD scheitert mit „${wealth.bill.title}“ im Koalitionsausschuss`);
    expect(failed.world!.variables['poll.SPD']).toBeLessThan(quiet.world!.variables['poll.SPD']);
    // Without the stories nothing is reported: the press as before.
    expect(quiet.world!.narratives.find(story => story.id.startsWith(`defeat:${wealth.bill.id}:`))?.intensity ?? 0).toBe(0);
  });
});
