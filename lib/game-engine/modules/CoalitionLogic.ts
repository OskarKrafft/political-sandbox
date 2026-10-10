import type { PoliticianProfile } from '@/lib/types/static-data';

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
