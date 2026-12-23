// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { WorldChange } from '../types/world';
import type { GameState } from '../types/game-state';
import { GameLoop } from './GameLoop';
import { quickGovernment } from './quick-start';
import { choose, nextFork, settleSituations, startIdea, stepMonth, type IdeaRun } from './idea';
import { lawEffectLines, lawEffects, lawsTakingEffect, lawTiming, problemWords } from './law-effects';
import { monthLabel } from './world/fiscal';
import { applyChange } from './world/changes';
import { nextElectionRound } from './Campaign';

const WEALTH_TAX: WorldChange[] = [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }];

function autopilot(run: IdeaRun, months = 14): IdeaRun {
  let current = run;
  for (let guard = 0; guard < months && current.outcome === 'running' && !current.fork; guard++) {
    const fork = nextFork(current);
    if (fork) return { ...current, fork };
    current = stepMonth(current);
  }
  return current;
}

/** The start page's path: the wealth tax fails in the coalition committee, the first bargain carries it (seed 42). */
function enactedBargain(): IdeaRun {
  let run = startIdea(quickGovernment(42), 'Ich möchte die Vermögensteuer wieder einführen.', WEALTH_TAX);
  run = autopilot(choose(run, 'drafted'));
  run = autopilot(choose(run, run.fork!.options.find(option => option.id.startsWith('bargain'))!.id));
  for (let guard = 0; guard < 3 && run.fork?.kind === 'before'; guard++) run = autopilot(choose(run, 'proceed'));
  expect(run.outcome).toBe('enacted');
  return run;
}

describe('what an enacted law does, and from when (persona quick check, December 23, 2026; vision 11.5, scenario 2)', () => {
  const run = enactedBargain();
  const bill = run.state.world!.proposals!.find(proposal => proposal.id === run.proposals.at(-1))!;

  it('projects the bargain at full effect: the budget, the households, the problems, and when each rule works', () => {
    const world = run.state.world!;
    const effects = lawEffects(world, bill)!;
    expect(effects.rules.map(rule => rule.institution).sort()).toEqual(['defence_budget', 'deutschland_ticket', 'heating_transition', 'migration_policy', 'wealth_tax']);
    expect(monthLabel(world, effects.enactedRound)).toBe('Juli 2025');
    // The slowest rules (the wealth tax, defence) take a year: in full from August 2026.
    expect(monthLabel(world, effects.fullRound)).toBe('August 2026');
    expect(effects.progress).toBe(0);
    // Half a wealth tax, bought with a doubled defence budget and a free Deutschlandticket: the Bund pays far more than the Länder gain.
    expect(effects.federal).toBeLessThan(-50);
    expect(effects.laender).toBeGreaterThan(0);
    const lines = lawEffectLines(effects);
    expect(lines[0]).toEqual({ label: 'Bundeshaushalt', text: expect.stringMatching(/^kostet \d+ Mrd\. € im Jahr$/), tone: 'loss' });
    expect(lines[1]).toEqual({ label: 'Länderhaushalte', text: expect.stringMatching(/^bringt \d+,\d Mrd\. € im Jahr$/), tone: 'gain' });
    expect(lines.find(line => line.label === 'Selbstständige & Mittelstand')).toMatchObject({ text: expect.stringMatching(/^−\d+ € im Monat$/), tone: 'loss' });
    expect(lines.some(line => line.tone === 'gain' && / € im Monat$/.test(line.text))).toBe(true);
    expect(effects.problems.map(problem => problem.issue)).toContain('security_defence');
    // Before the first month: the timing, and the ticket waiting for a budget (no budget for 2025 yet).
    const timing = lawTiming(world, effects, nextElectionRound(run.state));
    expect(timing.text).toBe('Wirkt ab nächstem Monat, voll ab August 2026');
    expect(timing.afterElection).toBe(false);
    expect(timing.waiting).toMatch(/^Deutschlandticket wartet auf einen Haushalt: /);
  });

  it('follows the law month by month until it works in full, then leaves Lage (multi-round)', () => {
    const loop = new GameLoop();
    let state: GameState = run.state;
    let last = 0;
    let full: number | null = null;
    for (let month = 0; month < 14; month++) {
      state = settleSituations(loop.advanceRound(settleSituations(state)));
      const world = state.world!;
      const effects = lawEffects(world, world.proposals!.find(proposal => proposal.id === bill.id)!)!;
      expect(effects.progress).toBeGreaterThanOrEqual(last);
      last = effects.progress;
      const shown = lawsTakingEffect(world).some(entry => entry.proposal === bill.id);
      if (effects.progress < 1) expect(shown).toBe(true);
      if (effects.progress >= 1 && full === null) {
        full = world.meta.round;
        expect(monthLabel(world, full)).toBe('August 2026');
        expect(lawTiming(world, effects, nextElectionRound(state)).text).toBe('Wirkt voll seit August 2026');
        expect(shown).toBe(true);
      } else if (full !== null) expect(shown).toBe(false);
    }
    expect(full).not.toBeNull();
  });

  it('drops a rule that a later law set again, and says nothing of a bill that is not law', () => {
    const world = structuredClone(run.state.world!);
    applyChange(world, { kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }, 'later-law');
    expect(lawEffects(world, bill)!.rules.map(rule => rule.institution)).not.toContain('wealth_tax');
    const first = run.state.world!.proposals!.find(proposal => proposal.id === run.proposals[0])!;
    expect(first.status).toBe('failed');
    expect(lawEffects(run.state.world!, first)).toBeNull();
  });

  it('says a problem\'s push in words', () => {
    expect(problemWords(-1.5)).toBe('deutlich weniger Druck');
    expect(problemWords(-0.5)).toBe('weniger Druck');
    expect(problemWords(0.2)).toBe('etwas mehr Druck');
  });
});
