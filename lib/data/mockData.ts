import { Politician, PartyPoll, GameEvent, GameAction, DashboardGameState, PollDataPoint } from '@/types/game';

export const mockPoliticians: Politician[] = [
  {
    id: '1',
    name: 'Anna Schreiber',
    role: 'Vice Chancellor',
    party: 'spd',
    stats: {
      technocrat: 85,
      orator: 72,
      dealmaker: 90,
      attackDog: 45,
    },
    chemistry: 88,
    trust: 76,
  },
  {
    id: '2',
    name: 'Klaus Hartmann',
    role: 'Finance Minister',
    party: 'spd',
    stats: {
      technocrat: 92,
      orator: 55,
      dealmaker: 78,
      attackDog: 30,
    },
    chemistry: 72,
    trust: 81,
  },
  {
    id: '3',
    name: 'Maria Grünwald',
    role: 'Environment Minister',
    party: 'greens',
    stats: {
      technocrat: 78,
      orator: 88,
      dealmaker: 65,
      attackDog: 52,
    },
    chemistry: 85,
    trust: 69,
  },
  {
    id: '4',
    name: 'Thomas Weber',
    role: 'Labor Minister',
    party: 'spd',
    stats: {
      technocrat: 70,
      orator: 82,
      dealmaker: 75,
      attackDog: 68,
    },
    chemistry: 79,
    trust: 74,
  },
];

export const mockPolls: PartyPoll[] = [
  { party: 'cdu', percentage: 26.4, change: 0.3 },
  { party: 'afd', percentage: 24.6, change: -0.9 },
  { party: 'spd', percentage: 13.9, change: -1.5 },
  { party: 'greens', percentage: 11.7, change: 0.4 },
  { party: 'linke', percentage: 10.4, change: 0.6 },
  { party: 'bsw', percentage: 3.7, change: -0.2 },
  { party: 'fdp', percentage: 3.5, change: -0.1 },
];

// Historical polling data for trend chart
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
    title: {
      en: 'Coalition Negotiations Begin',
      de: 'Koalitionsverhandlungen beginnen'
    },
    description: {
      en: 'The Bundestag has convened. Coalition talks between CDU/CSU, SPD, and Greens are scheduled.',
      de: 'Der Bundestag ist zusammengetreten. Koalitionsgespräche zwischen Union, SPD und Grünen sind angesetzt.'
    },
    type: 'neutral',
    date: 'Feb 2025',
  },
  {
    id: '2',
    title: {
      en: 'Economic Forecast Released',
      de: 'Wirtschaftsprognose veröffentlicht'
    },
    description: {
      en: 'The Bundesbank projects 0.8% GDP growth. Pressure mounts for stimulus measures.',
      de: 'Die Bundesbank prognostiziert 0,8% BIP-Wachstum. Ruf nach Konjunkturpaket wird laut.'
    },
    type: 'opportunity',
    date: 'Feb 2025',
  },
  {
    id: '3',
    title: {
      en: 'AfD Rally in Dresden',
      de: 'AfD-Großkundgebung in Dresden'
    },
    description: {
      en: 'Large far-right demonstration scheduled. Media attention diverted.',
      de: 'Große rechtspopulistische Demo angekündigt. Medienaufmerksamkeit verschiebt sich.'
    },
    type: 'crisis',
    date: 'Feb 2025',
  },
];

export const mockActions: GameAction[] = [
  {
    id: '1',
    name: {
      en: 'Propose Coalition Agreement',
      de: 'Koalitionsvertrag vorschlagen'
    },
    category: 'coalition',
    description: {
      en: 'Draft initial terms for government formation with potential partners.',
      de: 'Entwurf erster Bedingungen für eine Regierungsbildung mit potenziellen Partnern.'
    },
    cost: { politicalCapital: 15 },
    effects: ['Opens negotiation phase', 'May gain or lose party support'],
  },
  {
    id: '2',
    name: {
      en: 'Hold Press Conference',
      de: 'Pressekonferenz abhalten'
    },
    category: 'media',
    description: {
      en: 'Address the public and set the narrative on current events.',
      de: 'An die Öffentlichkeit treten und die Erzählung zu aktuellen Ereignissen setzen.'
    },
    cost: { mediaAttention: 20 },
    effects: ['Shapes public perception', 'Uses media attention'],
  },
  {
    id: '3',
    name: {
      en: 'Whip Party Vote',
      de: 'Fraktionsdisziplin einfordern'
    },
    category: 'legislative',
    description: {
      en: 'Enforce party discipline on an upcoming parliamentary vote.',
      de: 'Parteidisziplin bei einer anstehenden Parlamentsabstimmung durchsetzen.'
    },
    cost: { politicalCapital: 25 },
    effects: ['Ensures vote outcome', 'May reduce party unity'],
  },
  {
    id: '4',
    name: {
      en: 'Negotiate Backchannel',
      de: 'Geheimverhandlungen führen'
    },
    category: 'coalition',
    description: {
      en: 'Secret negotiations with opposition or coalition partners.',
      de: 'Geheime Verhandlungen mit der Opposition oder Koalitionspartnern.'
    },
    cost: { politicalCapital: 10 },
    effects: ['May unlock compromises', 'Risk of leak'],
  },
];

