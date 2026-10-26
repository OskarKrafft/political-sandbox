// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { REAL_LANDTAG_2026, REAL_POLLS_2025 } from '@/lib/game-data/scenario-2025/reality';
import { governmentState } from './test-helpers';
import { stepWorld } from './world/engine';
import { realityComparison } from './reality';

/** A world left to itself from February to October 2026: the backtest's world (no player input, rules only). */
function idle(seed: number): World {
  let world = governmentState(1, seed).world!;
  while (world.meta.round < 21) world = stepWorld(world);
  return world;
}

describe('your world and the real one (vision 9.2, G14)', () => {
  it('holds the real points as data with their status and source', () => {
    for (const point of [...REAL_POLLS_2025, ...REAL_LANDTAG_2026]) {
      const values = Object.values(point.shares) as number[];
      expect(values.every(value => value > 0 && value < 100)).toBe(true);
      expect(values.reduce((sum, value) => sum + value, 0)).toBeLessThanOrEqual(100);
      expect(point.source.length).toBeGreaterThan(5);
    }
    const world = governmentState(1).world!;
    for (const election of REAL_LANDTAG_2026) expect(world.actors[election.land]?.kind).toBe('land_government');
    // Each Landtag election falls on the round the world holds it.
    for (const election of REAL_LANDTAG_2026) expect(world.variables[`landElection.${election.land}`]).toBe(election.round);
  });

  it('compares the polls and Landtag elections the world has reached, beside what it says itself', () => {
    expect(realityComparison(governmentState(1).world!)!.map(point => point.label)).toEqual(['Bundestagswahl, 23. Februar 2025']);
    const world = idle(42);
    const points = realityComparison(world)!;
    expect(points.map(point => point.label)).toEqual([
      'Bundestagswahl, 23. Februar 2025', 'Umfragen, März 2025', 'Umfragen, Juli 2026', 'Umfragen, Oktober 2026',
      'Baden-Württemberg, 8. März 2026', 'Rheinland-Pfalz, 22. März 2026', 'Sachsen-Anhalt, 6. September 2026', 'Mecklenburg-Vorpommern, 20. September 2026', 'Berlin, 20. September 2026',
    ]);
    for (const point of points) for (const row of point.rows) expect(row.world).not.toBeNull();
    // The start reproduces the election up to the others' share (the world shares the votes among the modelled parties).
    const start = points[0].rows.find(row => row.party === 'CDU')!;
    expect(Math.abs(start.world! - start.real)).toBeLessThan(0.5);
    // The world logs its Landtag results as shares.
    const mv = world.log.find(entry => entry.id === 'landtag:land.mv:20')!;
    expect(mv.kind === 'decision' && Object.values(mv.shares!).reduce((sum, value) => sum + value, 0)).toBeCloseTo(100, 0);
  }, 120_000);

  it('backtest: left to itself, the world moves the way reality did — the Union down, the AfD up — but by far less (documented, G14)', () => {
    const world = idle(7);
    const october = realityComparison(world)!.find(point => point.label === 'Umfragen, Oktober 2026')!;
    const row = (party: string) => october.rows.find(entry => entry.party === party)!;
    const start = (party: string) => world.history[`poll.${party}`][0];
    expect(row('CDU').world!).toBeLessThan(start('CDU'));
    expect(row('AFD').world!).toBeGreaterThan(start('AFD') * october.rows.reduce((sum, entry) => sum + entry.real, 0) / 100);
    expect(start('CDU') - row('CDU').world!).toBeLessThan(28.5 - row('CDU').real);
  }, 120_000);
});
