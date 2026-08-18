/**
 * LEGACY MOCK DATA — For GameDashboard while it transitions to engine GameState.
 * Will be deleted when GameDashboard reads from the Zustand store directly.
 */

import type { ActionCard, GameEvent } from '@/lib/types/game-state';

// Legacy poll type (used by chart components only)
export interface PartyPoll {
  party: string;
  percentage: number;
  change: number;
}

export interface PollDataPoint {
  date: string;
  month: string;
  cdu: number;
  afd: number;
  spd: number;
  greens: number;
  linke: number;
  bsw: number;
  fdp: number;
}

export const mockPolls: PartyPoll[] = [
  { party: 'CDU', percentage: 26.4, change: 0.3 },
  { party: 'AFD', percentage: 24.6, change: -0.9 },
  { party: 'SPD', percentage: 13.9, change: -1.5 },
  { party: 'GRUNE', percentage: 11.7, change: 0.4 },
  { party: 'LINKE', percentage: 10.4, change: 0.6 },
  { party: 'BSW', percentage: 3.7, change: -0.2 },
  { party: 'FDP', percentage: 3.5, change: -0.1 },
];

export const mockPollHistory: PollDataPoint[] = [
  { date: '2024-09', month: 'Sep.', cdu: 31, afd: 18, spd: 14, greens: 12, linke: 4, bsw: 8, fdp: 5 },
  { date: '2024-10', month: 'Okt.', cdu: 30, afd: 19, spd: 14, greens: 11, linke: 4, bsw: 9, fdp: 5 },
  { date: '2024-11', month: 'Nov.', cdu: 31, afd: 20, spd: 15, greens: 11, linke: 3, bsw: 8, fdp: 5 },
  { date: '2024-12', month: 'Dez.', cdu: 30, afd: 21, spd: 16, greens: 11, linke: 4, bsw: 7, fdp: 4 },
  { date: '2025-01', month: 'Jan. 25', cdu: 29, afd: 22, spd: 15, greens: 12, linke: 5, bsw: 6, fdp: 4 },
  { date: '2025-02', month: 'Feb.', cdu: 28, afd: 20, spd: 14, greens: 13, linke: 8, bsw: 5, fdp: 4 },
  { date: '2025-03', month: 'März', cdu: 27, afd: 23, spd: 14, greens: 12, linke: 9, bsw: 4, fdp: 4 },
  { date: '2025-04', month: 'April', cdu: 27, afd: 24, spd: 14, greens: 12, linke: 10, bsw: 4, fdp: 4 },
  { date: '2025-05', month: 'Mai', cdu: 27, afd: 24, spd: 14, greens: 12, linke: 10, bsw: 4, fdp: 4 },
  { date: '2025-06', month: 'Juni', cdu: 26, afd: 25, spd: 14, greens: 12, linke: 10, bsw: 4, fdp: 4 },
  { date: '2025-07', month: 'Juli', cdu: 26, afd: 25, spd: 14, greens: 12, linke: 11, bsw: 4, fdp: 4 },
  { date: '2025-08', month: 'Aug.', cdu: 26.4, afd: 24.6, spd: 13.9, greens: 11.7, linke: 10.4, bsw: 3.7, fdp: 3.5 },
];

export const mockEvents: GameEvent[] = [
  {
    id: '1',
    round: 1,
    title: 'Koalitionsverhandlungen beginnen',
    description: 'Der Bundestag ist zusammengetreten. Koalitionsgespräche zwischen Union und SPD sind angesetzt.',
    type: 'neutral',
  },
  {
    id: '2',
    round: 1,
    title: 'Wirtschaftsprognose veröffentlicht',
    description: 'Die Bundesbank prognostiziert 0,8% BIP-Wachstum. Ruf nach Konjunkturpaket wird laut.',
    type: 'opportunity',
  },
  {
    id: '3',
    round: 1,
    title: 'AfD-Großkundgebung in Dresden',
    description: 'Große rechtspopulistische Demo angekündigt. Medienaufmerksamkeit verschiebt sich.',
    type: 'crisis',
  },
];

