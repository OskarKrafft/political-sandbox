// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { GameLoop } from '../GameLoop';
import { governmentState } from '../test-helpers';
import { makeNarrative, setAssumption } from './engine';
import { coverageTone, toneCeiling } from './media-norm';
import { echoOf, outletAgreement, outletTone, segmentExposure, segmentReading } from './model';
import { audienceOf, withUsersTone } from './platforms';
import type { GameState } from '@/lib/types/game-state';
import type { Actor, Narrative, World } from '@/lib/types/world';

/** A world as a save from before December 22, 2026 has it: social media with their old lens, no echo setting. */
function beforeUsers(world: World): World {
  const old = structuredClone(world);
  delete old.actors.social.traits.userVoice;
  delete old.actors.social.traits.echo;
  delete old.assumptions.social_echo;
  return old;
}

/** The government's story about a change on an issue, with tones as the engine writes them. */
const changeStory = (world: World, issue: string, step: number, intensity = 1): Narrative => {
  const from = world.variables[`policy.${issue}`];
  return makeNarrative(world, { id: `test:${issue}:${step}`, round: world.meta.round, title: 'Test', issue, subject: 'government', frame: 'achievement', stance: from + step, from, channel: 'press', intensity });
};

describe('social media speak with their users\' voice (G55, December 22, 2026)', () => {
  const world = governmentState(4).world!;
  const social = world.actors.social;
  const segment = (id: string): Actor => world.actors[id];

  it('carries what its users think instead of a lens of its own: a tax cut most of them reject is no longer good news', () => {
    const cut = { ...changeStory(world, 'budget_taxes', -0.1), subject: 'government' };
    const rise = { ...changeStory(world, 'budget_taxes', 0.1), subject: 'government' };
    // The old lens (ideal 0.5 everywhere, no line) cheered both, since both end near the middle.
    expect(outletTone(beforeUsers(world).actors.social, cut)).toBeGreaterThan(0.5);
    expect(outletTone(beforeUsers(world).actors.social, rise)).toBeGreaterThan(0.5);
    // Most users want more redistribution than the 2025 course: they reject the cut and welcome the rise.
    expect(coverageTone(world, social, cut)).toBeLessThan(0);
    expect(coverageTone(world, social, rise)).toBeGreaterThan(0.5);
    expect(cut.tones.social).toBe(coverageTone(world, social, cut));
  });

  it('weighs each group by its size and how much of its news it takes from the platform', () => {
    const audience = Object.fromEntries(audienceOf(world, social).map(entry => [entry.segment.id, entry.weight]));
    // Young adults take 60 % of their news there, pensioners 3 %: the smaller group counts seven times as much.
    expect(audience.young_adults).toBeCloseTo(segment('young_adults').weight * 0.6);
    expect(audience.pensioners).toBeCloseTo(segment('pensioners').weight * 0.03);
    expect(audience.young_adults).toBeGreaterThan(5 * audience.pensioners);
    const story = changeStory(world, 'housing', 0.1);
    const total = Object.values(audience).reduce((sum, weight) => sum + weight, 0);
    const mean = audienceOf(world, social).reduce((sum, entry) => sum + entry.weight * segmentReading(social, entry.segment, story), 0) / total;
    expect(coverageTone(world, social, story)).toBeCloseTo(mean, 10);
    // Outlets with a newsroom keep their own lens.
    for (const id of ['bild', 'taz', 'faz', 'oer']) expect(withUsersTone(world, world.actors[id], story, 0.123)).toBe(0.123);
  });

  it('shows each group mostly its own side as far as the player\'s setting says', () => {
    const story = changeStory(world, 'budget_taxes', -0.15);
    const tone = (option: string, id: string) => {
      const set = setAssumption(world, 'social_echo', option);
      return segmentExposure({ ...set, narratives: [story] }, segment(id)).tone.government;
    };
    expect(echoOf(world, social)).toBe(0.7);
    expect(echoOf(setAssumption(world, 'social_echo', 'shared'), social)).toBe(0);
    expect(echoOf(world, world.actors.bild)).toBe(0);
    // Young adults reject the cut, the self-employed welcome it: each sees more of its own side's reaction.
    expect(tone('own_side', 'young_adults')).toBeLessThan(tone('shared', 'young_adults'));
    expect(tone('bubble', 'young_adults')).toBeLessThan(tone('own_side', 'young_adults'));
    expect(tone('own_side', 'self_employed')).toBeGreaterThan(tone('shared', 'self_employed'));
    expect(tone('bubble', 'self_employed')).toBeGreaterThan(tone('own_side', 'self_employed'));
    // A story without a stance reads the same for everyone.
    const scandal: Narrative = { ...story, id: 'test:scandal', issue: null, stance: null, from: undefined, frame: 'accountability', tones: { social: -0.5 } };
    const flat = (option: string) => segmentExposure({ ...setAssumption(world, 'social_echo', option), narratives: [scandal] }, segment('young_adults')).tone.government;
    expect(flat('bubble')).toBe(flat('shared'));
  });

  it('reads a story about a party that blocked a bill the right way round: those who wanted the bill are angrier', () => {
    const from = world.variables['policy.housing'];
    const blockade = { issue: 'housing', stance: from + 0.1, from, frame: 'conflict' as const, subject: 'SPD', toneRule: { base: -0.2, perAgreement: -0.3 } };
    // Urban academics want more tenant protection, the self-employed less.
    expect(segmentReading(social, segment('urban_academics'), blockade)).toBeLessThan(segmentReading(social, segment('self_employed'), blockade));
    // For a newsroom the declared rule gives the tone the story always had.
    for (const id of ['bild', 'taz', 'faz', 'oer']) {
      const outlet = world.actors[id];
      expect(coverageTone(world, outlet, blockade)).toBeCloseTo(Math.max(-1, Math.min(toneCeiling(world, outlet, 'SPD'), -0.2 - 0.3 * outletAgreement(outlet, blockade))), 12);
    }
  });

  it('leaves a save from before alone: the old lens, no echo', () => {
    const old = beforeUsers(world);
    const story = changeStory(old, 'budget_taxes', -0.1);
    expect(coverageTone(old, old.actors.social, story)).toBe(outletTone(old.actors.social, story));
    expect(echoOf(old, old.actors.social)).toBe(0);
    // Neither the setting without the trait nor the trait without the setting splits the users.
    const settingOnly: World = { ...old, assumptions: { ...old.assumptions, social_echo: world.assumptions.social_echo } };
    expect(echoOf(settingOnly, settingOnly.actors.social)).toBe(0);
    expect(echoOf(old, social)).toBe(0);
    const exposure = (w: World) => segmentExposure({ ...w, narratives: [story] }, w.actors.young_adults).tone.government;
    expect(exposure(settingOnly)).toBe(exposure(old));
  });

  it('multi-round: a tax cut costs the government among the young and wins it the self-employed, more so the more each sees its own side', () => {
    const loop = new GameLoop();
    const state = governmentState(4);
    const after = (option: string): Record<string, number> => {
      const base = setAssumption(state.world!, 'social_echo', option);
      let next: GameState = { ...state, world: { ...base, narratives: [...base.narratives, changeStory(base, 'budget_taxes', -0.15)] } };
      for (let month = 0; month < 3; month++) {
        next = loop.advanceRound(next);
        next = { ...next, campaign: { ...next.campaign, pendingDilemma: null } };
      }
      expect(next.world!.meta.round).toBe(7);
      return next.world!.variables;
    };
    const shared = after('shared');
    const own = after('own_side');
    const bubble = after('bubble');
    expect(own['approval.young_adults']).toBeLessThan(shared['approval.young_adults']);
    expect(bubble['approval.young_adults']).toBeLessThan(own['approval.young_adults']);
    expect(own['approval.self_employed']).toBeGreaterThan(shared['approval.self_employed']);
    expect(bubble['approval.self_employed']).toBeGreaterThan(own['approval.self_employed']);
    // The echo splits the public more than it moves it: overall approval stays within a point.
    expect(Math.abs(bubble['gov.approval'] - shared['gov.approval'])).toBeLessThan(1);
    for (const values of [shared, own, bubble]) for (const value of Object.values(values)) expect(Number.isFinite(value)).toBe(true);
  });
});
