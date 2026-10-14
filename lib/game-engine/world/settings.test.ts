// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { governmentState } from '../test-helpers';
import { SCENARIO_2025 } from '../../game-data/scenario-2025';
import { MODEL } from './constants';
import { rebuildWorld } from './counterfactual';
import { replay, stepWorld } from './engine';
import { directGetter } from './fiscal';
import { changedSettings, formatSetting, model, modelPaths, setModelValue, settingDefinition, settingDefinitions, SETTING_GROUPS, standardValue } from './settings';
import { fiscalDisciplineNow, redLineFirmness } from './situation';

const base = (round = 2): World => governmentState(round, 4).world!;
const months = (world: World, count: number) => { let current = world; for (let i = 0; i < count; i++) current = stepWorld(current); return current; };

describe('the player\'s own model values (owner: everything adjustable and clear)', () => {
  it('offers every coefficient of the model and every known disposition, each with a German label, a group and a range', () => {
    const world = base();
    const definitions = settingDefinitions(world);
    const coefficients = definitions.filter(definition => !definition.id.startsWith('trait.') && !definition.id.startsWith('person.'));
    // Every person's abilities and dispositions can be set too (data model 2.10), and as actors (G29) their followers and
    // convictions; the other parties' figures their ambition, loyalty, followers and convictions.
    const ofPerson = (id: string) => definitions.filter(definition => definition.id.startsWith(`person.${id}.`)).map(definition => definition.id.slice(`person.${id}.`.length));
    for (const person of Object.values(world.people!.persons)) {
      expect(ofPerson(person.id)).toEqual(expect.arrayContaining(['negotiation', 'media', 'expertise', 'organisation', 'potential', 'ambition', 'loyalty']));
    }
    for (const person of [...Object.values(world.people!.persons), ...Object.values(world.people!.figures!)]) {
      const own = ofPerson(person.id);
      expect(own.includes('followers')).toBe(!!(person.seat || person.followers));
      expect(own).toEqual(expect.arrayContaining(Object.keys(person.convictions ?? {}).map(issue => `conviction.${issue}`)));
      expect(own.filter(id => id.startsWith('conviction.')).length).toBeGreaterThanOrEqual(4);
    }
    expect(ofPerson('cdu-merz').filter(id => !id.startsWith('conviction.'))).toEqual(['ambition', 'loyalty', 'followers']);
    expect(settingDefinition(world, 'person.spd-muetzenich.conviction.security_defence')).toMatchObject({ group: 'persons', standard: -0.2, min: -0.5, max: 0.5, actor: 'Rolf Mützenich' });
    expect(settingDefinition(world, 'person.csu-soeder.loyalty')).toMatchObject({ group: 'figures', standard: 11 });
    expect(coefficients.map(definition => definition.id).sort()).toEqual(modelPaths().map(entry => entry.path).sort());
    // No coefficient falls back to its internal name.
    expect(coefficients.filter(definition => definition.label === definition.id)).toEqual([]);
    const groups = new Set<string>(SETTING_GROUPS.map(group => group.id));
    for (const definition of definitions) {
      expect(groups.has(definition.group)).toBe(true);
      expect(definition.min).toBeLessThanOrEqual(definition.standard);
      expect(definition.max).toBeGreaterThanOrEqual(definition.standard);
      expect(definition.step).toBeGreaterThan(0);
      expect(definition.changed).toBe(false);
    }
    // Dispositions, situational factors and technical coefficients are told apart.
    expect(settingDefinition(world, 'trait.CDU.fiscalDiscipline')).toMatchObject({ kind: 'disposition', group: 'parties', actor: 'CDU/CSU', label: 'Haushaltsdisziplin (Grundhaltung)', standard: 1 });
    expect(settingDefinition(world, 'situation.crisisFirmness')).toMatchObject({ kind: 'situation', label: 'Rote Linien: Faktor Krise', standard: 0.6, min: 0 });
    expect(settingDefinition(world, 'fiscal.okun')).toMatchObject({ kind: 'coefficient', group: 'fiscal' });
    expect(settingDefinition(world, 'situation.electionWindow')).toMatchObject({ step: 1, min: 1, max: 36 });
    expect(settingDefinition(world, 'nonsense')).toBeNull();
  });

  it('applies a value through the world, clamped, logged, and removed again when set back', () => {
    const world = base();
    expect(model(world)).toBe(MODEL);
    const softer = setModelValue(world, 'situation.crisisFirmness', 0.3);
    expect(softer.settings).toEqual({ 'situation.crisisFirmness': 0.3 });
    expect(model(softer).situation.crisisFirmness).toBe(0.3);
    expect(model(softer)).toBe(model(softer));
    expect(MODEL.situation.crisisFirmness).toBe(0.6);
    expect(softer.log.at(-1)).toMatchObject({ kind: 'setting', setting: 'situation.crisisFirmness', value: 0.3, from: 0.6, round: 2 });
    // Clamped to the range, whole numbers where required; no-ops and unknown ids change nothing.
    expect(setModelValue(world, 'situation.crisisFirmness', -5).settings).toEqual({ 'situation.crisisFirmness': 0 });
    expect(setModelValue(world, 'situation.electionWindow', 6.4).settings).toEqual({ 'situation.electionWindow': 6 });
    expect(setModelValue(world, 'situation.crisisFirmness', 0.6)).toBe(world);
    expect(setModelValue(world, 'nonsense', 1)).toBe(world);
    expect(setModelValue(world, 'situation.crisisFirmness', Number.NaN)).toBe(world);
    const reset = setModelValue(softer, 'situation.crisisFirmness', 0.6);
    expect(reset.settings).toEqual({});
    expect(changedSettings(reset)).toEqual([]);
    // Dispositions change on the actor; the scenario's value stays known.
    const lax = setModelValue(world, 'trait.CDU.fiscalDiscipline', 0.4);
    expect(lax.actors.CDU.traits.fiscalDiscipline).toBe(0.4);
    expect(standardValue(lax, 'trait.CDU.fiscalDiscipline')).toBe(1);
    expect(changedSettings(lax).map(formatSetting)).toEqual(['CDU/CSU: Haushaltsdisziplin (Grundhaltung) 1 → 0,4']);
  });

  it('changes behaviour where the value is used: firmness of red lines, fiscal discipline', () => {
    const world = { ...base(), log: [...base().log, { kind: 'shock', round: 2, magnitude: 0.3 } as World['log'][number]] };
    const migration = world.actors.CDU.redLines![1];
    expect(redLineFirmness(world, migration, directGetter(world)).value).toBeCloseTo(0.6);
    const softer = setModelValue(world, 'situation.crisisFirmness', 0.3);
    expect(redLineFirmness(softer, migration, directGetter(softer)).value).toBeCloseTo(0.3);
    const lax = setModelValue(world, 'trait.CDU.fiscalDiscipline', 0.5);
    expect(fiscalDisciplineNow(lax, lax.actors.CDU, directGetter(lax)).base).toBe(0.5);
  });

  it('lets the player set what a person believes and how many follow them, and the persons act on it (G29)', () => {
    const world = base();
    // Mützenich as a staunch supporter of armament instead of a sceptic.
    const changed = setModelValue(world, 'person.spd-muetzenich.conviction.security_defence', 0.5);
    expect(changed.people!.persons['spd-muetzenich'].convictions).toMatchObject({ security_defence: 0.5 });
    expect(changed.log.at(-1)).toMatchObject({ kind: 'setting', setting: 'person.spd-muetzenich.conviction.security_defence', value: 0.5, from: -0.2 });
    // A talent whose convictions the player set is no longer left to the Game Master.
    const talent = setModelValue(world, 'person.talent-hartwig.conviction.climate_energy', 0.15);
    expect(talent.people!.persons['talent-hartwig'].convictions).toEqual({ climate_energy: 0.15 });
    const stepped = stepWorld(talent);
    expect(stepped.people!.persons['talent-hartwig'].convictions).toEqual({ climate_energy: 0.15 });
    // A figure's followers and loyalty, logged and replayed.
    let figures = setModelValue(world, 'person.csu-soeder.followers', 30);
    figures = setModelValue(figures, 'person.csu-soeder.loyalty', 4);
    expect(figures.people!.figures!['csu-soeder']).toMatchObject({ followers: 30, loyalty: 4 });
    const later = months(figures, 2);
    expect(rebuildWorld(later, SCENARIO_2025)!.people).toEqual(later.people);
  });

  it('replays a game in which the player changed values mid-term, and the values make a difference', () => {
    // Multi-round: three months, then a much faster wear of office, then three more months.
    let world = months(base(), 3);
    world = setModelValue(world, 'approvalAttrition', 0.05);
    const changed = months(world, 3);
    const unchanged = months(months(base(), 3), 3);
    expect(changed.variables['gov.approval']).toBeLessThan(unchanged.variables['gov.approval'] - 1);
    const rebuilt = rebuildWorld(changed, SCENARIO_2025)!;
    expect(rebuilt.settings).toEqual({ approvalAttrition: 0.05 });
    expect(rebuilt.variables).toEqual(changed.variables);
    // The engine's own replay takes the same input.
    expect(replay(base(), [{ kind: 'setting', id: 'approvalAttrition', value: 0.05 }, { kind: 'step' }]).variables)
      .toEqual(stepWorld(setModelValue(base(), 'approvalAttrition', 0.05)).variables);
  });
});
