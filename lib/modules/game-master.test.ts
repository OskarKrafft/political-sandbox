// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  gmInterpretUserPrompt, gmJudgeUserPrompt, gmNarrateRequestSchema, unknownPerson, withoutRefs, gmNarrateSystemPrompt, gmNarrateUserPrompt, gmPersonsRequestSchema, gmPersonsSystemPrompt, gmPersonsUserPrompt,
  parseGmJudgements, parseGmNarration, parseGmPersons, parseGmReading, requestHash,
  type GmJudgeRequest, type GmPersonsRequest, type GmVocabulary,
} from './game-master';

const VOCABULARY: GmVocabulary = {
  situation: 'Mai 2025 · Monat 5 von 56',
  rules: [
    { ref: 'rule:wealth_tax.ratePct', label: 'Vermögensteuer: Steuersatz', unit: '%', min: 0, max: 3, current: 0, issue: 'Steuern', procedure: 'Zustimmungsgesetz' },
    { ref: 'rule:minimum_wage.levelEur', label: 'Mindestlohn: Höhe', unit: '€/h', min: 10, max: 20, current: 12.82, issue: 'Arbeit', procedure: 'Einspruchsgesetz' },
  ],
  cards: [
    { ref: 'card:media-press-release', name: 'Pressemitteilung', description: 'Eine Botschaft setzen', deck: 'Medien', press: true },
    { ref: 'card:party-summit', name: 'Parteigipfel', description: 'Die Flügel einbinden', deck: 'Partei', blocked: 'Ab Runde 9 wieder verfügbar.' },
  ],
  persons: [
    { ref: 'person:pistorius', name: 'Boris Pistorius', office: 'office:minister:Verteidigung', officeLabel: 'Bundesminister der Verteidigung', free: 1, skills: 'Auftritt stark', fields: 'Außen & Verteidigung' },
    { ref: 'person:talent-1', name: 'Mira Talent', free: 0, skills: 'Fachkenntnis solide', fields: 'Soziales' },
  ],
  offices: [{ ref: 'office:minister:Verteidigung', label: 'Bundesminister der Verteidigung', holder: 'Boris Pistorius' }],
  bills: [{ ref: 'bill:proposal:4:0', title: 'Gesetz zur Änderung: Vermögensteuer', stage: 'Koalitionsausschuss', deciders: [{ ref: 'actor:CDU', name: 'CDU/CSU' }] }],
  issues: [{ ref: 'issue:defence', label: 'Verteidigung' }],
  bases: [{ ref: 'wing:spd_left', label: 'Linker Flügel' }, { ref: 'members', label: 'Mitglieder' }],
};