// Actions organized by deck type
export const mockDeckActions: Record<string, GameAction[]> = {
  government: [
    {
      id: 'gov-1',
      name: {
        en: 'Submit Budget Proposal',
        de: 'Haushaltsplan einbringen'
      },
      category: 'legislative',
      description: {
        en: 'Present your fiscal policy vision to the Bundestag.',
        de: 'Präsentation Ihrer finanzpolitischen Vision im Bundestag.'
      },
      cost: { politicalCapital: 30 },
      effects: ['Major policy initiative', 'Requires coalition support'],
    },
    {
      id: 'gov-2',
      name: {
        en: 'Call for Parliamentary Inquiry',
        de: 'Untersuchungsausschuss fordern'
      },
      category: 'legislative',
      description: {
        en: 'Investigate government misconduct or policy failures.',
        de: 'Untersuchung von Fehlverhalten der Regierung oder politischem Versagen.'
      },
      cost: { politicalCapital: 20 },
      effects: ['May damage opponent credibility', 'Consumes political focus'],
    },
  ],
  party: [
    {
      id: 'party-1',
      name: {
        en: 'Party Conference Speech',
        de: 'Rede auf dem Parteitag'
      },
      category: 'coalition',
      description: {
        en: 'Rally the base and define party direction for the coming year.',
        de: 'Basis mobilisieren und Parteirichtung für das kommende Jahr festlegen.'
      },
      cost: { politicalCapital: 15 },
      effects: ['Boost party unity', 'Set policy priorities'],
    },
    {
      id: 'party-2',
      name: {
        en: 'Coalition Negotiation',
        de: 'Koalitionsverhandlungen'
      },
      category: 'coalition',
      description: {
        en: 'Meet with potential coalition partners to discuss terms.',
        de: 'Treffen mit potenziellen Koalitionspartnern, um Bedingungen zu besprechen.'
      },
      cost: { politicalCapital: 25 },
      effects: ['Progress coalition talks', 'May require compromises'],
    },
  ],
  media: [
    {
      id: 'media-1',
      name: {
        en: 'Television Interview',
        de: 'Fernsehinterview geben'
      },
      category: 'media',
      description: {
        en: 'Prime-time appearance on ARD or ZDF to reach voters.',
        de: 'Auftritt zur besten Sendezeit in ARD oder ZDF.'
      },
      cost: { mediaAttention: 25 },
      effects: ['High visibility', 'Risk of gaffes'],
    },
    {
      id: 'media-2',
      name: {
        en: 'Social Media Campaign',
        de: 'Social Media Kampagne'
      },
      category: 'media',
      description: {
        en: 'Launch a coordinated online messaging push.',
        de: 'Start einer koordinierten Online-Botschaftsoffensive.'
      },
      cost: { mediaAttention: 15 },
      effects: ['Reach younger voters', 'Shape narrative'],
    },
    {
      id: 'press_conference',
      name: {
        en: 'Press Conference',
        de: 'Pressekonferenz'
      },
      category: 'media',
      description: {
        en: 'Address the public regarding current events.',
        de: 'Stellungnahme zu aktuellen Ereignissen.'
      },
      cost: { mediaAttention: 10 },
      effects: ['Trigger Media Simulation', 'Shape narrative'],
    },
  ],
  economy: [
    {
      id: 'econ-1',
      name: {
        en: 'Economic Summit',
        de: 'Wirtschaftsgipfel'
      },
      category: 'resource',
      description: {
        en: 'Convene business leaders and unions to discuss policy.',
        de: 'Treffen mit Wirtschaftsführern und Gewerkschaften.'
      },
      cost: { politicalCapital: 20 },
      effects: ['Build consensus', 'Generate policy ideas'],
    },
    {
      id: 'econ-2',
      name: {
        en: 'Trade Delegation',
        de: 'Handelsdelegation leiten'
      },
      category: 'resource',
      description: {
        en: 'Lead a trade mission to strengthen economic ties.',
        de: 'Leitung einer Handelsmission zur Stärkung der wirtschaftlichen Beziehungen.'
      },
      cost: { politicalCapital: 15, mediaAttention: 10 },
      effects: ['Boost economic standing', 'International visibility'],
    },
  ],
};

export const initialGameState: DashboardGameState = {
  currentRound: 1,
  maxRounds: 55,
  date: 'February 2025',
  phase: 'coalition',
  resources: {
    politicalCapital: 100,
    publicTrust: 65,
    mediaAttention: 80,
    partyUnity: 75,
  },
  polls: mockPolls,
  pollHistory: mockPollHistory,
  cabinet: mockPoliticians,
  events: mockEvents,
};
