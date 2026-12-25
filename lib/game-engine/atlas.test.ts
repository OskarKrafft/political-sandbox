import { describe, expect, it } from 'vitest';
import { governmentState } from './test-helpers';
import { atlasLayer, memberIso } from './atlas';
import { draftProposal, previewEveryStage } from './world/legislation';
import { actorsOfKind } from './world/model';
import germany from '@/lib/game-data/geo/atlas/germany.json';
import europe from '@/lib/game-data/geo/atlas/europe.json';
import world110 from '@/lib/game-data/geo/atlas/world.json';
import { LAND_CAPITAL_KREIS, LAND_LABEL } from '@/components/atlas/geo';
import type { World } from '../types/world';

const fresh = () => governmentState(2, 42).world!;

/** The world with one of the player's bills pending that needs the Bundesrat (5 billion a year for public housing). */
function withHousingBill(): World {
  const world = fresh();
  const proposal = draftProposal(world, world.meta.player, [{ kind: 'set_parameter', institution: 'public_housing', parameter: 'bnPerYear', value: 5 }], 'Sozialwohnungen')!;
  world.proposals = [...(world.proposals ?? []), { ...proposal, status: 'pending' }];
  return world;
}

describe('the Atlas (Analyse › Atlas)', () => {
  it('has a shape for every Land, Kreis capital and member state the world knows (geodata BKG 2026, Natural Earth)', () => {
    const world = fresh();
    const landIds = germany.laender.map(land => land.id).sort();
    expect(landIds).toEqual(actorsOfKind(world, 'land_government').map(land => land.id.replace(/^land\./, '')).sort());
    expect(Object.keys(LAND_LABEL).sort()).toEqual(landIds);
    expect(germany.kreise.length).toBeGreaterThanOrEqual(400);
    const kreise = new Set(germany.kreise.map(entry => entry.id));
    for (const id of Object.values(LAND_CAPITAL_KREIS)) expect(kreise.has(id)).toBe(true);
    const europeIso = new Set(europe.countries.map(country => country.iso));
    const worldIso = new Set(world110.countries.map(country => country.iso));
    for (const state of actorsOfKind(world, 'member_state')) {
      expect(europeIso.has(memberIso(state.id)), state.id).toBe(true);
    }
    for (const iso of ['DE', 'US', 'RU', 'CN', 'UA']) expect(worldIso.has(iso), iso).toBe(true);
  });

  it('shows a pending bill in the Bundesrat as the world previews it: the same Ja votes, the Länder still open first', () => {
    const world = withHousingBill();
    const layer = atlasLayer(world, 'deutschland');
    const proposal = world.proposals!.at(-1)!;
    expect(layer.theme).toBe(`bundesrat:${proposal.id}`);
    const record = previewEveryStage(world, proposal).find(entry => entry.kind === 'bundesrat')!;
    const yes = Object.values(layer.regions).filter(region => region.fill.kind === 'yes');
    expect(yes.reduce((sum, region) => sum + Number(region.pill!.split(' ')[1]), 0)).toBe(record.votes!.yes);
    expect(layer.summary.tally).toMatchObject({ yes: record.votes!.yes, required: 35, total: 69 });
    expect(Object.keys(layer.regions)).toHaveLength(16);
    // The focus pages through the Länder without a Ja, the heaviest first.
    const open = layer.focus.ids.map(id => layer.regions[id]);
    expect(open.every(region => region.fill.kind !== 'yes')).toBe(true);
    const weights = open.map(region => Number(region.pill!.split(' ')[1]));
    expect(weights).toEqual([...weights].sort((a, b) => b - a));
    for (const region of open) expect(region.detail.sentence).toMatch(/\.$/);
  });

  it('counts an objection law by the votes for an objection, which the player wants to stay below 35 (second audit: "69/35")', () => {
    const world = fresh();
    const proposal = draftProposal(world, world.meta.player, [{ kind: 'set_parameter', institution: 'minimum_wage', parameter: 'hourlyEur', value: 15 }], 'Mindestlohn')!;
    world.proposals = [...(world.proposals ?? []), { ...proposal, status: 'pending' }];
    const record = previewEveryStage(world, world.proposals.at(-1)!).find(entry => entry.kind === 'bundesrat')!;
    expect(world.procedures![proposal.procedure].stages[record.stage].rule).toBe('objection');
    const layer = atlasLayer(world, 'deutschland', `bundesrat:${proposal.id}`);
    expect(layer.summary.eyebrow).toMatch(/Einspruchsgesetz$/);
    expect(layer.summary.tally).toEqual({ yes: record.votes!.no, required: 35, total: 69, unit: 'Stimmen für Einspruch', against: true });
  });

  it('reads the Bundesrat arithmetic, the governments, the polls and the next elections without a bill', () => {
    const world = fresh();
    const blocs = atlasLayer(world, 'deutschland', 'bloecke');
    expect(blocs.summary.tally?.required).toBe(35);
    expect(blocs.regions.by.fill.kind).toBe('yes'); // CSU and Freie Wähler: the CSU governs in Berlin
    const governments = atlasLayer(world, 'deutschland', 'regierungen');
    expect(governments.regions.nw.fill).toEqual({ kind: 'party', party: 'CDU' });
    const polls = atlasLayer(world, 'deutschland', 'umfragen');
    expect(polls.regions.nw.pill).toMatch(/^NW \d+ %$/);
    expect(Math.max(...Object.values(polls.regions).map(region => (region.fill.kind === 'scale' ? region.fill.t : 0)))).toBe(1);
    const elections = atlasLayer(world, 'deutschland', 'wahlen');
    expect(elections.summary.title).toMatch(/^Als Nächstes: (Baden-Württemberg|Rheinland-Pfalz), März 2026$/);
    expect(elections.summary.sentence).toMatch(/^Wahl heute: /);
  });

  it('shows Europe by its governments, its weight in the Council and the euro', () => {
    const world = fresh();
    const layer = atlasLayer(world, 'europa');
    expect(layer.themes.map(theme => theme.id)).toEqual(['regierungen', 'gewicht', 'euro']);
    expect(Object.keys(layer.regions)).toHaveLength(27);
    expect(layer.regions.FR.detail.rows[0]).toMatchObject({ label: 'Bevölkerung', value: '68,4 Mio.' });
    expect(atlasLayer(world, 'europa', 'euro').regions.PL.fill.kind).toBe('none');
    expect(atlasLayer(world, 'europa', 'euro').regions.NL.fill.kind).toBe('yes');
    expect(atlasLayer(world, 'europa', 'gewicht').focus.ids[0]).toBe('FR');
  });

  it('shows the world outside: the powers from the geopolitics mechanic, partners and clubs as facts of 2024', () => {
    const world = fresh();
    const layer = atlasLayer(world, 'welt');
    expect(layer.themes.map(theme => theme.id)).toEqual(['weltlage', 'konflikte', 'technik', 'handel', 'buendnisse']);
    expect(layer.markers.map(marker => marker.id).sort()).toEqual(['china', 'russia', 'ukraine', 'usa']);
    expect(layer.summary.rows?.map(row => row.label)).not.toContain('Zinsen der EZB');
    expect(layer.regions.RU.fill).toEqual({ kind: 'diverging', t: world.variables['geo.relation.russia'] });
    expect(layer.regions.UA.tone).toBe(world.variables['geo.relation.ukraine'] >= 0.15 ? 'yes' : 'neutral');
    // More than the powers: allies, partners and the G20 can be tapped.
    expect(Object.keys(layer.regions).length).toBeGreaterThan(40);
    expect(layer.regions.FR.fill).toEqual({ kind: 'scale', t: 0.12 });
    expect(layer.regions.IN.fill.kind).toBe('plain');
    expect(layer.regions.IN.detail.rows).toContainEqual({ label: 'Gemeinsam mit Deutschland in', value: 'G20' });

    const trade = atlasLayer(world, 'welt', 'handel');
    expect(trade.focus.ids.slice(0, 3)).toEqual(['US', 'CN', 'NL']);
    expect(trade.regions.US.fill).toEqual({ kind: 'scale', t: 1 });
    expect(trade.regions.NL.pill).toBe('NL 205 Mrd. €');
    expect(trade.regions.US.detail.rows.map(row => row.label)).toEqual(expect.arrayContaining(['US-Zoll auf EU-Waren', 'Exporte dorthin (2024)']));
    expect(trade.regions.NL.detail.note).toMatch(/Statistisches Bundesamt/);
    expect(trade.markers).toHaveLength(0);

    const clubs = atlasLayer(world, 'welt', 'buendnisse');
    expect(clubs.regions.FR.fill).toEqual({ kind: 'scale', t: 1 });
    expect(clubs.regions.NO.fill).toEqual({ kind: 'scale', t: 0.25 });
    expect(clubs.summary.sentence).toContain('Frankreich');
  });

  it('shows a Kreis with its Land and says that the world has no numbers per Kreis yet (G52)', () => {
    const world = fresh();
    const koeln = germany.kreise.find(entry => entry.name === 'Köln')!;
    const layer = atlasLayer(world, 'kommune', undefined, { id: koeln.id, name: koeln.name, bez: koeln.bez, land: koeln.land });
    const region = layer.regions[koeln.id];
    expect(region.detail.eyebrow).toBe('Kreisfreie Stadt · Nordrhein-Westfalen');
    expect(region.detail.rows.map(row => row.label)).toEqual(expect.arrayContaining(['Regierung', 'Finanzierungssaldo der Kommunen', 'Mietbelastung und Wohnungsmangel']));
    expect(region.detail.note).toMatch(/noch nicht/);
    expect(atlasLayer(world, 'kommune').summary.title).toBe('Wähle einen Kreis');
  });

  it('reads the world without writing to it', () => {
    const world = withHousingBill();
    const before = JSON.stringify(world);
    for (const level of ['welt', 'europa', 'deutschland', 'kommune'] as const) atlasLayer(world, level);
    expect(JSON.stringify(world)).toBe(before);
  });
});
