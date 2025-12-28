import { ElectionResult, Ministry } from '../game-engine/GameState';

export interface NegotiationResult {
    summary: string;
    priorities: string[];
    ministryDistribution: Partial<Record<Ministry, string>>;
    stabilityScore: number;
}

export class CoalitionNegotiator {
    /**
     * Simulates the negotiation process.
     * In a full version, this would call the AI Agent.
     * For MVP, it returns the pre-determined 2025 "Grand Coalition of Necessity" agreement.
     */
    static async generateAgreement(
        election: ElectionResult,
        partners: string[]
    ): Promise<NegotiationResult> {
        // Simulate network delay for "AI thinking"
        await new Promise(resolve => setTimeout(resolve, 2000));

        if (partners.includes('SPD') && partners.includes('CDU')) {
            return {
                summary: "After tense negotiations, the CDU/CSU and SPD have agreed to a 'Grand Coalition of Necessity'. The focus is on economic stabilization and internal security, while maintaining social cohesion.",
                priorities: [
                    "Wirtschaftswende & Schuldenbremse (CDU priority)",
                    "Sicherung der Renten (SPD priority)",
                    "Stärkung der Bundeswehr (Shared)",
                    "Migrationsbegrenzung (CDU priority)",
                    "Klimageld & Investitionen (SPD partial win)"
                ],
                ministryDistribution: {
                    'Kanzleramt': 'CDU',
                    'Finanzen': 'SPD',
                    'Inneres': 'CDU',
                    'Auswärtiges': 'CDU',
                    'Wirtschaft & Energie': 'CDU',
                    'Verteidigung': 'SPD',
                    'Justiz': 'SPD',
                    'Arbeit & Soziales': 'SPD',
                    'Gesundheit': 'CDU',
                    'Verkehr': 'CDU',
                    'Umwelt & Klimaschutz': 'SPD',
                    'Landwirtschaft': 'CDU',
                    'Bildung & Familie': 'CDU',
                    'Entwicklung': 'SPD',
                    'Wohnen & Bau': 'SPD',
                    'Forschung & Raumfahrt': 'CDU',
                    'Digitales': 'CDU'
                },
                stabilityScore: 65 // Medium stability due to ideological differences
            };
        }

        throw new Error("Unsupported coalition for MVP.");
    }
}
