import type { Ministry } from '@/lib/types/enums';
import type { ElectionResult } from '@/lib/types/static-data';

export interface CoalitionOption {
    id: string;
    partners: string[];
    seats: number;
    percentage: number;
    isMajority: boolean;
    isViable: boolean; // MVP constraint: Only GroKo is viable
    reason?: string; // e.g. "Politically impossible"
}

export class CoalitionModule {
    /**
     * Calculates possible coalition options based on election results.
     * Enforces MVP constraints (only GroKo viable).
     */
    static calculateOptions(election: ElectionResult): CoalitionOption[] {
        const { results, totalSeats, majorityThreshold } = election;

        // Helper to get seat count for a set of parties
        const getSeats = (partners: string[]) =>
            partners.reduce((sum, party) => sum + (results[party]?.seats || 0), 0);

        const options: CoalitionOption[] = [];

        // 1. Grand Coalition (CDU + SPD) - The MVP Target
        // Seats: 208 + 120 = 328 (> 316)
        const grokoParties = ['CDU', 'SPD'];
        const grokoSeats = getSeats(grokoParties);
        options.push({
            id: 'groko',
            partners: grokoParties,
            seats: grokoSeats,
            percentage: (grokoSeats / totalSeats) * 100,
            isMajority: grokoSeats >= majorityThreshold,
            isViable: true, // Key MVP constraint
            reason: "Grand Coalition of Necessity"
        });

        // 2. Union + AfD (Majority but invalid)
        // Seats: 208 + 152 = 360 (> 316)
        const afdParties = ['CDU', 'AFD'];
        const afdSeats = getSeats(afdParties);
        options.push({
            id: 'cdu_afd',
            partners: afdParties,
            seats: afdSeats,
            percentage: (afdSeats / totalSeats) * 100,
            isMajority: afdSeats >= majorityThreshold,
            isViable: false,
            reason: "Brandmauer (Firewall) active"
        });

        // 3. Union + Greens (Black-Green)
        // Seats: 208 + 85 = 293 (< 316) - Minority Government
        const blackGreenParties = ['CDU', 'GRUNE'];
        const blackGreenSeats = getSeats(blackGreenParties);
        options.push({
            id: 'black_green',
            partners: blackGreenParties,
            seats: blackGreenSeats,
            percentage: (blackGreenSeats / totalSeats) * 100,
            isMajority: blackGreenSeats >= majorityThreshold,
            isViable: false,
            reason: "Insufficient seats"
        });

        return options;
    }

    /**
     * Assigns ministries for the Grand Coalition MVP scenario.
     * Hardcoded distribution based on 2025 Report.
     */
    static assignMinistries(): Partial<Record<Ministry, string>> {
        return {
            'Kanzleramt': 'CDU',
            'Finanzen': 'SPD', // Junior partner pivotal role
            'Inneres': 'CDU',
            'Auswärtiges': 'CDU',
            'Wirtschaft': 'CDU',
            'Verteidigung': 'SPD',
            'Justiz': 'SPD',
            'Arbeit & Soziales': 'SPD',
            'Gesundheit': 'CDU',
            'Verkehr': 'CDU',
            'Umwelt': 'SPD',
            'Landwirtschaft': 'CDU',
            'Bildung': 'CDU',
            'Entwicklung': 'SPD',
            'Wohnen': 'SPD',
            'Forschung': 'CDU',
            'Digitales': 'CDU'
        };
    }
}
