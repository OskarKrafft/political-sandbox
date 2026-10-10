import type { ActionCard } from '../types/game-state';

/**
 * One-off reforms unlocked by the coalition agreement. Each changes real
 * institutions of the world; what that does to problems, voters, wings and
 * the partner is computed by the mechanics.
 */
export const REFORM_CARDS: ActionCard[] = [
  {
    id: 'reform-fair-tax', name: 'Steuergerechtigkeitsreform', category: 'legislative', once: true,
    description: 'Höherer Spitzensteuersatz, eine Vermögensteuer auf sehr große Vermögen und ein schärferer Steuervollzug.',
    requirement: { ministry: 'Finanzen', policyCluster: 'wirtschaft_arbeit_finanzen' },
    preview: ['Spitzensteuersatz 45 → 47 %', 'Vermögensteuer 1 %', 'Steuervollzug stärken'],
    execution: { kind: 'immediate', outcome: {
      acts: [
        { kind: 'propose', title: 'Steuergerechtigkeitsreform', changes: [
          { kind: 'set_parameter', institution: 'top_income_tax', parameter: 'topRatePct', value: 47 },
          { kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 },
          { kind: 'adjust_parameter', institution: 'tax_enforcement', parameter: 'strength', by: 0.3 },
        ] },
        { kind: 'communicate', issues: ['budget_taxes'], stance: 'platform', frame: 'achievement', intensity: 'high', channel: 'press' },
      ],
      event: { title: 'Steuergerechtigkeitsreform eingebracht', description: 'Ein Zustimmungsgesetz: Es braucht die Union im Koalitionsausschuss und eine Mehrheit der Länder im Bundesrat. Wie viel später ankommt, hängt von der Annahme zum Ausweichverhalten ab.', type: 'opportunity' },
    } },
  },
  {
    id: 'reform-housing', name: 'Gemeinnütziger Wohnungsbau', category: 'legislative', once: true,
    description: 'Dauerhafte Bundesmittel für gemeinnützige Wohnungen und ein gestärkter Mieterschutz.',
    requirement: { ministry: 'Wohnen', policyCluster: 'klima_umwelt_infrastruktur' },
    preview: ['Gemeinnütziger Wohnungsbau +4 Mrd. €/Jahr', 'Mieterschutz +0,1'],
    execution: { kind: 'immediate', outcome: {
      acts: [
        { kind: 'propose', title: 'Gesetz für gemeinnützigen Wohnungsbau', changes: [
          { kind: 'adjust_parameter', institution: 'public_housing', parameter: 'bnPerYear', by: 4 },
          { kind: 'adjust_parameter', institution: 'rent_regulation', parameter: 'strictness', by: 0.1 },
        ] },
        { kind: 'communicate', issues: ['housing'], stance: 'platform', frame: 'achievement', intensity: 'high', channel: 'press' },
      ],
      event: { title: 'Gesetz für gemeinnützigen Wohnungsbau eingebracht', description: 'Die Länder müssen zustimmen. Nach dem Beschluss entstehen neue Wohnungen erst über Jahre.', type: 'opportunity' },
    } },
  },
  {
    id: 'reform-education', name: 'Bildungschancen-Gesetz', category: 'legislative', once: true,
    description: 'Zusätzliche Bundesmittel für Schulen mit besonders großen sozialen Herausforderungen.',
    requirement: { ministry: 'Bildung', policyCluster: 'bildung_zukunft_innovation' },
    preview: ['Bildungsprogramm +3 Mrd. €/Jahr'],
    execution: { kind: 'immediate', outcome: {
      acts: [
        { kind: 'propose', title: 'Bildungschancen-Gesetz', changes: [{ kind: 'adjust_parameter', institution: 'education_programme', parameter: 'bnPerYear', by: 3 }] },
        { kind: 'communicate', issues: ['education'], stance: 'platform', frame: 'achievement', intensity: 'medium', channel: 'press' },
      ],
      event: { title: 'Bildungschancen-Gesetz eingebracht', description: 'Finanzhilfen an die Länder brauchen den Bundesrat. Nach dem Beschluss erreichen die Mittel die Schulen schrittweise.', type: 'opportunity' },
    } },
  },
  {
    id: 'reform-climate', name: 'Sozialer Klimafonds', category: 'legislative', once: true,
    description: 'Ein Klimageld gibt CO₂-Einnahmen pro Kopf an die Bürgerinnen und Bürger zurück.',
    requirement: { ministry: 'Umwelt', policyCluster: 'klima_umwelt_infrastruktur' },
    preview: ['Klimageld 120 € pro Person und Jahr'],
    execution: { kind: 'immediate', outcome: {
      acts: [
        { kind: 'propose', title: 'Gesetz für einen Sozialen Klimafonds', changes: [{ kind: 'set_parameter', institution: 'climate_social_fund', parameter: 'perCapitaEur', value: 120 }] },
        { kind: 'communicate', issues: ['climate_energy'], stance: 'platform', frame: 'achievement', intensity: 'medium', channel: 'press' },
      ],
      event: { title: 'Sozialer Klimafonds vorgeschlagen', description: 'Stimmen Koalition und Parlament zu, beginnt die Auszahlung nach einigen Monaten Vorbereitung.', type: 'opportunity' },
    } },
  },
  {
    id: 'reform-democracy', name: 'Demokratiefördergesetz', category: 'legislative', once: true,
    description: 'Verlässliche, gesetzlich verstetigte Förderung für Beratungsstellen und Engagement vor Ort.',
    requirement: { ministry: 'Justiz', policyCluster: 'staat_gesellschaft_recht' },
    preview: ['Demokratieförderung gesetzlich verstetigt', 'Fördermittel +100 Mio. €/Jahr'],
    execution: { kind: 'immediate', outcome: {
      acts: [
        { kind: 'propose', title: 'Demokratiefördergesetz', changes: [
          { kind: 'set_parameter', institution: 'democracy_promotion', parameter: 'statutory', value: 1 },
          { kind: 'adjust_parameter', institution: 'democracy_promotion', parameter: 'fundingMEur', by: 100 },
        ] },
        { kind: 'communicate', issues: ['democracy_society'], stance: 'platform', frame: 'achievement', intensity: 'medium', channel: 'press' },
      ],
      event: { title: 'Demokratiefördergesetz eingebracht', description: 'Wird es beschlossen, erhalten Projekte vor Ort Planungssicherheit.', type: 'opportunity' },
    } },
  },
];
