import type { Ministry } from '@/lib/types/enums';
import type { PoliticianProfile } from '@/lib/types/static-data';

// --- Constants ---

export const MINISTRY_POWER_RATINGS: Record<string, number> = {
    'Finanzen': 75,
    'Inneres': 75,
    'Auswärtiges': 75,
    'Kanzleramt': 75,
    'Verteidigung': 50,
    'Wirtschaft': 50,
    'Arbeit & Soziales': 50,
    'Umwelt': 50,
    'Verkehr': 50,
    'Gesundheit': 25,
    'Justiz': 25,
    'Digitales': 25,
    'Forschung': 25,
    'Bildung': 25,
    'Landwirtschaft': 25,
    'Entwicklung': 25,
    'Wohnen': 25
};

export const TOTAL_MINISTRY_POWER = 675; // Excluding Chancellery

export const ALL_MINISTRIES_DATA: { name: Ministry; power: number; desc: string }[] = [
    { name: 'Finanzen', power: 75, desc: 'Haushalt & Schuldenbremse' },
    { name: 'Inneres', power: 75, desc: 'Sicherheit & Migration' },
    { name: 'Auswärtiges', power: 75, desc: 'Internationale Beziehungen' },
    { name: 'Wirtschaft', power: 50, desc: 'Standort & Energie' },
    { name: 'Arbeit & Soziales', power: 50, desc: 'Rente & Arbeitsmarkt' },
    { name: 'Verteidigung', power: 50, desc: 'Bundeswehr & NATO' },
    { name: 'Umwelt', power: 50, desc: 'Klima & Naturschutz' },
    { name: 'Verkehr', power: 50, desc: 'Bahn & Infrastruktur' },
    { name: 'Justiz', power: 25, desc: 'Rechtsstaat & Verfassung' },
    { name: 'Gesundheit', power: 25, desc: 'Krankenhäuser & Pflege' },
    { name: 'Bildung', power: 25, desc: 'Schulen & Forschung' },
    { name: 'Landwirtschaft', power: 25, desc: 'Ernährung & Agrar' },
    { name: 'Wohnen', power: 25, desc: 'Bau & Mieten' },
    { name: 'Forschung', power: 25, desc: 'Innovation & Zukunft' },
    { name: 'Digitales', power: 25, desc: 'Digitalisierung' },
    { name: 'Entwicklung', power: 25, desc: 'Globale Verantwortung' }
];

// --- Negotiation Logic ---

/**
 * Variable 2: Negotiation Power
 * Formula: (Coalition Share * 0.4) + (Negotiator Strength * 0.35) + (Trust * 0.25)
 */
export function calculateNegotiationPower(
    coalitionShare: number, // e.g. 0.365
    negotiatorStrength: number, // 0-100 average
    trust: number // 0-100
): number {
    return (
        (coalitionShare * 0.4) +
        (negotiatorStrength / 100 * 0.35) +
        (trust / 100 * 0.25)
    ) * 100; // Return as percentage 0-100
}

/**
 * Power-Adjusted Ministry Allocation
 * Calculates the total power points the player is allowed to "spend" on ministries.
 */
export function calculateMinistryPowerBudget(
    coalitionShare: number, // e.g. 0.365
    negotiationPower: number, // e.g. 60.1
    totalPower: number = TOTAL_MINISTRY_POWER
): number {
    const negotiationPowerDecimal = negotiationPower / 100;

    // Base budget from coalition share
    const baseBudget = totalPower * coalitionShare;

    // Adjustment based on negotiation power
    const powerDelta = negotiationPowerDecimal - coalitionShare;
    const adjustment = powerDelta * totalPower * 0.25; // 25% of delta

    return Math.round(baseBudget + adjustment);
}

// --- Chemistry Logic ---

/**
 * Calculates chemistry between two politicians (-50 to +90)
 * Refactored: Now uses qualitative 'bio' and 'strengths' instead of 'wing'.
 */
export function calculateChemistry(p1: PoliticianProfile, p2: PoliticianProfile): number {
    let chemistry = 0;

    // Factor 1: Shared Strengths (Qualitative Alignment)
    const sharedStrengths = p1.strengths.filter(s => p2.strengths.includes(s));
    chemistry += sharedStrengths.length * 15; // Each shared strength adds 15

    // Factor 2: Personal Relationship
    const rel1 = p1.relationships[p2.id] || 0;
    const rel2 = p2.relationships[p1.id] || 0;
    const avgRel = (rel1 + rel2) / 2; // Bi-directional average if data exists
    chemistry += avgRel / 5; // Scale -100..100 -> -20..20

    // Factor 3: Deterministic Random (using ID hash for stability)
    // We want stable randomness so it doesn't jump every render
    const seed = (p1.id.length + p2.id.length);
    const random = (seed % 21) - 10; // -10 to +10
    chemistry += random;

    return chemistry;
}

/**
 * Calculates average chemistry for a whole cabinet (0-100)
 */
export function calculateCabinetChemistry(cabinet: PoliticianProfile[]): number {
    if (cabinet.length < 2) return 50;

    let totalChemistry = 0;
    let pairCount = 0;

    for (let i = 0; i < cabinet.length; i++) {
        for (let j = i + 1; j < cabinet.length; j++) {
            totalChemistry += calculateChemistry(cabinet[i], cabinet[j]);
            pairCount++;
        }
    }

    const avgChemistry = totalChemistry / pairCount;
    // Normalize -50..90 range to 0..100 roughly
    // Spec says: Math.max(0, Math.min(100, 50 + avgChemistry))
    return Math.max(0, Math.min(100, 50 + avgChemistry));
}
