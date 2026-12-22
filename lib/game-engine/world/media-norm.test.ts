// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { GameLoop } from '../GameLoop';
import { createInitialState } from '../GameState';
import { openingState } from '../government';
import { governmentState } from '../test-helpers';
import { distanceWords, interviewQuestions, outletVoice, pressItems } from '../press-screen';
import { setAssumption } from './engine';
import { coverageTone, exclusion, toneCeiling } from './media-norm';
import type { GameState } from '@/lib/types/game-state';
import type { World } from '@/lib/types/world';

const withOption = (world: World, id: string, option: string): World => setAssumption(world, id, option);

describe('newsrooms keep their distance to a party all others exclude (G55, December 22, 2026)', () => {
  const world = governmentState(4).world!;
  const bild = world.actors.bild;
  const social = world.actors.social;

  it('counts a party as excluded only as far as the other parties keep it out, from half of their seats on', () => {
    // Every other party in the Bundestag refuses the AfD, and the firewall holds.
    expect(exclusion(world, 'AFD')).toBe(1);
    // Only the Union refuses the Linke: a quarrel among the legitimate, about a third of the other seats.
    expect(exclusion(world, 'LINKE')).toBe(0);
    expect(exclusion(world, 'SPD')).toBe(0);
    expect(exclusion(world, 'bild')).toBe(0);
    // A firewall that bends in parliament (cooperation 0.4) leaves a fifth of the distance; one that is gone, none.
    expect(exclusion(withOption(world, 'firewall', 'bends'), 'AFD')).toBeCloseTo(0.2);
    expect(exclusion(withOption(world, 'firewall', 'gone'), 'AFD')).toBe(0);
  });

  it('caps a newsroom at the setting for an excluded party, never social media, and older saves not at all', () => {
    expect(toneCeiling(world, bild, 'AFD')).toBe(-0.2);
    expect(toneCeiling(withOption(world, 'media_firewall', 'cordon'), bild, 'AFD')).toBe(-0.6);
    expect(toneCeiling(withOption(world, 'media_firewall', 'like_any'), bild, 'AFD')).toBe(1);
    expect(toneCeiling(world, social, 'AFD')).toBe(1);
    expect(toneCeiling(world, bild, 'CDU')).toBe(1);
    expect(toneCeiling(withOption(world, 'firewall', 'bends'), bild, 'AFD')).toBeCloseTo(0.2 * -0.2 + 0.8);
    // A save from before December 22 has neither the assumption nor the trait.
    const old = structuredClone(world);
    delete old.assumptions.media_firewall;
    expect(toneCeiling(old, bild, 'AFD')).toBe(1);
    const untraited = { ...bild, traits: { ...bild.traits } };
    delete untraited.traits.gatekeeping;
    expect(toneCeiling(world, untraited, 'AFD')).toBe(1);
  });

  it('keeps BILD from cheering the AfD on migration, where it shares the line, and leaves the SPD\'s stories alone', () => {
    const story = { issue: 'migration', stance: world.actors.AFD.preferences.ideal.migration, frame: 'achievement' as const, from: undefined };
    const like = withOption(world, 'media_firewall', 'like_any');
    expect(coverageTone(like, bild, { ...story, subject: 'AFD' })).toBeGreaterThan(0.2);
    expect(coverageTone(world, bild, { ...story, subject: 'AFD' })).toBe(-0.2);
    expect(coverageTone(world, social, { ...story, subject: 'AFD' })).toBe(coverageTone(like, social, { ...story, subject: 'AFD' }));
    expect(coverageTone(world, bild, { ...story, subject: 'SPD' })).toBe(coverageTone(like, bild, { ...story, subject: 'SPD' }));
  });

  it('says why in a sentence, and only where the papers keep a distance', () => {
    expect(distanceWords(world, 'AFD')).toBe('Alle anderen Parteien schließen eine Zusammenarbeit mit der AfD aus. Zeitungen und Sender berichten deshalb nie wohlwollend über die AfD, anders als die sozialen Medien (Annahme „Mit kritischer Distanz“).');
    expect(distanceWords(withOption(world, 'media_firewall', 'cordon'), 'AFD')).toMatch(/warnen deshalb in jeder Meldung vor der AfD/);
    expect(distanceWords(withOption(world, 'firewall', 'bends'), 'AFD')).toMatch(/^Die anderen Parteien halten Abstand zur AfD, wenn auch nicht ganz\. Zeitungen und Sender berichten deshalb zurückhaltender/);
    expect(distanceWords(withOption(world, 'media_firewall', 'like_any'), 'AFD')).toBe('');
    expect(distanceWords(withOption(world, 'firewall', 'gone'), 'AFD')).toBe('');
    expect(distanceWords(world, 'LINKE')).toBe('');
    expect(distanceWords(world, 'SPD')).toBe('');
  });

  it('multi-round: the AfD wins Mecklenburg-Vorpommern and the papers report it critically, social media do not, the press screen says why', () => {
    const loop = new GameLoop();
    const election = (state: GameState): World => {
      const round = state.world!.meta.round;
      // Mecklenburg-Vorpommern votes next month instead of in September 2026; the AfD leads its polls (2025: about 37 %).
      const world = { ...state.world!, variables: { ...state.world!.variables, 'landElection.land.mv': round + 1 } };
      const next = loop.advanceRound({ ...state, world }).world!;
      expect(next.meta.round).toBe(round + 1);
      return next;
    };
    const state = governmentState(4);
    const after = election(state);
    const story = after.narratives.find(entry => entry.id.startsWith('landtag-story:land.mv:') && entry.subject === 'AFD')!;
    expect(story).toBeDefined();
    expect(story.title).toBe('Die AfD gewinnt Mecklenburg-Vorpommern');
    for (const outlet of ['bild', 'taz', 'faz', 'oer']) expect(story.tones[outlet]).toBeLessThanOrEqual(-0.2);
    expect(outletVoice('bild', story.tones.bild)).toBe('aufgeregt');

    // Treated like any party, BILD cheered the win (the playtest finding); social media read it the same either way.
    const like = election({ ...state, world: withOption(state.world!, 'media_firewall', 'like_any') });
    const cheered = like.narratives.find(entry => entry.id === story.id)!;
    expect(outletVoice('bild', cheered.tones.bild)).toBe('jubelnd');
    expect(cheered.tones.social).toBe(story.tones.social);
    expect(story.tones.social).toBeGreaterThan(story.tones.bild);
    // No stage without a warning: every newsroom far below.
    const cordon = election({ ...state, world: withOption(state.world!, 'media_firewall', 'cordon') });
    const warned = cordon.narratives.find(entry => entry.id === story.id)!;
    for (const outlet of ['bild', 'taz', 'faz', 'oer']) expect(warned.tones[outlet]).toBeLessThanOrEqual(-0.6);

    // The press screen explains the distance on the story itself.
    const items = pressItems(after);
    expect(items.find(entry => entry.id === story.id)!.distance).toMatch(/^Alle anderen Parteien schließen eine Zusammenarbeit mit der AfD aus\./);
    expect(items.filter(entry => entry.subject !== 'AFD').every(entry => !entry.distance)).toBe(true);
  }, 60000);

  it('multi-round: playing the AfD, no newsroom cheers any answer, and the screen tells the player why', () => {
    const loop = new GameLoop();
    const state = loop.formOpposition(openingState(createInitialState(), 'AFD', 7));
    const month = loop.advanceRound({ ...state, campaign: { ...state.campaign, pendingDilemma: null } });
    const world = month.world!;
    expect(world.meta.player).toBe('AFD');
    expect(world.meta.round).toBe(state.world!.meta.round + 1);
    expect(distanceWords(world, world.meta.player)).toMatch(/^Alle anderen Parteien schließen eine Zusammenarbeit mit der AfD aus\./);
    const person = Object.values(world.people!.persons).find(entry => entry.party === 'AFD')!;
    const newsrooms = ['BILD', 'taz', 'FAZ', 'ARD/ZDF'];
    const hints = (target: World) => interviewQuestions(target, person.id).flatMap(question => question.options.flatMap(option => option.hints));
    expect(hints(world).filter(hint => newsrooms.some(name => hint === `${name} wohlwollend`))).toEqual([]);
    // Social media have no newsroom: there the AfD still reaches its voters.
    expect(hints(world)).toContain('Soziale Medien wohlwollend');
    // Treated like any party, BILD would welcome the AfD's line on something.
    expect(hints(withOption(world, 'media_firewall', 'like_any'))).toContain('BILD wohlwollend');
  }, 60000);
});
