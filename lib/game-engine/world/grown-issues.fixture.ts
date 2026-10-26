/** A model's answer for the tests of new policy dimensions (M4, third slice). */

/** A citizens' council chosen by lot (litmus L4): no issue of the world captures it, so the draft opens one. */
export const COUNCIL = {
  possible: true, label: 'Ausgeloster Bürgerrat mit aufschiebendem Veto', description: 'Ein per Los besetzter Bürgerrat kann Bundesgesetze für einige Monate aufhalten.',
  legalLevel: 'statute', procedure: 'procedure:federal_law', basis: 'Art. 76 GG', issue: 'new', lag: 6,
  parameters: [{ key: 'vetoMonths', label: 'Aufschiebendes Veto', unit: 'Monate', min: 0, max: 12, reference: 0 }],
  positions: [{ issue: 'new', parameter: 'vetoMonths', perUnit: 0.04 }, { issue: 'issue:democracy_society', parameter: 'vetoMonths', perUnit: 0.005 }],
  problems: [{ issue: 'new', parameter: 'vetoMonths', perUnit: -0.0005 }],
  routes: [{ label: 'Sechs Monate', values: { vetoMonths: 6 } }], uncertainty: 'Wie oft ein solcher Rat bremst, ist offen.', sources: ['Bürgerrat Ernährung im Wandel (Bundestag, 2023/24)'],
  newIssue: {
    label: 'Bürgerbeteiligung', lowPole: 'rein repräsentative Demokratie', highPole: 'starke direkte Beteiligung (Bürgerräte, Abstimmungen)', problemLabel: 'Distanz zwischen Bürgern und Politik',
    cluster: 'Staat, Gesellschaft & Recht', ministry: 'ministry:Inneres', course: 0.15, problem: 0.45, trend: 0.01,
    related: [{ issue: 'issue:democracy_society', weight: 0.9 }, { issue: 'Migration & Integration', weight: 0.6 }, { issue: 'issue:space', weight: 0.3 }],
    parties: [
      { party: 'AFD', ideal: 0.85, salience: 5, reason: 'Fordert Volksabstimmungen nach Schweizer Vorbild.' },
      { party: 'CDU/CSU', ideal: 0.2, reason: 'Hält am repräsentativen Prinzip fest.' },
      { party: 'party:GRUNE', ideal: 0.7, reason: 'Hat den ersten Bürgerrat des Bundestags angestoßen.' },
      { party: 'Die Linke', ideal: 1.4, reason: 'Will mehr direkte Demokratie.' },
      { party: 'Piraten', ideal: 0.9, reason: 'Nicht im Bundestag.' },
    ],
  },
};

/** A citizens' council drawn by lot with a suspensive veto over federal laws (L4: a body the world did not have). */
export const COUNCIL_BODY = {
  possible: true, label: 'Ausgeloster Bürgerrat mit aufschiebendem Veto', description: 'Ein per Los besetzter Bürgerrat berät jedes Bundesgesetz nach dem Bundestag und kann es aufschieben.',
  legalLevel: 'statute', procedure: 'procedure:federal_law', basis: 'Art. 76–78 GG', issue: 'issue:democracy_society', lag: 0,
  parameters: [
    { key: 'established', label: 'Bürgerrat eingerichtet', unit: '0/1', min: 0, max: 1, reference: 0 },
    { key: 'vetoMonths', label: 'Aufschub bei Einspruch', unit: 'Monate', min: 0, max: 36, reference: 0 },
  ],
  positions: [{ issue: 'issue:democracy_society', parameter: 'established', perUnit: 0.05 }],
  routes: [{ label: 'Bürgerrat mit sechs Monaten Aufschub', values: { established: 1, vetoMonths: 6 } }],
  uncertainty: 'Wie oft ein solcher Rat Einspruch erhebt, ist offen.', sources: ['Bürgerrat „Ernährung im Wandel“ (2023/24)'],
  newBody: {
    label: 'Bürgerrat', description: '160 ausgeloste Bürgerinnen und Bürger, ein Querschnitt der Bevölkerung.', members: 'lot', size: 160,
    procedures: ['procedure:federal_law', 'procedure:consent_law', 'procedure:space_law'], rule: 'suspensive', months: 1,
    activeParameter: 'established', delayParameter: 'vetoMonths',
  },
};

/** Public digital accounts for transfers (L4's "public digital currency for transfers"): uptake spreads, and only then do they ease the problem. */
export const TRANSFER_ACCOUNTS = {
  possible: true, label: 'Digitale Transferkonten', description: 'Jede Bürgerin erhält ein kostenloses digitales Konto bei der Bundesbank, über das Sozialleistungen sofort ankommen.',
  legalLevel: 'statute', procedure: 'procedure:federal_law', basis: 'Art. 73 Abs. 1 Nr. 4 GG', issue: 'issue:pensions_social', lag: 0,
  parameters: [{ key: 'coverage', label: 'Anteil der Leistungen über die Konten', unit: 'Anteil 0–1', min: 0, max: 1, reference: 0 }],
  positions: [{ issue: 'issue:pensions_social', parameter: 'coverage', perUnit: 0.05 }],
  routes: [{ label: 'Alle Leistungen', values: { coverage: 1 } }],
  uncertainty: 'Wie schnell die Konten angenommen werden, ist offen.', sources: ['Bundesbank, Digitaler Euro (2024)'],
  mechanic: {
    label: 'Verbreitung der Transferkonten', description: 'Die Nutzung wächst Monat für Monat auf den Anteil zu, den das Gesetz vorsieht; erst genutzte Konten entlasten.',
    variables: [{ name: 'uptake', label: 'Nutzung', unit: 'Anteil', min: 0, max: 1, start: 0 }],
    updates: [{ variable: 'uptake', formula: 'self.uptake + 0.08 * (p.coverage - self.uptake)' }],
    outputs: [{ port: 'problem', issue: 'issue:pensions_social', formula: '-0.003 * self.uptake' }],
    checks: [{ port: 'problem', issue: 'issue:pensions_social', direction: 'down' }],
    sources: ['Erfahrungen mit Pix (Brasilien)'],
  },
};

/** An EU-wide ban on generative chatbots for consumers: EU law, through the EU's own procedure (owner, October 26). */
export const CHATBOT_REGULATION = {
  possible: true, label: 'EU-Verordnung gegen generative Chatbots', description: 'Verbietet das Anbieten generativer Chatbots für Verbraucher in der EU.',
  legalLevel: 'eu_secondary_law', procedure: 'procedure:eu_legislation', basis: 'Art. 114 AEUV (Binnenmarkt)', issue: 'issue:democracy_society', lag: 6,
  parameters: [{ key: 'strictness', label: 'Strenge des Verbots', unit: 'Index 0–1', min: 0, max: 1, reference: 0 }],
  positions: [{ issue: 'issue:democracy_society', parameter: 'strictness', perUnit: 0.2 }, { issue: 'issue:economy_industry', parameter: 'strictness', perUnit: 0.15 }],
  routes: [{ label: 'Vollständiges Verbot', values: { strictness: 1 } }],
  uncertainty: 'Wie stark Innovation leidet, ist umstritten.', sources: ['Verordnung (EU) 2024/1689'],
};
