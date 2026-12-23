import { describe, expect, it } from 'vitest';
import type { Narrative, World } from '@/lib/types/world';
import { governmentState } from './test-helpers';
import { applyActs } from './world/engine';
import { GameLoop } from './GameLoop';
import { CAMPAIGN_DILEMMAS, dilemmaFor } from '@/lib/game-data/campaign-events';
import { getAvailableCards, HAND_LIMIT } from './action-availability';
import { billRef, outletHeadline, outletHeadlines, storyFact, wantPhrase } from './press-headlines';
import { moveCoverage, pressItems } from './press-screen';
import { createInitialState } from './GameState';
import { openingState } from './government';
import { findCard } from './action-availability';
import type { GameState } from '@/lib/types/game-state';

const TONES = { bild: 0.5, taz: -0.5, faz: 0.3, oer: 0, social: -0.3 };
const story = (world: World, fields: Partial<Narrative> & Pick<Narrative, 'id' | 'title' | 'subject'>): Narrative =>
  ({ round: world.meta.round, issue: null, frame: 'profile', stance: null, channel: 'press', intensity: 0.3, tones: TONES, ...fields });
/** A colon outside quotation marks: at most one per headline. */
const colons = (text: string) => (text.replace(/„[^“]*“/g, '„“').match(/: /g) ?? []).length;

