
export interface GameState {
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
        worldState: Record<string, any>;
    };
}

export function createInitialState(): GameState {
    return {
        round: {
            number: 1,
            month: 2, // Starts Feb 2025
            year: 2025
        },
        resources: {
            actions: 3,
            budget: 50,
            politicalCapital: 50,
            publicApproval: 40
        },
        politics: {
            parties: {
                'SPD': { name: 'SPD', color: '#E3000F', seats: 20, alignment: 40 },
                'CDU': { name: 'CDU/CSU', color: '#151518', seats: 30, alignment: 60 },
                'GRUNE': { name: 'Bündnis 90/Die Grünen', color: '#46962b', seats: 15, alignment: 30 },
                'FDP': { name: 'FDP', color: '#FFED00', seats: 5, alignment: 50 },
                'AFD': { name: 'AfD', color: '#009EE0', seats: 20, alignment: 90 },
                'LINKE': { name: 'Die Linke', color: '#BE3075', seats: 5, alignment: 10 },
                'BSW': { name: 'BSW', color: '#FF8000', seats: 5, alignment: 20 }
            }
        },
        simulation: {
            worldState: {}
        }
    };
}
