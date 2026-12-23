// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { RedLineJudgement, WorldChange } from '../types/world';
import { quickGovernment } from './quick-start';
import { choose, debriefNarration, introducePackage, monthNarration, nextFork, startIdea, stepMonth, type IdeaRun, type NarrationAsk } from './idea';
import { gmNarrateRequestSchema } from '../modules/game-master';
import { coalitionChance, dayForm, decideStage, draftProposal, previewActs, procedureFor, withProcedure, withReactions, yesChance } from './world/legislation';
import { MAX_TALKS, NO_EFFECT, SHARES, TALK_COST, adoptBuilderAhead, bestBoard, boardMemo, buildBoard, builderAhead, defeatWords, enactedShare, findCarrier, gateFix, leverEffect, maxOffers, offersFor, officePackages, packageLines, prepareBuilder, scorePackage, shareLabel, startValues, talksFor, toggleOffer, type Board, type Levers } from './majority';
import { splitNumbers, withoutNumbers } from '../text/model-numbers';
import { dailyChallenge, dailyNumber, gateMarks, percent, shareText, streakOf } from './daily';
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
    for (const offer of offers.filter(entry => !entry.group)) expect(naysayers.has(offer.party) || offer.at === 'bundesrat', offer.id).toBe(true);
    // Gates after the first failure are marked as not reached.
    const first = pure.gates.findIndex(gate => gate.verdict === 'fail');
    if (first >= 0) expect(pure.gates.slice(first + 1).every(gate => !gate.reached)).toBe(true);
  });

  it('the share control says the rule in words, the numbers on tap (second audit: it showed "0,3 → 0,8 (Index 0–1)")', () => {
    const care = DAILY_IDEAS.find(idea => idea.id === 'care')!.changes;
    for (const share of [1, 0.75, 0.5, 0.25] as const) {
      const label = shareLabel(world, care, share);
      expect(withoutNumbers(label)).toMatch(/^Personalstandards in der Pflege: \S+ (etwas|deutlich|viel) höher$/);
      expect(splitNumbers(label).filter(part => part.kind === 'numbers').map(part => part.text).join()).toMatch(/→ .*Index 0–1/);
    }
    // A real amount is said the same way: no arrow outside the numbers.
    expect(withoutNumbers(shareLabel(world, MINIMUM_WAGE, 1))).not.toContain('→');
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

  it('counts as many concessions in the best package as the builder allows (December 23, 2026)', () => {
    // The day's wealth tax: with three concessions nothing carried, so the result called 0 points the best, and a
    // player who took a fourth made it law with 45.
    const number = Array.from({ length: DAILY_IDEAS.length }, (_, index) => index + 1).find(day => dailyChallenge(day).idea.id === 'wealth-tax')!;
    const challenge = dailyChallenge(number);
    const world = quickGovernment(challenge.seed).world!;
    const idea = challenge.idea.changes;
    const best = bestBoard(world, idea, offersFor(world, idea), talksFor(world, idea))!;
    expect(best.offers).toHaveLength(maxOffers(world));
    expect(best.today).toBe(true);
    expect(best.expected).toBeGreaterThan(0);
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

describe('the partner\'s form on the day: "knapp" is a real risk, and the board says how big (December 13)', () => {
  it('certain beyond the band, a weighted coin within it, a red line never bends', () => {
    const world = quickGovernment(42).world!;
    expect(yesChance(world, { score: 0.2, crossed: false })).toBe(1);
    expect(yesChance(world, { score: -0.2, crossed: false })).toBe(0);
    expect(yesChance(world, { score: 0, crossed: false })).toBeCloseTo(0.5);
    expect(yesChance(world, { score: 0.05, crossed: false })).toBeCloseTo(0.75);
    expect(yesChance(world, { score: -0.05, crossed: true })).toBe(0);
    const off = { ...world, settings: { ...(world.settings ?? {}), 'legislation.dayForm': 0 } };
    expect(yesChance(off, { score: 0.01, crossed: false })).toBe(1);
    expect(dayForm(off, 'spd')).toBe(0);
    // One form per party and month, from the seed: the same every time, within the band.
    for (const party of ['spd', 'cdu_csu']) {
      expect(dayForm(world, party)).toBe(dayForm(world, party));
      expect(Math.abs(dayForm(world, party))).toBeLessThanOrEqual(0.1);
    }
  });

  it('the decision on the day lands as often as the board\'s chance says, and says when the form tipped it', () => {
    const challenge = dailyChallenge(5);
    expect(challenge.idea.id).toBe('co2-price');
    const base = quickGovernment(challenge.seed).world!;
    const board = buildBoard(base, challenge.idea.changes, 1, [], [])!;
    const gate = board.gates.find(entry => entry.kind === 'coalition')!;
    // Knapp: with the voices it will draw (December 22), the Union decides the CO2 price by a hair, and the form on the day can tip it either way.
    expect(['tight', 'long']).toContain(gate.verdict);
    expect(gate.chance).toBeGreaterThan(0.2);
    expect(gate.chance).toBeLessThan(0.8);
    expect(board.chance).toBeCloseTo(board.gates.reduce((product, entry) => product * entry.chance, 1));
    expect(board.expected).toBe(Math.round(board.score.total * board.chance));
    const scope = withProcedure(base, procedureFor(base, board.changes)!);
    const proposal = draftProposal(scope, scope.meta.player, board.changes, board.title)!;
    expect(coalitionChance(scope, proposal)).toBeCloseTo(gate.chance);
    // The bill as the committee will meet it: with the campaigns and voices its introduction draws.
    const decided = withReactions(scope, proposal);
    expect(decided.voices?.length).toBeGreaterThan(0);
    const today = gate.verdict === 'tight';
    let yes = 0;
    let tipped = 0;
    const runs = 400;
    for (let seed = 1; seed <= runs; seed++) {
      const world = { ...scope, meta: { ...scope.meta, seed } };
      // The forecast never draws: without the day it is today's verdict.
      expect(decideStage(world, decided).passed).toBe(today);
      const record = decideStage(world, decided, undefined, { onTheDay: true });
      if (record.passed) yes++;
      if (record.passed !== today) {
        tipped++;
        expect(Object.values(record.votes!.byActor).some(vote => vote.reason.includes(`am Tag der Entscheidung knapp ${today ? 'dagegen' : 'dafür'}`))).toBe(true);
      }
    }
    expect(yes / runs).toBeGreaterThan(gate.chance - 0.08);
    expect(yes / runs).toBeLessThan(gate.chance + 0.08);
    expect(tipped).toBeGreaterThan(0);
  });

  it('the best package weighs the score by its chance, and a gamble shows on the share card', () => {
    const challenge = dailyChallenge(2);
    const world = quickGovernment(challenge.seed).world!;
    const offers = offersFor(world, challenge.idea.changes);
    const best = bestBoard(world, challenge.idea.changes, offers)!;
    for (const share of [1, 0.75, 0.5, 0.25] as const) {
      const board = buildBoard(world, challenge.idea.changes, share, offers, [])!;
      expect(best.expected).toBeGreaterThanOrEqual(board.expected);
    }
    expect(percent(0.004)).toBe(1);
    expect(percent(0.999)).toBe(99);
    expect(percent(1)).toBe(100);
    const text = shareText(challenge, { number: 2, ideaId: challenge.idea.id, enacted: false, score: 0, gates: ['failed', 'open', 'open'], share: 0, offers: 0, months: 1, gamble: { chance: 0.62, won: false } }, 1);
    expect(text).toContain('🎲 Zitterpartie verloren (62 %)');
  });
});

describe('talks in the builder: the team works the deciders before the vote (December 14)', () => {
  it('offers a talk with each decider, with the team\'s best free negotiator, and the gate answers at once', () => {
    const challenge = dailyChallenge(5);
    const world = quickGovernment(challenge.seed).world!;
    const talks = talksFor(world, challenge.idea.changes);
    const partner = talks.find(talk => talk.actor === 'CDU')!;
    expect(partner.why).toContain('Koalitionsausschuss');
    expect(partner.cost).toBe(TALK_COST);
    const without = buildBoard(world, challenge.idea.changes, 1, [], [])!;
    const withTalk = buildBoard(world, challenge.idea.changes, 1, [], [], talks, [partner.id])!;
    const gate = (board: typeof without) => board.gates.find(entry => entry.kind === 'coalition')!;
    expect(gate(without).chance).toBeLessThan(1);
    expect(gate(withTalk).chance).toBeGreaterThan(gate(without).chance);
    expect(withTalk.talks).toEqual([partner.id]);
    expect(withTalk.score.total).toBe(without.score.total - TALK_COST);
    expect(withTalk.score.lines.some(line => line.label.startsWith(`Gespräch: ${partner.personName} mit der CDU/CSU`))).toBe(true);
    // The best package weighs talks like concessions: it may take one, never more than the limit.
    const best = bestBoard(world, challenge.idea.changes, offersFor(world, challenge.idea.changes), talks)!;
    expect(best.talks.length).toBeLessThanOrEqual(MAX_TALKS);
    expect(best.expected).toBeGreaterThanOrEqual(withTalk.expected);
  });

  it('multi-round: the planned talk is held on the bill as it goes in, the decision weighs it, and replay is identical', () => {
    const play = () => {
      const challenge = dailyChallenge(5);
      const state = quickGovernment(challenge.seed);
      const world = state.world!;
      const talks = talksFor(world, challenge.idea.changes);
      const partner = talks.find(talk => talk.actor === 'CDU')!;
      let run = startIdea(state, challenge.idea.text, challenge.idea.changes);
      const board = buildBoard(world, challenge.idea.changes, 1, [], [], talks, [partner.id])!;
      run = introducePackage(run, board.changes, board.title, 'Dein Paket', [{ actor: partner.actor, person: partner.person, label: `${partner.personName} spricht mit ${partner.actorName}` }]);
      const bill = () => run.state.world!.proposals!.find(proposal => proposal.id === run.proposals[0])!;
      expect(bill().talks?.map(talk => [talk.actor, talk.person])).toEqual([[partner.actor, partner.person]]);
      expect(run.decisions.at(-1)?.fork).toBe('Gespräch');
      run = playOut(run);
      checkInvariants(run.state.world!);
      return { run, record: bill().record };
    };
    const first = play();
    const coalition = first.record.find(record => record.kind === 'coalition')!;
    expect(coalition.votes!.byActor.CDU.reason).toContain('Gespräch mit');
    const second = play();
    expect(second.run.state.world!.log.length).toBe(first.run.state.world!.log.length);
    expect(second.record.map(record => record.passed)).toEqual(first.record.map(record => record.passed));
  });
});

describe('what carries a package through the gate where it fails (persona run, December 22, 2026)', () => {
  const state = quickGovernment(42);
  const world = state.world!;
  const WEALTH_TAX: WorldChange[] = [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }];
  const throughGate = (idea: WorldChange[], fix: NonNullable<ReturnType<typeof gateFix>>, stage: number) => {
    const board = buildBoard(world, idea, fix.levers.share, offersFor(world, idea), fix.levers.offers, talksFor(world, idea), fix.levers.talks)!;
    return { board, gate: board.gates.find(gate => gate.stage === stage)! };
  };

  it('names the one lever that leaves the most points, and taking it carries the package through that gate', () => {
    const offers = offersFor(world, MINIMUM_WAGE);
    const talks = talksFor(world, MINIMUM_WAGE);
    const pure = buildBoard(world, MINIMUM_WAGE, 1, offers, [], talks, [])!;
    expect(pure.failsAt?.kind).toBe('coalition');
    const fix = gateFix(world, MINIMUM_WAGE, pure, { share: 1, offers: [], talks: [] }, offers, talks)!;
    expect(fix.kind).toBe('offer');
    const { board, gate } = throughGate(MINIMUM_WAGE, fix, pure.failsAt!.stage);
    expect(gate.verdict).not.toBe('fail');
    expect(board.score.total).toBe(fix.score);
    // Every other single lever that carries the gate leaves no more points.
    for (const offer of offers.filter(entry => fix.kind === 'offer' && entry.id !== fix.offer.id)) {
      const other = buildBoard(world, MINIMUM_WAGE, 1, offers, [offer.id], talks, [])!;
      if (other.gates.find(entry => entry.stage === pure.failsAt!.stage)?.verdict !== 'fail') expect(other.score.total).toBeLessThanOrEqual(fix.score);
    }
    // A package that passes needs nothing.
    expect(gateFix(world, MINIMUM_WAGE, board, fix.levers, offers, talks)).toBeNull();
  });

  it('a red line: no smaller share and no single offer carries it; the office\'s package does, and without one nothing is promised', () => {
    const offers = offersFor(world, WEALTH_TAX);
    const talks = talksFor(world, WEALTH_TAX);
    const pure = buildBoard(world, WEALTH_TAX, 1, offers, [], talks, [])!;
    expect(pure.failsAt?.kind).toBe('coalition');
    expect(gateFix(world, WEALTH_TAX, pure, { share: 1, offers: [], talks: [] }, offers, talks)).toBeNull();
    const packages = officePackages(startIdea(state, 'Ich möchte die Vermögensteuer wieder einführen.', WEALTH_TAX), offers);
    const fix = gateFix(world, WEALTH_TAX, pure, { share: 1, offers: [], talks: [] }, offers, talks, { presets: packages })!;
    expect(fix).toMatchObject({ kind: 'preset', label: expect.stringMatching(/^Tausch:/) });
    expect(throughGate(WEALTH_TAX, fix, pure.failsAt!.stage).gate.verdict).not.toBe('fail');
  });
});

describe('a package that carries, where no single lever does (persona quick check, December 23, 2026)', () => {
  const state = quickGovernment(42);
  const world = state.world!;
  const tax = (parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution: 'wealth_tax', parameter, value });
  // The start page's wealth tax, and as the Game Master read it on the persona's phone (a lower allowance, less relief for business assets).
  const IDEAS: Record<string, WorldChange[]> = { drafted: [tax('ratePct', 1)], read: [tax('ratePct', 0.75), tax('exemptionMEur', 1), tax('businessRelief', 0.3)] };
  const bare: Levers = { share: 1, offers: [], talks: [] };
  const lessOf = (levers: Levers): Levers[] => [
    ...levers.offers.map(id => ({ ...levers, offers: levers.offers.filter(other => other !== id) })),
    ...levers.talks.map(id => ({ ...levers, talks: levers.talks.filter(other => other !== id) })),
    ...(levers.share < 1 ? [{ ...levers, share: SHARES[SHARES.indexOf(levers.share) - 1] }] : []),
  ];

  it('over the Union\'s red line: finds one, keeps no lever it can do without, and the gate offers it before the office\'s packages', () => {
    for (const [name, idea] of Object.entries(IDEAS)) {
      const offers = offersFor(world, idea);
      const talks = talksFor(world, idea);
      const boardOf = boardMemo(world, idea, offers, talks);
      const pure = boardOf(1, [])!;
      expect(pure.failsAt?.kind, name).toBe('coalition');
      expect(gateFix(world, idea, pure, bare, offers, talks, { boardOf }), name).toBeNull();
      const carrier = findCarrier(world, idea, offers, talks, boardOf)!;
      const board = boardOf(carrier.share, carrier.offers, carrier.talks)!;
      expect(board.failsAt, name).toBeNull();
      expect(board.chance, name).toBe(1);
      expect(board.expected, name).toBeGreaterThan(0);
      // Each lever pulls its weight: without any one of them the package fails or is worth no more.
      for (const less of lessOf(carrier)) {
        const other = boardOf(less.share, less.offers, less.talks);
        expect(!other || other.chance === 0 || other.expected <= board.expected, `${name}: ${JSON.stringify(less)}`).toBe(true);
      }
      const presets = officePackages(startIdea(state, 'Ich möchte die Vermögensteuer wieder einführen.', idea), offers);
      expect(gateFix(world, idea, pure, bare, offers, talks, { presets, boardOf })?.kind, name).toBe('preset');
      expect(gateFix(world, idea, pure, bare, offers, talks, { presets, boardOf, carrier }), name).toEqual({ kind: 'package', levers: carrier, score: board.score.total, chance: 1 });
      // Once taken, the package needs nothing more.
      expect(gateFix(world, idea, board, carrier, offers, talks, { presets, boardOf, carrier }), name).toBeNull();
      // The same package however the boards were built before, and in the words of its cards.
      expect(findCarrier(world, idea, offers, talks), name).toEqual(carrier);
      const lines = packageLines(carrier, offers, talks);
      expect(lines[0], name).toMatch(/^(Deine ganze Idee|Drei Viertel deiner Idee|Die Hälfte deiner Idee|Ein Viertel deiner Idee)$/);
      expect(lines.some(line => /^Preis der CDU\/CSU: [^:]+$/.test(line)), name).toBe(true);
      expect(lines.join(' '), name).not.toMatch(/\d/);
    }
    // The drafted tax: the office's package halves the idea; the search's keeps all of it.
    const offers = offersFor(world, IDEAS.drafted);
    expect(findCarrier(world, IDEAS.drafted, offers, talksFor(world, IDEAS.drafted))!.share).toBe(1);
  });

  it('starts from the package that carried before a softer reading of a red line: the office\'s package is never worth less (December 23, 2026)', () => {
    const idea = IDEAS.drafted;
    const offers = offersFor(world, idea);
    const talks = talksFor(world, idea);
    const before = findCarrier(world, idea, offers, talks)!;
    const reading = (factor: number): RedLineJudgement[] => [{ actor: 'CDU', line: 'Keine Wiedereinführung der Vermögensteuer', factor, reason: '', round: world.meta.round, ruleFirmness: 1, model: 'test' }];
    const soft = boardMemo(world, idea, offers, talks, reading(0.6));
    const worth = (levers: Levers) => soft(levers.share, levers.offers, levers.talks)!;
    // The search's own first find under the softer line is half the idea, worth less than the package that carried before.
    const fresh = findCarrier(world, idea, offers, talks, soft)!;
    expect(worth(fresh).expected).toBeLessThan(worth(before).expected);
    // From that package it keeps at least its worth, and takes back what the package now does without.
    const seeded = findCarrier(world, idea, offers, talks, soft, before)!;
    expect(worth(seeded).chance).toBe(1);
    expect(worth(seeded).expected).toBeGreaterThanOrEqual(worth(before).expected);
    expect(seeded.offers.length + seeded.talks.length).toBeLessThanOrEqual(before.offers.length + before.talks.length);
    // A slightly harder line turns the package, which carried only just: the search mends it before it looks afresh (live
    // check, December 23, 2026: the Union's line ×1,08; afresh the office offered half the idea at −19 points, mended it
    // offers three quarters at +20).
    const firmer = boardMemo(world, idea, offers, talks, reading(1.08));
    const firm = (levers: Levers) => firmer(levers.share, levers.offers, levers.talks)!;
    expect(firm(before).chance).toBe(0);
    const mended = findCarrier(world, idea, offers, talks, firmer, before)!;
    expect(firm(mended).chance).toBe(1);
    expect(firm(mended).expected).toBeGreaterThan(firm(findCarrier(world, idea, offers, talks, firmer)!).expected);
    // Under a hard line nothing carries, with or without the old package.
    const hard = boardMemo(world, idea, offers, talks, reading(2));
    expect(findCarrier(world, idea, offers, talks, hard, before)).toBeNull();
    expect(findCarrier(world, idea, offers, talks, hard)).toBeNull();
    // A package from another idea's cards is no start.
    expect(findCarrier(world, idea, offers, talks, soft, { ...before, offers: ['nobody|nothing'] })).toEqual(fresh);
  });

  it('the package goes in and becomes law, month by month, and every month reaches the narrator', () => {
    for (const [name, idea] of Object.entries(IDEAS)) {
      const offers = offersFor(world, idea);
      const talks = talksFor(world, idea);
      const carrier = findCarrier(world, idea, offers, talks)!;
      const board = buildBoard(world, idea, carrier.share, offers, carrier.offers, talks, carrier.talks)!;
      const held = carrier.talks.map(id => talks.find(talk => talk.id === id)!).map(talk => ({ actor: talk.actor, person: talk.person, label: `${talk.personName} spricht mit ${talk.actorName}` }));
      let run = introducePackage(startIdea(state, 'Ich möchte die Vermögensteuer wieder einführen.', idea), board.changes, board.title, 'Dein Paket', held);
      const asks: NarrationAsk[] = [];
      for (let guard = 0; guard < 42 && run.outcome === 'running'; guard++) {
        if (run.fork) { run = choose(run, run.fork.options.find(option => option.id === 'proceed')?.id ?? run.fork.options[0].id); continue; }
        const fork = nextFork(run);
        if (fork) { run = { ...run, fork }; continue; }
        run = stepMonth(run);
        const asked = monthNarration(run);
        if (asked) asks.push(asked.ask);
      }
      const bill = run.state.world!.proposals!.find(proposal => proposal.id === run.proposals[0])!;
      expect(bill.record.map(record => `${record.kind}:${record.passed}`), name).toEqual(['coalition:true', 'cabinet:true', 'bundestag:true', 'bundesrat:true']);
      expect(bill.status, name).toBe('enacted');
      expect(run.outcome, name).toBe('enacted');
      expect(() => checkInvariants(run.state.world!), name).not.toThrow();
      // The narrator gets every month and the end within the request's limits, in words (the live check on December 23,
      // 2026: the committee's reasons on the drafted tax's package ran past 500 characters, and the route refused the month).
      expect(asks.length, name).toBeGreaterThan(2);
      for (const ask of [...asks, debriefNarration(run)!]) {
        expect(gmNarrateRequestSchema.safeParse({ task: 'narrate', ...ask }).success, `${name}: ${ask.month}`).toBe(true);
        expect(ask.facts.join(' '), name).not.toContain('Festigkeit');
      }
    }
  });

  it('takes the package over a single lever where the package is worth more, and keeps the lever where it is worth as much (persona quick check after PR 112)', () => {
    const idea = (id: string) => DAILY_IDEAS.find(entry => entry.id === id)!.changes;
    const judged = (changes: WorldChange[]) => {
      const offers = offersFor(world, changes);
      const talks = talksFor(world, changes);
      const boardOf = boardMemo(world, changes, offers, talks);
      const pure = boardOf(1, [])!;
      const single = gateFix(world, changes, pure, bare, offers, talks, { boardOf })!;
      const carrier = findCarrier(world, changes, offers, talks, boardOf)!;
      const after = (levers: Levers) => boardOf(levers.share, levers.offers, levers.talks)!;
      return { single, carrier, after, fix: gateFix(world, changes, pure, bare, offers, talks, { boardOf, carrier }) };
    };
    // The pension level: the best single lever is a quarter of the idea, and the day stays a long shot; two concessions
    // carry all of it for certain.
    const pension = judged(idea('pension-level'));
    expect(pension.single).toMatchObject({ kind: 'share', levers: { share: 0.25 } });
    expect(pension.after(pension.single.levers).chance).toBeLessThan(0.5);
    expect(pension.fix).toEqual({ kind: 'package', levers: pension.carrier, score: pension.after(pension.carrier).score.total, chance: 1 });
    expect(pension.after(pension.carrier).expected).toBeGreaterThan(pension.after(pension.single.levers).expected);
    // The climate dividend: a talk turns the committee into a long shot; one concession carries it.
    const climate = judged(idea('climate-dividend'));
    expect(climate.single.kind).toBe('talk');
    expect(climate.fix?.kind).toBe('package');
    // The minimum wage: one concession carries it the whole way, and the package is that concession.
    const wage = judged(MINIMUM_WAGE);
    expect(wage.single.kind).toBe('offer');
    expect(wage.after(wage.single.levers).chance).toBe(1);
    expect(wage.fix).toEqual(wage.single);
  });

  it('where none carries, it says so, and what bringing it in anyway costs at that gate', () => {
    const idea = [tax('ratePct', 3)];
    const offers = offersFor(world, idea);
    const talks = talksFor(world, idea);
    const pure = buildBoard(world, idea, 1, offers, [], talks, [])!;
    expect(pure.failsAt?.kind).toBe('coalition');
    expect(findCarrier(world, idea, offers, talks)).toBeNull();
    expect(gateFix(world, idea, pure, bare, offers, talks, { carrier: null })).toBeNull();
    expect(defeatWords(pure.failsAt!)).toBe('Bringst du es so ein, sagt die CDU/CSU im Koalitionsausschuss Nein – das merkt sie sich, und die Presse schreibt von deiner Niederlage.');
    // Past the committee, the Länder: no partner to remember it, only the press.
    const read = IDEAS.read;
    const readOffers = offersFor(world, read);
    const readTalks = talksFor(world, read);
    const later = buildBoard(world, read, 1, readOffers, ['CDU|migration_policy.strictness', 'CDU|defence_budget.pctGdp'], readTalks, ['CDU|spd-lorenz'])!;
    expect(later.failsAt?.kind).toBe('bundesrat');
    expect(defeatWords(later.failsAt!)).toBe(`Bringst du es so ein, scheitert es ${later.failsAt!.phrase}, und die Presse schreibt von deiner Niederlage.`);
  });
});

describe('what a concession does, on its card before it is chosen (persona run, December 22, 2026)', () => {
  const world = quickGovernment(42).world!;
  const WEALTH_TAX: WorldChange[] = [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }];
  const standing = (board: Board) => (board.chance <= 0 ? 0 : board.chance < 1 ? 1 + board.chance : board.secure ? 3 : 2.5);
  // No gate turns or changes its odds, and where a gate fails its count stands (a vote more or less where it passes anyway is no news).
  const sameGates = (a: Board, b: Board) => a.gates.every(gate => {
    const other = b.gates.find(entry => entry.stage === gate.stage)!;
    const failing = gate.verdict === 'fail' || other.verdict === 'fail';
    return other.verdict === gate.verdict && Math.abs(other.chance - gate.chance) < 0.005 && (!failing || (other.yes === gate.yes && other.no === gate.no));
  });

  it('a price that carries says so, and a price the package no longer needs says that nothing moves', () => {
    const offers = offersFor(world, MINIMUM_WAGE);
    const boardOf = boardMemo(world, MINIMUM_WAGE, offers);
    const pure = boardOf(1, [])!;
    expect(pure.failsAt?.kind).toBe('coalition');
    const asylum = offers.find(offer => offer.id === 'CDU|migration_policy.strictness')!;
    const withIt = boardOf(1, [asylum.id])!;
    const effect = leverEffect(pure, withIt, { party: asylum.party, name: asylum.partyName });
    expect(effect).toEqual({ kind: 'carries', text: 'Damit trägt es – mit Puffer' });
    expect(withIt.chance).toBe(1);
    // Chosen, the same price reads the same from the other side: what taking it out would lose.
    expect(leverEffect(boardOf(1, [])!, withIt, { party: asylum.party, name: asylum.partyName })).toEqual(effect);
    // With the partner won, a second price of the same party moves nothing: it would only cost points.
    const defence = offers.find(offer => offer.id.startsWith('CDU|') && offer.id !== asylum.id && !offer.group)!;
    const both = boardOf(1, toggleOffer(offers, [asylum.id], defence.id, maxOffers(world)))!;
    expect(leverEffect(withIt, both, { party: defence.party, name: defence.partyName })).toEqual({ kind: 'none', text: NO_EFFECT });
    expect(sameGates(withIt, both)).toBe(true);
  });

  it('a red line: every price of the partner brings it closer and none is enough alone; a price at a gate already passed moves nothing', () => {
    const offers = offersFor(world, WEALTH_TAX);
    const boardOf = boardMemo(world, WEALTH_TAX, offers);
    const pure = boardOf(1, [])!;
    expect(pure.failsAt?.kind).toBe('coalition');
    const partner = pure.blockers!.find(entry => entry.at === 'coalition')!;
    const prices = offers.filter(offer => offer.party === partner.party);
    expect(prices.length).toBeGreaterThan(1);
    for (const offer of prices) {
      const withIt = boardOf(1, [offer.id])!;
      const effect = leverEffect(pure, withIt, { party: offer.party, name: offer.partyName });
      expect(effect.kind, offer.id).toBe('closer');
      expect(effect.text).toMatch(/^Die CDU\/CSU rückt (deutlich |ein Stück )?näher – allein reicht es nicht$/);
      expect(withIt.failsAt?.stage).toBe(pure.failsAt!.stage);
      expect(withIt.blockers!.find(entry => entry.party === offer.party)!.margin).toBeGreaterThan(partner.margin);
    }
    const others = offers.filter(offer => !offer.group && offer.party !== partner.party);
    for (const offer of others) {
      const withIt = boardOf(1, [offer.id])!;
      if (sameGates(pure, withIt)) expect(leverEffect(pure, withIt, { party: offer.party, name: offer.partyName })).toEqual({ kind: 'none', text: NO_EFFECT });
    }
    // An offer to an interest group buys its quiet, and says so when no vote moves.
    for (const offer of offers.filter(entry => entry.group)) {
      const effect = leverEffect(pure, boardOf(1, [offer.id])!, { party: offer.party, name: offer.partyName, group: true });
      expect(effect.text, offer.id).toMatch(/^Hält .+ still/);
    }
  });

  it('every card tells the truth about the two boards, for every daily idea and every offer', () => {
    let cards = 0;
    for (let number = 1; number <= 12; number++) {
      const challenge = dailyChallenge(number);
      const base = quickGovernment(challenge.seed).world!;
      const idea = challenge.idea.changes;
      const offers = offersFor(base, idea);
      const boardOf = boardMemo(base, idea, offers);
      const pure = boardOf(1, [])!;
      for (const offer of offers) {
        const withIt = boardOf(1, [offer.id])!;
        const { kind } = leverEffect(pure, withIt, { party: offer.party, name: offer.partyName, group: offer.group });
        cards++;
        const label = `${challenge.idea.id}: ${offer.id}`;
        if (kind === 'carries') expect(withIt.chance, label).toBe(1);
        if (kind === 'carries' || kind === 'opens') expect(standing(withIt) > standing(pure) || (withIt.failsAt?.stage ?? Infinity) > (pure.failsAt?.stage ?? Infinity), label).toBe(true);
        if (kind === 'hurts') expect(standing(withIt) < standing(pure) || (withIt.failsAt?.stage ?? Infinity) < (pure.failsAt?.stage ?? Infinity), label).toBe(true);
        if (kind === 'closer' || kind === 'weaker' || kind === 'none') expect(withIt.failsAt?.stage, label).toBe(pure.failsAt?.stage);
        // Closer within a gamble may raise its chance; otherwise the package's verdict holds.
        if (kind === 'closer') expect(standing(withIt) === standing(pure) || (pure.chance > 0 && withIt.chance > pure.chance && withIt.chance < 1), label).toBe(true);
        if (kind === 'weaker' || kind === 'none') expect(standing(withIt), label).toBe(standing(pure));
        if (kind === 'none') expect(sameGates(pure, withIt), label).toBe(true);
      }
    }
    expect(cards).toBeGreaterThan(30);
  }, 60_000);

  it('a board is built once per set of levers, the same as built by hand, and the lever at the failing gate reads through it', () => {
    const offers = offersFor(world, MINIMUM_WAGE);
    const talks = talksFor(world, MINIMUM_WAGE);
    const boardOf = boardMemo(world, MINIMUM_WAGE, offers, talks);
    const first = boardOf(1, [offers[0].id]);
    expect(boardOf(1, [offers[0].id])).toBe(first);
    expect(first).toEqual(buildBoard(world, MINIMUM_WAGE, 1, offers, [offers[0].id], talks, []));
    const pure = boardOf(1, [])!;
    const levers = { share: 1 as const, offers: [], talks: [] };
    expect(gateFix(world, MINIMUM_WAGE, pure, levers, offers, talks, { boardOf })).toEqual(gateFix(world, MINIMUM_WAGE, pure, levers, offers, talks));
  });
});

describe('the builder\'s work done ahead by the engine worker (December 23, 2026)', () => {
  it('works out what the first frame judges, and a builder on the copied world judges none of it again', () => {
    const pension = DAILY_IDEAS.find(entry => entry.id === 'pension-level')!;
    const run = startIdea(quickGovernment(42), pension.text, pension.changes);
    const ahead = prepareBuilder(run, { carrier: true })!;
    expect(ahead.carrier).not.toBeUndefined();
    // The worker's answer arrives as a copy, on a copy of the world; this thread adopts it there.
    const copy = structuredClone({ run, ahead });
    const world = copy.run.state.world!;
    const idea = copy.run.changes;
    adoptBuilderAhead(world, copy.ahead);
    const offers = offersFor(world, idea);
    expect(offers).toBe(copy.ahead.offers);
    // What a fresh world computes: the same offers, boards and package.
    const fresh = startIdea(quickGovernment(42), pension.text, pension.changes);
    const freshWorld = fresh.state.world!;
    const freshOffers = offersFor(freshWorld, fresh.changes);
    const freshTalks = talksFor(freshWorld, fresh.changes);
    expect(JSON.stringify(offers)).toBe(JSON.stringify(freshOffers));
    const talks = talksFor(world, idea);
    const boardOf = boardMemo(world, idea, offers, talks);
    const bare = boardOf(1, [], []);
    expect(bare).toBe(copy.ahead.boards.find(([key]) => key === '1||')![1]);
    expect(JSON.stringify(bare)).toBe(JSON.stringify(buildBoard(freshWorld, fresh.changes, 1, freshOffers, [], freshTalks, [])));
    expect(copy.ahead.carrier).toEqual(findCarrier(freshWorld, fresh.changes, freshOffers, freshTalks));
    // The first frame: every single lever's effect and the gate's remedy, all from the boards worked out ahead.
    const known = new Map(copy.ahead.boards);
    const counted = boardMemo(world, idea, offers, talks, undefined, known);
    const before = known.size;
    const limit = maxOffers(world);
    for (const offer of offers) counted(1, toggleOffer(offers, [], offer.id, limit), []);
    for (const talk of talks) counted(1, [], [talk.id]);
    const fix = gateFix(world, idea, bare!, { share: 1, offers: [], talks: [] }, offers, talks, { presets: officePackages(copy.run, offers), boardOf: counted, carrier: copy.ahead.carrier ?? null });
    expect(fix?.kind).toBe('package');
    expect(known.size).toBe(before);
  });

  it('serves only the idea it was worked out for, and not once the run knows readings', () => {
    const run = startIdea(quickGovernment(42), 'Mindestlohn auf 15 Euro', MINIMUM_WAGE);
    const ahead = prepareBuilder(run, { carrier: false })!;
    // The day's builder searches no carrying package: none is worked out ahead.
    expect('carrier' in ahead).toBe(false);
    const world = run.state.world!;
    adoptBuilderAhead(world, ahead);
    expect(builderAhead(world, MINIMUM_WAGE)).toBe(ahead);
    expect(builderAhead(world, [{ kind: 'set_parameter', institution: 'minimum_wage', parameter: 'hourlyEur', value: 14 }])).toBeNull();
    const reading = { actor: 'CDU', line: 'Mindestlohn', factor: 1.3, reason: 'Test', model: 'test' } as unknown as RedLineJudgement;
    expect(builderAhead(world, MINIMUM_WAGE, [reading])).toBeNull();
    // A run past its first package gets nothing worked out ahead.
    expect(prepareBuilder({ ...run, proposals: ['bill-1'] }, { carrier: true })).toBeNull();
  });
});
