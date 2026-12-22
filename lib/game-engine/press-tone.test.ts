// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { quickGovernment } from './quick-start';
import { GameLoop } from './GameLoop';
import { headlineTones, pressTones } from './press-tone';
import { toneWord, toneWords, declaredTone } from '@/lib/text/tone';
import { gmNarrateUserPrompt, parseGmNarration, type GmNarrateRequest } from '@/lib/modules/game-master';
import { governmentState } from './test-helpers';
import { outletAgreement } from './world/model';
import { interviewQuestions } from './press-screen';
import type { GameState } from '@/lib/types/game-state';
import type { Actor } from '@/lib/types/world';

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

describe('the papers judge a change by its direction, not only where it ends (G55, December 22, 2026)', () => {
  const paper = (ideal: number, editorialLine?: number): Actor => ({
    id: 'paper', kind: 'media_outlet', displayName: 'Zeitung', identity: '', weight: 1, memory: [],
    preferences: { ideal: { budget_taxes: ideal }, salience: {} }, traits: editorialLine === undefined ? {} : { editorialLine },
  });
  const taxes = (stance: number, from?: number) => ({ issue: 'budget_taxes', stance, ...(from === undefined ? {} : { from }) });

  it('weighs the direction by the paper\'s editorial line: a step its way is welcome even far from its ideal, a step away is not even close by', () => {
    const line = paper(0.35, 0.7);
    // A wealth tax at the 2025 tax level, 0.4 → 0.505: away from a paper at 0.35, yet ending near it (end point alone: 0.69).
    expect(outletAgreement(line, taxes(0.505, 0.4))).toBeCloseTo(0.7 * -1 + 0.3 * 0.69);
    // The same step backwards is welcome; a step past the ideal sets the part toward it against the part beyond it.
    expect(outletAgreement(line, taxes(0.4, 0.505))).toBeCloseTo(0.7 + 0.3 * 0.9);
    expect(outletAgreement(line, taxes(0.3, 0.4))).toBeCloseTo(0.3 * 0.9);
    // Only the end point counts for a position (no start), a step of nothing, a broadcaster bound to balance and an older save's outlet.
    expect(outletAgreement(line, taxes(0.505))).toBeCloseTo(0.69);
    expect(outletAgreement(line, taxes(0.4, 0.4))).toBeCloseTo(0.9);
    expect(outletAgreement(paper(0.35, 0), taxes(0.505, 0.4))).toBeCloseTo(0.69);
    expect(outletAgreement(paper(0.35), taxes(0.505, 0.4))).toBeCloseTo(0.69);
    expect(outletAgreement(line, { issue: null, stance: null, from: 0.4 })).toBe(0);
  });

  it('multi-round: a wealth tax at the 2025 tax level angers BILD and the FAZ and pleases the taz, in its announcement, its campaigns and the month\'s press', () => {
    const loop = new GameLoop();
    const month = (state: GameState): GameState => { const next = loop.advanceRound(state); return { ...next, campaign: { ...next.campaign, pendingDilemma: null } }; };
    const state = governmentState(4);
    const before = state.world!.variables['policy.budget_taxes'];
    const introduced = loop.introduceBill(state, { changes: [
      { institution: 'wealth_tax', parameter: 'ratePct', value: 1 },
      { institution: 'wealth_tax', parameter: 'exemptionMEur', value: 5 },
    ] });
    const world = introduced.world!;
    const announcement = world.narratives.filter(story => story.frame === 'promise' && story.issue === 'budget_taxes' && story.subject === 'SPD').at(-1)!;
    expect(announcement.from).toBe(before);
    expect(announcement.stance!).toBeGreaterThan(before);
    // The papers with a line read the direction: before December 22, BILD (+0,51) and the FAZ (+0,18) welcomed it, the taz shrugged (+0,06).
    expect(announcement.tones.bild).toBeLessThan(-0.4);
    expect(announcement.tones.faz).toBeLessThan(-0.4);
    expect(announcement.tones.taz).toBeGreaterThan(0.4);
    // The public broadcasters judge only where it ends: a moderate tax level.
    expect(announcement.tones.oer).toBeGreaterThan(0.4);
    // Standing by the bill on air reads the same way: the taz carries the answer, the FAZ does not.
    const course = interviewQuestions(world, Object.keys(world.people!.persons)[0]).find(question => question.issue === 'budget_taxes')!.options.find(option => option.line === 'course')!;
    expect(course.title).toBe('Zum Gesetz stehen');
    expect(course.hints).toContain('FAZ kritisch');

    // A month on, the groups campaign: whichever side a group takes, the papers judge the bill's course.
    const next = month(introduced).world!;
    const campaigns = next.narratives.filter(story => story.id.startsWith('campaign:') && story.issue === 'budget_taxes');
    expect(campaigns.length).toBeGreaterThan(0);
    for (const story of campaigns) {
      expect(story.from).toBeDefined();
      expect(story.tones.bild).toBeLessThan(story.tones.taz);
      expect(story.tones.faz).toBeLessThan(story.tones.taz);
    }
    const unions = campaigns.find(story => story.title.startsWith('Gewerkschaften'));
    if (unions) {
      expect(unions.tones.bild).toBeLessThan(0);
      expect(unions.tones.taz).toBeGreaterThan(0);
    }
  }, 60000);
});

