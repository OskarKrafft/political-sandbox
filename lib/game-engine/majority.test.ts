// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { WorldChange } from '../types/world';
import { quickGovernment } from './quick-start';
import { choose, introducePackage, nextFork, startIdea, stepMonth, type IdeaRun } from './idea';
import { previewActs } from './world/legislation';
import { bestBoard, buildBoard, enactedShare, offersFor, scorePackage, startValues, toggleOffer } from './majority';
import { dailyChallenge, dailyNumber, gateMarks, shareText, streakOf } from './daily';
import { DAILY_IDEAS } from '../game-data/daily-challenges';
import { checkInvariants } from './world/engine';

const MINIMUM_WAGE: WorldChange[] = [{ kind: 'set_parameter', institution: 'minimum_wage', parameter: 'hourlyEur', value: 15 }];

/** The autopilot as the screen runs it: a fork waits for the player (here: let it be decided), else the month runs. */
function playOut(run: IdeaRun, months = 14): IdeaRun {
  let current = run;
  for (let guard = 0; guard < months * 3 && current.outcome === 'running'; guard++) {
    if (current.fork) { current = choose(current, current.fork.options.find(option => option.id === 'proceed')?.id ?? current.fork.options[0].id); continue; }
    const fork = nextFork(current);
    if (fork) { current = { ...current, fork }; continue; }
    current = stepMonth(current);
  }
  return current;
}

describe('the majority builder: the player assembles the package, every gate answers (December 13)', () => {
  const world = quickGovernment(42).world!;

  it('offers only what a party that withholds its vote wants, and judges a package as the procedure does', () => {
    const offers = offersFor(world, MINIMUM_WAGE);
    expect(offers.length).toBeGreaterThan(0);
    const pure = buildBoard(world, MINIMUM_WAGE, 1, offers, [])!;
    // The idea alone fails where the preview says it fails: the board is the procedure, not a second opinion.
    const preview = previewActs(world, world.meta.player, [{ kind: 'propose', changes: MINIMUM_WAGE }])[0];
    expect(pure.today).toBe(preview.passes);
    expect(pure.failsAt?.label).toBe(preview.failsAt);
    // Every offer is the price of a party that says no somewhere in the pure package.
    const naysayers = new Set(pure.gates.flatMap(gate => gate.seats.filter(seat => seat.vote !== 'yes').map(seat => seat.id.split(':')[0])));
    for (const offer of offers) expect(naysayers.has(offer.party) || offer.at === 'bundesrat', offer.id).toBe(true);
    // Gates after the first failure are marked as not reached.
    const first = pure.gates.findIndex(gate => gate.verdict === 'fail');
    if (first >= 0) expect(pure.gates.slice(first + 1).every(gate => !gate.reached)).toBe(true);
  });

  it('a concession can carry the idea, and the score adds up what it cost', () => {
    const offers = offersFor(world, MINIMUM_WAGE);
    const carrying = offers.map(offer => buildBoard(world, MINIMUM_WAGE, 1, offers, [offer.id])!).find(board => board.today);
    expect(carrying, 'one concession carries the minimum wage today').toBeDefined();
    const offer = offers.find(entry => entry.id === carrying!.offers[0])!;
    expect(carrying!.score.total).toBe(100 - offer.cost - (carrying!.lines.length * 20) - (carrying!.conference < 0.5 ? 15 : 0));
    expect(offer.cost).toBeGreaterThanOrEqual(5);
  });

  it('two concessions on the same rule replace each other, and the package has a limit', () => {
    const offers = [
      { id: 'CDU|migration_policy.strictness' }, { id: 'GRUNE|migration_policy.strictness' }, { id: 'CDU|defence_budget.pctGdp' },
    ] as Parameters<typeof toggleOffer>[0];
    expect(toggleOffer(offers, ['CDU|migration_policy.strictness'], 'GRUNE|migration_policy.strictness', 4)).toEqual(['GRUNE|migration_policy.strictness']);
    expect(toggleOffer(offers, ['CDU|migration_policy.strictness'], 'CDU|defence_budget.pctGdp', 1)).toEqual(['CDU|migration_policy.strictness']);
    expect(toggleOffer(offers, ['CDU|defence_budget.pctGdp'], 'CDU|defence_budget.pctGdp', 4)).toEqual([]);
  });

  it('scores what was enacted: nothing for a failure, below zero for a law that cost more than it carried', () => {
    expect(scorePackage(1, [], [], 1, null).total).toBe(0);
    expect(scorePackage(1, [{ partyName: 'CDU/CSU', cost: 10 }], [], 1, 0.5).total).toBe(40);
    expect(scorePackage(0.25, [{ partyName: 'CDU/CSU', cost: 30 }], [], 0.4).total).toBe(25 - 30 - 15);
  });

  it('multi-round: the builder\'s package goes in as an ordinary bill, the world decides month by month, and replay is identical', () => {
    const play = () => {
      const state = quickGovernment(7);
      let run = startIdea(state, 'Mindestlohn auf 15 Euro', MINIMUM_WAGE);
      const offers = offersFor(state.world!, MINIMUM_WAGE);
      const best = bestBoard(state.world!, MINIMUM_WAGE, offers)!;
      expect(best.today).toBe(true);
      const from = startValues(state.world!, MINIMUM_WAGE);
      run = introducePackage(run, best.changes, best.title, 'Dein Paket');
      expect(run.proposals).toHaveLength(1);
      expect(run.decisions.at(-1)?.label).toBe('Dein Paket');
      run = playOut(run);
      checkInvariants(run.state.world!);
      const bill = run.state.world!.proposals!.find(proposal => proposal.id === run.proposals[0])!;
      return { run, bill, best, share: run.outcome === 'enacted' ? enactedShare(from, MINIMUM_WAGE, bill.changes) : null };
    };
    const first = play();
    expect(first.run.outcome).toBe('enacted');
    expect(first.share).toBe(first.best.share);
    expect(first.run.state.world!.institutions.minimum_wage.parameters.hourlyEur).toBeGreaterThan(12.82);
    const second = play();
    expect(second.run.state.world!.log.length).toBe(first.run.state.world!.log.length);
    expect(second.bill.record.map(record => record.passed)).toEqual(first.bill.record.map(record => record.passed));
  });
});

