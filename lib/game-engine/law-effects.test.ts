// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Proposal, World, WorldChange } from '../types/world';
import type { GameState } from '../types/game-state';
import { GameLoop } from './GameLoop';
import { quickGovernment } from './quick-start';
import { choose, nextFork, settleSituations, startIdea, stepMonth, type IdeaRun } from './idea';
import { lagWords, lawEffectLines, lawEffects, lawsTakingEffect, lawTiming, problemWords, projectedEffects, projectedTiming, weightiestLines } from './law-effects';
import { draftChanges } from './bills';
import { monthLabel } from './world/fiscal';
import { applyChange } from './world/changes';
import { nextElectionRound, roundDate } from './Campaign';
import { enactChanges, stepWorld } from './world/engine';
import { governmentState } from './test-helpers';
import { monthReport } from './briefing';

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
    expect(lines[0]).toEqual({ label: 'Bundeshaushalt', text: expect.stringMatching(/^kostet \d+ Mrd\. € im Jahr$/), tone: 'loss', kind: 'budget', size: -effects.federal! });
    expect(lines[1]).toMatchObject({ label: 'Länderhaushalte', text: expect.stringMatching(/^bringt \d+,\d Mrd\. € im Jahr$/), tone: 'gain', kind: 'budget' });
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
    let federalShare = 0;
    let full: number | null = null;
    const ticketStarted: boolean[] = [];
    for (let month = 0; month < 14; month++) {
      state = settleSituations(loop.advanceRound(settleSituations(state)));
      const world = state.world!;
      const effects = lawEffects(world, world.proposals!.find(proposal => proposal.id === bill.id)!)!;
      expect(effects.progress).toBeGreaterThanOrEqual(last);
      last = effects.progress;
      const shown = lawsTakingEffect(world).some(entry => entry.proposal === bill.id);
      const timing = lawTiming(world, effects, nextElectionRound(state));
      const lines = lawEffectLines(effects);
      const report = monthReport(state)!;
      const reported = (report.taking ?? []).find(line => line.bill === bill.title);
      if (effects.progress < 1) {
        expect(shown).toBe(true);
        // What works already, line by line (December 23, 2026): the budget's share grows every month, in the
        // same measure as the line („jetzt 23 Mrd. €“ of 96 Mrd. € a year).
        expect(effects.now).toBeDefined();
        const federal = lines.find(line => line.label === 'Bundeshaushalt')!;
        expect(federal.share).toBeGreaterThan(federalShare);
        expect(federal.share).toBeLessThan(1);
        expect(federal.now).toMatch(/^\d+(,\d)? Mrd\. €$/);
        federalShare = federal.share!;
        // The group that gains most gains from the free ticket: nothing while the ticket waits for a budget.
        const gainer = lines.find(line => line.kind === 'households' && line.tone === 'gain')!;
        if (timing.waiting) expect(gainer).toMatchObject({ share: 0, now: '0 €' });
        else expect(gainer.share).toBeGreaterThan(0);
        ticketStarted.push(!timing.waiting);
        // The month report names the law while it phases in, with what it costs so far.
        expect(reported).toMatchObject({ text: `Wirkt zu ${Math.round(effects.progress * 100)} %: ${bill.title}`, detail: expect.stringMatching(/^Bundeshaushalt kostet jetzt \d+(,\d)? Mrd\. € von \d+ Mrd\. € im Jahr; .+ Voll ab August 2026\./) });
        if (timing.waiting) expect(reported!.detail).toMatch(/Deutschlandticket wartet auf einen Haushalt/);
      } else {
        expect(effects.now).toBeUndefined();
        expect(lines.every(line => line.share === undefined && line.now === undefined)).toBe(true);
      }
      if (effects.progress >= 1 && full === null) {
        full = world.meta.round;
        expect(monthLabel(world, full)).toBe('August 2026');
        expect(timing.text).toBe('Wirkt voll seit August 2026');
        expect(shown).toBe(true);
        // In the month it works in full the report says so once: the law's line, not one line per rule.
        expect(reported).toMatchObject({ text: `Wirkt jetzt voll: ${bill.title}`, detail: expect.stringMatching(/^Bundeshaushalt kostet \d+ Mrd\. € im Jahr; /) });
        const labels = effects.rules.map(rule => `Wirkt jetzt voll: ${world.institutions[rule.institution].label}`);
        expect(report.inForce.filter(line => labels.includes(line.text))).toEqual([]);
      } else if (full !== null) {
        expect(shown).toBe(false);
        expect(reported).toBeUndefined();
      }
      // A rule of the package that is done before the package is reported on its own, in words with the numbers on tap.
      if (monthLabel(world, world.meta.round) === 'November 2025') {
        expect(report.inForce.find(line => line.text === 'Wirkt jetzt voll: Gebäudeenergiegesetz (Wärmewende)')?.detail).toMatch(/^Umstellungstempo deutlich niedriger/);
      }
    }
    expect(full).not.toBeNull();
    // The ticket starts once the 2026 budget is passed, months before the package works in full.
    expect(ticketStarted.slice(0, 3)).toEqual([false, false, false]);
    expect(ticketStarted.at(-1)).toBe(true);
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

