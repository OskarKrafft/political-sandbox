// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { allocateSeats, closingNight, compatibleBy, electionNight, landStory, majorities, nightStory, openingNight, playerRole } from './election';
import { ELECTION_2025, STRONGEST_BY_LAND_2025 } from '../game-data/election-2025';
import { governmentState } from './test-helpers';
import type { Party } from '../types/enums';

describe('election night: seats, majorities and the evening\'s lines from the shares alone', () => {
  it('allocates seats by Sainte-Laguë with the five-percent threshold and reproduces the 21st Bundestag', () => {
    const shares = Object.fromEntries(Object.entries(ELECTION_2025.results).map(([party, result]) => [party, result.percentage]));
    expect(allocateSeats(shares)).toEqual({ CDU: 208, AFD: 152, SPD: 120, GRUNE: 85, LINKE: 64, SSW: 1, FDP: 0, BSW: 0 });
    // A party under five percent gets nothing, the SSW is exempt; the seats always add up.
    const seats = allocateSeats({ A: 40, B: 30, C: 4.9, SSW: 0.3, D: 24.8 }, 100);
    expect(seats.C).toBe(0);
    expect(seats.SSW).toBe(0);
    expect(Object.values(seats).reduce((sum, value) => sum + value, 0)).toBe(100);
  });

  it('finds majorities without parties others refuse to work with, and without a third party that is not needed', () => {
    const seats = { CDU: 208, AFD: 152, SPD: 120, GRUNE: 85, LINKE: 64, SSW: 1 };
    const names = { CDU: 'CDU/CSU', AFD: 'AfD', SPD: 'SPD', GRUNE: 'Grüne', LINKE: 'Linke', SSW: 'SSW' };
    const noAfd = (a: string, b: string) => a !== 'AFD' && b !== 'AFD';
    expect(majorities(seats, names, 316, noAfd).map(entry => entry.names)).toEqual(['CDU/CSU + SPD', 'CDU/CSU + Grüne + Linke']);
    expect(majorities(seats, names, 316, () => true)[0]).toEqual({ parties: ['CDU', 'AFD'], names: 'CDU/CSU + AfD', seats: 360 });
    // With the scenario's incompatibilities (the Union rules out the Left), only the grand coalition remains.
    expect(openingNight().majorities.map(entry => entry.names)).toEqual(['CDU/CSU + SPD']);
    // Seven parties in (self-play, March 2029): no two or three make a majority without the AfD, so four are counted.
    const seven = { AFD: 163, CDU: 133, SPD: 111, LINKE: 81, GRUNE: 68, BSW: 40, FDP: 34 };
    const firewalls = compatibleBy(governmentState(2, 42).world!.actors);
    expect(majorities(seven, { ...names, BSW: 'BSW', FDP: 'FDP' }, 316, firewalls).map(entry => entry.names))
      .toEqual(['CDU/CSU + SPD + Grüne + BSW', 'CDU/CSU + SPD + Grüne + FDP', 'CDU/CSU + SPD + BSW + FDP']);
    // Where three suffice, four are not explored.
    expect(majorities({ ...seven, GRUNE: 72, BSW: 36 }, { ...names, BSW: 'BSW', FDP: 'FDP' }, 316, firewalls).every(entry => entry.parties.length <= 3)).toBe(true);
  });

  it('tells a night where only four parties make a majority: three fall short, four are counted', () => {
    const night = electionNight({
      title: 'Bundestagswahl 2029', date: 'März 2029', player: 'SPD', compatible: compatibleBy(governmentState(2, 42).world!.actors),
      shares: { AFD: 25.9, CDU: 21.1, SPD: 17.6, LINKE: 12.9, GRUNE: 10.8, BSW: 6.3, FDP: 5.4 },
      seats: { AFD: 163, CDU: 133, SPD: 111, LINKE: 81, GRUNE: 68, BSW: 40, FDP: 34 },
      names: { CDU: 'CDU/CSU', AFD: 'AfD', SPD: 'SPD', GRUNE: 'Grüne', LINKE: 'Die Linke', BSW: 'BSW', FDP: 'FDP' },
    });
    expect(night.majorities.every(entry => entry.parties.length === 4)).toBe(true);
    expect(night.lines).toContain('Keine Mehrheit zu zweit oder zu dritt; zu viert: CDU/CSU + SPD + Grüne + BSW (352), CDU/CSU + SPD + Grüne + FDP (346).');
    const story = nightStory(night);
    expect(story.seats.title).toBe('Ohne dich geht es nicht.');
    expect(story.seats.body).toContain('Zu zweit oder zu dritt reicht es nicht, erst zu viert: Union, SPD, Grüne und BSW (352); Union, SPD, Grüne und FDP (346); Union, SPD, BSW und FDP (318).');
    expect(story.seats.options[0]).toMatchObject({ label: 'Union + SPD + Grüne + BSW', verdict: 'majority' });
  });

  it('tells the 2025 night from the official result and the changes since 2021', () => {
    const night = openingNight();
    expect(night.parties.slice(0, 3).map(party => [party.id, party.share, party.seats, Math.round(party.delta! * 10) / 10])).toEqual([['CDU', 28.6, 208, 4.5], ['AFD', 20.8, 152, 10.5], ['SPD', 16.4, 120, -9.3]]);
    expect(night.parties.find(party => party.id === 'BSW')).toMatchObject({ delta: null, out: true, seats: 0 });
    expect(night.lines).toEqual([
      'CDU/CSU stärkste Kraft mit 28,6 % (+4,5).',
      'AfD auf Platz zwei mit 20,8 % (+10,5).',
      'Zugewinne für Die Linke: +3,9 Punkte.',
      'Verluste für Grüne: −3,2 Punkte.',
      'BSW scheitert denkbar knapp an der Fünf-Prozent-Hürde: 4,97 %.',
      'FDP fliegt aus dem Bundestag: 4,3 % (−7,2).',
      'SPD: 16,4 % (−9,3), 120 Sitze.',
      'Mehrheit zu zweit: CDU/CSU + SPD (328).',
    ]);
    expect(night.aside).toContain('führt an uns kein Weg vorbei');
  });

  it('closes the term with the game\'s final shares, seats by the electoral law and the changes since 2025', () => {
    const state = governmentState(2, 4);
    expect(closingNight(state)).toBeNull();
    const voteShares = { SPD: 21, CDU: 27, GRUNE: 12, FDP: 4.2, LINKE: 9, AFD: 20, BSW: 6.6, SSW: 0.2 };
    const ended = { ...state, campaign: { ...state.campaign, result: { reason: 'election' as const, endedAt: { number: 56, month: 9, year: 2029 }, voteShares, goals: [] } } };
    const night = closingNight(ended)!;
    expect(night.title).toBe('Bundestagswahl 2029');
    expect(night.parties.reduce((sum, party) => sum + party.seats, 0)).toBe(630);
    expect(night.parties.find(party => party.id === 'SPD')?.delta).toBeCloseTo(4.6, 5);
    expect(night.parties.find(party => party.id === 'FDP')?.seats).toBe(0);
    expect(night.lines).toEqual([
      'CDU/CSU stärkste Kraft mit 27,0 % (−1,6).',
      'SPD auf Platz zwei mit 21,0 % (+4,6), 138 Sitze.',
      'BSW zieht in den Bundestag ein: 6,6 % (+1,6).',
      'FDP bleibt draußen: 4,2 % (−0,1).',
      'Mehrheit zu zweit: CDU/CSU + SPD (316).',
    ]);
    // The world's incompatibilities decide which majorities count.
    expect(night.majorities.every(entry => !entry.parties.includes('AFD'))).toBe(true);
    expect(electionNight({ title: 't', date: 'd', shares: { SPD: 60, CDU: 40 }, names: {}, player: 'SPD', compatible: compatibleBy({}) }).aside).toBe('60,0 Prozent und die absolute Mehrheit. Wir können allein regieren.');
    // The SPD governed the term the world played: its years stand at the vote (four years and some months count as four).
    expect(night.before).toBe('Vier Jahre Regierung stehen zur Wahl.');
  });

  it('tells the 2025 evening in scenes, every sentence from the result (owner: the canvas told a story)', () => {
    const night = openingNight();
    expect(night.ruledOut).toEqual([{ parties: ['CDU', 'AFD'], names: 'CDU/CSU + AfD', seats: 360 }]);
    expect(night.nearest).toMatchObject({ parties: ['CDU', 'GRUNE'], seats: 293 });
    const story = nightStory(night);
    expect(story.result.title).toBe('16,4 Prozent.');
    expect(story.result.body).toBe('Das schlechteste Ergebnis der SPD bei einer Bundestagswahl, 9,3 Punkte weniger als 2021. Die Union gewinnt, die AfD verdoppelt sich, BSW und FDP scheitern an der Hürde.');
    expect(story.result.voice.text).toBe('Wir haben verloren. Aber die Union hat nicht allein gewonnen. Rechne mal nach.');
    expect(story.seats.title).toBe('Ohne dich geht es nicht.');
    expect(story.seats.body).toBe('Union und Grüne kommen auf 293 Sitze, zu wenig. Union und AfD hätten 360, regieren aber nicht miteinander. Es bleibt eine Mehrheit: Union und SPD, 328 Sitze, 12 mehr als nötig.');
    expect(story.seats.options.map(option => `${option.label} ${option.seats} ${option.verdict}`)).toEqual(['Union + SPD 328 majority', 'Union + Grüne 293 short', 'Union + AfD 360 ruled_out']);
    expect(playerRole(night)).toBe('Ohne die SPD gibt es keine Mehrheit.');
  });

  it('tells a party no majority needs what the evening means: its own best try falls short, the government\'s margin is its lever (persona quick check, December 23)', () => {
    // Before: „Union und SSW kommen auf 209 Sitze, zu wenig“, a pair nobody counts, and no word on what opposition means.
    const greens = openingNight(ELECTION_2025, 'GRUNE');
    expect(greens.nearest).toMatchObject({ parties: ['CDU', 'GRUNE'], seats: 293 });
    const story = nightStory(greens);
    expect(story.seats.title).toBe('Es geht ohne dich.');
    expect(story.seats.body).toBe('Union und Grüne kommen auf 293 Sitze, zu wenig. Union und AfD hätten 360, regieren aber nicht miteinander. Es bleibt eine Mehrheit: Union und SPD, 328 Sitze, 12 mehr als nötig.');
    expect(story.seats.voice.text).toBe('11,6 Prozent, und keine Mehrheit braucht uns. Also Opposition: Wo die Koalition uneins ist, stellen wir Anträge, und jede Stimme, die ihr fehlt, zählt.');
    expect(playerRole(greens)).toBe('Keine Mehrheit braucht die Grünen. Also Opposition, gegen Union und SPD: 328 Sitze, 12 mehr als nötig.');
    // The Left's own best try is with the SPD; a party every other refuses has none, and the others' nearest stands.
    expect(openingNight(ELECTION_2025, 'LINKE').nearest).toMatchObject({ parties: ['SPD', 'LINKE'], seats: 184 });
    expect(openingNight(ELECTION_2025, 'AFD').nearest).toMatchObject({ parties: ['CDU', 'GRUNE'], seats: 293 });
  });

  it('tells each party its own evening: where it stood before the vote, and what the seats leave it (walk of all five parties, December 23)', () => {
    // Before: every party waited with „Vier Jahre Regierung stehen zur Wahl“, the Union heard „28,6 Prozent – und trotzdem
    // führt an uns kein Weg vorbei“, the AfD „keine Mehrheit braucht uns“ beside Union and AfD's 360 seats.
    const night = (party: Party) => openingNight(ELECTION_2025, party);
    expect(night('SPD').before).toBe('Seit Wochen sehen die Umfragen die SPD nur auf Platz drei.');
    expect(night('SPD').aside).toBe('16,4 Prozent – und trotzdem führt an uns kein Weg vorbei. Ohne uns gibt es keine Mehrheit. Merk dir das für die Verhandlungen.');
    expect(night('CDU').before).toBe('Drei Jahre Opposition, und seit Monaten sehen die Umfragen die Union vorn.');
    expect(night('CDU').aside).toBe('28,6 Prozent und stärkste Kraft. Die einzige Mehrheit geht nur mit der SPD, und die SPD weiß das. Merk dir das für die Verhandlungen.');
    expect(night('GRUNE').before).toBe('Drei Jahre Ampel stehen zur Wahl.');
    expect(night('LINKE').before).toBe('Drei Jahre Opposition, und im Herbst sahen die Umfragen die Linke noch unter fünf Prozent.');
    expect(night('AFD').before).toBe('Drei Jahre Opposition, und seit Monaten sehen die Umfragen die AfD auf Platz zwei.');
    expect(night('AFD').aside).toBe('20,8 Prozent. Rechnerisch reicht es mit der Union, aber zusammen regieren wir nicht. Also Opposition: Wo die Koalition uneins ist, stellen wir Anträge, und jede Stimme, die ihr fehlt, zählt.');
    // A strongest party with several majorities picks; one every majority needs as the weaker side keeps its „trotzdem“.
    const names = { CDU: 'CDU/CSU', SPD: 'SPD', GRUNE: 'Grüne', AFD: 'AfD' };
    const noAfd = (a: string, b: string) => a !== 'AFD' && b !== 'AFD';
    expect(electionNight({ title: 't', date: 'd', shares: { CDU: 48, SPD: 20, GRUNE: 17, AFD: 15 }, names, player: 'CDU', compatible: noAfd }).aside)
      .toBe('48,0 Prozent und stärkste Kraft. Ohne uns gibt es keine Mehrheit, und ab morgen suchen wir uns aus, mit wem.');
    expect(electionNight({ title: 't', date: 'd', shares: { CDU: 45, GRUNE: 10, SPD: 45 }, names, player: 'GRUNE', compatible: (a, b) => !(a === 'CDU' && b === 'SPD') && !(a === 'SPD' && b === 'CDU') }).aside)
      .toBe('10,0 Prozent – und trotzdem führt an uns kein Weg vorbei. Ohne uns gibt es keine Mehrheit. Merk dir das für die Verhandlungen.');
  });

  it('tells the Länder of 2025 from the strongest party in each', () => {
    expect(landStory(STRONGEST_BY_LAND_2025)).toEqual({
      title: 'Ein Land, vier Farben.',
      body: 'Im Osten liegt die AfD vorn, in Bremen und Hamburg die SPD, in Berlin die Linke. Überall sonst die Union.',
    });
  });

  it('tells a closing night that is no record and needs no one in particular', () => {
    const night = electionNight({ title: 'Bundestagswahl 2029', date: 'September 2029', shares: { CDU: 30, SPD: 24, GRUNE: 14, AFD: 18, LINKE: 8, FDP: 4 }, previous: { CDU: 28.6, SPD: 16.4, GRUNE: 11.6, AFD: 20.8, LINKE: 8.8, FDP: 4.3 }, previousYear: 2025, lowest: 16.4, names: { CDU: 'CDU/CSU', SPD: 'SPD', GRUNE: 'Grüne', AFD: 'AfD', LINKE: 'Die Linke', FDP: 'FDP' }, player: 'SPD', compatible: compatibleBy({}) });
    const story = nightStory(night);
    expect(story.result.title).toBe('24,0 Prozent.');
    expect(story.result.body.startsWith('7,6 Punkte mehr als 2025.')).toBe(true);
    expect(story.seats.title).toBe('Mit dir – oder ohne dich.');
  });
});