describe('the daily challenge: one idea a day, the same world for everyone', () => {
  it('counts days from December 13, 2026 and walks the whole pool once per cycle', () => {
    expect(dailyNumber(2026, 12, 13)).toBe(1);
    expect(dailyNumber(2026, 12, 14)).toBe(2);
    expect(dailyNumber(2027, 1, 1)).toBe(20);
    const ids = Array.from({ length: DAILY_IDEAS.length }, (_, index) => dailyChallenge(index + 1).idea.id);
    expect(new Set(ids).size).toBe(DAILY_IDEAS.length);
    expect(dailyChallenge(1 + DAILY_IDEAS.length).idea.id).toBe(ids[0]);
    expect(dailyChallenge(3).seed).toBe(dailyChallenge(3).seed);
  });

  it('every challenge of the first cycle has a package that carries today, in its own world', () => {
    for (let number = 1; number <= DAILY_IDEAS.length; number++) {
      const challenge = dailyChallenge(number);
      const world = quickGovernment(challenge.seed).world!;
      const best = bestBoard(world, challenge.idea.changes, offersFor(world, challenge.idea.changes));
      expect(best?.today, `${challenge.idea.id} (no. ${number})`).toBe(true);
    }
  }, 120_000);

  it('shares the shape of the fight without the solution, and counts a streak', () => {
    const challenge = dailyChallenge(1);
    const text = shareText(challenge, { number: 1, ideaId: challenge.idea.id, enacted: true, score: 95, gates: ['passed', 'passed', 'passed', 'passed'], share: 1, offers: 1, months: 5 }, 3);
    expect(text).toContain('Mehrheit des Tages #1');
    expect(text).toContain('🟩🟩🟩🟩 Gesetz nach 5 Monaten');
    expect(text).toContain('100 % der Idee · 1 Zugeständnis · 95 Punkte');
    expect(text).toContain('🔥 3 Tage in Folge');
    expect(text).not.toMatch(/Asyl|Verteidigung/);
    expect(streakOf([1, 2, 3], 3)).toBe(3);
    expect(streakOf([1, 2, 3], 4)).toBe(3);
    expect(streakOf([1, 3], 3)).toBe(1);
    expect(streakOf([1], 3)).toBe(0);
    const world = quickGovernment(42).world!;
    const board = buildBoard(world, MINIMUM_WAGE, 1, [], [])!;
    expect(gateMarks(board.gates)[0]).toBe(board.gates[0].verdict === 'fail' ? 'failed' : 'passed');
  });
});