// Persona quick check, December 23, 2026: the start page's first bargain doubled the defence budget and made the
// Deutschlandticket free for half a wealth tax, about 93 bn € of new debt a year, and nothing said so before
// „Beschlossen“ (vision 3, meaningful agency: the stakes and trade-offs before commitment).
describe('what a package would do, before it is chosen', () => {
  const failed = autopilot(choose(startIdea(quickGovernment(42), 'Ich möchte die Vermögensteuer wieder einführen.', WEALTH_TAX), 'drafted'));
  const world = failed.state.world!;
  const routes = failed.fork!.routes!;
  const bargain = routes.find(route => route.id.startsWith('bargain'))!;

  it('projects a package against the rules in force, in the words the law will have once it is decided', () => {
    const projected = projectedEffects(world, draftChanges(world, bargain.draft))!;
    expect(projected.federal).toBeLessThan(-50);
    expect(projected.laender).toBeGreaterThan(0);
    expect(projected.lag).toBe(12);
    const lines = weightiestLines(lawEffectLines(projected));
    expect(lines.map(line => line.label)).toEqual(['Bundeshaushalt', 'Selbstständige & Mittelstand', 'Bedrohungsgefühl nach innen und außen']);
    expect(lines[0].text).toMatch(/^kostet \d+ Mrd\. € im Jahr$/);
    // Decided, the law says the same about the budget: one language before and after.
    const run = enactedBargain();
    const law = lawEffects(run.state.world!, run.state.world!.proposals!.find(proposal => proposal.id === run.proposals.at(-1))!)!;
    expect(weightiestLines(lawEffectLines(law)).map(line => line.label)).toEqual(lines.map(line => line.label));
    expect(Math.abs(law.federal! - projected.federal!)).toBeLessThan(5);
  });

  it('stands on the defeat card\'s options and the routes: the bargain names its cost, the idea alone who pays', () => {
    expect(bargain.effects?.[0]).toMatchObject({ label: 'Bundeshaushalt', tone: 'loss', text: expect.stringMatching(/^kostet \d+ Mrd\. € im Jahr$/) });
    const option = failed.fork!.options.find(entry => entry.id === bargain.id)!;
    expect(option.label).toMatch(/^Neu ansetzen: Tauschgeschäft/);
    expect(option.effects).toEqual(bargain.effects);
    // The idea alone: the Länder gain the tax, the self-employed pay it; the household line replaces the old one.
    const drafted = routes.find(route => route.id === 'drafted')!;
    expect(drafted.effects?.map(line => `${line.label}: ${line.text}`)).toEqual(['Länderhaushalte: bringt 11 Mrd. € im Jahr', 'Selbstständige & Mittelstand: −116 € im Monat']);
    expect(drafted.why).toBe('');
  });

  it('changes nothing it does not change, and leaves the annual budget to the budget cycle', () => {
    expect(projectedEffects(world, [])).toBeNull();
    const rate = world.institutions.wealth_tax.parameters.ratePct;
    expect(projectedEffects(world, [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: rate }])).toBeNull();
    const budget = Object.keys(world.institutions.budget_law.parameters)[0];
    expect(projectedEffects(world, [{ kind: 'set_parameter', institution: 'budget_law', parameter: budget, value: 1 }])).toBeNull();
  });

  it('says when it would work in full, and whether only after the election', () => {
    expect([0, 1, 2, 12, 18, 24, 13].map(lagWords)).toEqual([
      'gleich mit dem Beschluss', 'einen Monat nach dem Beschluss', 'rund zwei Monate nach dem Beschluss', 'rund ein Jahr nach dem Beschluss',
      'rund anderthalb Jahre nach dem Beschluss', 'rund 2 Jahre nach dem Beschluss', 'rund 13 Monate nach dem Beschluss',
    ]);
    const projected = projectedEffects(world, draftChanges(world, bargain.draft))!;
    const election = nextElectionRound(failed.state);
    expect(projectedTiming(world, projected, 5, election)).toEqual({ text: 'Voll wirksam rund ein Jahr nach dem Beschluss', afterElection: false });
    // Decided at the usual pace only a year before the election, it would still be phasing in when people vote.
    const late = election - world.meta.round - 6;
    expect(projectedTiming(world, projected, late, election).afterElection).toBe(true);
  });
});

