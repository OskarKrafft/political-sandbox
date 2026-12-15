import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { capacity } from '../bills';
import { stepWorld } from './engine';
import { appoint, appointmentPreview } from './people';
import { personOptions } from './persons';
import { relation, relationsOf, rivalsInOffice } from './relations';
import { rebuildWorld } from './counterfactual';
import { setModelValue } from './settings';

/*
 * People with history (owner, October 27): relations grow from what happens
 * in the game — never authored — and act through motives, moods and the
 * government's capacity; careers are recorded as they happen.
 */

const LABOUR = 'minister:Arbeit & Soziales';
const calm = (): World => ({ ...governmentState(3, 42).world!, shocks: [], crises: [] });
const steps = (world: World, count: number) => { let current = world; for (let index = 0; index < count; index++) current = stepWorld(current); return current; };

describe('people with history', () => {
  it('starts without any relations: nothing is authored about real people', () => {
    const people = calm().people!;
    expect(Object.values(people.persons).every(person => !person.relations || Object.keys(person.relations).length === 0)).toBe(true);
  });

  it('remembers a reshuffle: the dismissed minister and those passed over hold it against the newcomer, and the preview says so first', () => {
    const world = calm();
    const preview = appointmentPreview(world, LABOUR, 'talent-demir');
    expect(preview.consequences).toEqual(expect.arrayContaining([
      expect.stringMatching(/^Thomas Kröger wird .* das nicht vergessen\.$/),
      expect.stringMatching(/^Übergangen fühlen sich .*: Sie wären ebenso geeignet\.$/),
    ]));
    const after = appoint(world, LABOUR, 'talent-demir');
    const people = after.people!;
    expect(relation(people, 'spd-kroeger', 'talent-demir')).toBeCloseTo(-0.45, 9);
    expect(relation(people, 'spd-haddad', 'talent-demir')).toBeCloseTo(-0.25, 9);
    expect(relation(people, 'spd-kaiser', 'talent-demir')).toBeCloseTo(-0.25, 9);
    // Who could not have done it better is not passed over.
    expect(relation(people, 'talent-hartwig', 'talent-demir')).toBe(0);
    expect(people.persons['spd-haddad'].history.at(-1)!.text).toMatch(/^Übergangen: Aylin Demir wird /);
    expect(relationsOf(after, 'talent-demir').map(view => view.label)).toContain('Rivalität');
  });

  it('costs the government capacity when rivals sit in office together, and wears on the passed over', () => {
    let world = appoint(calm(), LABOUR, 'talent-demir');
    expect(rivalsInOffice(world)).toEqual([]);
    world = appoint(world, 'group_leader', 'spd-kroeger');
    expect(rivalsInOffice(world).map(pair => pair.map(person => person.id).sort())).toEqual([['spd-kroeger', 'talent-demir']]);
    expect(capacity(world).total.factors.find(factor => factor.label.startsWith('Rivalitäten im Team'))?.value).toBeCloseTo(0.96, 9);
    // The rivalry fades: after three years half of it is left.
    const later = steps(world, 36);
    expect(relation(later.people!, 'spd-kroeger', 'talent-demir')).toBeCloseTo(-0.225, 2);
  }, 60_000);

  it('gives a grudge against the chair a voice: a rival criticises in public and challenges more readily', () => {
    const world = calm();
    const chair = world.people!.offices.party_chair!.holder!;
    const quiet = personOptions(world, world.meta.round + 1)['spd-haddad'] ?? [];
    const grudging = structuredClone(world);
    grudging.people!.persons['spd-haddad'].relations = { [chair]: -0.7 };
    const options = personOptions(grudging, world.meta.round + 1)['spd-haddad'] ?? [];
    const criticise = (list: typeof options) => list.find(option => option.ref === 'leadership:criticise')?.motive ?? -Infinity;
    expect(criticise(options)).toBeGreaterThan(0);
    expect(criticise(options)).toBeGreaterThan(criticise(quiet));
  });

  it('records careers as offices change hands, whatever made them change', () => {
    const start = steps(calm(), 1);
    expect(start.people!.persons['spd-kroeger'].career).toEqual([{ office: LABOUR, label: expect.any(String), from: expect.any(Number) }]);
    const reshuffled = steps(appoint(start, LABOUR, 'talent-demir'), 1);
    const heil = reshuffled.people!.persons['spd-kroeger'].career!;
    expect(heil[0].to).toBe(reshuffled.meta.round);
    expect(reshuffled.people!.persons['talent-demir'].career).toEqual([{ office: LABOUR, label: heil[0].label, from: start.meta.round }]);
  }, 60_000);

  it('replays relations and careers exactly from the logged appointment', () => {
    const world = steps(appoint(steps(governmentState(3, 42).world!, 1), LABOUR, 'talent-demir'), 4);
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    expect(rebuilt.people).toEqual(world.people);
  }, 60_000);

  it('lets scandals befall fictional talents only: the press reports, standing suffers, an accused office holder considers resigning', () => {
    let world = appoint(calm(), LABOUR, 'talent-demir');
    world = setModelValue(world, 'people.scandalRate', 1);
    const next = stepWorld(world);
    const people = next.people!;
    const accused = Object.values(people.persons).filter(person => person.lastScandal === next.meta.round);
    expect(accused.length).toBeGreaterThan(0);
    expect(accused.every(person => !person.real)).toBe(true);
    expect(Object.values(people.persons).filter(person => person.real).every(person => person.lastScandal === undefined)).toBe(true);
    const entry = next.log.find(item => item.id === `scandal:${next.meta.round}:talent-demir`)!;
    expect('title' in entry && entry.title).toMatch(/^Vorwürfe gegen Aylin Demir \(.+\): /);
    expect(Object.values(next.narratives.find(story => story.sourceLogId === entry.id)!.tones).every(tone => tone < 0)).toBe(true);
    const before = world.people!.persons['talent-demir'].popularity;
    expect(people.persons['talent-demir'].popularity).toBeLessThanOrEqual(Math.max(2, before - 15));
    expect((personOptions(next, next.meta.round + 1)['talent-demir'] ?? []).find(option => option.ref === 'resign')?.motive).toBeGreaterThan(0);
    // No second scandal for the same person soon after.
    const after = stepWorld(next);
    expect(after.log.filter(item => item.id.startsWith(`scandal:${after.meta.round}:`)).map(item => item.id).filter(id => accused.some(person => id.endsWith(`:${person.id}`)))).toEqual([]);
  });

  it('keeps scandals rare at the default rate', () => {
    const later = steps(calm(), 48);
    expect(later.log.filter(entry => entry.id.startsWith('scandal:')).length).toBeLessThanOrEqual(4);
  }, 120_000);

  it('lets a Land head\'s approval move with the record: years in office and the party\'s fortunes', () => {
    const later = steps(calm(), 12);
    const head = later.actors['land.mv'].head!;
    expect(head.baseStanding).toBe(51);
    expect(head.standing).toBeLessThan(51);
    expect(head.since).toBe(calm().meta.round + 1);
  }, 60_000);
});
