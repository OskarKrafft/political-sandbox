// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { WorldChange } from '../types/world';
import { quickGovernment } from './quick-start';
import { choose, debrief, introducePackage, nextFork, startIdea, stepMonth, type IdeaRun } from './idea';
import { bestBoard, buildBoard, offersFor } from './majority';
import { courtOutlook } from './world/legislation';
import { checkInvariants } from './world/engine';

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const CUT = [set('basic_income_support', 'generosity', 0.1)];
const WEALTH_TAX = [set('wealth_tax', 'ratePct', 1)];

function playOut(run: IdeaRun, months = 40): IdeaRun {
  let current = run;
  for (let guard = 0; guard < months * 3 && current.outcome === 'running'; guard++) {
    if (current.fork) { current = choose(current, current.fork.options.find(option => option.id === 'proceed')?.id ?? current.fork.options[0].id); continue; }
    const fork = nextFork(current);
    if (fork) { current = { ...current, fork }; continue; }
    current = stepMonth(current);
  }
  return current;
}

describe('Karlsruhe as a gate of the builder and a ruling in play (December 14)', () => {
  const world = quickGovernment(42).world!;

  it('a package that breaks a review rule meets the court after the last vote; a smaller share stays within the Basic Law', () => {
    const whole = buildBoard(world, CUT, 1, [], [])!;
    const court = whole.gates.at(-1)!;
    expect(court.kind).toBe('court');
    // Below the subsistence minimum: those affected sue, a court refers it, Karlsruhe voids (Art. 1 i. V. m. Art. 20 GG).
    expect(court.verdict).toBe('fail');
    expect(court.blocker).toMatch(/Karlsruhe kippt es/);
    expect(whole.chance).toBe(0);
    expect(whole.today).toBe(false);
    const half = buildBoard(world, CUT, 0.5, [], [])!;
    expect(half.gates.some(gate => gate.kind === 'court')).toBe(false);
    // A clean idea has no court gate at all.
    expect(buildBoard(world, [set('minimum_wage', 'hourlyEur', 15)], 1, offersFor(world, [set('minimum_wage', 'hourlyEur', 15)]), [])!.gates.some(gate => gate.kind === 'court')).toBe(false);
  });

  it('names who would sue, and a court whose majority the government elected alone lets the law stand', () => {
    const outlook = courtOutlook(world, CUT)[0];
    expect(outlook.procedure).toBe('concrete_review');
    expect(outlook.voids).toBe(true);
    const captured = structuredClone(world);
    captured.variables[`court.partisan.${captured.meta.governingParties[0]}`] = 0.6;
    const board = buildBoard(captured, CUT, 1, [], [])!;
    expect(board.gates.at(-1)!.verdict).toBe('pass');
    expect(board.gates.at(-1)!.note).toMatch(/§ 15 Abs. 4 BVerfGG/);
  });

  it('the best package avoids a law Karlsruhe would void', () => {
    const best = bestBoard(world, CUT, offersFor(world, CUT));
    if (best) expect(best.gates.every(gate => gate.kind !== 'court' || gate.verdict !== 'fail')).toBe(true);
  });

  it('multi-round: an enacted law that breaks the Basic Law waits for the ruling, is voided, and replays identically', () => {
    const play = () => {
      const state = quickGovernment(7);
      const best = bestBoard(state.world!, WEALTH_TAX, offersFor(state.world!, WEALTH_TAX))!;
      // The same package, with the wealth valued on the old unit values: carried in every chamber, void in Karlsruhe.
      const changes = [...best.changes, set('wealth_tax', 'valuation', 0.3)];
      const run = introducePackage(startIdea(state, 'Vermögensteuer', WEALTH_TAX), changes, best.title, 'Paket');
      return playOut(run);
    };
    const run = play();
    expect(run.outcome).toBe('enacted');
    expect(run.court?.case).toBeDefined();
    expect(run.court?.voided).toBe(true);
    const world = run.state.world!;
    expect(world.institutions.wealth_tax.parameters.ratePct).toBe(0);
    expect(() => checkInvariants(world)).not.toThrow();
    const result = debrief(run);
    expect(result.title).toBe('In Karlsruhe gekippt');
    expect(result.path.at(-1)).toMatchObject({ label: 'Bundesverfassungsgericht', state: 'failed' });
    expect(run.feed.some(item => item.kind === 'step' && item.text.startsWith('Karlsruhe kippt dein Gesetz'))).toBe(true);
    expect(JSON.stringify(play().feed)).toBe(JSON.stringify(run.feed));
  }, 60000);

  it('a clean law is decided at its enactment, without waiting for the court', () => {
    const state = quickGovernment(7);
    const idea = [set('minimum_wage', 'hourlyEur', 15)];
    const best = bestBoard(state.world!, idea, offersFor(state.world!, idea))!;
    const run = playOut(introducePackage(startIdea(state, 'Mindestlohn', idea), best.changes, best.title, 'Paket'));
    if (run.outcome === 'enacted') expect(run.court).toBeUndefined();
  }, 60000);
});