describe('the Game Master interpreter contract', () => {
  it('turns an answer into moves of every kind, with references stripped to the world\'s ids', () => {
    const reading = parseGmReading({
      understood: true, summary: 'Sie wollen eine Vermögensteuer.', level: 'Bundesgesetz', anchors: ['Art. 106 Abs. 2 GG'],
      moves: [
        { type: 'bill', label: 'Ambitioniert', rationale: '1 % ab 2 Mio.', changes: [{ ref: 'rule:wealth_tax.ratePct', value: 1 }] },
        { type: 'bill', label: 'Erster Schritt', rationale: 'klein anfangen', title: 'Vermögensteuergesetz', changes: [{ ref: 'rule:wealth_tax.ratePct', value: 0.5 }] },
        { type: 'card', ref: 'card:media-press-release', rationale: 'Vorher werben', text: 'Starke Schultern tragen mehr.' },
        { type: 'assignment', person: 'person:pistorius', task: 'appearance', issue: 'issue:defence', rationale: 'Er kann das.' },
        { type: 'assignment', person: 'person:pistorius', task: 'talk', bill: 'bill:proposal:4:0', actor: 'actor:CDU', rationale: 'Die Union überzeugen' },
        { type: 'appointment', office: 'office:minister:Verteidigung', person: 'person:talent-1', rationale: 'Neue Gesichter' },
      ],
      gaps: [], note: '',
    }, VOCABULARY)!;
    expect(reading.summary).toBe('Sie wollen eine Vermögensteuer.');
    expect(reading.anchors).toEqual(['Art. 106 Abs. 2 GG']);
    expect(reading.moves).toEqual([
      { kind: 'bill', label: 'Ambitioniert', rationale: '1 % ab 2 Mio.', changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] },
      { kind: 'bill', label: 'Erster Schritt', rationale: 'klein anfangen', title: 'Vermögensteuergesetz', changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 0.5 }] },
      { kind: 'card', card: 'media-press-release', rationale: 'Vorher werben', text: 'Starke Schultern tragen mehr.' },
      { kind: 'assignment', person: 'pistorius', task: { kind: 'appearance', issue: 'defence' }, rationale: 'Er kann das.' },
      { kind: 'assignment', person: 'pistorius', task: { kind: 'talk', proposal: 'proposal:4:0', actor: 'CDU' }, rationale: 'Die Union überzeugen' },
      { kind: 'appointment', office: 'minister:Verteidigung', person: 'talent-1', rationale: 'Neue Gesichter' },
    ]);
    expect(reading.note).toBe('');
  });

  it('drops invented references, holds values in range, limits routes and keeps the question and the gaps', () => {
    const reading = parseGmReading({
      understood: true, summary: 'Bürgerrat', question: { text: 'Beratend oder mit Veto?', options: ['Beratend', 'Mit aufschiebendem Veto'] },
      moves: [
        { type: 'bill', changes: [{ ref: 'rule:citizens_assembly.vetoMonths', value: 6 }] },
        { type: 'bill', changes: [{ ref: 'rule:minimum_wage.levelEur', value: 25 }] },
        { type: 'bill', changes: [{ ref: 'rule:minimum_wage.levelEur', value: 14 }] },
        { type: 'bill', changes: [{ ref: 'rule:minimum_wage.levelEur', value: 13 }] },
        { type: 'bill', changes: [{ ref: 'rule:minimum_wage.levelEur', value: 15 }] },
        { type: 'card', ref: 'card:does-not-exist' },
        { type: 'assignment', person: 'person:pistorius', task: 'talk', bill: 'bill:proposal:4:0', actor: 'actor:GRUENE' },
        { type: 'assignment', person: 'person:pistorius', task: 'appearance', issue: 'issue:moon' },
        { type: 'appointment', office: 'office:chancellor', person: 'person:pistorius' },
        { type: 'unknown' },
      ],
      gaps: ['Ein Bürgerrat per Los existiert in dieser Welt nicht.'],
    }, VOCABULARY)!;
    expect(reading.question).toEqual({ text: 'Beratend oder mit Veto?', options: ['Beratend', 'Mit aufschiebendem Veto'] });
    expect(reading.moves.map(move => move.kind === 'bill' ? move.changes[0].value : move.kind)).toEqual([20, 14, 13]);
    expect(reading.moves.map(move => move.kind === 'bill' && move.label)).toEqual(['Weg 1', 'Weg 2', 'Weg 3']);
    expect(reading.gaps).toEqual(['Ein Bürgerrat per Los existiert in dieser Welt nicht.']);
    expect(reading.note).toContain('6 Vorschläge passten nicht');
    expect(reading.note).toContain('auf die Grenze gesetzt');
  });

  it('reads nothing from an unreadable answer and keeps a press text only for cards that take one', () => {
    expect(parseGmReading(null, VOCABULARY)).toBeNull();
    expect(parseGmReading({ moves: 'many' }, VOCABULARY)).toBeNull();
    const reading = parseGmReading({ moves: [{ type: 'card', ref: 'card:party-summit', text: 'ignored' }] }, VOCABULARY)!;
    expect(reading.moves).toEqual([{ kind: 'card', card: 'party-summit', rationale: '' }]);
    expect(reading.summary).toBe('Ihre Idee in Zügen dieser Welt.');
  });

  it('gives the model the intent, the situation and every reference with its range and status', () => {
    const prompt = gmInterpretUserPrompt('Ich möchte eine Vermögensteuer', VOCABULARY);
    expect(prompt).toContain('Ich möchte eine Vermögensteuer');
    expect(prompt).toContain('Mai 2025 · Monat 5 von 56');
    expect(prompt).toContain('rule:wealth_tax.ratePct | Vermögensteuer: Steuersatz | % | 0–3 | aktuell 0 | Steuern | Zustimmungsgesetz');
    expect(prompt).toContain('card:party-summit | Parteigipfel | Partei | Die Flügel einbinden | gesperrt: Ab Runde 9 wieder verfügbar.');
    expect(prompt).toContain('person:talent-1 | Mira Talent | ohne Amt | 0');
    expect(prompt).toContain('bill:proposal:4:0 | Gesetz zur Änderung: Vermögensteuer | Koalitionsausschuss | actor:CDU (CDU/CSU)');
  });
});

