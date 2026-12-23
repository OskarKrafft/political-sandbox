// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createInitialState } from '../GameState';
import { GameLoop } from '../GameLoop';
import { openingState } from '../government';
import { governmentState } from '../test-helpers';
import { stepWorld } from './engine';
import { driverLabel } from './explain';
import type { World } from '@/lib/types/world';

/** Every driver the world stored over some months, with the label the screens read back. */
const labels = (world: World): string[] =>
  world.trace.flatMap(entry => Object.entries(entry.metrics).flatMap(([metric, explanation]) => explanation.drivers.map(driver => driver.label ?? driverLabel(world, metric, driver.id))));

describe('driver labels', () => {
  it('names every driver in words when the screens read the trace back (walk, December 23, 2026: „courted (−0,3)“)', () => {
    const loop = new GameLoop();
    let opposition = loop.formOpposition(openingState(createInitialState(), 'GRUNE', 42)).world!;
    let government = governmentState(2, 42).world!;
    for (let month = 0; month < 8; month++) {
      opposition = stepWorld(opposition);
      government = stepWorld(government);
    }
    for (const world of [opposition, government]) {
      const read = labels(world);
      expect(read.length).toBeGreaterThan(20);
      expect(read.filter(label => /^[a-z_]+$/.test(label))).toEqual([]);
    }
    expect(driverLabel(government, 'coalition.stability', 'courted')).toBe('Angebote der Opposition');
    expect(driverLabel(government, 'poll.SPD', 'promises')).toBe('Gebrochene Wahlversprechen');
    expect(driverLabel(government, 'poll.SPD', 'norms')).toBe('Normbrüche (Urteil der Wähler)');
  });
});
