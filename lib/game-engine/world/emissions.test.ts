import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { parseRuleDraft } from '@/lib/modules/rule-smith';
import { governmentState } from '../test-helpers';
import { previewBill } from '../bills';
import { enactChanges, setAssumption, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { actorsOfKind } from './model';
import { describeRule, institutionFromDraft, ruleCatalog } from './extensions';

/*
 * Greenhouse gas emissions (October 28): sectors on their trends, moved by
 * the economy and the rules in force, the Climate Protection Act's targets as
 * a rule, and the Umweltbundesamt's data each March.
 */

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const calm = (): World => ({ ...governmentState(2, 42).world!, shocks: [], crises: [] });
const enact = (world: World, changes: WorldChange[]) => enactChanges(world, changes, { id: 'reform', title: 'Reform' }).world;
const until = (world: World, round: number) => { let current = world; while (current.meta.round < round) current = stepWorld(current); return current; };
const v = (world: World, id: string) => world.variables[id];

describe('greenhouse gas emissions', () => {
  it('starts from the inventory of 2025 and projects 2030 as the Umweltbundesamt did: about 468 Mt, 30 Mt short of the target', () => {
    const world = calm();
    expect(world.emissions?.sectors.map(sector => sector.id)).toEqual(['energy', 'industry', 'buildings', 'transport', 'agriculture', 'other']);
    expect(v(world, 'emissions.lastYear')).toBe(649);
    expect(v(world, 'emissions.targetYear')).toBe(2030);
    expect(v(world, 'emissions.projection')).toBeCloseTo(468, 0);
    expect(v(world, 'emissions.allowed')).toBeCloseTo(1251 * 0.35, 6);
    expect(v(world, 'emissions.gap')).toBeGreaterThan(28);
    expect(v(world, 'emissions.gap')).toBeLessThan(32);
  });

  it('accounts the year 2025 near the 649 Mt the Umweltbundesamt estimated, and reports it in March 2026 against the target (multi-round)', () => {
    const later = until(calm(), 15);
    expect(v(later, 'emissions.previousYear')).toBe(649);
    expect(Math.abs(v(later, 'emissions.lastYear') / 649 - 1)).toBeLessThan(0.01);
    const release = later.log.find(entry => entry.id === 'emissions:14')!;
    expect(release).toMatchObject({ kind: 'decision', tone: 'negative' });
    expect('title' in release && release.title).toMatch(/^Treibhausgasbilanz 2025: \d+ Mio\. t .*Klimaziel 2030 in Gefahr$/);
    // A gap is bad news for the government everywhere, worst where an outlet cares most about the climate.
    const story = later.narratives.find(narrative => narrative.sourceLogId === release.id)!;
    expect(Object.values(story.tones).every(tone => tone < 0)).toBe(true);
    const outlets = actorsOfKind(later, 'media_outlet').sort((a, b) => (b.preferences.ideal.climate_energy ?? 0) - (a.preferences.ideal.climate_energy ?? 0));
    expect(story.tones[outlets[0].id]).toBeLessThan(story.tones[outlets.at(-1)!.id]);
  }, 60_000);

  it('lets a higher CO₂ price cut transport and buildings as people and stocks adjust, raise revenue and close part of the gap — how far is a contested reading', () => {
    const idle = until(calm(), 26);
    const priced = enact(calm(), [set('co2_price', 'priceEur', 150)]);
    expect(v(stepWorld(priced), 'emissions.projection')).toBeLessThan(v(calm(), 'emissions.projection') - 10);
    const later = until(priced, 26);
    expect(v(later, 'emissions.transport')).toBeLessThan(v(idle, 'emissions.transport') * 0.97);
    expect(v(later, 'emissions.buildings')).toBeLessThan(v(idle, 'emissions.buildings') * 0.97);
    expect(v(later, 'emissions.energy')).toBeCloseTo(v(idle, 'emissions.energy'), 0);
    expect(v(later, 'budget.revenue') - v(idle, 'budget.revenue')).toBeGreaterThan(20);
    // Read strongly, the price works harder.
    const strong = until(enact(setAssumption(calm(), 'carbon_price_response', 'strong'), [set('co2_price', 'priceEur', 150)]), 26);
    expect(v(strong, 'emissions.transport')).toBeLessThan(v(later, 'emissions.transport'));
  }, 60_000);

  it('takes coal off the grid sooner with an earlier exit, and lets a weaker target "close" the gap without a tonne less', () => {
    const exit = enact(calm(), [set('coal_exit', 'endYear', 2030)]);
    expect(v(stepWorld(exit), 'emissions.projection')).toBeLessThan(v(calm(), 'emissions.projection') - 15);
    expect(v(until(exit, 14), 'emissions.energy')).toBeLessThan(v(until(calm(), 14), 'emissions.energy'));
    const weaker = until(enact(calm(), [set('climate_protection_act', 'target2030Pct', 55)]), 15);
    expect(v(weaker, 'emissions.gap')).toBeLessThan(0);
    expect(v(weaker, 'emissions.total')).toBeCloseTo(v(until(calm(), 15), 'emissions.total'), 9);
    expect(weaker.log.find(entry => entry.id === 'emissions:14')).toMatchObject({ tone: 'positive' });
  }, 60_000);

  it('shows what a draft does to the projection before it is introduced', () => {
    const world = calm();
    const preview = previewBill(world, { changes: [{ institution: 'co2_price', parameter: 'priceEur', value: 150 }] });
    expect(preview.climate).toMatchObject({ year: 2030 });
    expect(preview.climate!.changeMt).toBeLessThan(-10);
    expect(previewBill(world, { changes: [{ institution: 'minimum_wage', parameter: 'hourlyEur', value: 15 }] }).climate).toBeNull();
  });

  it('lets a rule the world grows declare its effect on a sector: a speed limit drafted by the rule smith cuts transport', () => {
    const world = calm();
    expect(ruleCatalog(world).sectors.map(sector => sector.ref)).toContain('sector:transport');
    const result = parseRuleDraft({
      possible: true, label: 'Tempolimit auf Autobahnen', description: 'Höchstgeschwindigkeit auf Autobahnen.', legalLevel: 'statute', procedure: 'procedure:federal_law',
      basis: 'Art. 74 Abs. 1 Nr. 22 GG', issue: 'issue:climate_energy', lag: 3,
      parameters: [{ key: 'limitActive', label: 'Tempolimit 130 km/h', unit: '0/1', min: 0, max: 1, reference: 0 }],
      positions: [{ issue: 'issue:climate_energy', parameter: 'limitActive', perUnit: 0.05 }],
      problems: [], costs: [], revenues: [], incidence: [],
      // One effect within the world's scale, one far beyond it.
      emissions: [{ sector: 'sector:transport', parameter: 'limitActive', perUnit: -0.045 }, { sector: 'Industrie', parameter: 'limitActive', perUnit: -0.9 }],
      routes: [{ label: '130 km/h', values: { limitActive: 1 } }], uncertainty: '', sources: ['Umweltbundesamt (2020)'],
    }, { catalog: ruleCatalog(world) });
    if (!result || !('draft' in result)) throw new Error('no draft');
    expect(result.draft.emissions).toEqual([
      { sector: 'transport', parameter: 'limitActive', perUnit: -0.045 },
      { sector: 'industry', parameter: 'limitActive', perUnit: -0.4 },
    ]);
    expect(result.draft.notes).toContain('Die Wirkung auf die Emissionen war größer als bei jeder Regel dieser Welt und wurde auf deren Maß begrenzt.');
    expect(describeRule(world, result.draft).climate[0]).toMatch(/^Verkehr: −4,5 % Treibhausgase, wenn die Regel voll wirkt \(rund \d Mio\. t im Jahr\)$/);
    const institution = institutionFromDraft(result.draft);
    const grown = { ...world, institutions: { ...world.institutions, [institution.id]: institution } };
    const limited = until(enact(grown, [set(institution.id, 'limitActive', 1)]), 14);
    expect(v(limited, 'emissions.transport')).toBeLessThan(v(until(grown, 14), 'emissions.transport') * 0.99);
  }, 60_000);

  it('replays the emissions of a world exactly from its start and log', () => {
    const later = until(governmentState(2, 42).world!, 16);
    const rebuilt = rebuildWorld(later, SCENARIO_2025)!;
    expect(rebuilt.variables).toEqual(later.variables);
    expect(rebuilt.log.filter(entry => entry.id.startsWith('emissions:'))).toEqual(later.log.filter(entry => entry.id.startsWith('emissions:')));
  }, 60_000);
});