export const mockActions: ActionCard[] = [
  {
    id: '1',
    name: 'Koalitionsvertrag vorschlagen',
    category: 'coalition',
    description: 'Entwurf erster Bedingungen für eine Regierungsbildung mit potenziellen Partnern.',
    effects: ['Opens negotiation phase', 'May gain or lose party support'],
  },
  {
    id: '2',
    name: 'Pressekonferenz abhalten',
    category: 'media',
    description: 'An die Öffentlichkeit treten und die Erzählung zu aktuellen Ereignissen setzen.',
    effects: ['Shapes public perception', 'Uses media attention'],
  },
  {
    id: '3',
    name: 'Fraktionsdisziplin einfordern',
    category: 'legislative',
    description: 'Parteidisziplin bei einer anstehenden Parlamentsabstimmung durchsetzen.',
    effects: ['Ensures vote outcome', 'May reduce party unity'],
  },
  {
    id: '4',
    name: 'Geheimverhandlungen führen',
    category: 'coalition',
    description: 'Geheime Verhandlungen mit der Opposition oder Koalitionspartnern.',
    effects: ['May unlock compromises', 'Risk of leak'],
  },
];

export const mockDeckActions: Record<string, ActionCard[]> = {
  government: [
    {
      id: 'gov-1',
      name: 'Haushaltsplan einbringen',
      category: 'legislative',
      description: 'Präsentation Ihrer finanzpolitischen Vision im Bundestag.',
      effects: ['Major policy initiative', 'Requires coalition support'],
    },
    {
      id: 'gov-2',
      name: 'Untersuchungsausschuss fordern',
      category: 'legislative',
      description: 'Untersuchung von Fehlverhalten der Regierung oder politischem Versagen.',
      effects: ['May damage opponent credibility', 'Consumes political focus'],
    },
  ],
  party: [
    {
      id: 'party-1',
      name: 'Rede auf dem Parteitag',
      category: 'coalition',
      description: 'Basis mobilisieren und Parteirichtung für das kommende Jahr festlegen.',
      effects: ['Boost party unity', 'Set policy priorities'],
    },
    {
      id: 'party-2',
      name: 'Koalitionsverhandlungen',
      category: 'coalition',
      description: 'Treffen mit potenziellen Koalitionspartnern, um Bedingungen zu besprechen.',
      effects: ['Progress coalition talks', 'May require compromises'],
    },
  ],
  media: [
    {
      id: 'media-1',
      name: 'Fernsehinterview geben',
      category: 'media',
      description: 'Auftritt zur besten Sendezeit in ARD oder ZDF.',
      effects: ['High visibility', 'Risk of gaffes'],
    },
    {
      id: 'media-2',
      name: 'Social Media Kampagne',
      category: 'media',
      description: 'Start einer koordinierten Online-Botschaftsoffensive.',
      effects: ['Reach younger voters', 'Shape narrative'],
    },
    {
      id: 'press_conference',
      name: 'Pressekonferenz',
      category: 'media',
      description: 'Stellungnahme zu aktuellen Ereignissen.',
      effects: ['Trigger Media Simulation', 'Shape narrative'],
    },
  ],
  economy: [
    {
      id: 'econ-1',
      name: 'Wirtschaftsgipfel',
      category: 'economic',
      description: 'Treffen mit Wirtschaftsführern und Gewerkschaften.',
      effects: ['Build consensus', 'Generate policy ideas'],
    },
    {
      id: 'econ-2',
      name: 'Handelsdelegation leiten',
      category: 'economic',
      description: 'Leitung einer Handelsmission zur Stärkung der wirtschaftlichen Beziehungen.',
      effects: ['Boost economic standing', 'International visibility'],
    },
  ],
};