describe('the Game Master judge contract', () => {
  const request: GmJudgeRequest = {
    task: 'judge',
    bill: { title: 'Vermögensteuergesetz', changes: ['Vermögensteuer: Steuersatz 0 → 1 %'], procedure: 'Zustimmungsgesetz', stage: 'Koalitionsausschuss' },
    situation: 'Juni 2025; Krise.',
    crossings: [
      { actor: 'CDU', name: 'CDU/CSU', identity: 'Christdemokratisch', line: 'Keine Wiedereinführung der Vermögensteuer', ruleFirmness: 0.36, factors: 'Krise ×0,6', withoutLine: 'bei weicher Linie: dafür' },
      { actor: 'AFD', name: 'AfD', identity: 'Rechtspopulistisch', line: 'Keine Vermögensteuer', ruleFirmness: 1, factors: '', withoutLine: 'bei weicher Linie: dagegen' },
    ],
    bounds: { min: 0.25, max: 2 },
  };

  it('accepts only the crossings asked about, once each, within the bounds', () => {
    const judgements = parseGmJudgements({
      judgements: [
        { actor: 'CDU', line: 'Keine Wiedereinführung der Vermögensteuer', factor: 0.1, reason: 'Die Union kann auf eine Solidarabgabe ausweichen.' },
        { actor: 'CDU', line: 'Keine Wiedereinführung der Vermögensteuer', factor: 2, reason: 'doppelt' },
        { actor: 'AFD', line: 'Keine Vermögensteuer', factor: 5, reason: '' },
        { actor: 'FDP', line: 'Keine Steuererhöhungen', factor: 1, reason: 'nicht gefragt' },
      ],
    }, request);
    expect(judgements).toEqual([
      { actor: 'CDU', line: 'Keine Wiedereinführung der Vermögensteuer', factor: 0.25, reason: 'Die Union kann auf eine Solidarabgabe ausweichen.' },
      { actor: 'AFD', line: 'Keine Vermögensteuer', factor: 2, reason: 'Ohne Begründung.' },
    ]);
    expect(parseGmJudgements('nonsense', request)).toBeNull();
  });

  it('tells the judge the bill, the situation, the bounds and each line with its rule-based firmness', () => {
    const prompt = gmJudgeUserPrompt(request);
    expect(prompt).toContain('Vermögensteuer: Steuersatz 0 → 1 %');
    expect(prompt).toContain('Erlaubter Faktor: 0.25 bis 2');
    expect(prompt).toContain('CDU | CDU/CSU | Keine Wiedereinführung der Vermögensteuer | 0.36 | Krise ×0,6 | bei weicher Linie: dafür');
    expect(prompt).toContain('CDU/CSU: Christdemokratisch');
  });

  it('hashes requests stably', () => {
    expect(requestHash('a', 'b')).toBe(requestHash('a', 'b'));
    expect(requestHash('a', 'b')).not.toBe(requestHash('ab', ''));
    expect(requestHash('x')).toMatch(/^[0-9a-f]{8}$/);
  });
});

