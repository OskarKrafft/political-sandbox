import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SCENE_KEYS, SCENES, sceneOf } from './scenes';

describe('scene images', () => {
  it('every key has a file in public/ and a German alt text', () => {
    for (const key of SCENE_KEYS) {
      const scene = sceneOf(key);
      expect(existsSync(join(process.cwd(), 'public', scene.src))).toBe(true);
      expect(scene.alt.length).toBeGreaterThan(20);
    }
    expect(Object.keys(SCENES)).toHaveLength(SCENE_KEYS.length);
  });
});
