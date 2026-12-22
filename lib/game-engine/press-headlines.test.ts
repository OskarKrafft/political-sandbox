import { describe, expect, it } from 'vitest';
import type { Narrative, World } from '@/lib/types/world';
import { governmentState } from './test-helpers';
import { applyActs } from './world/engine';
import { GameLoop } from './GameLoop';
import { CAMPAIGN_DILEMMAS, dilemmaFor } from '@/lib/game-data/campaign-events';
import { getAvailableCards, HAND_LIMIT } from './action-availability';
import { outletHeadline, outletHeadlines, storyFact, wantPhrase } from './press-headlines';
import { pressItems } from './press-screen';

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
    const election = story(world, { id: 'landtag-story:land.be:20:LINKE', title: 'Die Linke gewinnt Berlin', subject: 'LINKE', issue: 'labour', frame: 'achievement' });
    expect(outletHeadlines(world, election).headlines.bild).toMatch(/^WAHL-[A-Z]+! Die Linke gewinnt Berlin$/);
    expect(outletHeadlines(world, election).headlines.oer).toBe('Landtagswahl: Die Linke gewinnt Berlin');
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
});

