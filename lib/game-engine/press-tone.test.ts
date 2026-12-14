// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { quickGovernment } from './quick-start';
import { GameLoop } from './GameLoop';
import { headlineTones, pressTones } from './press-tone';
import { toneWord, toneWords, declaredTone } from '@/lib/text/tone';
import { gmNarrateUserPrompt, parseGmNarration, type GmNarrateRequest } from '@/lib/modules/game-master';

const request = (tones?: GmNarrateRequest['tones']): GmNarrateRequest => ({
  task: 'narrate', occasion: 'month', month: 'Juni 2025', facts: ['Die SPD bringt die Mietpreisbremse ein.', 'Haus & Grund: Kampagne gegen das Gesetz.'], standing: 'SPD regiert.', previous: [], headlines: true, ...(tones ? { tones } : {}),
});

describe('the papers keep the tone the world computed (G16, December 14)', () => {
  it('names a band for every tone, and both bands near an edge', () => {
    expect(toneWord(-0.5)).toBe('kritisch');
    expect(toneWord(0.05)).toBe('neutral');
    expect(toneWord(0.4)).toBe('positiv');
    expect(toneWords(-0.6)).toEqual(['kritisch']);
    expect(toneWords(0.25).sort()).toEqual(['neutral', 'positiv']);
    expect(declaredTone('TON: kritisch\nSchlagzeile\nText', 'de')).toEqual({ tone: 'kritisch', rest: 'Schlagzeile\nText' });
    expect(declaredTone('TONE: favourable\nHeadline', 'en').tone).toBe('positiv');
    expect(declaredTone('Schlagzeile ohne Ton', 'de').tone).toBeNull();
  });

  it('drops a headline in another tone than the world computed, keeps one in it, and does not hold a paper without a computed tone', () => {
    const raw = { aside: 'Na dann.', headlines: [
      { outlet: 'BILD', text: 'MIET-HAMMER!', tone: 'kritisch' },
      { outlet: 'taz', text: 'Endlich bremst wer', tone: 'positiv' },
      { outlet: 'FAZ', text: 'Eingriff in den Markt', tone: 'kritisch' },
    ] };
    const parsed = parseGmNarration(raw, request({ BILD: -0.5, taz: -0.4 }))!;
    expect(parsed.headlines.map(headline => headline.outlet)).toEqual(['BILD', 'FAZ']);
    expect(parsed.dropped.join(' ')).toMatch(/taz.*nicht den Ton.*positiv statt kritisch/);
    // A missing tone counts as a miss where the world computed one.
    const silent = parseGmNarration({ aside: null, headlines: [{ outlet: 'BILD', text: 'MIET-HAMMER!' }] }, request({ BILD: -0.5 }))!;
    expect(silent.headlines).toEqual([]);
    expect(parseGmNarration(raw, request())!.headlines).toHaveLength(3);
    expect(gmNarrateUserPrompt(request({ BILD: -0.5, FAZ: 0.1 }))).toContain('Ton der Zeitungen gegenüber der Spielerin (von der Welt berechnet, −1 bis 1): BILD kritisch (-0,5), FAZ neutral (0,1).');
  });

  it('multi-round: the month\'s tones come from the stories about the player\'s side, and replay identically', () => {
    const loop = new GameLoop();
    const play = () => {
      let state = quickGovernment(11);
      const seen: Record<string, number>[] = [];
      for (let month = 0; month < 4; month++) {
        state = loop.advanceRound(state);
        seen.push(pressTones(state.world!));
      }
      return { seen, last: state.world! };
    };
    const { seen, last } = play();
    expect(seen.some(tones => Object.keys(tones).length > 0)).toBe(true);
    for (const tones of seen) for (const value of Object.values(tones)) expect(Math.abs(value)).toBeLessThanOrEqual(1);
    const stories = last.narratives.filter(story => story.round === last.meta.round && (story.subject === 'government' || story.subject === last.meta.player));
    if (stories.some(story => story.tones.bild !== undefined)) expect(headlineTones(last).BILD).toBeDefined();
    expect(play().seen).toEqual(seen);
  }, 60000);
});
