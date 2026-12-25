// @vitest-environment node
import { expect, it } from 'vitest';
import { governmentState } from '../test-helpers';
import { scenario2025 } from '@/lib/game-data/scenario-2025';
import type { World } from '@/lib/types/world';
import { createWorld, enactChanges, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { councilVotes, changeImpact, qualifiedMajority } from './legislation';
import { actorsOfKind } from './model';
import { atlasLayer } from '../atlas';
import { voteResult, nextGaza, labStep, internationalEffects } from './international';

const fund = (world: World) => enactChanges(world, [set('budget_law', 'enactedForYear', 2026)], {id:'budget',title:'Haushalt'}).world;
const base = () => governmentState(2, 4).world!;
const months = (start: World, count: number) => {
  let world = start;
  while (count--) world = stepWorld(world);
  return world;
};
const set = (institution: string, parameter: string, value: number) => ({ kind: 'set_parameter' as const, institution, parameter, value });

it('national elections change actual Council votes on a fixed text without rerolling the country’s population', () => {
  const first = base();
  const after = months(first, 49);
  const changes = [set('eu_china_tariffs', 'pct', 20)];
  const votes = (w: World) => councilVotes(w, { author: 'SPD' }, changeImpact(first, changes), id => first.variables[id]);
  const before = votes(first), now = votes(after);
  const states = actorsOfKind(after, 'member_state');
  expect(states).toHaveLength(26);
  expect(states.some(a => now[a.id].vote !== before[a.id].vote)).toBe(true);
  for (const a of states) {
    expect(a.weight).toBe(first.actors[a.id].weight);
    expect(a.election!.next).toBeGreaterThan(after.meta.round);
    expect(a.election!.last?.seats).toBeGreaterThan(50);
    expect(Object.values(a.analogue!).reduce<number>((sum, n) => sum + (n ?? 0), 0)).toBeCloseTo(1);
  }
  expect(atlasLayer(after, 'europa').regions.FR.detail.rows.some(r => r.label.includes('Wahl'))).toBe(true);
  const replay = rebuildWorld(after, scenario2025('SPD'))!;
  expect(replay.international).toEqual(after.international);
  expect(replay.actors.ms_fr.election).toEqual(after.actors.ms_fr.election);
  expect(stepWorld(JSON.parse(JSON.stringify(after))).international).toEqual(stepWorld(after).international);
}, 60000);

it('old worlds stay on the original institutions and fixed governments', () => {
  const old = createWorld(scenario2025('SPD'), { ...base().meta.start!, model: 14 });
  const next = months(old, 3);
  expect(next.actors.ms_fr.election).toBeUndefined();
  expect(next.international).toBeUndefined();
  expect(next.institutions.gaza_relief).toBeUndefined();
  expect(next.institutions.compute_access).toBeUndefined();
  expect(next.institutions.shared_revenue).toBeUndefined();
  expect(atlasLayer(old, 'welt').themes.map(t => t.id)).toEqual(['weltlage','handel','buendnisse']);
});

it('counts elected votes, permanent abstentions and vetoes separately', () => {
  const votes = Array.from({ length: 15 }, (_, i) => ({ name: String(i), permanent: i < 5, vote: i >= 6 ? 'yes' as const : 'abstain' as const }));
  expect(voteResult(votes)).toMatchObject({ passed: true, yes: 9 });
  expect(voteResult(votes.slice(0,14))).toMatchObject({ passed: false });
  expect(voteResult([{ ...votes[0], vote: 'no' }, ...votes.slice(1)])).toMatchObject({ passed: false, veto: ['0'] });
});

it('funds aid through the budget but cannot buy access, dictate a vote or impose a truce', () => {
  const start = fund(base());
  expect(internationalEffects(start, [set('gaza_relief','bnPerYear',1)])[0]).toContain('37,4 %');
  const better = enactChanges(start, [set('gaza_relief', 'bnPerYear', 1)], { id: 'help', title: 'Nothilfe' }).world;
  const [a,b] = [start, better].map(w => months(w, 9));
  expect(b.variables['line.other']).toBeGreaterThan(a.variables['line.other']);
  expect(b.international!.gaza.supply).toBeGreaterThan(a.international!.gaza.supply);
  expect(b.international!.gaza.last!.votes).toHaveLength(15);
  expect(b.international!.gaza.last!.votes.map(v => v.name)).not.toContain('Deutschland');
  const g = start.international!.gaza;
  expect(nextGaza(start, g)).toEqual(stepWorld(start).international!.gaza);
});

it('competition and rates constrain investment and a funded alternative can shift adoption', () => {
  const start = fund(base());
  const labs = start.international!.labs;
  const easy = labStep(start, labs, 1, 0);
  const tight = labStep(start, labs, 8, 0);
  expect(tight[0].investment).toBeLessThan(easy[0].investment);
  const leader = labs.map((l,i) => i === 1 ? { ...l, capability: l.capability + 20 } : l);
  expect(labStep(start, leader, 1, 0)[0].investment).toBeGreaterThan(easy[0].investment);
  const waiting = months(enactChanges(base(), [set('compute_access','bnPerYear',4)], { id:'waiting', title:'Ohne Haushalt' }).world,4);
  expect(waiting.international!.stock).toBe(0);
  expect(internationalEffects(waiting, [set('compute_access','openPct',100)])[0]).toContain('wirkungslos');
  const change = enactChanges(start, [set('compute_access','bnPerYear',4)], { id: 'compute', title: 'Rechenleistung' }).world;
  const [a,b] = [start, change].map(w => months(w,18));
  expect(b.international!.independent).toBeGreaterThan(a.international!.independent);
  expect(b.international!.labs[0].investment).not.toEqual(a.international!.labs[0].investment);
  const access = (open: number) => months(enactChanges(b, [set('compute_access','openPct',open)], { id:'terms', title:'Zugang' }).world,8).international!;
  const publicAccess = access(100), contracts = access(0);
  expect(publicAccess.stock).toBe(contracts.stock);
  expect(publicAccess.independent).toBeGreaterThan(contracts.independent);
  expect(publicAccess.labs[1].investment).not.toBe(contracts.labs[1].investment);
  const stopped = enactChanges(b, [set('compute_access','bnPerYear',0)], { id:'stop', title:'Stopp' }).world;
  const later = months(stopped, 18);
  expect(later.international!.stock).toBeGreaterThan(0);
  expect(later.international!.stock).toBeLessThan(months(stopped, 7).international!.stock);
  expect(later.international!.independent).toBeGreaterThan(0);
  expect(b.international!.labs.reduce((s,l) => s+l.share,0)).toBeCloseTo(1);
  expect(b.international!.labs.every(l => l.cash >= 0)).toBe(true);
});

it('one national election can make and another undo a qualified majority on the same infrastructure proposal', () => {
  const opening = governmentState(2, 1).world!;
  // The same issue shift as the EU infrastructure fund in eu.test.ts. Freeze
  // everything except the 26 governments, including the German party proxies.
  const text = { ...changeImpact(opening, []), course: { infrastructure: 0.1 } };
  const ballot = (after: World) => {
    const actors = { ...opening.actors };
    for (const state of actorsOfKind(after, 'member_state')) actors[state.id] = state;
    const votes = councilVotes({ ...opening, actors }, { author: 'SPD' }, text);
    return { votes, ...qualifiedMajority(Object.values(votes)) };
  };
  const before = months(opening,24);
  const france = stepWorld(before);
  const poland = months(france,6);
  const a = ballot(before), b = ballot(france), c = ballot(poland);
  expect(a).toMatchObject({ yesStates: 15, passed: false });
  expect(a.yesShare).toBeLessThan(0.65);
  expect(b.votes.ms_fr.vote).toBe('yes');
  expect(b).toMatchObject({ yesStates: 16, passed: true });
  expect(ballot(months(france,5)).passed).toBe(true);
  expect(c.votes.ms_pl.vote).not.toBe('yes');
  expect(c.passed).toBe(false);
  expect(c.yesStates).toBeLessThan(15);
},30000);

it('a veto despite nine votes and a majority without local agreement are both possible', () => {
  const first = (seed: number) => months(governmentState(2, seed).world!, 3).international!.gaza;
  const veto = first(3);
  expect(voteResult(veto.last!.votes)).toEqual({ passed: false, yes: 11, veto: ['USA'] });
  for (const seed of [6,11]) {
    const g = first(seed);
    expect(voteResult(g.last!.votes).passed).toBe(true);
    expect(g.truce).toBe(false);
    expect(g.last!.israel).not.toBe(g.last!.hamas);
  }
  expect(first(1).truce).toBe(true);
});
