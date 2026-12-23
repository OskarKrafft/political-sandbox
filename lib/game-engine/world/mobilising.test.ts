// @vitest-environment node
/**
 * L10, T3, first part: groups act on their own power (vision 7.1, G21, G60).
 * They organise where it wins most, fight for and against laws that shift
 * who can organise, and a law won or lost changes how many join next. No act
 * of the player starts any of it, and each reading of what mobilises is an
 * assumption the player can change.
 */
import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { scenario2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { applyActs, createWorld, enactChanges, setAssumption, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { latestExplanation } from './explain';
import { expectedCampaigns } from './legislation';

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const SAY = set('tenant_councils', 'say', 1);
const RENT = set('rent_regulation', 'strictness', 0.8);
const base = (seed = 4): World => governmentState(2, seed).world!;
const enact = (world: World, ...changes: WorldChange[]) => enactChanges(world, changes, { id: `law:${world.meta.round}`, title: 'Gesetz' }).world;
const months = (world: World, count: number, each?: (world: World) => void): World => {
  let next = world;
  for (let i = 0; i < count; i++) { next = stepWorld(next); each?.(next); }
  return next;
};
const introduce = (world: World, title: string, ...changes: WorldChange[]) => applyActs(world, 'SPD', [{ kind: 'propose', changes, title }], { id: title, title }).world;
const members = (world: World, group = 'mieterbund') => world.variables[`organisation.members.${group}`];
const focus = (world: World) => world.variables['organisation.focus.mieterbund'];
const stances = (world: World, ...changes: WorldChange[]) => Object.fromEntries(expectedCampaigns(world, changes, 'SPD').map(entry => [entry.group, entry.stance]));
/** The same game under an earlier version of the model. */
const earlier = (model: number): World => createWorld(scenario2025('SPD'), { ...structuredClone(base().meta.start!), model });

describe('a group organises where it wins most (L10, T3)', () => {
  it('multi-round: the association moves its outreach to homes with a council by itself, grows faster for it, and leaves again after a repeal', () => {
    const start = enact(base(), SAY);
    expect(focus(start)).toBe(0);
    let last = 0;
    const later = months(start, 36, world => { expect(focus(world)).toBeGreaterThanOrEqual(last); last = focus(world); });
    expect(focus(later)).toBeGreaterThan(0.3);
    expect(focus(later)).toBeLessThan(1);
    // Without the choice (the model before) the same right wins far less.
    const spread = months(enact(earlier(4), SAY), 36);
    const gain = (world: World) => members(world) / members(base()) - 1;
    expect(gain(later)).toBeGreaterThan(2 * gain(spread));
    // Its decision is in the log, once.
    expect(later.log.filter(entry => entry.kind === 'decision' && entry.actor === 'mieterbund' && /Mieterrat/.test(entry.title))).toHaveLength(1);
    const gone = months(enact(later, set('tenant_councils', 'say', 0)), 30);
    expect(focus(gone)).toBe(0);
  }, 60_000);

  it('goes nowhere special where there is no council, or where councils are taken to be a token', () => {
    expect(focus(months(base(), 12))).toBe(0);
    expect(focus(months(enact(setAssumption(base(), 'tenant_say', 'token'), SAY), 24))).toBe(0);
  });
});

describe('a group fights for its ground (L10, T3)', () => {
  it('campaigns on laws that shift who can organise and who owns, on opposite sides, and leaves small changes alone', () => {
    const world = base();
    expect(stances(world, SAY)).toEqual({ mieterbund: 'for', eigentuemer: 'against' });
    expect(stances(world, set('public_home_trade', 'saleThousand', 150))).toMatchObject({ mieterbund: 'against', eigentuemer: 'for' });
    expect(stances(world, set('tenant_councils', 'say', 0.05))).toEqual({});
    // The model before weighed money only.
    expect(stances(earlier(4), SAY)).toEqual({});
  });

  it('the preview names the campaigns that then happen, and a repeal turns the sides', () => {
    const start = base();
    const foreseen = expectedCampaigns(start, [SAY], 'SPD');
    const launched = stepWorld(introduce(start, 'Mieterräte', SAY));
    const bill = launched.proposals!.find(proposal => proposal.title === 'Mieterräte')!;
    expect(bill.campaigns!.map(({ actor, stance, strength }) => ({ actor, stance, strength }))).toEqual(foreseen.map(({ group, stance, strength }) => ({ actor: group, stance, strength })));
    expect(stances(enact(start, SAY), set('tenant_councils', 'say', 0))).toEqual({ mieterbund: 'against', eigentuemer: 'for' });
  });
});

describe('a law won or lost changes who joins (L10, T3)', () => {
  const law = (world: World) => {
    const next = months(introduce(world, 'Mietengesetz', set('rent_regulation', 'strictness', 0.6)), 8);
    expect(next.proposals!.find(proposal => proposal.title === 'Mietengesetz')!.status).toBe('enacted');
    return next;
  };
  const reading = (threat: string, victory: string) => setAssumption(setAssumption(base(), 'threat_mobilisation', threat), 'victory_effect', victory);

  it('a defeat drives owners into their association; the trace names it, and it wears off', () => {
    const lost = law(reading('strong', 'neutral'));
    expect(members(lost, 'eigentuemer')).toBeGreaterThan(members(base(), 'eigentuemer'));
    expect(members(lost, 'mieterbund')).toBeCloseTo(members(base(), 'mieterbund'), 6);
    const story = latestExplanation(lost, 'organisation.members.eigentuemer')!;
    expect(story.drivers.map(driver => driver.id)).toContain('alarm');
    expect(story.drivers.reduce((sum, driver) => sum + driver.value, 0)).toBeCloseTo(story.after - story.before, 9);
    const later = months(lost, 60);
    expect(later.variables['organisation.alarm.eigentuemer']).toBeLessThan(0.05 * lost.variables['organisation.alarm.eigentuemer'] + 0.05);
    expect(members(law(reading('none', 'neutral')), 'eigentuemer')).toBeCloseTo(members(base(), 'eigentuemer'), 6);
  }, 60_000);

  it('a victory can lull the winners or carry them further: the player sets which', () => {
    const tenants = (victory: string) => members(law(reading('none', victory)), 'mieterbund');
    expect(tenants('lulls')).toBeLessThan(tenants('neutral'));
    expect(tenants('carries')).toBeGreaterThan(tenants('neutral'));
  });

  it('stays within people and money over ten years of laws and repeals', () => {
    let world = setAssumption(reading('strong', 'carries'), 'tenant_say', 'strong');
    for (let year = 0; year < 10; year++) {
      world = introduce(world, `Gesetz ${year}`, set('rent_regulation', 'strictness', year % 2 ? 0.4 : 0.8), set('tenant_councils', 'say', year % 2 ? 0 : 1));
      world = months(world, 12, now => {
        for (const group of Object.values(now.actors).filter(actor => actor.organisation)) {
          expect(members(now, group.id)).toBeGreaterThan(0);
          expect(members(now, group.id)).toBeLessThanOrEqual(group.organisation!.eligible);
          expect(now.variables[`organisation.funds.${group.id}`]).toBeGreaterThanOrEqual(0);
        }
      });
    }
  }, 60_000);
});

describe('older games and replay (L10, T3)', () => {
  it('a game begun before has none of it, and its rebuild is the same', () => {
    const world = earlier(4);
    expect(world.variables['organisation.focus.mieterbund']).toBeUndefined();
    expect(world.assumptions.threat_mobilisation).toBeUndefined();
    const played = months(introduce(world, 'Mietengesetz', RENT), 10);
    expect(rebuildWorld(played, scenario2025('SPD'))!.variables).toEqual(played.variables);
  });

  it('save, reload and rebuild give the same choices and members', () => {
    const played = months(introduce(base(), 'Mieterräte', SAY, RENT), 20);
    const reloaded = JSON.parse(JSON.stringify(played)) as World;
    expect(stepWorld(reloaded).variables).toEqual(stepWorld(played).variables);
    expect(rebuildWorld(reloaded, scenario2025('SPD'))!.variables).toEqual(played.variables);
  });
});
