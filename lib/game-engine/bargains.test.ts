// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { GameState } from '../types/game-state';
import type { WorldChange } from '../types/world';
import { GameLoop } from './GameLoop';
import { governmentState } from './test-helpers';
import { billBlockReason, draftChanges } from './bills';
import { adoptBargainSearches, bargainCost, bargainSearches, findBargains } from './bargains';
import { previewActs } from './world/legislation';
import { setModelValue } from './world/settings';

const loop = new GameLoop();
const month = (state: GameState): GameState => { const next = loop.advanceRound(state); return { ...next, campaign: { ...next.campaign, pendingDilemma: null } }; };
const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const WEALTH_TAX = [set('wealth_tax', 'ratePct', 1)];

describe('the grand bargain: what it would take to carry an idea (vision pillar 4, idea mode)', () => {
  it('finds packages that pass where the idea alone fails, with prices from the deciders\' own preferences', () => {
    const world = governmentState(2, 4).world!;
    const search = findBargains(world, WEALTH_TAX);
    // Alone the wealth tax fails at the Union's red line in the coalition committee.
    expect(search.alone?.passes).toBe(false);
    expect(search.alone?.failsAt).toBe('Koalitionsausschuss');
    expect(search.bargains.length).toBeGreaterThan(0);
    for (const bargain of search.bargains) {
      // Every package passes today when judged as an ordinary bill.
      const preview = previewActs(world, 'SPD', [{ kind: 'propose', changes: draftChanges(world, bargain.draft), title: bargain.title }])[0];
      expect(preview.passes, bargain.key).toBe(true);
      expect(bargain.preview.passes).toBe(true);
      // The idea stays in the package, as drafted or met halfway.
      const rate = bargain.draft.changes.find(change => change.institution === 'wealth_tax' && change.parameter === 'ratePct');
      expect(rate?.value).toBe(bargain.scale === 1 ? 1 : 0.5);
      // Prices are other rules, asked by parties the SPD deals with; the partner is among them.
      expect(bargain.asks.length).toBeGreaterThan(0);
      for (const ask of bargain.asks) {
        expect(`${ask.change.institution}.${ask.change.parameter}`).not.toBe('wealth_tax.ratePct');
        expect(ask.party).not.toBe('AFD');
        expect(ask.gain).toBeGreaterThan(0);
        expect(['coalition', 'bundestag', 'bundesrat']).toContain(ask.at);
      }
      expect(bargain.asks.some(ask => ask.party === 'CDU' && ask.at === 'coalition')).toBe(true);
      // What it costs the SPD is spelled out: its wings, red lines, a party conference, the budget.
      expect(bargain.cost.wings.map(wing => wing.id).sort()).toEqual(['jusos', 'parlamentarische_linke', 'seeheimer']);
      expect(bargain.cost.conference).toBeGreaterThanOrEqual(0);
      expect(bargain.cost.conference).toBeLessThanOrEqual(1);
      expect(bargain.cost.budget).not.toBeNull();
    }
    // Cheapest for the SPD first, and no package merely adds prices to a cheaper one.
    const ranks = search.bargains.map(bargain => bargain.cost.rank);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    for (const [index, bargain] of search.bargains.entries()) {
      for (const cheaper of search.bargains.slice(0, index)) {
        const own = new Set(bargain.asks.map(ask => `${ask.change.institution}.${ask.change.parameter}`));
        expect(cheaper.scale === bargain.scale && cheaper.asks.every(ask => own.has(`${ask.change.institution}.${ask.change.parameter}`))).toBe(false);
      }
    }
  });

  it('gives no place to a price that moves the same course by less and costs more: another security rule does not hide the way (December 24, 2026)', () => {
    const world = governmentState(2, 4).world!;
    const { baltic_presence, ...institutions } = world.institutions;
    expect(baltic_presence).toBeDefined();
    const packages = (at: typeof world) => findBargains(at, WEALTH_TAX).bargains.map(bargain => bargain.key);
    expect(packages(world)).toEqual(packages({ ...world, institutions }));
  });

  it('is deterministic and leaves the world untouched', () => {
    const world = governmentState(2, 4).world!;
    const before = JSON.stringify(world);
    const first = findBargains(world, WEALTH_TAX);
    const second = findBargains(world, WEALTH_TAX);
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
    expect(JSON.stringify(world)).toBe(before);
  });

  it('needs no bargain for an idea that passes with room to spare, secures one that passes only just, and says where packages stop', () => {
    const world = governmentState(2, 4).world!;
    const easy = findBargains(world, [set('retraining', 'bnPerYear', 2)]);
    expect(easy.alone?.passes).toBe(true);
    expect(easy.secure).toBe(true);
    expect(easy.bargains).toEqual([]);
    expect(easy.partial).toEqual([]);
    // A stricter rent regulation passes today, but only just: the search shows what would give it a cushion.
    const thin = findBargains(world, [set('rent_regulation', 'strictness', 0.6)]);
    expect(thin.alone?.passes).toBe(true);
    expect(thin.secure).toBe(false);
    expect(thin.bargains.length).toBeGreaterThan(0);
    // Abolishing the debt brake needs two thirds in both chambers: whatever the search finds, it is honest about it.
    const hard = findBargains(world, [set('debt_brake', 'inForce', 0)]);
    expect(hard.alone?.passes).toBe(false);
    for (const bargain of hard.partial) {
      expect(bargain.preview.passes).toBe(false);
      expect(bargain.preview.failsAt).toBeTruthy();
    }
    expect(hard.bargains.length + hard.partial.length).toBeGreaterThan(0);
  });

  it('measures the price against the idea alone', () => {
    const world = governmentState(2, 4).world!;
    const alone = bargainCost(world, WEALTH_TAX, WEALTH_TAX);
    expect(alone.price).toBeCloseTo(0, 9);
    expect(alone.lines).toEqual([]);
    // Cutting the pension level costs the SPD and crosses its red line on social security.
    const cut = bargainCost(world, WEALTH_TAX, [...WEALTH_TAX, set('pension_level', 'levelPct', 43)]);
    expect(cut.price).toBeLessThan(0);
    expect(cut.lines.map(line => line.label)).toContain('Kein Abbau der sozialen Sicherung');
    expect(cut.rank).toBeGreaterThan(alone.rank);
  });

  it('reads its own limits from the model values the player can adjust', () => {
    const world = governmentState(2, 4).world!;
    const standard = findBargains(world, WEALTH_TAX);
    expect(Math.max(...standard.bargains.map(bargain => bargain.asks.length))).toBeGreaterThan(1);
    // At most one price per package.
    const single = findBargains(setModelValue(world, 'bargains.maxPrices', 1), WEALTH_TAX);
    expect(single.bargains.every(bargain => bargain.asks.length <= 1)).toBe(true);
    // Asks never go further toward the asking party's ideal than the share the player allows.
    const modest = findBargains(setModelValue(world, 'bargains.maxShare', 0.25), WEALTH_TAX);
    expect(JSON.stringify(modest.bargains)).not.toBe(JSON.stringify(standard.bargains));
  });

  it('carries a package through its procedure once the player introduces it (multi-round)', () => {
    let state = governmentState(2, 4);
    const search = findBargains(state.world!, WEALTH_TAX);
    const bargain = search.bargains.find(entry => entry.fits) ?? search.bargains[0];
    expect(bargain).toBeDefined();
    expect(billBlockReason(state, bargain.draft)).toBeNull();
    state = loop.introduceBill(state, bargain.draft);
    const proposal = state.world!.proposals!.at(-1)!;
    expect(proposal.author).toBe('SPD');
    expect(proposal.changes).toHaveLength(bargain.draft.changes.length);
    // The deal was judged today; the months it takes can change moods, but the coalition committee decides at once.
    for (let round = 0; round < 12; round++) {
      state = month(state);
      const current = state.world!.proposals!.find(entry => entry.id === proposal.id)!;
      if (current.status !== 'pending') break;
    }
    const decided = state.world!.proposals!.find(entry => entry.id === proposal.id)!;
    expect(decided.record[0]).toMatchObject({ kind: 'coalition', passed: true });
    expect(decided.status).toBe('enacted');
    expect(state.world!.institutions.wealth_tax.parameters.ratePct).toBe(bargain.scale === 1 ? 1 : 0.5);
    for (const ask of bargain.asks) {
      expect(state.world!.institutions[ask.change.institution].parameters[ask.change.parameter]).toBe(ask.change.value);
    }
  });

  it('searches a world once per idea: a new idea\'s routes and its builder\'s offers share the search (December 23, 2026)', () => {
    const state = governmentState(2, 4);
    const first = findBargains(state.world!, WEALTH_TAX, { limit: 3 });
    expect(findBargains(state.world!, [set('wealth_tax', 'ratePct', 1)], { limit: 3 })).toBe(first);
    expect(findBargains(state.world!, WEALTH_TAX, { limit: 2 })).not.toBe(first);
    // A new month is a new world: it is searched anew. The same world built again finds the same packages.
    expect(findBargains(month(state).world!, WEALTH_TAX, { limit: 3 })).not.toBe(first);
    const again = findBargains(governmentState(2, 4).world!, WEALTH_TAX, { limit: 3 });
    expect(again).not.toBe(first);
    expect(JSON.stringify(again)).toBe(JSON.stringify(first));
  });

  it('a copy of the world on another thread takes the searches its original ran (December 23, 2026)', () => {
    const state = governmentState(2, 4);
    const ran = findBargains(state.world!, WEALTH_TAX, { limit: 3 });
    // The engine worker posts a structured clone of the world and of its searches.
    const copy = structuredClone(state.world!);
    const sent = structuredClone(bargainSearches(state.world!));
    adoptBargainSearches(copy, sent);
    const taken = findBargains(copy, WEALTH_TAX, { limit: 3 });
    expect(taken).toBe(sent[0][1]);
    expect(JSON.stringify(taken)).toBe(JSON.stringify(ran));
    // A search the copy ran itself stays.
    const other = structuredClone(state.world!);
    const own = findBargains(other, WEALTH_TAX, { limit: 3 });
    adoptBargainSearches(other, sent);
    expect(findBargains(other, WEALTH_TAX, { limit: 3 })).toBe(own);
  });
});
