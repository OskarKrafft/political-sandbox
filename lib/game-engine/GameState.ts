
import { Politician, PollDataPoint, GameEvent, GameAction } from '@/types/game';
import { mockEvents, mockPollHistory, mockPoliticians } from '@/lib/data/mockData';

export type Ministry =
    | 'Kanzleramt' | 'Finanzen' | 'Inneres' | 'Auswärtiges' | 'Wirtschaft & Energie'
    | 'Verteidigung' | 'Justiz' | 'Arbeit & Soziales' | 'Gesundheit' | 'Verkehr'
    | 'Umwelt & Klimaschutz' | 'Landwirtschaft' | 'Bildung & Familie' | 'Entwicklung'
    | 'Wohnen & Bau' | 'Forschung & Raumfahrt' | 'Digitales';

export interface ElectionResult {
    totalSeats: number;
    majorityThreshold: number;
    results: Record<string, {
        seats: number;
        percentage: number;
    }>;
}

export interface Coalition {
    isActive: boolean;
    partners: string[];
    leadingParty: string; // e.g. 'CDU'
    playerRole: 'chancellor' | 'vice-chancellor';
    ministries: Partial<Record<Ministry, string>>; // Ministry -> Party Name
    agreement: {
        priorities: string[];
        stability: number; // 0-100
    };
}

export interface GameState {
    gameStarted: boolean; // Track if game has been initiated from landing page
    round: {
        number: number;  // 1-55
        month: number;   // 1-12
        year: number;    // 2025-2029
    };
    resources: {
        actions: number;          // Remaining actions this round
        budget: number;           // In billions
        politicalCapital: number; // 0-100
        publicApproval: number;   // 0-100 (aggregated)
        mediaAttention: number; // 0-100 [NEW]
        partyUnity: number;    // 0-100 [NEW]
    };
    politics: {
        parties: Record<string, {
            name: string;
            color: string;
            seats: number; // Percent or count
            alignment: number; // Left-Right spectrum 0-100
        }>;
    };
    simulation: {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        worldState: Record<string, any>;
    };
    election: ElectionResult;
    coalition: Coalition | null;
    pollHistory: PollDataPoint[]; // [NEW]
    cabinet: Politician[];        // [NEW]
    events: GameEvent[];          // [NEW]
    hand: GameAction[];           // [NEW]
}

export function createInitialState(): GameState {
    return {
        gameStarted: false,
        round: {
            number: 1,
            month: 2, // Starts Feb 2025
            year: 2025
        },
        resources: {
            actions: 3,
            budget: 50,
            politicalCapital: 50,
            publicApproval: 40,
            mediaAttention: 50,
            partyUnity: 100
        },
        politics: {
            parties: {
                'SPD': { name: 'SPD', color: '#E3000F', seats: 120, alignment: 40 },
                'CDU': { name: 'CDU/CSU', color: '#151518', seats: 208, alignment: 60 },
                'GRUNE': { name: 'Bündnis 90/Die Grünen', color: '#46962b', seats: 85, alignment: 30 },
                'AFD': { name: 'AfD', color: '#009EE0', seats: 152, alignment: 90 },
                'LINKE': { name: 'Die Linke', color: '#BE3075', seats: 64, alignment: 10 },
                'SSW': { name: 'SSW', color: '#002F5D', seats: 1, alignment: 45 },
                'FDP': { name: 'FDP', color: '#FFED00', seats: 0, alignment: 50 },
                'BSW': { name: 'BSW', color: '#FF8000', seats: 0, alignment: 20 }
            }
        },
        simulation: {
            worldState: {}
        },
        election: {
            totalSeats: 630,
            majorityThreshold: 316,
            results: {
                'CDU': { seats: 208, percentage: 33.0 },
                'AFD': { seats: 152, percentage: 24.1 },
                'SPD': { seats: 120, percentage: 19.0 },
                'GRUNE': { seats: 85, percentage: 13.5 },
                'LINKE': { seats: 64, percentage: 10.2 },
                'SSW': { seats: 1, percentage: 0.2 },
                'FDP': { seats: 0, percentage: 3.5 },
                'BSW': { seats: 0, percentage: 3.7 }
            }
        },
        coalition: null,
        pollHistory: mockPollHistory,
        cabinet: mockPoliticians,
        events: mockEvents,
        hand: []
    };
}
