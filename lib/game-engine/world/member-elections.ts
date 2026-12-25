/** Model 15, G23. One hundred representative seats per national electorate.
 * Today's cabinet votes today, the new one takes over for the next month.
 * No general election here changes the EP or Berlin's electoral clock. */
import type { MemberElection } from '@/lib/types/world';
import { analogueOf, FAMILIES, familyLabel } from '@/lib/game-data/scenario-2025/europe';
import type { MechanicDefinition } from './context';
import { allocateSeats, normaliseShares } from './elections';
import { actorsOfKind } from './model';
import { seededHash } from './people-model';
import { model } from './settings';

export const cabinetName = (cabinet: Record<string, number>) =>
  Object.keys(cabinet).sort((a,b) => cabinet[b] - cabinet[a]).map(id => familyLabel[id]).join(' · ');

// G23: the strongest family with a majority in reach takes the closest partners.
// The distance is an estimate on a single axis, not a cordon sanitaire.
export function formCabinet(shares: Record<string, number>) {
  const seats = allocateSeats(shares, 100, 0, []);
  const order = FAMILIES.filter(f => seats[f] > 0).sort((a,b) => seats[b] - seats[a] || shares[b] - shares[a]);
  const distance = (f: typeof order[number]) => Math.abs(FAMILIES.indexOf(f) - FAMILIES.indexOf(order[0]));
  const partners = [...order].sort((a,b) => distance(a) - distance(b));
  const members: string[] = [];
  let total = 0;
  for (const f of partners) {
    if (total > 50) break;
    members.push(f);
    total += seats[f];
  }
  return { cabinet: Object.fromEntries(members.map(f => [f, seats[f] / total])), seats: total };
}

function electionResult(current: MemberElection, salt: number, round: number, seed: number, climate: number, volatility: number) {
  const raw = FAMILIES.map((family, i) => {
    const local = 2 * seededHash(seed, round, salt + 103 * i) / 4294967296 - 1;
    const record = current.cabinet[family] ? climate : 0;
    return [family, Math.max(1, current.shares[family]) * Math.exp(local * volatility + record)];
  });
  const shares = normaliseShares(Object.fromEntries(raw));
  const { cabinet, seats } = formCabinet(shares);
  return { next: round + current.term, term: current.term, cabinet, shares,
    last: { round, seats, before: cabinetName(current.cabinet), climate } };
}

export const memberElections: MechanicDefinition = {
  id: 'member_elections', label: 'Nationale Wahlen in der EU', phase: 87,
  reads: ['euro.restInflation','euro.restOutputGap'], writes: [], assumptions: [],
  capabilities: ['actors','log'],
  run(ctx) {
    const { world } = ctx;
    const { round, seed } = world.meta;
    for (const state of actorsOfKind(world, 'member_state')) {
      const current = state.election;
      if (!current || current.next > round) continue;
      const c = model(world);
      const gap = ctx.get('euro.restOutputGap');
      const prices = Math.max(0, ctx.get('euro.restInflation') - c.fiscal.inflationTarget);
      const climate = Math.tanh((gap - prices) / 3) * c.eu.electionEconomy * (state.traits.euro ? 1 : 0.5);
      const salt = [...state.id].reduce((n, ch) => Math.imul(n, 31) + ch.charCodeAt(0), 41);
      const election = electionResult(current, salt, round, seed, climate, c.eu.electionSwing);
      ctx.setMemberGovernment(state.id, election, analogueOf(election.cabinet));
      const name = cabinetName(election.cabinet);
      ctx.appendLog({
        id: `member-election:${state.id}:${round}`, kind: 'decision', round, actor: state.id,
        title: `Wahl in ${state.displayName} · ${name}`,
        description: `Bisher regierten ${election.last.before}. ${name} mit ${election.last.seats} von 100 Modellsitzen bestimmen künftig die Stimme im Rat. ${climate < -0.01 ? 'Die Wirtschaftslage belastete die bisherige Regierung.' : climate > 0.01 ? 'Die Wirtschaftslage half der bisherigen Regierung.' : 'Die Wirtschaftslage spielte kaum eine Rolle.'}`,
        tone: 'neutral', shares: election.shares,
      });
    }
  },
};
