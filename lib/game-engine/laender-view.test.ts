// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { governmentState } from './test-helpers';
import { bundesratBlocs, bundesratPreview, landsView } from './laender-view';
import { LAND_SHAPES } from '../game-data/geo/laender';

describe('the Länder on the map: a projection of the world, never a decision', () => {
  it('shows every Land government with its votes, and the Bundesrat\'s arithmetic for the coalition', () => {
    const world = governmentState(2, 4).world!;
    const lands = landsView(world);
    expect(lands).toHaveLength(16);
    // Every Land of the world has a shape, and every shape a Land.
    expect(new Set(lands.map(land => land.id))).toEqual(new Set(LAND_SHAPES.map(shape => shape.id)));
    expect(lands.find(land => land.id === 'th')).toMatchObject({ actor: 'land.th', name: 'Thüringen', votes: 4, lead: 'CDU', bloc: 'mixed' });
    expect(lands.find(land => land.id === 'he')?.bloc).toBe('coalition');
    // In spring 2025 the CDU/CSU and SPD govern alone in Bavaria, Berlin, Hesse, Saarland and Saxony: 22 of 69 votes.
    expect(bundesratBlocs(world)).toEqual({ coalition: 22, mixed: 47, opposition: 0, total: 69, majority: 35 });
  });

  it('reads how each Land would vote today on a draft, from the same procedure that decides it', () => {
    const world = governmentState(2, 4).world!;
    const record = bundesratPreview(world, [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }])!;
    expect(record.kind).toBe('bundesrat');
    const lands = landsView(world, record);
    expect(lands.every(land => land.vote && land.reason)).toBe(true);
    expect(lands.filter(land => land.vote === 'yes').reduce((sum, land) => sum + land.votes, 0)).toBe(record.votes!.yes);
    // A rule without a Bundesrat stage in its procedure has no map, and the world is not touched.
    const before = JSON.stringify(world);
    expect(bundesratPreview(world, [])).toBeNull();
    expect(JSON.stringify(world)).toBe(before);
  });
});