describe('a law that builds homes (L10, T2)', () => {
  const start = (): World => {
    const budget = enactChanges(governmentState(2, 4).world!, [{ kind: 'set_parameter', institution: 'budget_law', parameter: 'enactedForYear', value: 2030 }], { id: 'budget', title: 'Haushalt' }).world;
    return stepWorld(budget);
  };
  const law = (world: World, bnPerYear: number): World => {
    const changes: WorldChange[] = [{ kind: 'set_parameter', institution: 'public_housing', parameter: 'bnPerYear', value: bnPerYear }];
    const next = enactChanges(world, changes, { id: 'homes', title: 'Wohnungsbau' }).world;
    const sourceLogId = next.institutions.public_housing.history.at(-1)!.sourceLogId;
    const bill = { id: 'bill:homes', title: 'Wohnungsbau', author: next.meta.player, changes, status: 'enacted', record: [{ round: next.meta.round }], createdRound: next.meta.round, sourceLogId } as unknown as Proposal;
    return { ...next, proposals: [...(next.proposals ?? []), bill] };
  };
  const bill = (world: World) => world.proposals!.find(proposal => proposal.id === 'bill:homes')!;
  const homes = (world: World) => lawEffectLines(lawEffects(world, bill(world))!).find(line => line.kind === 'homes')!;

  it('promises homes a year before the vote, and fewer per euro beyond what builders can add', () => {
    const lines = (value: number) => lawEffectLines(projectedEffects(start(), [{ kind: 'set_parameter', institution: 'public_housing', parameter: 'bnPerYear', value }])!);
    expect(lines(4).find(line => line.kind === 'homes')).toMatchObject({ label: 'Neue bezahlbare Wohnungen', text: '40.000 im Jahr', tone: 'gain' });
    expect(lines(20).find(line => line.kind === 'homes')!.text).toBe('125.000 im Jahr');
    expect(weightiestLines(lines(4)).map(line => line.kind)).toContain('homes');
  });

  it('says month by month what is funded, finished and lived in, and claims no effect before a home stands (multi-round)', () => {
    let world = law(start(), 4);
    let started = 0;
    for (let month = 1; month <= 20; month++) {
      world = stepWorld(world);
      const effects = lawEffects(world, bill(world))!;
      const line = homes(world);
      const { funded, building, completed } = effects.building!;
      expect(funded).toBeCloseTo(building + completed, 9);
      if (month < 18) {
        started = month;
        expect(effects.progress).toBe(0);
        expect(line.now).toMatch(/^[\d.]+ im Bau$/);
        expect(lawTiming(world, effects, 50).text).toBe('Gebaut wird schon, die ersten Wohnungen sind im Oktober 2026 fertig');
        // The money flows already; the problem has not eased yet.
        expect(effects.now!.federal!).toBeLessThan(0);
        expect(effects.now!.problems.every(problem => Math.abs(problem.push) < 1e-9)).toBe(true);
      } else {
        expect(effects.progress).toBe(1);
        expect(line.now).toMatch(/^[\d.]+ fertig, [\d.]+ im Bau$/);
      }
    }
    expect(started).toBe(17);
  });

  it('reports a building site in the month report, not a law that does nothing', () => {
    let world = law(start(), 4);
    for (let month = 0; month < 5; month++) world = stepWorld(world);
    const state = { ...governmentState(2, 4), world, round: roundDate(world.meta.round) };
    const line = monthReport(state)!.taking!.find(entry => entry.bill === 'Wohnungsbau')!;
    expect(line.text).toBe('Im Bau: Wohnungsbau');
    expect(line.detail).toContain('Neue bezahlbare Wohnungen: 17.000 im Bau');
  });
});

