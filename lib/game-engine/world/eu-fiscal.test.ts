import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { enactChanges, stepWorld } from './engine';
import { procedureFor } from './legislation';
import { fiscalDisciplineNow } from './situation';
import { rebuildWorld } from './counterfactual';
import { euAssessment } from './eu-fiscal';

/*
 * The EU's fiscal rules (L3, October 28): what the Bund, the Länder, the
 * municipalities and the pension insurance borrow together is measured
 * against 3 % of GDP; in June the Commission opens or closes a procedure,
 * which acts through the press, the bond market and the parties.
 */

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const calm = (): World => ({ ...governmentState(2, 42).world!, shocks: [], crises: [] });
const enact = (world: World, changes: WorldChange[]) => enactChanges(world, changes, { id: 'reform', title: 'Reform' }).world;
const until = (world: World, round: number) => { let current = world; while (current.meta.round < round) current = stepWorld(current); return current; };
const procedures = (world: World) => world.log.filter(entry => entry.id.startsWith('eu_fiscal:'));
const get = (world: World) => (id: string) => world.variables[id];

describe('the EU fiscal rules (L3)', () => {
  it('starts from the general government as Destatis counted it in 2025: a deficit of 2.7 % and debt near 61 % of GDP', () => {
    const world = calm();
    expect(world.variables['gg.deficitPct']).toBeCloseTo(2.7, 1);
    expect(world.variables['gg.debtRatio']).toBeGreaterThan(60);
    expect(world.variables['gg.debtRatio']).toBeLessThan(62);
    expect(world.variables['eu.excessiveDeficit']).toBe(0);
    // The reference value is in the treaties; the escape clause is a decision of the Council on Germany's request.
    expect(procedureFor(world, [set('eu_fiscal_rules', 'deficitLimitPct', 4)])!.id).toBe('eu_treaty');
    expect(procedureFor(world, [set('eu_defence_escape', 'exemptPct', 1.5)])!.stages.map(stage => stage.kind)).toEqual(['coalition', 'cabinet', 'commission', 'council']);
  });

  it('opens a procedure in June when rearmament pushed the year\'s deficit above 3 %, and closes it once the escape clause counts defence out (multi-round)', () => {
    const armed = enact(calm(), [set('defence_budget', 'pctGdp', 3.5)]);
    // June 2025 judges 2024 (2.7 %): no procedure yet.
    expect(procedures(until(armed, 6))).toEqual([]);
    const june = until(armed, 18);
    // The assessment of June 2026 (round 17) judges 2025: the Commission's verdict as a logged decision and a story in the press.
    const opened = procedures(june);
    expect(opened).toHaveLength(1);
    expect(opened[0]).toMatchObject({ round: 17, kind: 'decision', actor: 'eu_commission' });
    expect(june.variables['eu.excessiveDeficit']).toBe(1);
    const story = june.narratives.find(narrative => narrative.sourceLogId === opened[0].id)!;
    expect(story.title).toMatch(/eröffnet ein Defizitverfahren/);
    expect(Object.values(story.tones).every(tone => tone < 0)).toBe(true);
    // The parties insist on consolidation more while it runs.
    expect(fiscalDisciplineNow(june, june.actors.CDU, get(june)).factors.map(factor => factor.label)).toContain('EU-Defizitverfahren läuft');
    // Germany requests the escape clause; it covers whole years, so next June the Commission counts 2026's extra defence out.
    const escaped = enact(june, [set('eu_defence_escape', 'exemptPct', 1.5)]);
    const later = until(escaped, 30);
    const verdict = euAssessment(later, get(later));
    expect(verdict.exempt).toBeGreaterThan(1);
    expect(verdict.counted).toBeLessThan(3);
    expect(verdict.deficit).toBeGreaterThan(3.5);
    expect(procedures(later).map(entry => entry.id)).toEqual([opened[0].id, 'eu_fiscal:29:close']);
    expect(later.variables['eu.excessiveDeficit']).toBe(0);
  }, 60_000);

  it('makes federal bonds dearer while a procedure runs, and nothing else differs between the two worlds', () => {
    const armed = enact(calm(), [set('defence_budget', 'pctGdp', 3.5)]);
    const without = until(armed, 20);
    const exempt = until(enact(armed, [set('eu_defence_escape', 'exemptPct', 1.5)]), 20);
    expect(without.variables['eu.excessiveDeficit']).toBe(1);
    expect(exempt.variables['eu.excessiveDeficit']).toBe(0);
    expect(without.variables['macro.bondYield'] - exempt.variables['macro.bondYield']).toBeGreaterThan(0.05);
    expect(without.variables['line.defence']).toBeCloseTo(exempt.variables['line.defence'], 6);
  }, 60_000);

  it('lets a world nobody steers drift above the limit by 2027, and replays the Commission\'s verdict exactly', () => {
    // With its shocks, as the scenario starts it (a rebuild starts from the scenario).
    const later = until(governmentState(2, 42).world!, 30);
    expect(later.variables['gg.deficitPct']).toBeGreaterThan(3);
    expect(procedures(later).length).toBeGreaterThan(0);
    const rebuilt = rebuildWorld(later, SCENARIO_2025)!;
    expect(rebuilt.variables).toEqual(later.variables);
    expect(rebuilt.log).toEqual(later.log);
  }, 60_000);
});
