// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { WorldChange } from '../types/world';
import { quickGovernment } from './quick-start';
import { introducePackage, startIdea, stepMonth } from './idea';
import { buildBoard, groupOffersFor, offersFor, scorePackage } from './majority';
import { constitutionalRisk } from './world/legislation';
import { groupAccusative, groupDative } from './world/party-names';

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const CO2 = [set('co2_price', 'priceEur', 100)];
const RENT = [set('rent_regulation', 'strictness', 0.8)];

describe('associations as negotiating partners in the builder (December 14)', () => {
  const world = quickGovernment(42).world!;

  it('offers each group that would campaign against the idea what its own interests ask, and the deal ends its campaign', () => {
    const pure = buildBoard(world, CO2, 1, offersFor(world, CO2), [])!;
    expect(pure.campaigns.some(campaign => campaign.id === 'wirtschaftsverbaende' && campaign.stance === 'against')).toBe(true);
    const offers = groupOffersFor(world, CO2);
    const deal = offers.find(offer => offer.party === 'wirtschaftsverbaende')!;
    expect(deal.group).toBe(true);
    expect(deal.head).toBe('Angebot an die Wirtschaftsverbände');
    expect(CO2.some(change => change.institution === deal.ask.change.institution && change.parameter === deal.ask.change.parameter)).toBe(false);
    const board = buildBoard(world, CO2, 1, offersFor(world, CO2), [deal.id])!;
    // The world, not a flag, keeps the deal: with the price in the bill the group has no reason to campaign.
    expect(board.campaigns.some(campaign => campaign.id === 'wirtschaftsverbaende')).toBe(false);
    expect(board.chance).toBeGreaterThanOrEqual(pure.chance);
    expect(board.score.lines.some(line => line.label.startsWith('Zugeständnis an die Wirtschaftsverbände'))).toBe(true);
  });

  it('never offers a move that breaks the Basic Law, and names groups in German', () => {
    for (const idea of [CO2, RENT]) for (const offer of groupOffersFor(world, idea)) expect(constitutionalRisk(world, [...idea, offer.ask.change])).toEqual([]);
    expect(groupAccusative('Gewerkschaften')).toBe('die Gewerkschaften');
    expect(groupAccusative('Deutscher Mieterbund')).toBe('den Deutschen Mieterbund');
    expect(groupAccusative('Haus & Grund')).toBe('Haus & Grund');
    expect(['Gewerkschaften', 'Sozialverbände', 'Deutscher Mieterbund', 'Haus & Grund'].map(groupDative)).toEqual(['den Gewerkschaften', 'den Sozialverbänden', 'dem Deutschen Mieterbund', 'Haus & Grund']);
    expect(scorePackage(1, [{ partyName: 'Haus & Grund', cost: 6, group: true }], [], 1).lines[1].label).toBe('Zugeständnis an Haus & Grund');
  });

  it('multi-round: introduced with the deal, the bill draws no campaign from that group in the world; without it, it does', () => {
    const play = (withDeal: boolean) => {
      const state = quickGovernment(7);
      const deal = groupOffersFor(state.world!, RENT).find(offer => offer.party === 'wirtschaftsverbaende');
      const changes = withDeal && deal ? [...RENT, deal.ask.change] : RENT;
      let run = introducePackage(startIdea(state, 'Mietpreisbremse', RENT), changes, 'Mietrecht', 'Paket');
      run = stepMonth(run);
      const bill = run.state.world!.proposals!.find(proposal => proposal.id === run.proposals.at(-1))!;
      return { groups: (bill.campaigns ?? []).map(campaign => campaign.actor), feed: JSON.stringify(run.feed) };
    };
    expect(play(false).groups).toContain('wirtschaftsverbaende');
    const dealt = play(true);
    expect(dealt.groups).not.toContain('wirtschaftsverbaende');
    expect(play(true).feed).toBe(dealt.feed);
  }, 60000);
});
