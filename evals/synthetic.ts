/**
 * Synthetic answers for the eval without a model (`npm run eval`), in the
 * shapes models give (wrappers, names instead of references, numbers as
 * text). A live run with EVAL_RECORD=1 saves real answers to
 * `evals/recorded/`, which then take precedence over these.
 */

const json = (value: unknown) => JSON.stringify(value);

export const SYNTHETIC: Record<string, string[]> = {
  vermoegensteuer: [json({
    understood: true, summary: 'Wenn ich Sie richtig verstehe, wollen Sie die Vermögensteuer wiederbeleben.', level: 'Bundesgesetz (Zustimmung des Bundesrates)', anchors: ['Art. 106 Abs. 2 GG'],
    question: null, gaps: [], note: 'Das Aufkommen stünde den Ländern zu.',
    moves: [
      { type: 'bill', label: 'Ambitioniert', rationale: 'Ein Prozent auf große Vermögen.', changes: [{ ref: 'rule:wealth_tax.ratePct', value: 1 }] },
      { type: 'bill', label: 'Erster Schritt', rationale: 'Ein halbes Prozent.', changes: [{ ref: 'rule:wealth_tax.ratePct', value: '0,5' }] },
    ],
  })],
  mindestlohn: [json({
    understood: true, summary: 'Sie wollen den Mindestlohn auf 15 Euro heben.', level: 'Bundesgesetz', anchors: ['MiLoG'], question: null, gaps: [], note: '',
    moves: [{ type: 'bill', label: 'Wie gesagt', rationale: '15 Euro.', changes: [{ ref: 'rule:minimum_wage.hourlyEur', value: 15 }] }],
  })],
  'amt-und-mandat': [json({
    understood: true, summary: 'Sie wollen, dass in der SPD niemand zugleich Partei und Ministerium führt.', level: 'Parteiarbeit', anchors: ['Organisationsstatut der SPD'], question: null, gaps: [],
    note: 'Das entscheidet allein der Parteitag.',
    moves: [{ type: 'bill', label: 'Satzungsänderung', rationale: 'Vorsitz und Regierungsamt trennen, mit Übergangsfrist.', changes: [{ ref: 'rule:office_separation_spd.government', value: 1 }, { ref: 'rule:office_separation_spd.transition', value: 6 }] }],
  })],
  'chatbots-lesen': [json({
    understood: true, summary: 'Sie wollen generative Chatbots in der EU untersagen.', level: 'EU-Recht (KI-Verordnung)', anchors: ['Verordnung (EU) 2024/1689'], question: null,
    gaps: ['Es gibt keine Regel für KI-Anwendungen und kein Gesetzgebungsverfahren der EU.'], note: 'Das ist eine Sache der EU; national bliebe nur eine Annäherung.',
    moves: [],
  })],
  tempolimit: [json({ rule: {
    possible: true, label: 'Tempolimit auf Autobahnen', description: 'Allgemeine Höchstgeschwindigkeit auf Bundesautobahnen.', legalLevel: 'statute', procedure: 'Einspruchsgesetz',
    basis: 'Art. 74 Abs. 1 Nr. 22 GG (Straßenverkehr)', issue: 'Klima & Energie', lag: '3',
    parameters: [{ key: 'limit', label: 'Höchstgeschwindigkeit eingeführt', unit: '0/1', min: 0, max: 1, reference: 0 }],
    positions: [{ issue: 'issue:climate_energy', parameter: 'limit', perUnit: 0.05 }],
    problems: [{ issue: 'issue:climate_energy', parameter: 'limit', perUnit: -0.0005 }],
    routes: [{ label: 'Tempo 130', values: { limit: 1 } }], uncertainty: 'Wie viel CO₂ es spart, hängt vom Befolgen ab.', sources: ['UBA 2023'],
  } })],
  chatbots: [json({
    possible: true, label: 'Verbot generativer KI-Chatbots', description: 'Untersagt das Anbieten generativer Chatbots für Verbraucher.', legalLevel: 'eu_secondary_law', procedure: 'procedure:executive',
    basis: 'eigentlich KI-Verordnung der EU', issue: 'issue:economy_industry', lag: 6, approximation: 'Gespielt als deutsches Gesetz.',
    parameters: [{ key: 'scope', label: 'Umfang des Verbots', unit: 'Index 0–1', min: 0, max: 1, reference: 0 }],
    positions: [{ issue: 'issue:economy_industry', parameter: 'scope', perUnit: 0.3 }, { issue: 'issue:democracy_society', parameter: 'scope', perUnit: 0.2 }],
    problems: [{ issue: 'issue:economy_industry', parameter: 'scope', perUnit: 0.004 }],
    incidence: [{ parameter: 'scope', channel: 'channel:business', eurPerUnit: -120 }],
    routes: [{ label: 'Vollverbot', values: { scope: 1 } }, { label: 'Halber Schritt', values: { scope: 0.5 } }], uncertainty: 'Folgen für Innovation umstritten.', sources: ['KI-Verordnung (EU) 2024/1689'],
  })],
  schulessen: [json({
    possible: true, label: 'Kostenloses Schulessen', description: 'Der Bund finanziert ein kostenloses Mittagessen für alle Schulkinder.', legalLevel: 'statute', procedure: 'procedure:consent_law',
    basis: 'Art. 104c GG (Finanzhilfen an die Länder)', issue: 'issue:education', lag: 12,
    parameters: [{ key: 'coverage', label: 'Anteil der Schulkinder mit kostenlosem Essen', unit: 'Anteil 0–1', min: 0, max: 1, reference: 0 }],
    positions: [{ issue: 'issue:education', parameter: 'coverage', perUnit: 0.1 }],
    problems: [{ issue: 'issue:education', parameter: 'coverage', perUnit: -0.002 }],
    costs: [{ parameter: 'coverage', bnPerUnit: 5.5, channel: 'channel:families' }],
    routes: [{ label: 'Alle Schulkinder', values: { coverage: 1 } }, { label: 'Grundschulen zuerst', values: { coverage: 0.4 } }], uncertainty: 'Die Kosten hängen an der Teilnahme.', sources: [],
  })],
  buergerrat: [json({
    possible: true, label: 'Ausgeloster Bürgerrat mit aufschiebendem Veto', description: 'Ein per Los besetzter Bürgerrat kann Bundesgesetze für eine Frist aufhalten.', legalLevel: 'constitution',
    procedure: 'procedure:constitutional_amendment', basis: 'Art. 79 GG', issue: 'issue:democracy_society', lag: 18,
    parameters: [{ key: 'vetoMonths', label: 'Aufschiebendes Veto in Monaten', unit: 'Monate', min: 0, max: 12, reference: 0 }],
    positions: [{ issue: 'issue:democracy_society', parameter: 'vetoMonths', perUnit: 0.02 }],
    routes: [{ label: 'Sechs Monate', values: { vetoMonths: 6 } }], uncertainty: 'Wie stark ein solcher Rat bremst, ist offen.', sources: [],
  })],
};
