// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  citations, formalAddress, gmInterpretSystemPrompt, gmInterpretUserPrompt, gmJudgeUserPrompt, gmNarrateRequestSchema, unknownPerson, withoutRefs, gmNarrateSystemPrompt, gmNarrateUserPrompt, gmPersonsRequestSchema, gmPersonsSystemPrompt, gmPersonsUserPrompt,
  parseGmJudgements, parseGmNarration, parseGmPersons, parseGmReading, requestHash,
  type GmJudgeRequest, type GmPersonsRequest, type GmVocabulary,
} from './game-master';

const VOCABULARY: GmVocabulary = {
  situation: 'Mai 2025 · Monat 5 von 50',
  rules: [
    { ref: 'rule:wealth_tax.ratePct', label: 'Vermögensteuer: Steuersatz', unit: '%', min: 0, max: 3, current: 0, issue: 'Steuern', procedure: 'Zustimmungsgesetz' },
    { ref: 'rule:minimum_wage.levelEur', label: 'Mindestlohn: Höhe', unit: '€/h', min: 10, max: 20, current: 12.82, issue: 'Arbeit', procedure: 'Einspruchsgesetz' },
  ],
  cards: [
    { ref: 'card:media-press-release', name: 'Pressemitteilung', description: 'Eine Botschaft setzen', deck: 'Medien', press: true },
    { ref: 'card:party-summit', name: 'Parteigipfel', description: 'Die Flügel einbinden', deck: 'Partei', blocked: 'Ab Oktober 2025 wieder verfügbar.' },
  ],
  persons: [
    { ref: 'person:pistorius', name: 'Torsten Becker', office: 'office:minister:Verteidigung', officeLabel: 'Bundesminister der Verteidigung', free: 1, skills: 'Auftritt stark', fields: 'Außen & Verteidigung' },
    { ref: 'person:talent-1', name: 'Mira Talent', free: 0, skills: 'Fachkenntnis solide', fields: 'Soziales' },
  ],
  offices: [{ ref: 'office:minister:Verteidigung', label: 'Bundesminister der Verteidigung', holder: 'Torsten Becker' }],
  bills: [{ ref: 'bill:proposal:4:0', title: 'Gesetz zur Änderung: Vermögensteuer', stage: 'Koalitionsausschuss', deciders: [{ ref: 'actor:CDU', name: 'CDU/CSU' }] }],
  issues: [{ ref: 'issue:defence', label: 'Verteidigung' }],
  bases: [{ ref: 'wing:spd_left', label: 'Linker Flügel' }, { ref: 'members', label: 'Mitglieder' }],
};

