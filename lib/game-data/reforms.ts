import type { ActionCard } from '../types/game-state';

export const REFORM_CARDS: ActionCard[] = [
  {
    id: 'reform-fair-tax', name: 'Steuergerechtigkeitsreform', category: 'legislative', once: true,
    description: 'Eine verbindliche Reform schließt Steuerlücken und finanziert öffentliche Leistungen.',
    requirement: { ministry: 'Finanzen', policyCluster: 'wirtschaft_arbeit_finanzen' },
    preview: ['Zustimmung +5', 'SPD-Umfrage +1,4', 'Stabilität −5'],
    execution: { kind: 'immediate', outcome: { effects: [
      { type: 'adjust_public_approval', delta: 5 }, { type: 'adjust_member_approval', delta: 5 },
      { type: 'adjust_poll', party: 'SPD', delta: 1.4 }, { type: 'adjust_coalition_stability', delta: -5 },
    ], event: { title: 'Steuergerechtigkeitsreform beschlossen', description: 'Die Reform stärkt die soziale Bilanz, hinterlässt aber Spannungen mit der Union.', type: 'opportunity' } } },
  },
  {
    id: 'reform-housing', name: 'Gemeinnütziger Wohnungsbau', category: 'legislative', once: true,
    description: 'Dauerhaft bezahlbarer Wohnraum wird zu einem sichtbaren Teil Ihrer Regierungsbilanz.',
    requirement: { ministry: 'Wohnen', policyCluster: 'klima_umwelt_infrastruktur' },
    preview: ['Zustimmung +6', 'Mitglieder +4', 'SPD-Umfrage +1,2'],
    execution: { kind: 'immediate', outcome: { effects: [
      { type: 'adjust_public_approval', delta: 6 }, { type: 'adjust_member_approval', delta: 4 },
      { type: 'adjust_poll', party: 'SPD', delta: 1.2 }, { type: 'adjust_coalition_stability', delta: -3 },
    ], event: { title: 'Gemeinnütziger Wohnungsbau verankert', description: 'Ein verbindlicher Rahmen sichert langfristig bezahlbare Wohnungen.', type: 'opportunity' } } },
  },
  {
    id: 'reform-education', name: 'Bildungschancen-Gesetz', category: 'legislative', once: true,
    description: 'Zusätzliche Unterstützung erreicht Schulen mit besonders großen sozialen Herausforderungen.',
    requirement: { ministry: 'Bildung', policyCluster: 'bildung_zukunft_innovation' },
    preview: ['Zustimmung +4', 'Mitglieder +5', 'SPD-Umfrage +1'],
    execution: { kind: 'immediate', outcome: { effects: [
      { type: 'adjust_public_approval', delta: 4 }, { type: 'adjust_member_approval', delta: 5 },
      { type: 'adjust_poll', party: 'SPD', delta: 1 }, { type: 'adjust_coalition_stability', delta: -2 },
    ], event: { title: 'Bildungschancen-Gesetz verabschiedet', description: 'Der Koalitionsvertrag wird in konkrete Unterstützung für Schulen übersetzt.', type: 'opportunity' } } },
  },
  {
    id: 'reform-climate', name: 'Sozialer Klimafonds', category: 'legislative', once: true,
    description: 'Klimaschutz wird mit Entlastung für Haushalte mit kleinen Einkommen verbunden.',
    requirement: { ministry: 'Umwelt', policyCluster: 'klima_umwelt_infrastruktur' },
    preview: ['Zustimmung +5', 'Jusos +6', 'Stabilität −4'],
    execution: { kind: 'immediate', outcome: { effects: [
      { type: 'adjust_public_approval', delta: 5 }, { type: 'adjust_faction_approval', faction: 'jusos', delta: 6 },
      { type: 'adjust_poll', party: 'SPD', delta: 1.2 }, { type: 'adjust_coalition_stability', delta: -4 },
    ], event: { title: 'Sozialer Klimafonds startet', description: 'Der Fonds verbindet ökologische Modernisierung und soziale Absicherung.', type: 'opportunity' } } },
  },
  {
    id: 'reform-democracy', name: 'Demokratiefördergesetz', category: 'legislative', once: true,
    description: 'Verlässliche Förderung stärkt Beratungsstellen und demokratisches Engagement vor Ort.',
    requirement: { ministry: 'Justiz', policyCluster: 'staat_gesellschaft_recht' },
    preview: ['Mitglieder +6', 'Zustimmung +3', 'SPD-Umfrage +0,8'],
    execution: { kind: 'immediate', outcome: { effects: [
      { type: 'adjust_member_approval', delta: 6 }, { type: 'adjust_public_approval', delta: 3 },
      { type: 'adjust_poll', party: 'SPD', delta: 0.8 }, { type: 'adjust_coalition_stability', delta: -2 },
    ], event: { title: 'Demokratiefördergesetz beschlossen', description: 'Lokales Engagement erhält einen dauerhaft verlässlichen Rahmen.', type: 'opportunity' } } },
  },
];
