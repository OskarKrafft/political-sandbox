import { Politician, PartyPoll, GameEvent, GameAction, GameState, PollDataPoint } from '@/types/game';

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
    title: 'Coalition Negotiations Begin',
    description: 'The Bundestag has convened. Coalition talks between CDU/CSU, SPD, and Greens are scheduled.',
    type: 'neutral',
    date: 'Feb 2025',
  },
  {
    id: '2',
    title: 'Economic Forecast Released',
    description: 'The Bundesbank projects 0.8% GDP growth. Pressure mounts for stimulus measures.',
    type: 'opportunity',
    date: 'Feb 2025',
  },
  {
    id: '3',
    title: 'AfD Rally in Dresden',
    description: 'Large far-right demonstration scheduled. Media attention diverted.',
    type: 'crisis',
    date: 'Feb 2025',
  },
];

export const mockActions: GameAction[] = [
  {
    id: '1',
    name: 'Propose Coalition Agreement',
    category: 'coalition',
    description: 'Draft initial terms for government formation with potential partners.',
    cost: { politicalCapital: 15 },
    effects: ['Opens negotiation phase', 'May gain or lose party support'],
  },
  {
    id: '2',
    name: 'Hold Press Conference',
    category: 'media',
    description: 'Address the public and set the narrative on current events.',
    cost: { mediaAttention: 20 },
    effects: ['Shapes public perception', 'Uses media attention'],
  },
  {
    id: '3',
    name: 'Whip Party Vote',
    category: 'legislative',
    description: 'Enforce party discipline on an upcoming parliamentary vote.',
    cost: { politicalCapital: 25 },
    effects: ['Ensures vote outcome', 'May reduce party unity'],
  },
  {
    id: '4',
    name: 'Negotiate Backchannel',
    category: 'coalition',
    description: 'Secret negotiations with opposition or coalition partners.',
    cost: { politicalCapital: 10 },
    effects: ['May unlock compromises', 'Risk of leak'],
  },
];

// Actions organized by deck type
export const mockDeckActions: Record<string, GameAction[]> = {
  government: [
    {
      id: 'gov-1',
      name: 'Submit Budget Proposal',
      category: 'legislative',
      description: 'Present your fiscal policy vision to the Bundestag.',
      cost: { politicalCapital: 30 },
      effects: ['Major policy initiative', 'Requires coalition support'],
    },
    {
      id: 'gov-2',
      name: 'Call for Parliamentary Inquiry',
      category: 'legislative',
      description: 'Investigate government misconduct or policy failures.',
      cost: { politicalCapital: 20 },
      effects: ['May damage opponent credibility', 'Consumes political focus'],
    },
  ],
  party: [
    {
      id: 'party-1',
      name: 'Party Conference Speech',
      category: 'coalition',
      description: 'Rally the base and define party direction for the coming year.',
      cost: { politicalCapital: 15 },
      effects: ['Boost party unity', 'Set policy priorities'],
    },
    {
      id: 'party-2',
      name: 'Coalition Negotiation',
      category: 'coalition',
      description: 'Meet with potential coalition partners to discuss terms.',
      cost: { politicalCapital: 25 },
      effects: ['Progress coalition talks', 'May require compromises'],
    },
  ],
  media: [
    {
      id: 'media-1',
      name: 'Television Interview',
      category: 'media',
      description: 'Prime-time appearance on ARD or ZDF to reach voters.',
      cost: { mediaAttention: 25 },
      effects: ['High visibility', 'Risk of gaffes'],
    },
    {
      id: 'media-2',
      name: 'Social Media Campaign',
      category: 'media',
      description: 'Launch a coordinated online messaging push.',
      cost: { mediaAttention: 15 },
      effects: ['Reach younger voters', 'Shape narrative'],
    },
  ],
  economy: [
    {
      id: 'econ-1',
      name: 'Economic Summit',
      category: 'resource',
      description: 'Convene business leaders and unions to discuss policy.',
      cost: { politicalCapital: 20 },
      effects: ['Build consensus', 'Generate policy ideas'],
    },
    {
      id: 'econ-2',
      name: 'Trade Delegation',
      category: 'resource',
      description: 'Lead a trade mission to strengthen economic ties.',
      cost: { politicalCapital: 15, mediaAttention: 10 },
      effects: ['Boost economic standing', 'International visibility'],
    },
  ],
};

export const initialGameState: GameState = {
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
