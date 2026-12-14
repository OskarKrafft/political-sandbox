// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import type { Proposal, World, WorldChange } from '@/lib/types/world';
import { governmentState } from './test-helpers';
import { formWithoutPlayer } from './formation';
import { applyActs, stepWorld } from './world/engine';
import { decideStage, draftProposal, governmentPays } from './world/legislation';
import { bundesratPrices } from './opposition';
import { bundesratDilemma } from '../game-data/opposition-events';

/*
 * A price for the Länder's consent (December 14, 2026; Art. 77 Abs. 2 GG):
 * an opposition party whose Länder decide a government's consent law can
 * name what it wants in return. The mediation committee tries a package with
 * that price first — if the government still wants its bill with it and the
 * Länder carry it on their own judgement — before it weakens the bill.
 */

const toElection = (world: World): World => {
  const round = world.meta.electionRound!;
  let current = world;
  while (current.meta.round < round) current = stepWorld(current);
  return current;
};

/** Lower basic income support: a consent law (the Jobcenter run by Länder and municipalities), drafted by the government. */
const TAX_CUT: WorldChange[] = [{ kind: 'set_parameter', institution: 'basic_income_support', parameter: 'generosity', value: 0.4 }];

let opposition: World;
beforeAll(() => { opposition = formWithoutPlayer(toElection(governmentState(2, 42).world!)); });

function atBundesrat(world: World, changes: WorldChange[] = TAX_CUT, title = 'Bürgergeldreform der Regierung'): { world: World; proposal: Proposal } {
  const author = world.meta.governingParties[0];
  const draft = draftProposal(world, author, changes, title)!;
  const stage = world.procedures![draft.procedure].stages.findIndex(entry => entry.kind === 'bundesrat');
  const proposal: Proposal = { ...draft, id: 'gov-bill', sourceLogId: 'gov-bill', stage, stageStartedRound: world.meta.round };
  return { world: { ...world, proposals: [...(world.proposals ?? []), proposal] }, proposal };
}

describe('a price for the Länder\'s consent', () => {
  it('offers prices the player wants, the government would pay and the Länder carry', () => {
    const { world, proposal } = atBundesrat(opposition);
    const prices = bundesratPrices(world, proposal);
    console.log(prices.map(price => `${price.label} @${price.scale} gain ${price.gain.toFixed(2)}`));
    expect(prices.length).toBeGreaterThan(0);
    for (const price of prices) {
      expect(price.gain).toBeGreaterThan(0);
      expect(proposal.changes.some(change => change.institution === price.change.institution)).toBe(false);
    }
    const dilemma = bundesratDilemma(world, proposal);
    const choice = dilemma.choices.find(entry => entry.id === 'price')!;
    expect(choice.title).toMatch(/^Einen Preis verlangen: /);
    expect(choice.acts[0]).toMatchObject({ kind: 'line', vote: 'no', price: [prices[0].change] });
  });

  it('blocks, then the mediation committee buys the Länder with the package; the Länder pass it and the price becomes law (multi-round)', () => {
    const { world, proposal } = atBundesrat(opposition);
    const price = bundesratPrices(world, proposal)[0];
    const lined = applyActs(world, 'SPD', [{ kind: 'line', proposal: proposal.id, vote: 'no', price: [price.change] }], { id: 'line:price', title: 'Preis' }).world;
    const find = (current: World) => current.proposals!.find(entry => entry.id === proposal.id)!;
    expect(find(lined).prices?.SPD).toEqual([price.change]);
    expect(decideStage(lined, find(lined)).passed).toBe(false);
    let next = lined;
    for (let month = 0; month < 3 && !find(next).mediated; month++) next = stepWorld(next);
    const mediated = find(next);
    expect(mediated.mediated).toMatchObject({ price: 'SPD' });
    expect(mediated.changes).toEqual(expect.arrayContaining([price.change]));
    expect(mediated.prices).toBeUndefined();
    expect(governmentPays(next, mediated.changes)).toBe(true);
    expect(next.log.some(entry => entry.kind === 'decision' && entry.description.includes('Paket mit dem Preis der SPD'))).toBe(true);
    for (let month = 0; month < 4 && find(next).status === 'pending'; month++) next = stepWorld(next);
    expect(find(next).status).toBe('enacted');
    const change = price.change as Extract<WorldChange, { kind: 'set_parameter' }>;
    expect(next.institutions[change.institution].parameters[change.parameter]).toBeCloseTo(change.value);
  });

  it('withdraws the price with any other line', () => {
    const { world, proposal } = atBundesrat(opposition);
    const price = bundesratPrices(world, proposal)[0];
    const lined = applyActs(world, 'SPD', [{ kind: 'line', proposal: proposal.id, vote: 'no', price: [price.change] }], { id: 'line:price', title: 'Preis' }).world;
    const free = applyActs(lined, 'SPD', [{ kind: 'line', proposal: proposal.id, vote: 'free' }], { id: 'line:free', title: 'Frei' }).world;
    expect(free.proposals!.find(entry => entry.id === proposal.id)!.prices).toBeUndefined();
  });
});