describe('headlines without a model (second audit, Presse)', () => {
  it('turns an option\'s label into what its actor wants, and leaves anything else as it is', () => {
    expect(wantPhrase('Höhere Beiträge großer Vermögen fordern')).toBe('höhere Beiträge großer Vermögen fordern');
    expect(wantPhrase('Beim bisherigen Pfad bleiben')).toBe('beim bisherigen Pfad bleiben');
    expect(wantPhrase('Kommunalen Wohnungsbau vereinbaren')).toBe('kommunalen Wohnungsbau vereinbaren');
    expect(wantPhrase('Öffentlich Druck auf die Länder machen')).toBe('öffentlich Druck auf die Länder machen');
    expect(wantPhrase('Besonnen bleiben')).toBe('besonnen bleiben');
    expect(wantPhrase('Nachverhandeln')).toBe('nachverhandeln');
    // Nouns keep their capitals, an acronym too.
    expect(wantPhrase('Haushalte gezielt entlasten')).toBe('Haushalte gezielt entlasten');
    expect(wantPhrase('Ortsvereine mobilisieren')).toBe('Ortsvereine mobilisieren');
    expect(wantPhrase('EU-Gegenzölle durchsetzen')).toBe('EU-Gegenzölle durchsetzen');
    // Not a plain infinitive phrase: the label stays a label.
    expect(wantPhrase('Schulterschluss in der Krise')).toBeNull();
    expect(wantPhrase('Mehr Geld, aber keine Taurus')).toBeNull();
    expect(wantPhrase('Sicherheitsgarantie: Bundeswehr stärken')).toBeNull();
    expect(wantPhrase('Initiative')).toBeNull();
  });

  it('tells a situation\'s option as what the party wants and the quarrel it starts as the coalition\'s', () => {
    const world = governmentState(2, 4).world!;
    const choice = CAMPAIGN_DILEMMAS.find(dilemma => dilemma.id === 'tax')!.choices.find(entry => entry.id === 'wealth')!;
    const played = applyActs(world, 'SPD', choice.acts, { id: 'tax:wealth', title: choice.title }).world;
    const stories = played.narratives.filter(entry => entry.sourceLogId?.startsWith('action:tax:wealth'));
    const message = stories.find(entry => entry.frame === 'profile')!;
    const quarrel = stories.find(entry => entry.frame === 'conflict')!;
    expect(storyFact(played, message)).toEqual({ topic: 'Steuern', text: 'SPD will höhere Beiträge großer Vermögen fordern' });
    expect(storyFact(played, quarrel)).toEqual({ topic: 'Koalitionsstreit', text: 'SPD will höhere Beiträge großer Vermögen fordern' });
    expect(outletHeadline(played, quarrel, storyFact(played, quarrel), 'oer', 0)).toBe('Koalitionsstreit: SPD will höhere Beiträge großer Vermögen fordern');
    // A card's story was written as a headline and stays one.
    const card = applyActs(world, 'SPD', [{ kind: 'communicate', issues: ['housing'], stance: 0.8, frame: 'profile', intensity: 'medium', channel: 'party' }],
      { id: 'party-conference-speech', title: 'Parteitag fordert ein sichtbares Profil' }).world;
    const speech = card.narratives.find(entry => entry.sourceLogId?.startsWith('action:party-conference-speech'))!;
    expect(storyFact(card, speech).text).toBe('Parteitag fordert ein sichtbares Profil');
  });

  it('names a party\'s bill and campaign without repeating the party, in the number its name takes', () => {
    const world = governmentState(2, 4).world!;
    expect(storyFact(world, story(world, { id: 'party:5:AFD:bill', title: 'AfD: Antrag der AfD: Asyl- und Grenzpolitik', subject: 'AFD', issue: 'migration' })).text)
      .toBe('AfD bringt „Asyl- und Grenzpolitik“ ein');
    expect(storyFact(world, story(world, { id: 'party:5:GRUNE:bill', title: 'Grüne: Initiative der Grünen: CO₂-Preis für Wärme und Verkehr (BEHG)', subject: 'GRUNE', issue: 'climate_energy' })).text)
      .toBe('Grüne bringen „CO₂-Preis für Wärme und Verkehr (BEHG)“ ein');
    expect(storyFact(world, story(world, { id: 'party:5:LINKE:campaign', title: 'Die Linke greift die Regierung an: Wohnen & Mieten', subject: 'LINKE', issue: 'housing' })).text)
      .toBe('Linke greift die Regierung bei den Mieten an');
    expect(storyFact(world, story(world, { id: 'party:5:CDU:campaign', title: 'Die CDU/CSU profiliert sich gegen die SPD: Steuern & Haushalt', subject: 'CDU', issue: 'budget_taxes', frame: 'conflict' })).text)
      .toBe('Union profiliert sich bei den Steuern gegen die SPD');
  });

  it('gives every outlet its voice: BILD shouts, ARD/ZDF puts the topic first, a crisis is reported without irony', () => {
    const world = governmentState(2, 4).world!;
    const bill = story(world, { id: 'party:5:AFD:bill', title: 'AfD: Antrag der AfD: Asyl- und Grenzpolitik', subject: 'AFD', issue: 'migration' });
    const { headlines } = outletHeadlines(world, bill);
    expect(headlines.bild).toMatch(/^ASYL-[A-ZÄÖÜ]+! AfD bringt „Asyl- und Grenzpolitik“ ein$/);
    expect(headlines.oer).toBe('Migration: AfD bringt „Asyl- und Grenzpolitik“ ein');
    expect(headlines.taz).toMatch(/^(Auch das noch|Na dann|Ach was): AfD bringt/);
    expect(headlines.faz).toMatch(/^(Mit Augenmaß|Ein vernünftiger Schritt|Solide): AfD bringt/);
    expect(headlines.social).toMatch(/^(Empörung im Netz|Sturm der Entrüstung|Viel Wut im Netz): AfD bringt/);
    // The same story reads the same on every render: a projection, no game randomness.
    expect(outletHeadlines(world, bill).headlines).toEqual(headlines);
    const crisis = story(world, { id: 'crisis:sabotage:9', title: 'Sabotage an Bahn, Stromnetz und Seekabeln', subject: 'government', issue: 'security_defence', frame: 'crisis' });
    const reported = outletHeadlines(world, crisis).headlines;
    expect(reported.taz).toBe('Sabotage an Bahn, Stromnetz und Seekabeln');
    expect(reported.bild).toMatch(/^SICHERHEITS-(ALARM|SCHOCK)! Sabotage/);
    // An election result is shouted as what happened, not as BILD's cheer for the winner; papers drop the article.
    const election = story(world, { id: 'landtag-story:land.be:20:LINKE', title: 'Die Linke gewinnt Berlin', subject: 'LINKE', issue: 'labour', frame: 'achievement' });
    expect(outletHeadlines(world, election).headlines.bild).toMatch(/^WAHL-(BEBEN|HAMMER)! Linke gewinnt Berlin$/);
    expect(outletHeadlines(world, election).headlines.oer).toBe('Landtagswahl: Linke gewinnt Berlin');
    const defended = story(world, { id: 'landtag-story:land.bw:20:GRUNE', title: 'Die Grünen verteidigen Baden-Württemberg', subject: 'GRUNE', issue: 'climate', frame: 'achievement' });
    expect(outletHeadlines(world, defended).headlines.bild).toBe('WAHL-SIEG! Grüne verteidigen Baden-Württemberg');
    const lost = story(world, { id: 'landtag-story:land.be:20:CDU:lost', title: 'Die CDU verliert die Regierung in Berlin', subject: 'CDU', frame: 'accountability' });
    expect(outletHeadlines(world, lost).headlines.bild).toMatch(/^WAHL-(KLATSCHE|SCHLAPPE)! CDU verliert die Regierung in Berlin$/);
    // A person's or a group's story is reported straight: BILD shouts without a verdict, even when it likes the story.
    const person = story(world, { id: 'person:20:spd-brauer', title: 'Michael Brauer und Abgeordnete der SPD stimmen für „Antrag der Linken: Vermögensteuer“', subject: 'SPD', issue: 'budget_taxes', tones: { bild: 0.9 } });
    expect(outletHeadlines(world, person).headlines.bild).toMatch(/^STEUER-(KNALL|WIRBEL|DEBATTE)! Michael Brauer und Abgeordnete der SPD stimmen für Linken-Antrag „Vermögensteuer“$/);
  });

  it('names another party\'s bill as the papers do: Linken-Antrag „Vermögensteuer“', () => {
    expect(billRef('Antrag der Linken: Vermögensteuer')).toBe('Linken-Antrag „Vermögensteuer“');
    expect(billRef('Antrag der Grünen: Deutschlandticket')).toBe('Grünen-Antrag „Deutschlandticket“');
    expect(billRef('Initiative der CDU/CSU: Grenzschutz')).toBe('Unions-Initiative „Grenzschutz“');
    expect(billRef('Antrag der AfD: Asyl- und Grenzpolitik')).toBe('AfD-Antrag „Asyl- und Grenzpolitik“');
    expect(billRef('Antrag des BSW: Frieden')).toBe('BSW-Antrag „Frieden“');
    expect(billRef('Antrag des Bündnisses Zukunft: Wahlrecht ab 16')).toBe('„Wahlrecht ab 16“ (Antrag des Bündnisses Zukunft)');
    expect(billRef('Mieterschutzgesetz')).toBe('„Mieterschutzgesetz“');
    const world = governmentState(2, 4).world!;
    const merged = story(world, { id: 'campaign:proposal:1:gewerkschaften', title: 'Verbände zu „Antrag der Linken: Vermögensteuer“: dafür Gewerkschaften, dagegen Haus & Grund', subject: 'LINKE', issue: 'budget_taxes', frame: 'conflict' });
    expect(storyFact(world, merged).text).toBe('Verbände streiten über Linken-Antrag „Vermögensteuer“');
  });

  it('writes a headline for every outlet over a year of play, none with a second topic, BILD always with its kicker (multi-round)', () => {
    const loop = new GameLoop();
    let state = loop.advanceRound(governmentState(1, 4));
    const labels = new Set<string>();
    for (let turn = 0; turn < 30 && state.round.number < 14; turn++) {
      const pending = state.campaign.pendingDilemma;
      if (pending) {
        const dilemma = dilemmaFor(pending, state.world)!;
        // A confronting line, so that the situations' options make news.
        const choice = dilemma.choices.find(entry => entry.acts.some(act => act.kind === 'communicate' || (act.kind === 'interact' && act.interaction === 'public_conflict'))) ?? dilemma.choices[0];
        labels.add(choice.title);
        state = loop.resolveDilemma(state, pending.instanceId, choice.id);
        continue;
      }
      while (state.hand.length < HAND_LIMIT) {
        const card = getAvailableCards(state, turn % 2 ? 'party' : 'media').find(candidate => candidate.execution.kind === 'immediate');
        if (!card) break;
        state = { ...state, hand: [...state.hand, card] };
      }
      const playable = state.hand.find(card => card.execution.kind === 'immediate');
      if (playable) state = loop.resolveAction(state, playable);
      state = loop.advanceRound(state);
    }
    const items = pressItems(state.world!, [], 60);
    expect(items.length).toBeGreaterThan(5);
    for (const item of items) {
      for (const reading of item.readings) {
        expect(reading.headline.length).toBeGreaterThan(8);
        expect(colons(reading.headline), reading.headline).toBeLessThanOrEqual(reading.id === 'bild' ? 2 : 1);
        if (reading.id === 'bild') expect(reading.headline).toMatch(/^[A-ZÄÖÜ][A-ZÄÖÜ-]*! /);
      }
      // An option's label never stands alone as a headline: it is what someone wants.
      expect(labels.has(item.fact), item.fact).toBe(false);
    }
  }, 60000);

  it('tells a law that passed as its author getting it through and a failed bill as a defeat where it failed (December 22, 2026)', () => {
    const state = new GameLoop().introduceBill(governmentState(4), { changes: [{ institution: 'minimum_wage', parameter: 'hourlyEur', value: 14 }] });
    const world = state.world!;
    const bill = world.proposals!.find(proposal => proposal.author === 'SPD')!;
    const law = story(world, { id: `law:${bill.id}:9`, title: `Beschlossen: ${bill.title}`, subject: 'SPD', issue: 'labour', frame: 'achievement', tones: { bild: 0.8, taz: 0.6, faz: -0.4, oer: 0.5, social: 0.5 } });
    expect(storyFact(world, law).text).toBe(`SPD setzt „${bill.title}“ durch`);
    const passed = outletHeadlines(world, law).headlines;
    // A done move: judged as sound or risky, never doubted as a mere claim.
    expect(passed.bild).toMatch(/^LOHN-(JUBEL|ERFOLG|HOFFNUNG)! SPD setzt/);
    expect(passed.taz).toMatch(/^(Geht doch|Immerhin|Na endlich|Schau an): SPD setzt/);
    expect(passed.faz).toMatch(/^(Fragwürdig|Mit Risiken|Zweifel am Kurs): SPD setzt/);
    expect(passed.oer).toBe(`Löhne: SPD setzt „${bill.title}“ durch`);

    const defeat = story(world, { id: `defeat:${bill.id}:9:bundesrat`, title: `Gescheitert (Bundesrat): ${bill.title}`, subject: 'SPD', issue: 'labour', frame: 'conflict', tones: { bild: -0.4, taz: -0.25, faz: -0.45, oer: -0.3, social: -0.35 } });
    expect(storyFact(world, defeat).text).toBe(`SPD scheitert mit „${bill.title}“ im Bundesrat`);
    const failed = outletHeadlines(world, defeat).headlines;
    expect(failed.bild).toMatch(/^LOHN-(PLEITE|KLATSCHE|SCHLAPPE)! SPD scheitert/);
    expect(failed.taz).toMatch(/^(Das war wohl nix|Tja|Pech gehabt): SPD scheitert/);
    expect(failed.faz).toMatch(/^(Eine Niederlage|Handwerklich schwach|Ein Rückschlag): SPD scheitert/);
    expect(failed.social).toMatch(/^(Spott im Netz|Häme im Netz): SPD scheitert/);
    for (const headline of [...Object.values(passed), ...Object.values(failed)]) expect(colons(headline), headline).toBeLessThanOrEqual(1);
    // The partner's initiative fails in the coalition committee under its own name; a stage without a place is left out.
    const partner = story(world, { id: 'defeat:initiative:defence:8:coalition', title: 'Gescheitert (Koalitionsausschuss): Verteidigungsausgaben', subject: 'CDU', issue: 'security_defence', frame: 'conflict' });
    expect(storyFact(world, partner).text).toBe('Union scheitert mit „Verteidigungsausgaben“ im Koalitionsausschuss');
    expect(storyFact(world, { ...defeat, id: `defeat:${bill.id}:9:body` }).text).toBe(`SPD scheitert mit „${bill.title}“`);
  });

  it('names a situation\'s bills as bills, not after the option that tables them', () => {
    for (const dilemma of CAMPAIGN_DILEMMAS) {
      for (const choice of dilemma.choices) {
        for (const act of choice.acts) {
          if (act.kind !== 'propose' || act.author) continue;
          expect(act.title, `${dilemma.id}:${choice.id}`).toBeTruthy();
          expect(act.title).not.toBe(choice.title);
        }
      }
    }
  });

  // December 23, 2026: the opposition's three moves printed their card's label („Koalition: Aktuelle Stunde: Klima &
  // Energie“, „Grüne: Antrag gestellt: …“), every outlet alike, and a debate's quarrel was called a coalition quarrel.
  it('tells the opposition\'s moves as what they do, and judges a debate by how the government comes off', () => {
    const opposition = (party: 'GRUNE' | 'AFD'): GameState => {
      const state = new GameLoop().formOpposition(openingState(createInitialState(), party, 42));
      return { ...state, campaign: { ...state.campaign, pendingDilemma: null } };
    };
    const play = (state: GameState, id: string) => new GameLoop().resolveAction(state, findCard(id, state.world)!).world!;
    const greens = opposition('GRUNE');
    const debate = play(greens, 'opposition-debate');
    const stories = debate.narratives.filter(entry => entry.sourceLogId?.startsWith('action:opposition-debate'));
    const held = stories.find(entry => entry.frame === 'accountability')!;
    const attack = stories.find(entry => entry.frame === 'conflict')!;
    expect(storyFact(debate, held)).toEqual({ topic: 'Klima', text: 'Grüne stellen die Regierung beim Klima zur Rede', scrutiny: true });
    expect(storyFact(debate, attack)).toEqual({ topic: 'Klima', text: 'Grüne greifen Union beim Klima an', scrutiny: true });
    // The tone of such a story is the government's: a paper that goes easy on the government calls the attack cheap,
    // a hard one puts the government under pressure; BILD shouts the topic, never „KOALITIONS-“ or „ENDLICH“.
    const fact = storyFact(debate, held);
    expect(outletHeadline(debate, held, fact, 'faz', 0.5)).toMatch(/^(Viel Lärm um wenig|Wohlfeile Kritik|Durchsichtig): Grüne stellen/);
    expect(outletHeadline(debate, held, fact, 'faz', -0.5)).toMatch(/^(Die Regierung unter Druck|In Erklärungsnot|Unbequeme Fragen): Grüne stellen/);
    expect(outletHeadline(debate, held, fact, 'taz', -0.5)).toMatch(/^(Ungemütlich|Dicke Luft|Unter Druck): /);
    expect(outletHeadline(debate, held, fact, 'bild', 0.5)).toMatch(/^KLIMA-(DEBATTE|KNALL)! Grüne stellen/);
    const general = { ...held, issue: null };
    expect(outletHeadline(debate, general, storyFact(debate, general), 'bild', 0.5)).toMatch(/^(DEBATTE|KNALL)! Grüne stellen die Regierung zur Rede$/);
    // As the papers print it right after the move: the loudest story, BILD, taz and FAZ.
    const coverage = moveCoverage(debate, 'opposition-debate')!;
    expect(coverage.fact).toBe('Grüne stellen die Regierung beim Klima zur Rede');
    expect(coverage.readings.map(reading => reading.name)).toEqual(['BILD', 'taz', 'FAZ']);
    for (const reading of coverage.readings) expect(reading.headline).toContain('Grüne stellen die Regierung beim Klima zur Rede');

    // A wedge is the party's motion; behind the firewall too.
    expect(moveCoverage(play(greens, 'opposition-wedge'), 'opposition-wedge')!.fact).toBe('Grüne bringen „Startchancen- und Bildungsprogramm“ ein');
    expect(moveCoverage(play(opposition('AFD'), 'opposition-wedge'), 'opposition-wedge')!.fact).toBe('AfD bringt „Asyl- und Grenzpolitik“ ein');
    // An offer behind closed doors makes no story.
    expect(moveCoverage(play(greens, 'opposition-offer'), 'opposition-offer')).toBeNull();

    // A situation's option against the government is its actor's, no longer the coalition's („Koalition will …“).
    const option = applyActs(greens.world!, 'GRUNE', [{ kind: 'communicate', issues: ['housing'], stance: 'platform', frame: 'accountability', intensity: 'high', channel: 'tv', subject: 'government' }],
      { id: 'wedge:rent:campaign', title: 'Die Regierung im Fernsehen zur Rede stellen' }).world;
    const tv = option.narratives.find(entry => entry.sourceLogId?.startsWith('action:wedge:rent:campaign'))!;
    expect(storyFact(option, tv)).toEqual({ topic: 'Mieten', text: 'Grüne wollen die Regierung im Fernsehen zur Rede stellen', scrutiny: true });
  });

  // December 23, 2026 (G55): every debate got the same verdict from each paper, its candour, whoever asked on whatever issue.
  it('judges a debate by each paper\'s view of the step the critic demands, so who asks and on what decides the verdict', () => {
    const opposition = (party: 'GRUNE' | 'AFD'): GameState => {
      const state = new GameLoop().formOpposition(openingState(createInitialState(), party, 42));
      return { ...state, campaign: { ...state.campaign, pendingDilemma: null } };
    };
    const debate = (state: GameState) => {
      const world = new GameLoop().resolveAction(state, findCard('opposition-debate', state.world)!).world!;
      return world.narratives.find(entry => entry.sourceLogId?.startsWith('action:opposition-debate') && entry.frame === 'accountability')!;
    };
    const greens = opposition('GRUNE');
    const climate = debate(greens);
    // The demand is a step from today's course to the critic's programme.
    expect(climate).toMatchObject({ issue: 'climate_energy', from: greens.world!.variables['policy.climate_energy'], stance: greens.world!.actors.GRUNE.preferences.ideal.climate_energy });
    expect(climate.tones.taz).toBeLessThan(-0.2);
    expect(climate.tones.faz).toBeGreaterThan(0.2);
    expect(climate.tones.bild).toBeGreaterThan(0.2);
    // The AfD on migration: BILD shares the demand and presses the government, the taz calls the attack hollow.
    const migration = debate(opposition('AFD'));
    expect(migration.issue).toBe('migration');
    expect(migration.tones.bild).toBeLessThan(0);
    expect(migration.tones.taz).toBeGreaterThan(0.2);
    // A government owning up is no critic's story: its tone stays each outlet's candour.
    const owned = applyActs(greens.world!, 'CDU', [{ kind: 'communicate', issues: ['climate_energy'], stance: 'platform', frame: 'accountability', intensity: 'medium', channel: 'tv', subject: 'government' }], { id: 'own', title: 'Bilanz' }).world;
    const story = owned.narratives.find(entry => entry.sourceLogId?.startsWith('action:own'))!;
    expect(story.toneRule).toBeUndefined();
    expect(story.from).toBeUndefined();
  });
});
