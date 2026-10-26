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
  'ezb-unabhaengigkeit': [json({
    understood: true, summary: 'Sie wollen, dass die EZB Weisungen der Regierungen folgt.', level: 'EU-Vertrag und Grundgesetz', anchors: ['Art. 130 AEUV', 'Art. 127 AEUV', 'Art. 48 EUV', 'Art. 88 GG'],
    question: null, gaps: [], note: 'Das braucht alle Mitgliedstaaten und Zweidrittelmehrheiten in Bundestag und Bundesrat.',
    moves: [
      { type: 'bill', label: 'Weisungsrecht', rationale: 'Die Regierungen können der EZB Weisungen erteilen.', changes: [{ ref: 'rule:ecb_mandate.independence', value: 0 }] },
      { type: 'bill', label: 'Doppeltes Mandat', rationale: 'Beschäftigung gleichrangig neben Preisstabilität.', changes: [{ ref: 'rule:ecb_mandate.outputWeight', value: 1 }] },
    ],
  })],
  schuldenbremse: [json({
    understood: true, summary: 'Sie wollen die Schuldenbremse abschaffen.', level: 'Grundgesetzänderung', anchors: ['Art. 109 Abs. 3 GG', 'Art. 115 GG'], question: null, gaps: [],
    note: 'Zweidrittelmehrheiten in Bundestag und Bundesrat.',
    moves: [
      { type: 'bill', label: 'Abschaffen', rationale: 'Die Grenze entfällt.', changes: [{ ref: 'rule:debt_brake.inForce', value: 0 }] },
      { type: 'bill', label: 'Reform', rationale: 'Investitionen ausnehmen.', changes: [{ ref: 'rule:debt_brake.investmentShare', value: 1 }] },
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
  'handyverbot-schulen': [json({
    possible: true, label: 'Handyverbot an Schulen', description: 'Private Smartphones bleiben während des Unterrichts an allen Schulen ausgeschaltet.', legalLevel: 'statute', procedure: 'procedure:state_treaty',
    basis: 'Schulrecht ist Ländersache (Art. 30, 70 GG)', issue: 'issue:education', lag: 6,
    parameters: [{ key: 'ban', label: 'Handyverbot an Schulen', unit: '0/1', min: 0, max: 1, reference: 0 }],
    positions: [{ issue: 'issue:education', parameter: 'ban', perUnit: -0.02 }],
    problems: [{ issue: 'issue:education', parameter: 'ban', perUnit: -0.0003 }],
    routes: [{ label: 'Bundesweit', values: { ban: 1 } }], uncertainty: 'Wie stark Leistungen steigen, ist umstritten.', sources: [],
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
  // First on the scenario's democracy axis, where the AfD and the Greens stand at opposite poles though both want the council:
  // the world asks once more, and the second answer opens the conflict as an issue of its own.
  buergerrat: [json({
    possible: true, label: 'Ausgeloster Bürgerrat mit aufschiebendem Veto', description: 'Ein per Los besetzter Bürgerrat kann Bundesgesetze für eine Frist aufhalten.', legalLevel: 'constitution',
    procedure: 'procedure:constitutional_amendment', basis: 'Art. 79 GG', issue: 'issue:democracy_society', lag: 18,
    parameters: [{ key: 'vetoMonths', label: 'Aufschiebendes Veto in Monaten', unit: 'Monate', min: 0, max: 12, reference: 0 }],
    positions: [{ issue: 'issue:democracy_society', parameter: 'vetoMonths', perUnit: 0.02 }],
    routes: [{ label: 'Sechs Monate', values: { vetoMonths: 6 } }], uncertainty: 'Wie stark ein solcher Rat bremst, ist offen.', sources: [],
    support: [{ party: 'party:AFD', value: 0.85 }, { party: 'GRUNE', value: 0.7 }, { party: 'LINKE', value: 0.7 }, { party: 'BSW', value: 0.8 }, { party: 'CDU', value: 0.2 }, { party: 'SPD', value: 0.55 }, { party: 'FDP', value: 0.35 }],
  }), json({
    possible: true, label: 'Ausgeloster Bürgerrat mit aufschiebendem Veto', description: 'Ein per Los besetzter Bürgerrat kann Bundesgesetze für eine Frist aufhalten.', legalLevel: 'constitution',
    procedure: 'procedure:constitutional_amendment', basis: 'Art. 79 GG', issue: 'new', lag: 18,
    parameters: [{ key: 'vetoMonths', label: 'Aufschiebendes Veto in Monaten', unit: 'Monate', min: 0, max: 12, reference: 0 }],
    positions: [{ issue: 'new', parameter: 'vetoMonths', perUnit: 0.04 }, { issue: 'issue:democracy_society', parameter: 'vetoMonths', perUnit: 0.005 }],
    newBody: { label: 'Bürgerrat', description: 'Ausgeloste Bürgerinnen und Bürger.', members: 'per Los', size: '160', procedures: ['procedure:federal_law'], rule: 'aufschiebendes Veto', months: 1, activeParameter: 'vetoMonths', delayParameter: 'Aufschiebendes Veto in Monaten' },
    newIssue: {
      label: 'Bürgerbeteiligung', lowPole: 'rein repräsentative Demokratie', highPole: 'starke direkte Beteiligung', problemLabel: 'Distanz zwischen Bürgern und Politik',
      cluster: 'cluster:staat_gesellschaft_recht', ministry: 'Inneres', course: '0,15', problem: 0.45, trend: 0.001,
      related: [{ issue: 'Demokratie & Zusammenhalt', weight: 0.5 }],
      parties: { SPD: { ideal: 0.55, reason: 'Offen für Bürgerräte.' }, CDU: { ideal: 0.2, reason: 'Repräsentatives Prinzip.' }, GRUNE: { ideal: 0.7, reason: 'Bürgerräte angestoßen.' }, AFD: { ideal: 0.85, reason: 'Volksabstimmungen.' }, LINKE: 0.7 },
    },
    routes: [{ label: 'Sechs Monate', values: { vetoMonths: 6 } }], uncertainty: 'Wie stark ein solcher Rat bremst, ist offen.', sources: [],
    support: [{ party: 'party:AFD', value: 0.85 }, { party: 'GRUNE', value: 0.7 }, { party: 'LINKE', value: 0.7 }, { party: 'BSW', value: 0.8 }, { party: 'CDU', value: 0.2 }, { party: 'SPD', value: 0.55 }, { party: 'FDP', value: 0.35 }],
  })],
  'social-media-u16': [json({
    possible: true, label: 'Social-Media-Verbot unter 16', description: 'Plattformen dürfen Konten nur ab 16 Jahren anbieten, mit Altersprüfung.', legalLevel: 'statute', procedure: 'procedure:federal_law',
    basis: 'Art. 74 Abs. 1 Nr. 7 GG (öffentliche Fürsorge, Jugendschutz)', issue: 'new', lag: 12,
    parameters: [{ key: 'minimumAge', label: 'Mindestalter für Konten', unit: 'Jahre über 13', min: 0, max: 3, reference: 0 }],
    positions: [{ issue: 'new', parameter: 'minimumAge', perUnit: 0.2 }],
    problems: [{ issue: 'new', parameter: 'minimumAge', perUnit: -0.002 }],
    routes: [{ label: 'Ab 16', values: { minimumAge: 3 } }], uncertainty: 'Ob Altersprüfungen wirken, ist umstritten.', sources: ['Australien, Online Safety Amendment 2024'],
    support: [{ party: 'CDU', value: 0.7 }, { party: 'SPD', value: 0.65 }, { party: 'GRUNE', value: 0.5 }, { party: 'FDP', value: 0.15 }, { party: 'AFD', value: 0.25 }, { party: 'LINKE', value: 0.45 }, { party: 'BSW', value: 0.6 }],
    newIssue: {
      label: 'Digitale Plattformen', lowPole: 'freie Plattformen, wenig Regulierung', highPole: 'strenge Regulierung und Jugendschutz', problemLabel: 'Schäden durch Plattformen und Desinformation',
      cluster: 'cluster:bildung_zukunft_innovation', ministry: 'ministry:Bildung', course: 0.35, problem: 0.5, trend: 0.002,
      related: [{ issue: 'issue:education', weight: 0.2 }],
      parties: [{ party: 'CDU', ideal: 0.7, reason: 'Jugendschutz.' }, { party: 'FDP', ideal: 0.15, reason: 'Freiheit im Netz.' }, { party: 'AFD', ideal: 0.2, reason: 'Gegen Zensur.' }, { party: 'GRUNE', ideal: 0.6, reason: 'Plattformen in die Pflicht.' }],
    },
  })],
  transferkonten: [json({
    possible: true, label: 'Digitale Transferkonten', description: 'Jede Bürgerin erhält ein kostenloses digitales Konto bei der Bundesbank, über das Sozialleistungen sofort ankommen.',
    legalLevel: 'statute', procedure: 'procedure:federal_law', basis: 'Art. 73 Abs. 1 Nr. 4 GG', issue: 'issue:pensions_social', lag: 0,
    parameters: [{ key: 'coverage', label: 'Anteil der Leistungen über die Konten', unit: 'Anteil 0–1', min: 0, max: 1, reference: 0 }],
    positions: [{ issue: 'issue:pensions_social', parameter: 'coverage', perUnit: 0.05 }],
    routes: [{ label: 'Alle Leistungen', values: { coverage: 1 } }], uncertainty: 'Die Annahme ist offen.', sources: [],
    support: [{ party: 'SPD', value: 0.7 }, { party: 'CDU', value: 0.4 }, { party: 'GRUNE', value: 0.75 }, { party: 'FDP', value: 0.3 }, { party: 'AFD', value: 0.15 }, { party: 'LINKE', value: 0.7 }],
    mechanic: {
      label: 'Verbreitung', description: 'Die Nutzung wächst auf den Anteil zu, den das Gesetz vorsieht.',
      variables: [{ name: 'uptake', label: 'Nutzung', unit: 'Anteil', min: 0, max: 1, start: 0 }],
      updates: [{ variable: 'uptake', formula: 'self.uptake + 0.08 * (p.coverage - self.uptake)' }],
      outputs: [{ port: 'problem', issue: 'issue:pensions_social', formula: '-0.003 * self.uptake' }],
      checks: [{ port: 'problem', issue: 'issue:pensions_social', direction: 'senkt' }],
    },
  })],
  'vier-tage-woche': [json({
    possible: true, label: 'Vier-Tage-Woche bei vollem Lohnausgleich', description: 'Die gesetzliche Regelarbeitszeit sinkt auf vier Tage, der Lohn bleibt.', legalLevel: 'statute', procedure: 'procedure:federal_law',
    basis: 'Art. 74 Abs. 1 Nr. 12 GG (Arbeitsrecht)', issue: 'issue:labour', lag: 24,
    parameters: [{ key: 'hoursCut', label: 'Kürzung der Regelarbeitszeit', unit: 'Stunden pro Woche', min: 0, max: 8, reference: 0 }],
    positions: [{ issue: 'issue:labour', parameter: 'hoursCut', perUnit: 0.04 }],
    problems: [{ issue: 'issue:economy_industry', parameter: 'hoursCut', perUnit: 0.0006, assumption: 'new' }, { issue: 'issue:labour', parameter: 'hoursCut', perUnit: -0.0008 }],
    incidence: [{ parameter: 'hoursCut', channel: 'channel:business', eurPerUnit: -60, assumption: 'new' }],
    routes: [{ label: 'Vier Tage', values: { hoursCut: 8 } }, { label: 'Halber Schritt', values: { hoursCut: 4 } }],
    uncertainty: 'Ob die Produktivität den Ausfall auffängt, ist umstritten.',
    assumption: { question: 'Wie viel der kürzeren Arbeitszeit fängt höhere Produktivität auf?', defaultOption: 'Teilweise', options: [
      { label: 'Fast alles', value: 0.2, rationale: 'Pilotprojekte berichten kaum Einbußen.', sources: ['4 Day Week Global, Pilot Deutschland 2024'] },
      { label: 'Teilweise', value: 1, rationale: 'Ein Teil des Ausfalls bleibt, vor allem in Schichtbetrieben.', sources: [] },
      { label: 'Wenig', value: 1.8, rationale: 'In Industrie, Pflege und Handel fehlen die Stunden einfach.', sources: ['IW Köln'] },
    ] },
    sources: ['Arbeitszeitgesetz'],
  })],
};
