// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Proposal, World, WorldChange } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { enactChanges, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { model } from './settings';
import { promisesAt } from './promises';
import { previewBill } from '../bills';
import { worldWatch } from '../briefing';

const months = (world: World, count: number) => { let current = world; for (let month = 0; month < count; month++) current = stepWorld(current); return current; };
const calm = (world: World): World => ({ ...world, shocks: [], crises: [] });
const withRecord = (world: World, party: string, value: number): World => ({ ...world, variables: { ...world.variables, [`promises.${party}`]: value } });

/** A law enacted this month by the given votes in the Bundestag (as the legislation would leave it). */
function enactedLaw(world: World, changes: WorldChange[], votes: Record<string, 'yes' | 'no'>): World {
  const enacted = enactChanges(world, changes, { id: 'law', title: 'Vermögensteuergesetz' }).world;
  const round = enacted.meta.round;
  const proposal: Proposal = {
    id: 'law:wealth', title: 'Vermögensteuergesetz', author: 'SPD', changes, procedure: 'consent_law', stage: 3, stageStartedRound: round,
    status: 'enacted', createdRound: round - 3, sourceLogId: enacted.log.at(-1)!.id, agreedBy: [],
    record: [{ stage: 2, kind: 'bundestag', round, passed: true, note: '', votes: {
      byActor: Object.fromEntries(Object.entries(votes).map(([party, vote]) => [party, { vote, weight: 100, reason: '' }])), yes: 400, no: 200, abstain: 0, required: 316, total: 630,
    } }],
  };
  return { ...enacted, proposals: [proposal] };
}
const WEALTH_TAX: WorldChange[] = [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }];

describe('broken promises (owner, October 27: a world that reacts visibly)', () => {
  it('starts with the Union\'s broken promise of March 2025; its voters hold it against it, and it fades (multi-round)', () => {
    const start = calm(governmentState(1, 42).world!);
    expect(start.variables['promises.CDU']).toBe(1);
    expect(start.variables['promises.SPD']).toBe(0);
    const kept = months(withRecord(start, 'CDU', 0), 12);
    const broken = months(start, 12);
    expect(broken.variables['poll.CDU']).toBeLessThan(kept.variables['poll.CDU'] - 1.5);
    // Voters forget by half in `promises.halfLife` months.
    expect(broken.variables['promises.CDU']).toBeCloseTo(Math.pow(0.5, 12 / model(start).promises.halfLife), 9);
    // Without the assumption, nobody holds it against the Union.
    const forgiven = { ...start, assumptions: { ...start.assumptions, promise_punishment: { ...start.assumptions.promise_punishment, current: 'weak' } } };
    expect(months(forgiven, 12).variables['poll.CDU']).toBeGreaterThan(broken.variables['poll.CDU']);
  }, 60_000);

  it('stamps a law that crosses a party\'s own red line with its votes as a broken promise: logged, told by the press, counted once', () => {
    const world = calm(governmentState(3, 42).world!);
    const next = stepWorld(enactedLaw(world, WEALTH_TAX, { CDU: 'yes', AFD: 'no', SPD: 'yes' }));
    const law = next.proposals!.find(proposal => proposal.id === 'law:wealth')!;
    expect(law.brokenPromises).toEqual(expect.arrayContaining([{ party: 'CDU', label: 'Keine Wiedereinführung der Vermögensteuer' }]));
    // The AfD voted against: not its promise to break, though the law crosses its line too.
    expect(law.brokenPromises!.some(entry => entry.party === 'AFD')).toBe(false);
    const fade = Math.pow(0.5, 1 / model(world).promises.halfLife);
    expect(next.variables['promises.CDU']).toBeCloseTo(world.variables['promises.CDU'] * fade + law.brokenPromises!.filter(entry => entry.party === 'CDU').length, 9);
    const entry = next.log.find(item => item.id.startsWith('promise:law:wealth:CDU:'))!;
    expect(entry.kind === 'decision' && entry.title).toBe('CDU/CSU bricht ein Versprechen: Keine Wiedereinführung der Vermögensteuer');
    const story = next.narratives.find(narrative => narrative.sourceLogId === entry.id)!;
    expect(story).toMatchObject({ subject: 'CDU', frame: 'promise' });
    expect(Object.values(story.tones).every(tone => tone < 0)).toBe(true);
    // Stamped once: the next month counts nothing new.
    const after = stepWorld(next);
    expect(after.variables['promises.CDU']).toBeCloseTo(next.variables['promises.CDU'] * fade, 9);
  });

  it('says before a draft is introduced which of a party\'s own promises it would break', () => {
    const world = governmentState(3).world!;
    expect(promisesAt(world, 'CDU', WEALTH_TAX)).toContain('Keine Wiedereinführung der Vermögensteuer');
    expect(promisesAt(world, 'SPD', WEALTH_TAX)).toEqual([]);
    const cut: WorldChange[] = [{ kind: 'set_parameter', institution: 'pension_level', parameter: 'levelPct', value: 43 }];
    expect(promisesAt(world, 'SPD', cut)).toEqual(['Kein Abbau der sozialen Sicherung']);
    expect(previewBill(world, { changes: [{ institution: 'pension_level', parameter: 'levelPct', value: 43 }] }).promises).toEqual(['Kein Abbau der sozialen Sicherung']);
    const watch = worldWatch({ ...world, variables: { ...world.variables, 'promises.SPD': 1.2 } });
    expect(watch.find(line => line.text.startsWith('Gebrochene Versprechen'))).toMatchObject({ tone: 'warning', text: 'Gebrochene Versprechen wirken nach (1,2)' });
  });

  it('does not judge old enactments in hindsight, and replays the record exactly', () => {
    const world = calm(governmentState(3, 42).world!);
    const old = enactedLaw(world, WEALTH_TAX, { CDU: 'yes' });
    const aged: World = { ...old, proposals: old.proposals!.map(proposal => ({ ...proposal, record: proposal.record.map(record => ({ ...record, round: record.round - 6 })) })) };
    const next = stepWorld(aged);
    expect(next.proposals![0].brokenPromises).toBeUndefined();
    expect(next.variables['promises.CDU']).toBeCloseTo(world.variables['promises.CDU'] * Math.pow(0.5, 1 / model(world).promises.halfLife), 9);
    const played = months(governmentState(2, 11).world!, 8);
    const rebuilt = rebuildWorld(played, SCENARIO_2025)!;
    for (const party of ['CDU', 'SPD']) expect(rebuilt.variables[`promises.${party}`]).toBe(played.variables[`promises.${party}`]);
  }, 60_000);
});