describe('a law that shifts who controls homes (L10, T2)', () => {
  const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
  const ready = stepWorld(enactChanges(governmentState(2, 4).world!, [set('budget_law', 'enactedForYear', 2060)], { id: 'budget', title: 'Haushalt' }).world);
  const lines = (...changes: WorldChange[]) => lawEffectLines(projectedEffects(ready, changes)!);

  it('names the homes that change owner and the tenants who get a say, as neither gain nor loss', () => {
    const [bought, sold] = [lines(set('public_home_trade', 'purchaseBn', 5)), lines(set('public_home_trade', 'saleThousand', 100))];
    expect(bought.find(line => line.kind === 'control')).toMatchObject({ label: 'Öffentliche Wohnungen', text: '30.000 mehr im Jahr', tone: 'neutral' });
    expect(sold.find(line => line.kind === 'control')).toMatchObject({ text: '100.000 weniger im Jahr', tone: 'neutral' });
    // The proceeds go to the Länder and their municipalities.
    expect(sold.find(line => line.kind === 'budget')).toMatchObject({ label: 'Länderhaushalte', text: 'bringt 17 Mrd. € im Jahr' });
    expect(lines(set('tenant_councils', 'say', 1)).map(line => [line.label, line.text, line.tone])).toEqual([
      ['Wohnungen mit Mieterrat', '2,7 Mio. mehr', 'neutral'],
      ['Deutscher Mieterbund', expect.stringMatching(/^\d+\.000 Eintritte mehr im Jahr$/), 'neutral'],
    ]);
  });

  it('says for a right at work who can win more members with it, or fewer (L10, T5)', () => {
    const union = (value: number) => lines(set('works_councils', 'say', value)).find(line => line.kind === 'control');
    expect(union(0.9)).toMatchObject({ label: 'Gewerkschaften', text: expect.stringMatching(/^\d+\.000 Eintritte mehr im Jahr$/), tone: 'neutral' });
    expect(union(0.1)).toMatchObject({ label: 'Gewerkschaften', text: expect.stringMatching(/^\d+\.000 Eintritte weniger im Jahr$/), tone: 'neutral' });
  });

  it('says what duties on goods from China cost at the till and do to industrial jobs, which depends on the wave (T5)', () => {
    const jobs = (world: World) => lawEffectLines(projectedEffects(world, [set('eu_china_tariffs', 'pct', 20)])!);
    const wave = { ...ready, variables: { ...ready.variables, 'geo.chinaSurge': 0.8 } };
    expect(jobs(wave).find(line => line.kind === 'jobs')).toMatchObject({ label: 'Stellen in der Industrie', text: expect.stringMatching(/^\d+\.000 mehr nach zwei Jahren$/), tone: 'gain' });
    expect(jobs(ready).find(line => line.kind === 'jobs')).toMatchObject({ text: expect.stringMatching(/^\d\.\d00 weniger nach zwei Jahren$/), tone: 'loss' });
    expect(jobs(wave).find(line => line.kind === 'households')).toMatchObject({ tone: 'loss' });
  });

  it('says month by month how far the councils already help, until the law works in full (multi-round)', () => {
    const changes = [set('tenant_councils', 'say', 1)];
    let world = enactChanges(ready, changes, { id: 'say', title: 'Mieterräte' }).world;
    const sourceLogId = world.institutions.tenant_councils.history.at(-1)!.sourceLogId;
    const bill = { id: 'bill:say', title: 'Mieterräte', author: world.meta.player, changes, status: 'enacted', record: [{ round: world.meta.round }], createdRound: world.meta.round, sourceLogId } as unknown as Proposal;
    let share = 0;
    for (let month = 1; month <= 11; month++) {
      world = stepWorld(world);
      const line = lawEffectLines(lawEffects(world, bill)!).find(entry => entry.label === 'Deutscher Mieterbund')!;
      expect(line.share).toBeGreaterThan(share);
      expect(line.share).toBeLessThan(1);
      share = line.share!;
    }
    expect(lawEffectLines(lawEffects(stepWorld(world), bill)!).every(line => line.now === undefined)).toBe(true);
  });
});