describe('the persons contract (G29)', () => {
  const request: GmPersonsRequest = {
    task: 'persons',
    situation: 'Juni 2025. Der Spieler führt die SPD.',
    persons: [
      { id: 'csu-soeder', name: 'Markus Söder', party: 'CDU/CSU', profile: 'Vorsitzender der CSU. Ehrgeiz 16/20', options: [
        { ref: 'statement:proposal:2:0:against', label: 'Gegen „Vermögensteuer“ Stellung beziehen', motive: 0.74 },
        { ref: 'leadership:criticise', label: 'Die eigene Parteiführung öffentlich kritisieren', motive: -0.2 },
      ] },
      { id: 'linke-reichinnek', name: 'Heidi Reichinnek', party: 'Die Linke', profile: 'Spitzenkandidatin', options: [{ ref: 'statement:proposal:2:0:for', label: 'Für „Vermögensteuer“ Stellung beziehen', motive: 0.98 }] },
    ],
    talents: [{ id: 'talent-hartwig', name: 'Lena Hartwig', party: 'SPD', profile: 'Landtagsabgeordnete (fiktiv)', issues: [
      { id: 'climate_energy', label: 'Klima und Energie', lowPole: 'Langsamer Umbau', highPole: 'Schneller Umbau', wing: 0.7 },
      { id: 'housing', label: 'Wohnen', lowPole: 'Markt', highPole: 'Regulierung', wing: 0.8 },
    ] }],
    parties: [
      { id: 'GRUNE', name: 'Grüne', role: 'Opposition', profile: 'Klimaschutz und Bürgerrechte. Umfrage 11 %', options: [
        { ref: 'bill:climate_policy.co2Price=95', label: 'Antrag der Grünen: Klimapolitik – CO₂-Preis 55 → 95 €/t', motive: 0.41 },
        { ref: 'campaign:climate_energy', label: 'Kampagne gegen den Regierungskurs: Klima und Energie', motive: 0.2 },
      ] },
      { id: 'CDU', name: 'CDU/CSU', role: 'Koalitionspartner', profile: 'Volkspartei der Mitte', options: [{ ref: 'campaign:migration', label: 'Profil gegen die SPD: Migration', motive: 0.1 }] },
    ],
    limits: { statements: 2, dramatic: 1, criticisms: 2, spread: 0.2, parties: 1 },
  };

  it('accepts only the offered actions of the persons asked about, one each, and convictions within the spread', () => {
    const answer = parseGmPersons({
      choices: [
        { person: 'csu-soeder', ref: 'statement:proposal:2:0:against', reason: 'Eine Vermögensteuer trifft den bayerischen Mittelstand.' },
        { person: 'csu-soeder', ref: 'leadership:criticise', reason: 'zweite Wahl' },
        { person: 'linke-reichinnek', ref: 'challenge', reason: 'nicht angeboten' },
        { person: 'afd-weidel', ref: 'statement:proposal:2:0:against', reason: 'nicht gefragt' },
        { person: 'linke-reichinnek', ref: null, reason: 'Abwarten.' },
      ],
      convictions: { 'talent-hartwig': { climate_energy: 0.5, housing: -0.05, migration: 0.1 }, 'cdu-merz': { budget_taxes: 0.1 } },
      parties: [
        { party: 'GRUNE', ref: 'bill:climate_policy.co2Price=95', reason: 'Die Koalition muss Farbe bekennen.' },
        { party: 'GRUNE', ref: 'campaign:climate_energy', reason: 'zweite Wahl' },
        { party: 'CDU', ref: 'bill:wealth_tax.ratePct=0', reason: 'nicht angeboten' },
        { party: 'AFD', ref: 'campaign:migration', reason: 'nicht gefragt' },
      ],
    }, request);
    expect(answer).toEqual({
      choices: [{ person: 'csu-soeder', ref: 'statement:proposal:2:0:against', reason: 'Eine Vermögensteuer trifft den bayerischen Mittelstand.' }],
      convictions: { 'talent-hartwig': { climate_energy: 0.2, housing: -0.05 } },
      parties: [{ party: 'GRUNE', ref: 'bill:climate_policy.co2Price=95', reason: 'Die Koalition muss Farbe bekennen.' }],
    });
    // Nobody acting is an answer too; an unreadable one is not.
    expect(parseGmPersons({}, request)).toEqual({ choices: [], convictions: {}, parties: [] });
    expect(parseGmPersons('kein json', request)).toBeNull();
  });

  it('tells the model the situation, the limits, each person\'s profile and offered actions, and the talents\' issues', () => {
    expect(gmPersonsRequestSchema.safeParse(request).success).toBe(true);
    expect(gmPersonsRequestSchema.safeParse({ ...request, persons: [], talents: [], parties: [] }).success).toBe(false);
    // A month in which only the parties have something to decide is still asked.
    expect(gmPersonsRequestSchema.safeParse({ ...request, persons: [], talents: [] }).success).toBe(true);
    const prompt = gmPersonsUserPrompt(request);
    expect(prompt).toContain('höchstens 2 Stellungnahmen, 2 Fälle öffentlicher Kritik an einer Parteiführung, 1 dramatische Schritte');
    expect(prompt).toContain('csu-soeder — Markus Söder (CDU/CSU): Vorsitzender der CSU. Ehrgeiz 16/20');
    expect(prompt).toContain('  statement:proposal:2:0:against | Gegen „Vermögensteuer“ Stellung beziehen | 0.74');
    expect(prompt).toContain('Spielraum ±0.2');
    expect(prompt).toContain('  climate_energy | Klima und Energie: Langsamer Umbau ↔ Schneller Umbau | Flügel bei 0.7');
    expect(prompt).toContain('Parteien und angebotene Handlungen (höchstens 1 in diesem Monat; ref | Handlung | Neigung):');
    expect(prompt).toContain('GRUNE — Grüne (Opposition): Klimaschutz und Bürgerrechte. Umfrage 11 %');
    expect(prompt).toContain('  bill:climate_policy.co2Price=95 | Antrag der Grünen: Klimapolitik – CO₂-Preis 55 → 95 €/t | 0.41');
    expect(gmPersonsSystemPrompt()).toContain('Höchstens eine Handlung je Partei');
    expect(gmPersonsSystemPrompt()).toContain('Die meisten Personen tun in einem Monat nichts.');
    expect(gmPersonsSystemPrompt()).toContain('Was reale Personen im Spiel tun, ist Fiktion.');
  });
});

