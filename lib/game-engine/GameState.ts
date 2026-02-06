
import { Politician, PollDataPoint, GameEvent, GameAction, ElectionResult, Coalition } from '@/types/game';
import { NegotiationState, CoalitionAgreement, CampaignPromise } from '@/lib/game-engine/modules/CoalitionTypes';
import { mockEvents, mockPollHistory, mockPoliticians } from '@/lib/data/mockData';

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
        campaignPromises: CampaignPromise[]; // [NEW] V2
        relationships: Record<string, number>; // [NEW] V2 Party trust
        partyStates: Record<string, import('./modules/CoalitionTypes').PartyState>; // [NEW] Agentic Negotiation State
    };
    simulation: {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        worldState: Record<string, any>;
    };
    election: ElectionResult;
    coalition: Coalition | null;
    negotiation: NegotiationState | null; // [NEW] V2
    agreement: CoalitionAgreement | null; // [NEW] V2

    pollHistory: PollDataPoint[];
    cabinet: Politician[];
    events: GameEvent[];
    hand: GameAction[];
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
            },
            campaignPromises: [], // Initialized later
            relationships: {
                'CDU': 65 // Base trust from spec
            },
            partyStates: {} // Initialized empty, populated by GameLoop logic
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
        negotiation: null,
        agreement: null,

        pollHistory: mockPollHistory,
        cabinet: mockPoliticians,
        events: mockEvents,
        hand: []
    };
}