describe('the Game Master interpreter contract', () => {
  it('in opposition, takes talks with another group and parliamentary questions, only where the vocabulary allows them', () => {
    const opposition: GmVocabulary = {
      ...VOCABULARY,
      persons: [{ ref: 'person:droege', name: 'Clara Wieland', office: 'office:group_leader', officeLabel: 'Fraktionsvorsitz', free: 2, skills: 'Verhandlung stark', fields: 'Wirtschaft', inquiry: true }, VOCABULARY.persons[1]],
      groups: [{ ref: 'actor:SPD', label: 'SPD (Juniorpartner der Regierung)' }],
    };
    const reading = parseGmReading({
      understood: true, summary: 'Die Regierung unter Druck setzen.', level: 'Parlamentsarbeit', anchors: [],
      moves: [
        { type: 'assignment', person: 'person:droege', task: 'group', actor: 'actor:SPD', rationale: 'Der SPD einen Ausweg zeigen' },
        { type: 'assignment', person: 'person:droege', task: 'inquiry', issue: 'issue:defence', rationale: 'Nachfragen' },
        { type: 'assignment', person: 'person:droege', task: 'group', actor: 'actor:AFD', rationale: 'nicht in der Liste' },
        { type: 'assignment', person: 'person:talent-1', task: 'inquiry', issue: 'issue:defence', rationale: 'darf keine Anfrage stellen' },
      ],
      gaps: [], note: '',
    }, opposition)!;
    expect(reading.moves).toEqual([
      { kind: 'assignment', person: 'droege', task: { kind: 'group', party: 'SPD' }, rationale: 'Der SPD einen Ausweg zeigen' },
      { kind: 'assignment', person: 'droege', task: { kind: 'inquiry', issue: 'defence' }, rationale: 'Nachfragen' },
    ]);
    expect(gmInterpretUserPrompt('Druck machen', opposition)).toContain('actor:SPD | SPD (Juniorpartner der Regierung)');
    expect(gmInterpretUserPrompt('Druck machen', opposition)).toContain('Anfrage möglich');
  });

  it('takes an alliance with a listed group for exactly one known rule, held within its range (L10, T3)', () => {
    const vocabulary: GmVocabulary = { ...VOCABULARY, allies: [{ ref: 'actor:gewerkschaften', label: 'Gewerkschaften' }] };
    const move = (extra: object) => ({ type: 'assignment', person: 'person:pistorius', task: 'alliance', actor: 'actor:gewerkschaften', rationale: 'Kräfte sammeln', ...extra });
    const reading = parseGmReading({
      understood: true, summary: 'Mit den Gewerkschaften verbünden.', level: 'Parteiarbeit', anchors: [], gaps: [], note: '',
      moves: [
        move({ changes: [{ ref: 'rule:wealth_tax.ratePct', value: 1 }] }),
        move({ actor: 'actor:unbekannt', changes: [{ ref: 'rule:wealth_tax.ratePct', value: 1 }] }),
        move({ changes: [{ ref: 'rule:erfunden.x', value: 1 }] }),
        move({}),
      ],
    }, vocabulary)!;
    expect(reading.moves).toEqual([{ kind: 'assignment', person: 'pistorius', task: { kind: 'alliance', group: 'gewerkschaften', demand: { institution: 'wealth_tax', parameter: 'ratePct', value: 1 } }, rationale: 'Kräfte sammeln' }]);
    expect(gmInterpretUserPrompt('Verbünden', vocabulary)).toContain('actor:gewerkschaften | Gewerkschaften');
  });

  it('turns an answer into moves of every kind, with references stripped to the world\'s ids', () => {
    const reading = parseGmReading({
      understood: true, summary: 'Du willst eine Vermögensteuer.', level: 'Bundesgesetz', anchors: ['Art. 106 Abs. 2 GG'],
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
    expect(reading.summary).toBe('Du willst eine Vermögensteuer.');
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

  it('reads the layouts models write as the documented one, and cuts long texts instead of losing the reading', () => {
    // Shapes captured from gpt-5-mini on October 22, 2026; each was dropped before.
    const reading = parseGmReading({
      understood: true, summary: 'Mindestlohn auf 15 Euro.', level: 'Bundesgesetz', anchors: ['MiLoG'],
      moves: [
        { type: 'bill', bill: { changes: [{ ref: 'rule:minimum_wage.levelEur', value: 15 }], label: 'Ambitioniert', rationale: 'Sofort 15 Euro.' } },
        { type: 'card', card: { ref: 'card:media-press-release', text: 'Wer arbeitet, muss davon leben können.' }, note: 'Vorher werben.' },
        { type: 'assignment', person: 'person:pistorius', task: { task_type: 'appearance', issue: 'issue:defence', description: 'Er erklärt es im Fernsehen.' } },
        { type: 'assignment', assignment: { person: 'pistorius', task: 'talk', bill: 'bill:proposal:4:0', actor: 'CDU' }, description: 'Mit der Union reden.' },
        { kind: 'appointment', office: 'office:minister:Verteidigung', person: 'person:talent-1', reason: 'Neue Gesichter.' },
      ],
      gaps: Array.from({ length: 9 }, (_, index) => ({ text: `Lücke ${index + 1}` })),
      note: 'x'.repeat(2_000),
    }, VOCABULARY)!;
    expect(reading).not.toBeNull();
    expect(reading.moves).toEqual([
      { kind: 'bill', label: 'Ambitioniert', rationale: 'Sofort 15 Euro.', changes: [{ institution: 'minimum_wage', parameter: 'levelEur', value: 15 }] },
      { kind: 'card', card: 'media-press-release', rationale: '', text: 'Wer arbeitet, muss davon leben können.' },
      { kind: 'assignment', person: 'pistorius', task: { kind: 'appearance', issue: 'defence' }, rationale: 'Er erklärt es im Fernsehen.' },
      { kind: 'assignment', person: 'pistorius', task: { kind: 'talk', proposal: 'proposal:4:0', actor: 'CDU' }, rationale: 'Mit der Union reden.' },
      { kind: 'appointment', office: 'minister:Verteidigung', person: 'talent-1', rationale: 'Neue Gesichter.' },
    ]);
    expect(reading.gaps).toEqual(['Lücke 1', 'Lücke 2', 'Lücke 3', 'Lücke 4', 'Lücke 5', 'Lücke 6']);
    expect(reading.note.length).toBeLessThanOrEqual(800);
    // The references are still checked as strictly: a nested move with an invented rule is dropped and said so.
    const invented = parseGmReading({ moves: [{ type: 'bill', bill: { changes: [{ ref: 'rule:voting_age.years', value: 14 }] } }] }, VOCABULARY)!;
    expect(invented.moves).toEqual([]);
    expect(invented.note).toContain('Ein Vorschlag passte nicht');
  });

  it('names anchors from the world\'s law when the model cites a rule or procedure by its reference', () => {
    const vocabulary: GmVocabulary = {
      ...VOCABULARY,
      procedures: [{ ref: 'proc:eu_treaty', label: 'Änderung der EU-Verträge', stages: '…', basis: 'Art. 48 EUV; in Deutschland Art. 23 Abs. 1 Satz 3 i. V. m. Art. 79 Abs. 2 GG' }],
      laws: [{ ref: 'rule:ecb_mandate', label: 'Mandat und Unabhängigkeit der EZB', procedure: 'proc:eu_treaty', basis: 'Unabhängigkeit und Mandat stehen in den Verträgen (Art. 127, 130 AEUV): Änderung nach Art. 48 EUV; zudem Art. 88 GG.' }],
    };
    const reading = parseGmReading({ anchors: ['proc:eu_treaty', 'rule:ecb_mandate.independence', 'Art. 88 GG', 'card:media-press-release'] }, vocabulary)!;
    expect(reading.anchors).toEqual(['Art. 48 EUV', 'Art. 23 Abs. 1 Satz 3 GG', 'Art. 79 Abs. 2 GG', 'Art. 127, 130 AEUV', 'Art. 88 GG']);
    expect(citations('Art. 76–78 GG; Art. 105 Abs. 3 GG und Art. 115 Abs. 2 Satz 6–8 GG')).toEqual(['Art. 76–78 GG', 'Art. 105 Abs. 3 GG', 'Art. 115 Abs. 2 Satz 6–8 GG']);
    expect(citations('Art. 1 Abs. 1 i. V. m. Art. 20 Abs. 1 GG (menschenwürdiges Existenzminimum)')).toEqual(['Art. 1 Abs. 1 GG', 'Art. 20 Abs. 1 GG']);
  });

  it('tells the model the law as the world holds it, what the world models, and the layout of each move', () => {
    const prompt = gmInterpretUserPrompt('Ich möchte die EZB an Weisungen binden.', {
      ...VOCABULARY,
      persons: [{ ...VOCABULARY.persons[0], ministry: true }],
      procedures: [{ ref: 'proc:eu_treaty', label: 'Änderung der EU-Verträge', stages: 'Koalitionsausschuss (einstimmig) → Regierungskonferenz der Mitgliedstaaten (einstimmig) → Ratifikation in allen Mitgliedstaaten', basis: 'Art. 48 EUV' }],
      laws: [{ ref: 'rule:ecb_mandate', label: 'Mandat und Unabhängigkeit der EZB', procedure: 'proc:eu_treaty', basis: 'Art. 127, 130 AEUV; Art. 88 GG' }, { ref: 'rule:wealth_tax', label: 'Vermögensteuer', procedure: 'proc:consent_law', review: ['Art. 3 Abs. 1 GG: BVerfG 1995'] }],
      world: 'Bundesrat: 16 Landesregierungen.',
    });
    expect(prompt).toContain('Recht – Verfahren (ref | Verfahren | Stufen | Rechtsgrundlage):\nproc:eu_treaty | Änderung der EU-Verträge | Koalitionsausschuss (einstimmig) → Regierungskonferenz');
    expect(prompt).toContain('rule:ecb_mandate | Mandat und Unabhängigkeit der EZB | proc:eu_treaty | Art. 127, 130 AEUV; Art. 88 GG | –');
    expect(prompt).toContain('rule:wealth_tax | Vermögensteuer | proc:consent_law | – | Art. 3 Abs. 1 GG: BVerfG 1995');
    expect(prompt).toContain('Was die Welt abbildet:\nBundesrat: 16 Landesregierungen.');
    expect(prompt).toContain('person:pistorius | Torsten Becker | office:minister:Verteidigung (Bundesminister der Verteidigung) | 1, Ressortarbeit möglich');
    // An older client without the law gets the prompt as before.
    expect(gmInterpretUserPrompt('x', VOCABULARY)).not.toContain('Recht –');
    const system = gmInterpretSystemPrompt();
    expect(system).toContain('aus „Recht“ für die Verfahren und Regeln');
    expect(system).toContain('ist abgebildet und keine Lücke');
    expect(system).toContain('{"type": "card", "ref": "card:…"');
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
    expect(reading.summary).toBe('Deine Idee in Zügen dieser Welt.');
  });

  it('gives the model the intent, the situation and every reference with its range and status', () => {
    const prompt = gmInterpretUserPrompt('Ich möchte eine Vermögensteuer', VOCABULARY);
    // The intent comes last: everything before it is the same for every reading in one state, a prefix the provider caches.
    expect(prompt.endsWith('Absicht des Spielers:\nIch möchte eine Vermögensteuer')).toBe(true);
    expect(gmInterpretUserPrompt('Etwas anderes', VOCABULARY).startsWith(prompt.slice(0, prompt.indexOf('Absicht des Spielers:')))).toBe(true);
    expect(prompt).toContain('Mai 2025 · Monat 5 von 50');
    expect(prompt).toContain('rule:wealth_tax.ratePct | Vermögensteuer: Steuersatz | % | 0–3 | aktuell 0 | Steuern | Zustimmungsgesetz');
    expect(prompt).toContain('card:party-summit | Parteigipfel | Partei | Die Flügel einbinden | gesperrt: Ab Oktober 2025 wieder verfügbar.');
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
      { id: 'csu-huber', name: 'Maximilian Huber', party: 'CDU/CSU', profile: 'Vorsitzender der CSU. Ehrgeiz 16/20', options: [
        { ref: 'statement:proposal:2:0:against', label: 'Gegen „Vermögensteuer“ Stellung beziehen', motive: 0.74 },
        { ref: 'leadership:criticise', label: 'Die eigene Parteiführung öffentlich kritisieren', motive: -0.2 },
      ] },
      { id: 'linke-lehmann', name: 'Jana Lehmann', party: 'Die Linke', profile: 'Spitzenkandidatin', options: [{ ref: 'statement:proposal:2:0:for', label: 'Für „Vermögensteuer“ Stellung beziehen', motive: 0.98 }] },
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
        { person: 'csu-huber', ref: 'statement:proposal:2:0:against', reason: 'Eine Vermögensteuer trifft den bayerischen Mittelstand.' },
        { person: 'csu-huber', ref: 'leadership:criticise', reason: 'zweite Wahl' },
        { person: 'linke-lehmann', ref: 'challenge', reason: 'nicht angeboten' },
        { person: 'afd-brenner', ref: 'statement:proposal:2:0:against', reason: 'nicht gefragt' },
        { person: 'linke-lehmann', ref: null, reason: 'Abwarten.' },
      ],
      convictions: { 'talent-hartwig': { climate_energy: 0.5, housing: -0.05, migration: 0.1 }, 'cdu-berger': { budget_taxes: 0.1 } },
      parties: [
        { party: 'GRUNE', ref: 'bill:climate_policy.co2Price=95', reason: 'Die Koalition muss Farbe bekennen.' },
        { party: 'GRUNE', ref: 'campaign:climate_energy', reason: 'zweite Wahl' },
        { party: 'CDU', ref: 'bill:wealth_tax.ratePct=0', reason: 'nicht angeboten' },
        { party: 'AFD', ref: 'campaign:migration', reason: 'nicht gefragt' },
      ],
    }, request);
    expect(answer).toEqual({
      choices: [{ person: 'csu-huber', ref: 'statement:proposal:2:0:against', reason: 'Eine Vermögensteuer trifft den bayerischen Mittelstand.' }],
      convictions: { 'talent-hartwig': { climate_energy: 0.2, housing: -0.05 } },
      parties: [{ party: 'GRUNE', ref: 'bill:climate_policy.co2Price=95', reason: 'Die Koalition muss Farbe bekennen.' }],
    });
    // Nobody acting is an answer too; an unreadable one is not.
    expect(parseGmPersons({}, request)).toEqual({ choices: [], convictions: {}, parties: [] });
    expect(parseGmPersons('kein json', request)).toBeNull();
  });

  it('tells a follow-up what is already decided this month and that the limits are what is left', () => {
    expect(gmPersonsUserPrompt(request)).not.toContain('Schon für diesen Monat entschieden');
    const prompt = gmPersonsUserPrompt({ ...request, earlier: ['Die Linke: Antrag der Linken: Vermögensteuer 0 → 1,5 %'] });
    expect(prompt).toContain('Grenzen für den Rest dieses Monats');
    expect(prompt).toContain('Schon für diesen Monat entschieden (gilt weiter; wer hier steht, wird nicht mehr gefragt):\n- Die Linke: Antrag der Linken');
    expect(gmPersonsRequestSchema.safeParse({ ...request, earlier: ['x'.repeat(301)] }).success).toBe(false);
  });

  it('tells the model the situation, the limits, each person\'s profile and offered actions, and the talents\' issues', () => {
    expect(gmPersonsRequestSchema.safeParse(request).success).toBe(true);
    expect(gmPersonsRequestSchema.safeParse({ ...request, persons: [], talents: [], parties: [] }).success).toBe(false);
    // A month in which only the parties have something to decide is still asked.
    expect(gmPersonsRequestSchema.safeParse({ ...request, persons: [], talents: [] }).success).toBe(true);
    const prompt = gmPersonsUserPrompt(request);
    expect(prompt).toContain('höchstens 2 Stellungnahmen, 2 Fälle öffentlicher Kritik an einer Parteiführung, 1 dramatische Schritte');
    expect(prompt).toContain('csu-huber — Maximilian Huber (CDU/CSU): Vorsitzender der CSU. Ehrgeiz 16/20');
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

  it('names only people the facts name (owner: a taz headline put Wendland into an SPD quarrel)', () => {
    const month = { ...request, facts: ['Miriam Kessler wirbt öffentlich für die Vermögensteuer.', 'Die AfD startet eine Kampagne zur Migration.'] };
    const parsed = parseGmNarration({
      aside: 'Bei Stefan Lorenz klingelt das Telefon.',
      headlines: [
        { outlet: 'BILD', text: 'SPALTUNG BEI DER SPD! KESSLER WIRBT FÜR VERMÖGENSTEUER!' },
        { outlet: 'taz', text: 'Kessler links, Wendland rechts — Koalitionszickzack' },
        { outlet: 'FAZ', text: 'MERZ SCHWEIGT' }, // a real politician: never named (all people are fictional)
      ],
    }, month);
    expect(parsed?.aside).toBeNull();
    expect(parsed?.headlines).toEqual([{ outlet: 'BILD', text: 'SPALTUNG BEI DER SPD! KESSLER WIRBT FÜR VERMÖGENSTEUER!' }]);
    expect(parsed?.dropped).toEqual([
      'Der Satz der Büroleiterin nannte eine Person, die in den Fakten nicht vorkommt (Lorenz).',
      'Eine Schlagzeile (taz) nannte eine Person, die in den Fakten nicht vorkommt (Wendland).',
      'Eine Schlagzeile (FAZ) nannte eine Person, die in den Fakten nicht vorkommt (Merz).',
    ]);
    // Words that only contain a name are not names ("Basis", "Heilung").
    expect(unknownPerson('Die Basis murrt, die Heilung dauert.', '')).toBeUndefined();
  });

  it('says „du“: a line that addresses the player as „Sie“ is dropped, and the game\'s own line stands (owner: „du“, not „Sie“)', () => {
    const night = gmNarrateRequestSchema.parse({
      task: 'narrate', occasion: 'election', month: '23. Februar 2025', facts: ['CDU/CSU stärkste Kraft mit 28,6 % (+4,5).', 'Mehrheit: CDU/CSU + SPD mit 328 von 630 Sitzen'],
      standing: 'Grüne: 11,6 %, 85 Sitze; Mehrheit ab 316 Sitzen. Keine Mehrheit braucht die Grünen. Also Opposition, gegen Union und SPD: 328 Sitze, 12 mehr als nötig.', headlines: false,
    });
    // The live line of December 23, word for word.
    const live = parseGmNarration({ aside: 'Der Abend gehört der Union, die AfD ist jetzt die zweite Kraft, und die SPD hat ordentlich Federn gelassen. Für Ihre Idee heißt das: Regieren geht nur mit einem Bündnis.' }, night);
    expect(live?.aside).toBeNull();
    expect(live?.dropped).toEqual(['Die Büroleiterin hat die Spielerin gesiezt („Ihre“).']);
    expect(parseGmNarration({ aside: 'Union und SPD regieren. Sie haben 12 Sitze Luft, und jede fehlende Stimme gehört dir.' }, night)?.aside).toBe('Union und SPD regieren. Sie haben 12 Sitze Luft, und jede fehlende Stimme gehört dir.');
    // At a sentence's start or after a colon „Sie“ may be „sie“ (they); inside a sentence it is the formal you.
    expect(formalAddress('Das heißt: Sie regieren ohne uns.')).toBeUndefined();
    expect(formalAddress('Gut gemacht, Sie haben es geschafft.')).toBe('Sie');
    expect(formalAddress('Danke Ihnen.')).toBe('Ihnen');
    expect(formalAddress('Die SPD schon: ihr Problem, nicht deins.')).toBeUndefined();
    // The prompt asks for „du“, and for what the evening means for the party rather than an idea it does not have.
    const system = gmNarrateSystemPrompt();
    expect(system).toContain('Du duzt sie');
    expect(system).toContain('am Wahlabend für ihre Partei');
  });

  it('tells the model the facts, the standing, its last lines and the rules of the voice', () => {
    const prompt = gmNarrateUserPrompt({ ...request, previous: ['Ruhiger Monat.'] });
    expect(prompt).toContain('Anlass: Monat Oktober 2025');
    expect(prompt).toContain('- Bundesrat: Gesetz zur Änderung: Vermögensteuer: angenommen (47 von 69 Stimmen)');
    expect(prompt).toContain('Deine letzten Sätze:\n- Ruhiger Monat.');
    const system = gmNarrateSystemPrompt();
    expect(system).toContain('Erfinde keine Ereignisse, Personen, Zitate oder Zahlen');
    expect(system).toContain('Alle Personen im Spiel sind erfunden');
  });

  it('keeps the game\'s references out of the chief of staff\'s words (owner\'s live run)', () => {
    expect(withoutRefs('Es existiert kein Regelparameter für Geschwindigkeitsbegrenzungen (z. B. rule:speed_limit.autobahnKmH) in der Welt; daher nur angenähert.'))
      .toBe('Es existiert kein Regelparameter für Geschwindigkeitsbegrenzungen in der Welt; daher nur angenähert.');
    expect(withoutRefs('Für die Option bill:EU_regulation fehlt das Verfahren.')).toBe('Für die Option fehlt das Verfahren.');
  });
});