describe('the narrator (owner: "Yes" to an AI narrator)', () => {
  const request = gmNarrateRequestSchema.parse({
    task: 'narrate', occasion: 'month', month: 'Oktober 2025', idea: 'Ich möchte die Vermögensteuer wieder einführen.',
    facts: ['Bundesrat: Gesetz zur Änderung: Vermögensteuer: angenommen (47 von 69 Stimmen)', 'Steuersatz 0 → 0,5 %'],
    standing: 'SPD in den Umfragen: 15,2 % (ohne die Idee: 14,9 %)',
  });

  it('keeps text only: a line and one headline per known paper, without numbers the world did not give', () => {
    const parsed = parseGmNarration({
      aside: '„Siebenundvierzig Länderstimmen. Mehr als 0,5 % Steuer hätte keiner unterschrieben.“',
      headlines: [
        { outlet: 'bild', text: 'JETZT KOMMT DIE NEIDSTEUER!' },
        { outlet: 'BILD', text: 'Zweite BILD-Zeile' },
        { outlet: 'taz', text: 'Reichtum, ein bisschen besteuert' },
        { outlet: 'FAZ', text: 'Länder winken Vermögensteuer durch – 3 Milliarden Mehrbelastung' },
        { outlet: 'Süddeutsche', text: 'Nicht im Spiel' },
      ],
    }, request);
    expect(parsed).toEqual({
      aside: 'Siebenundvierzig Länderstimmen. Mehr als 0,5 % Steuer hätte keiner unterschrieben.',
      headlines: [{ outlet: 'BILD', text: 'JETZT KOMMT DIE NEIDSTEUER!' }, { outlet: 'taz', text: 'Reichtum, ein bisschen besteuert' }],
      dropped: ['Eine Schlagzeile (FAZ) nannte eine Zahl, die die Welt nicht hergibt (3).'],
    });
    // A line with an invented figure is dropped (the game's own line stands); the facts' and the standing's figures are fine.
    expect(parseGmNarration({ aside: 'Die SPD gewinnt 2 Punkte.' }, request)?.aside).toBeNull();
    expect(parseGmNarration({ aside: '15,2 Prozent. Ohne die Idee wären es 14,9.' }, request)?.aside).toBe('15,2 Prozent. Ohne die Idee wären es 14,9.');
    expect(parseGmNarration({ aside: 'x'.repeat(300) }, request)?.aside).toBeNull();
    // No headlines when none were asked for; an unreadable answer is null.
    expect(parseGmNarration({ aside: 'Gut.', headlines: [{ outlet: 'taz', text: 'Na also' }] }, { ...request, headlines: false })?.headlines).toEqual([]);
    expect(parseGmNarration('kein json', request)).toBeNull();
  });

  it('names only people the facts name (owner: a taz headline put Wagenknecht into an SPD quarrel)', () => {
    const month = { ...request, facts: ['Saskia Esken wirbt öffentlich für die Vermögensteuer.', 'Die AfD startet eine Kampagne zur Migration.'] };
    const parsed = parseGmNarration({
      aside: 'Klingbeils Telefon klingelt.',
      headlines: [
        { outlet: 'BILD', text: 'SPALTUNG BEI DER SPD! ESKEN WIRBT FÜR VERMÖGENSTEUER!' },
        { outlet: 'taz', text: 'Esken links, Wagenknecht rechts — Koalitionszickzack' },
        { outlet: 'FAZ', text: 'MERZ SCHWEIGT' },
      ],
    }, month);
    expect(parsed?.aside).toBeNull();
    expect(parsed?.headlines).toEqual([{ outlet: 'BILD', text: 'SPALTUNG BEI DER SPD! ESKEN WIRBT FÜR VERMÖGENSTEUER!' }]);
    expect(parsed?.dropped).toEqual([
      'Der Satz der Büroleiterin nannte eine Person, die in den Fakten nicht vorkommt (Klingbeil).',
      'Eine Schlagzeile (taz) nannte eine Person, die in den Fakten nicht vorkommt (Wagenknecht).',
      'Eine Schlagzeile (FAZ) nannte eine Person, die in den Fakten nicht vorkommt (Merz).',
    ]);
    // Words that only contain a name are not names ("Basis", "Heilung").
    expect(unknownPerson('Die Basis murrt, die Heilung dauert.', '')).toBeUndefined();
  });

  it('tells the model the facts, the standing, its last lines and the rules of the voice', () => {
    const prompt = gmNarrateUserPrompt({ ...request, previous: ['Ruhiger Monat.'] });
    expect(prompt).toContain('Anlass: Monat Oktober 2025');
    expect(prompt).toContain('- Bundesrat: Gesetz zur Änderung: Vermögensteuer: angenommen (47 von 69 Stimmen)');
    expect(prompt).toContain('Deine letzten Sätze:\n- Ruhiger Monat.');
    const system = gmNarrateSystemPrompt();
    expect(system).toContain('Erfinde keine Ereignisse, Personen, Zitate oder Zahlen');
    expect(system).toContain('Reale Personen bleiben erkennbar und werden nicht lächerlich gemacht');
  });

  it('keeps the game\'s references out of the chief of staff\'s words (owner\'s live run)', () => {
    expect(withoutRefs('Es existiert kein Regelparameter für Geschwindigkeitsbegrenzungen (z. B. rule:speed_limit.autobahnKmH) in der Welt; daher nur angenähert.'))
      .toBe('Es existiert kein Regelparameter für Geschwindigkeitsbegrenzungen in der Welt; daher nur angenähert.');
    expect(withoutRefs('Für die Option bill:EU_regulation fehlt das Verfahren.')).toBe('Für die Option fehlt das Verfahren.');
  });
});
