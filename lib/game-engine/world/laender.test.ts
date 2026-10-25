// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { refusesCooperation } from './legislation';
import { bundesratBlocs, landsView } from '../laender-view';
import { governsWith, landCoalition, landElectionToday, landShares, upcomingLandElections } from './laender';
import { partyIds } from './model';

const sum = (values: Record<string, number>) => Object.values(values).reduce((total, value) => total + value, 0);
const stepTo = (world: World, round: number) => { let current = world; while (current.meta.round < round) current = stepWorld(current); return current; };

describe('Landtag elections (G32: the Länder are not fixed)', () => {
  it('starts every Land from its 2025 result and keeps the real calendar', () => {
    const world = governmentState(2, 42).world!;
    for (const land of landsView(world)) expect(sum(landShares(world, land.actor))).toBeCloseTo(100, 6);
    // The CSU counted with its partner in government, the Freie Wähler.
    expect(world.variables['reference.landPoll.land.by.CDU']).toBe(41.5);
    const next = Object.fromEntries(upcomingLandElections(world).map(entry => [entry.land, entry.round]));
    // Round 0 is January 2025: Baden-Württemberg and Rheinland-Pfalz in March 2026, three Länder in September 2026, Hamburg in 2030.
    expect(next).toMatchObject({ 'land.bw': 14, 'land.rp': 14, 'land.st': 20, 'land.mv': 20, 'land.be': 20, 'land.hb': 28, 'land.by': 45, 'land.th': 56, 'land.hh': 62 });
    expect(upcomingLandElections(world)[0].name).toMatch(/^(Baden-Württemberg|Rheinland-Pfalz)$/);
  });

  it('forms Land governments the way the parliament allows: the strongest party able to lead a majority, never across a firewall, else a minority', () => {
    const world = governmentState(2, 42).world!;
    // The leader takes the partners it prefers among majorities without a superfluous member.
    const plain = landCoalition(world, { CDU: 40, SPD: 25, GRUNE: 20, AFD: 15 });
    expect(plain.leader).toBe('CDU');
    expect(plain.minority).toBe(false);
    expect(plain.seats).toBeGreaterThanOrEqual(51);
    expect(plain.parties).not.toContain('AFD');
    // The strongest party nobody governs with does not lead; a bloc without it forms, as a minority if it must.
    const east = landCoalition(world, { AFD: 45, CDU: 25, BSW: 12, LINKE: 10, SPD: 8 });
    expect(east.parties).not.toContain('AFD');
    expect(east.minority).toBe(true);
    // In the decisive ballot the others elect the Union's candidate; it governs with the partners it can (as in Thuringia, 2024).
    expect(east).toMatchObject({ leader: 'CDU', parties: ['CDU', 'BSW', 'SPD'], seats: 45 });
    // Even when the Linke is stronger than the Union: it elects the candidate the widest camp accepts rather than split the vote.
    const split = landCoalition(world, { AFD: 46, LINKE: 18, CDU: 16, BSW: 12, SPD: 8 });
    expect(split.leader).not.toBe('AFD');
    // The BSW does not govern with the AfD, though it votes on its motions case by case.
    expect(governsWith(world, 'BSW', 'AFD')).toBe(false);
    expect(refusesCooperation(world, 'BSW', 'AFD')).toBe(false);
  });

  it('holds the elections on their rounds, swings the Länder with the national polls and lets the new governments vote in the Bundesrat (multi-round, replayed exactly)', () => {
    const start = governmentState(2, 42).world!;
    const before = Object.fromEntries(landsView(start).map(land => [land.actor, land.government.join('+')]));
    const world = stepTo(start, 21);
    for (const land of ['land.bw', 'land.rp', 'land.st', 'land.mv', 'land.be']) {
      const entry = world.log.find(item => item.id.startsWith(`landtag:${land}:`));
      expect(entry, land).toBeDefined();
      expect(entry!.kind === 'decision' && entry!.title).toMatch(/^Landtagswahl in .+: .+ [\d,]+ %/);
      const government = world.actors[land].government!;
      expect(government.length).toBeGreaterThan(0);
      expect(government).not.toContain('AFD');
      expect(world.variables[`landElection.${land}`]).toBeGreaterThan(world.meta.round);
    }
    // The other Länder have not voted yet.
    expect(world.actors['land.by'].government!.join('+')).toBe(before['land.by']);
    expect(world.log.some(item => item.id.startsWith('landtag:land.by:'))).toBe(false);
    // The Länder follow the national mood month by month.
    for (const land of landsView(world)) expect(sum(landShares(world, land.actor))).toBeCloseTo(100, 6);
    expect(world.variables['landPoll.land.sn.AFD']).not.toBe(start.variables['landPoll.land.sn.AFD']);
    // The Bundesrat's arithmetic is the new governments'.
    const blocs = bundesratBlocs(world);
    expect(blocs.coalition + blocs.mixed + blocs.opposition).toBe(blocs.total);
    // Replayed from the log, the same Länder vote the same way.
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    expect(Object.fromEntries(partyIds(rebuilt).map(party => [party, rebuilt.variables[`landPoll.land.bw.${party}`]]))).toEqual(Object.fromEntries(partyIds(world).map(party => [party, world.variables[`landPoll.land.bw.${party}`]])));
    expect(landsView(rebuilt).map(land => land.government)).toEqual(landsView(world).map(land => land.government));
  });

  it('gives the minister-president\'s party the incumbent\'s bonus at the election', () => {
    const world = governmentState(2, 42).world!;
    const today = landElectionToday(world, 'land.nw');
    const shares = landShares(world, 'land.nw');
    // CDU leads North Rhine-Westphalia: its share at the election exceeds its standing in the swing alone.
    expect(today.shares.CDU).toBeGreaterThan(shares.CDU);
    expect(sum(today.seats)).toBe(100);
  });
});
