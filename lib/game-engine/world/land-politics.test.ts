// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { LandHead, World } from '@/lib/types/world';
import type { Party } from '@/lib/types/enums';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { LAENDER_ELECTIONS_2025 } from '@/lib/game-data/scenario-2025/laender-elections';
import { governmentState } from '../test-helpers';
import { stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { normaliseShares } from './elections';
import { campaignEffects, campaigner, landElectionToday, landShares } from './laender';
import { model } from './settings';
import { landPartyName } from './party-names';

/*
 * Land politics of their own (G38): the head of government's personal vote and
 * the rally against a front-runner all others refuse. Calibrated on the three
 * Landtag elections of 2024 before the scenario's start; the 2026 elections
 * are measured in the backtest (docs/reviews), not fitted here.
 */

const stepTo = (world: World, round: number) => { let current = world; while (current.meta.round < round) current = stepWorld(current); return current; };
/** A Land as it was before an election: its government and head. */
const withLand = (world: World, land: string, government: Party[], head: LandHead): World => ({
  ...world, actors: { ...world.actors, [land]: { ...world.actors[land], government, head } },
});

// Bundestag election 2025 nationally, and the national polls of late August 2024 (YouGov, rounded; the AfD a mean of institutes).
const NATIONAL_2025: Record<string, number> = { CDU: 28.5, AFD: 20.8, SPD: 16.4, GRUNE: 11.6, LINKE: 8.8, BSW: 4.97, FDP: 4.3 };
const NATIONAL_AUG_2024: Record<string, number> = { CDU: 31.5, AFD: 18, SPD: 14.5, GRUNE: 12, LINKE: 3, BSW: 8, FDP: 4.5 };
/** A Land's 2025 Bundestag result moved back to the national polls of August 2024: its party strength before the 2024 campaign. */
function before2024(land: string): Record<string, number> {
  const shares = LAENDER_ELECTIONS_2025.find(entry => entry.land === land)!.shares as Record<string, number>;
  return normaliseShares(Object.fromEntries(Object.keys(NATIONAL_2025).map(party => [party, (shares[party] ?? 0) * NATIONAL_AUG_2024[party] / NATIONAL_2025[party]])));
}
// Official results (Landeswahlleiter; Saxony and Thuringia final, Brandenburg preliminary official), over the modelled parties.
const REAL_2024: Record<string, Record<string, number>> = {
  'land.sn': { CDU: 31.9, AFD: 30.6, BSW: 11.8, SPD: 7.3, GRUNE: 5.1, LINKE: 4.5, FDP: 0.9 },
  'land.bb': { SPD: 30.9, AFD: 29.2, BSW: 13.5, CDU: 12.1, GRUNE: 4.1, LINKE: 3.0, FDP: 0.8 },
  'land.th': { AFD: 32.8, CDU: 23.6, BSW: 15.8, LINKE: 13.1, SPD: 6.1, GRUNE: 3.2, FDP: 1.1 },
};
const CASES_2024: { land: string; government: Party[]; head: LandHead }[] = [
  // Kretschmer: 58 % preferred him to his AfD challenger (SachsenTREND, August 2024); his approval an estimate.
  { land: 'land.sn', government: ['CDU', 'GRUNE', 'SPD'], head: { name: 'Frank Rothe', party: 'CDU', standing: 55 } },
  { land: 'land.bb', government: ['SPD', 'CDU', 'GRUNE'], head: { name: 'Dieter Krause', party: 'SPD', standing: 50 } },
  // Ramelow: 50 % called him a good minister-president (ThüringenTREND, August 2024).
  { land: 'land.th', government: ['LINKE', 'SPD', 'GRUNE'], head: { name: 'Klaus Fiedler', party: 'LINKE', standing: 50 } },
];
const leader = (shares: Record<string, number>) => Object.keys(shares).sort((a, b) => shares[b] - shares[a])[0];
const error = (a: Record<string, number>, b: Record<string, number>) => Object.keys(b).reduce((sum, party) => sum + Math.abs((a[party] ?? 0) - b[party]), 0);

describe('Land politics of their own (G38)', () => {
  it('reproduces the 2024 Landtag elections it was calibrated on: the incumbent ahead in Saxony and Brandenburg, the AfD in Thuringia', () => {
    const world = governmentState(1).world!;
    for (const { land, government, head } of CASES_2024) {
      const real = normaliseShares(REAL_2024[land]);
      const base = before2024(land);
      const result = normaliseShares(campaignEffects(withLand(world, land, government, head), land, base).shares);
      expect(leader(result), land).toBe(leader(real));
      for (const party of Object.keys(real).sort((a, b) => real[b] - real[a]).slice(0, 3)) expect(Math.abs(result[party] - real[party]), `${land} ${party}`).toBeLessThan(4);
      // The flat incumbent's bonus it replaces (× 1.2) misses by far more.
      const flat = normaliseShares({ ...base, [head.party]: base[head.party] * 1.2 });
      expect(error(result, real), land).toBeLessThan(0.6 * error(flat, real));
    }
    // Brandenburg needed the rally: the SPD's personal vote alone leaves it behind the AfD.
    const bb = campaignEffects(withLand(world, 'land.bb', CASES_2024[1].government, CASES_2024[1].head), 'land.bb', before2024('land.bb'));
    expect(bb.rally).toMatchObject({ against: 'AFD' });
    expect(bb.rally!.points).toBeGreaterThan(5);
    expect(bb.shares.SPD - bb.rally!.points).toBeLessThan(bb.shares.AFD);
    // Thuringia's Linke was too far behind for one; Saxony's CDU led without one.
    expect(campaignEffects(withLand(world, 'land.th', CASES_2024[2].government, CASES_2024[2].head), 'land.th', before2024('land.th')).rally).toBeNull();
    expect(campaignEffects(withLand(world, 'land.sn', CASES_2024[0].government, CASES_2024[0].head), 'land.sn', before2024('land.sn')).rally).toBeNull();
  });

  it('gives a head of government a personal vote that rises with approval, drawn from every other party in proportion', () => {
    const world = governmentState(1).world!;
    const c = model(world).laender;
    const base = landShares(world, 'land.nw');
    const at = (standing: number) => campaignEffects(withLand(world, 'land.nw', ['CDU', 'GRUNE'], { name: 'Benedikt Lohmann', party: 'CDU', standing }), 'land.nw', base);
    expect(at(c.standingFloor).personal).toBe(0);
    expect(at(30).personal).toBe(0);
    expect(at(60).personal).toBeCloseTo(c.personalVote * 25 / 65, 9);
    expect(at(70).personal).toBeGreaterThan(at(60).personal);
    const effects = at(60);
    expect(Object.values(effects.shares).reduce((sum, value) => sum + value, 0)).toBeCloseTo(100, 9);
    // Every other party gives up the same fraction of its strength.
    expect(effects.shares.SPD / base.SPD).toBeCloseTo(effects.shares.AFD / base.AFD, 9);
  });

  it('lets a retiring head pass to the declared successor, and a head who leaves the Land for a federal office to someone nobody knows yet', () => {
    const world = governmentState(1).world!;
    expect(campaigner(world, 'land.bw')).toMatchObject({ name: 'Can Arslan', party: 'GRUNE', standing: 55, role: 'successor' });
    expect(campaigner(world, 'land.mv')).toMatchObject({ name: 'Ulrike Sommer', party: 'SPD', standing: 51, role: 'incumbent' });
    // Sommer in the federal cabinet: Mecklenburg-Vorpommern campaigns without her.
    const people = world.people!;
    const office = Object.keys(people.offices).find(id => id.startsWith('minister:'))!;
    const appointed: World = { ...world, people: { ...people, offices: { ...people.offices, [office]: { ...people.offices[office], holder: 'spd-sommer' } } } };
    expect(campaigner(appointed, 'land.mv')).toMatchObject({ party: 'SPD', standing: model(world).laender.newHeadStanding, role: 'new' });
    expect(landElectionToday(appointed, 'land.mv').shares.SPD).toBeLessThan(landElectionToday(world, 'land.mv').shares.SPD);
  });

  it('rallies other voters only against a front-runner every party refuses, never beyond reach, and not once the cordon breaks', () => {
    const world = withLand(governmentState(1).world!, 'land.mv', ['SPD', 'LINKE'], { name: 'Ulrike Sommer', party: 'SPD', standing: 51 });
    // Behind the AfD even with Sommer's personal vote, but within reach.
    const close: Record<string, number> = { AFD: 38, SPD: 16, CDU: 17, LINKE: 11, BSW: 10, GRUNE: 5, FDP: 3 };
    const effects = campaignEffects(world, 'land.mv', close);
    expect(effects.rally).toMatchObject({ against: 'AFD' });
    // The front-runner's voters do not move to stop it.
    const afterPersonal = close.AFD * (1 - effects.personal / (100 - close.SPD));
    expect(effects.shares.AFD).toBeCloseTo(afterPersonal, 9);
    // Far behind: no rally.
    expect(campaignEffects(world, 'land.mv', { AFD: 45, SPD: 10, CDU: 17, LINKE: 11, BSW: 10, GRUNE: 4, FDP: 3 }).rally).toBeNull();
    // A front-runner others would govern with (the Linke in Berlin) draws no rally.
    const berlin = withLand(world, 'land.be', ['CDU', 'SPD'], { name: 'Tim Hollmann', party: 'CDU', standing: 50 });
    expect(campaignEffects(berlin, 'land.be', { LINKE: 24, CDU: 20, GRUNE: 16, AFD: 16, SPD: 14, BSW: 6, FDP: 4 }).rally).toBeNull();
    // If the Union gave up its firewall, the AfD would no longer be isolated, and nobody would rally against it.
    const opened: World = { ...world, actors: { ...world.actors, CDU: { ...world.actors.CDU, traits: { ...world.actors.CDU.traits, cooperation_AFD: 1 } } } };
    expect(campaignEffects(opened, 'land.mv', close).rally).toBeNull();
    // Nor behind a face voters do not know yet: a retiring head's successor brings a personal vote, but no rally.
    const handedOver = withLand(world, 'land.mv', ['SPD', 'LINKE'], { name: 'Ulrike Sommer', party: 'SPD', standing: 51, retiring: true, successor: { name: 'Nachfolgerin', standing: 51 } });
    const successor = campaignEffects(handedOver, 'land.mv', close);
    expect(successor.personal).toBeCloseTo(effects.personal, 9);
    expect(successor.rally).toBeNull();
  });

  it('makes a Landtag election national news: the strongest party\'s success as each outlet sees it, and the defeat of a party that loses the Land', () => {
    const march = stepTo(governmentState(2, 42).world!, 14);
    for (const land of ['land.bw', 'land.rp']) {
      const stories = march.narratives.filter(narrative => narrative.id.startsWith(`landtag-story:${land}:14:`));
      const success = stories.find(story => story.frame === 'achievement')!;
      expect(success, land).toBeDefined();
      // „Die Grünen verteidigen Baden-Württemberg“: the party with its article and the verb in its number.
      expect(success.title).toMatch(new RegExp(`^(Die|Das) .+ (gewinnt|verteidigt|gewinnen|verteidigen) ${march.actors[land].displayName}$`));
      // Outlets disagree about whom they celebrate: the tone follows each outlet's agreement with the party.
      expect(new Set(Object.values(success.tones).map(tone => tone.toFixed(3))).size).toBeGreaterThan(1);
      const entry = march.log.find(item => item.id === `landtag:${land}:14`)!;
      const before = governmentState(2, 42).world!.actors[land].government![0];
      const defeat = stories.find(story => story.frame === 'accountability');
      if (march.actors[land].government![0] !== before) {
        expect(defeat).toMatchObject({ subject: before });
        expect(Object.values(defeat!.tones).every(tone => tone < 0)).toBe(true);
      } else expect(defeat, `${land}: ${entry.kind === 'decision' ? entry.title : ''}`).toBeUndefined();
    }
  }, 120_000);

  it('carries the heads through the 2026 elections: the log names who brought what, the new heads govern on, replayed exactly (multi-round)', () => {
    const world = stepTo(governmentState(2, 42).world!, 21);
    const mv = world.log.find(entry => entry.id.startsWith('landtag:land.mv:'))!;
    // Her approval (51 % at the start) has moved with her record: years in office and her party's fortunes (October 27).
    const approval = Number((mv.kind === 'decision' && mv.description.match(/Ulrike Sommer \(Zustimmung (\d+) %\) brachte der SPD [\d,]+ Punkte\./)?.[1]) || NaN);
    expect(approval).toBeLessThan(51);
    expect(approval).toBeGreaterThan(40);
    const bw = world.log.find(entry => entry.id.startsWith('landtag:land.bw:'))!;
    expect(bw.kind === 'decision' && bw.description).toMatch(/Can Arslan \(Zustimmung 55 %, Nachfolge\) brachte den Grünen [\d,]+ Punkte\./);
    // Mecklenburg-Vorpommern: the AfD leads; if voters rallied, the log says against whom, in the right case.
    if (mv.kind === 'decision' && mv.description.includes('sammelten sich')) expect(mv.description).toMatch(/sammelten sich hinter der SPD, um die AfD zu verhindern: [\d,]+ Punkte\./);
    for (const land of ['land.bw', 'land.rp', 'land.st', 'land.mv', 'land.be']) {
      const actor = world.actors[land];
      expect(actor.head!.party, land).toBe(actor.government![0]);
      expect(actor.head!.retiring ?? false, land).toBe(false);
    }
    // A Land that keeps its head keeps the person; Baden-Württemberg's head is no longer Reinhold.
    if (world.actors['land.mv'].head!.party === 'SPD') expect(world.actors['land.mv'].head).toMatchObject({ name: 'Ulrike Sommer', person: 'spd-sommer' });
    expect(world.actors['land.bw'].head!.name).not.toBe('Gottfried Reinhold');
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    for (const land of ['land.bw', 'land.mv', 'land.st']) expect(rebuilt.actors[land].head).toEqual(world.actors[land].head);
    // A Land names the Union as it runs there: the CDU, in Bavaria the CSU, never „CDU/CSU“ (second audit, Presse).
    const landTexts = [
      ...world.log.filter(entry => entry.id.startsWith('landtag:')).flatMap(entry => (entry.kind === 'decision' ? [entry.title, entry.description] : [])),
      ...world.narratives.filter(story => story.id.startsWith('landtag-story:')).map(story => story.title),
    ];
    expect(landTexts.length).toBeGreaterThan(5);
    expect(landTexts.filter(text => text.includes('CDU/CSU'))).toEqual([]);
    expect(landTexts.some(text => /\bCDU\b/.test(text))).toBe(true);
    expect([landPartyName('CDU/CSU', 'land.by'), landPartyName('CDU/CSU', 'be'), landPartyName('Grüne', 'land.by')]).toEqual(['CSU', 'CDU', 'Grüne']);
  }, 120_000);
});
