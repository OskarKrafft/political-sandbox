// @vitest-environment node
import { expect, it } from 'vitest';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { freightOffer, freightProjection, freightSite } from '@/lib/game-engine/world/freight';
import { investmentView } from '@/lib/game-engine/atlas-investment';
import { district, works } from './model';
import { yardMesh } from './mesh';
import { comparison } from './record';

it('records both cities from one unchanged campaign, including the operator’s actual counteroffer', () => {
  const world = governmentState(2, 42).world!;
  const before = JSON.stringify(world);
  const frames = comparison(world);
  expect(frames).toHaveLength(10);
  expect(frames).toEqual(comparison(world));
  for (const city of ['duisburg', 'leipzig'] as const) {
    const sequence = frames.filter(f => f.city === city);
    expect(sequence.map(f => f.months)).toEqual([0, 6, 6, 6, 24]);
    expect(sequence[0].progress).toBe(0);
    expect(sequence[1].status).toBe('refused');
    const grantPct = freightOffer(world, city, 40).minimum;
    const draft = investmentView(world, 12, { duisburgPct: 50, grantPct })!;
    const projected = freightSite(freightProjection(world, draft.changes, 6)!, city);
    expect(sequence[2]).toMatchObject({ grantPct, status: 'building', progress: projected.progress });
    expect(sequence[3].progress).toBe(0);
    expect(sequence[4].status).toBe('open');
    expect(works(sequence[0])).toEqual(works(sequence[1]));
    expect(works(sequence[2])).not.toEqual(works(sequence[0]));
    expect(works(sequence[4])).not.toEqual(works(sequence[2]));
  }
  expect(JSON.stringify(world)).toBe(before);
});

it('bakes finite, repeatable triangles with normals and colours for both clients', () => {
  for (const city of ['duisburg', 'leipzig'] as const) {
    const parts = district(city);
    const mesh = yardMesh(parts);
    expect(parts).toEqual(district(city));
    expect(mesh.length % 27).toBe(0);
    expect(mesh.length).toBeGreaterThan(0);
    expect(mesh.length / 27).toBeLessThan(80000);
    expect(mesh.every(Number.isFinite)).toBe(true);
    for (let i = 0; i < mesh.length; i += 9 * 103) {
      expect(Math.hypot(mesh[i + 3], mesh[i + 4], mesh[i + 5])).toBeCloseTo(1);
    }
  }
});
