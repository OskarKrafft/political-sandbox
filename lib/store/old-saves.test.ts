// @vitest-environment node
/**
 * Games saved on earlier builds play on (owner's playtest week, December 22,
 * 2026: Oskar plays on his phone while agents merge to main).
 *
 * zustand's persist runs `migratePersistedState` only when `SCHEMA_VERSION`
 * changes, so a save of the same version reaches the new engine exactly as an
 * older build wrote it: every field a later build adds to the world (an
 * assumption, a trait, a variable, a narrative field) must be optional, and
 * its absence must mean the old behaviour. The fixtures are real saves of the
 * build of December 16 (b87a372), written by its self-play with goals set,
 * each with a decision pending: the SPD in November 2026 and the Greens in a
 * government of three in August 2027. Add a fixture when the save format
 * changes in a way these do not cover.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import { selfPlay } from '@/playtest/selfplay';
import { insights } from '@/lib/game-engine/insights';
import { monthReport } from '@/lib/game-engine/briefing';
import { distanceWords, interviewQuestions, mediaClimate, pressItems } from '@/lib/game-engine/press-screen';
import { migratePersistedState } from './gameStore';
import type { GameState } from '@/lib/types/game-state';

const folder = path.join(__dirname, 'fixtures');
const saves = readdirSync(folder).filter(name => name.endsWith('.json.gz')).sort();
const load = (name: string): GameState => JSON.parse(gunzipSync(readFileSync(path.join(folder, name))).toString('utf8')) as GameState;

/** What the screens compute from a state: none of it may throw on an old save. */
function screens(state: GameState): void {
  const world = state.world!;
  insights(state);
  monthReport(state);
  pressItems(world);
  mediaClimate(world);
  const person = Object.values(world.people?.persons ?? {}).find(entry => entry.party === world.meta.player);
  if (person) interviewQuestions(world, person.id);
}

describe('games saved on earlier builds play on (December 22, 2026)', () => {
  it('has saves to play', () => {
    expect(saves.length).toBeGreaterThanOrEqual(2);
  });

  it.each(saves)('%s: opened as saved and from the library, every screen computes and six months play on', name => {
    const saved = load(name);
    expect(saved.gameStarted).toBe(true);
    expect(saved.world!.goals?.length).toBeGreaterThan(0);
    // As the browser reopens it (same schema version: no migration), and as the save library loads it (migrated).
    for (const state of [saved, migratePersistedState({ state: saved }).state]) {
      screens(state);
      const run = selfPlay({ party: state.world!.meta.player as never, seed: 1, months: 6, strategy: 'varied', from: state });
      expect(run.errors).toEqual([]);
      expect(run.monthsPlayed).toBe(6);
      const world = run.final!.world!;
      expect(world.meta.round).toBe(state.world!.meta.round + 6);
      expect(Object.entries(world.variables).filter(([, value]) => !Number.isFinite(value)).map(([key]) => key)).toEqual([]);
      screens(run.final!);
      // A save keeps the election it was started with (September 2029 before March was set, December 22).
      expect(world.meta.electionRound).toBe(saved.world!.meta.electionRound);
      // Settings a later build introduced stay off where the save has none (here: the newsrooms' distance).
      expect(world.assumptions.media_firewall).toBeUndefined();
      expect(distanceWords(world, 'AFD')).toBe('');
      // Its interest groups keep campaigning with their fixed weight (L10, T1).
      expect(Object.keys(world.variables).filter(id => id.startsWith('organisation.'))).toEqual([]);
      expect((world.proposals ?? []).flatMap(proposal => proposal.campaigns ?? []).some(campaign => campaign.cost !== undefined)).toBe(false);
    }
  }, 120_000);
});
