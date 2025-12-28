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
        partners: string[],
        locale: string = 'en'
    ): Promise<NegotiationResult> {
        // Simulate network delay for "AI thinking"
        await new Promise(resolve => setTimeout(resolve, 2000));

        if (partners.includes('SPD') && partners.includes('CDU')) {
            if (locale === 'de') {
                return {
                    summary: "Nach zähen Verhandlungen haben sich CDU/CSU und SPD auf eine 'Große Koalition der Notwendigkeit' geeinigt. Der Fokus liegt auf wirtschaftlicher Stabilisierung und innerer Sicherheit, bei gleichzeitiger Wahrung des sozialen Zusammenhalts.",
                    priorities: [
                        "Wirtschaftswende & Schuldenbremse (Prio CDU)",
                        "Sicherung der Renten (Prio SPD)",
                        "Stärkung der Bundeswehr (Gemeinsam)",
                        "Migrationsbegrenzung (Prio CDU)",
                        "Klimageld & Investitionen (Teilerfolg SPD)"
                    ],
                    ministryDistribution: {
                        'Kanzleramt': 'CDU', 'Finanzen': 'SPD', 'Inneres': 'CDU', 'Auswärtiges': 'CDU',
                        'Wirtschaft & Energie': 'CDU', 'Verteidigung': 'SPD', 'Justiz': 'SPD', 'Arbeit & Soziales': 'SPD',
                        'Gesundheit': 'CDU', 'Verkehr': 'CDU', 'Umwelt & Klimaschutz': 'SPD', 'Landwirtschaft': 'CDU',
                        'Bildung & Familie': 'CDU', 'Entwicklung': 'SPD', 'Wohnen & Bau': 'SPD',
                        'Forschung & Raumfahrt': 'CDU', 'Digitales': 'CDU'
                    },
                    stabilityScore: 65
                };
            } else {
                return {
                    summary: "After tense negotiations, the CDU/CSU and SPD have agreed to a 'Grand Coalition of Necessity'. The focus is on economic stabilization and internal security, while maintaining social cohesion.",
                    priorities: [
                        "Economic Turnaround & Debt Brake (CDU priority)",
                        "Securing Pensions (SPD priority)",
                        "Strengthening the Bundeswehr (Shared)",
                        "Migration Control (CDU priority)",
                        "Climate Money & Investment (SPD partial win)"
                    ],
                    ministryDistribution: {
                        'Kanzleramt': 'CDU', 'Finanzen': 'SPD', 'Inneres': 'CDU', 'Auswärtiges': 'CDU',
                        'Wirtschaft & Energie': 'CDU', 'Verteidigung': 'SPD', 'Justiz': 'SPD', 'Arbeit & Soziales': 'SPD',
                        'Gesundheit': 'CDU', 'Verkehr': 'CDU', 'Umwelt & Klimaschutz': 'SPD', 'Landwirtschaft': 'CDU',
                        'Bildung & Familie': 'CDU', 'Entwicklung': 'SPD', 'Wohnen & Bau': 'SPD',
                        'Forschung & Raumfahrt': 'CDU', 'Digitales': 'CDU'
                    },
                    stabilityScore: 65
                };
            }
        }

        throw new Error(locale === 'de' ? "Ungültige Koalition." : "Unsupported coalition.");
    }
}
