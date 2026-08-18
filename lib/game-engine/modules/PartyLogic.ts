import type { Party, Ministry } from '@/lib/types/enums';
import type { PartyIdentity } from '@/lib/types/static-data';
import type { PartyDynamicState } from '@/lib/types/game-state';
import { PARTY_IDENTITIES } from '@/lib/game-data/parties';

export class PartyLogic {

    /**
     * initializes a clean state for a new interaction.
     */
    static getInitialState(partyId: Party): PartyDynamicState {
        return {
            partyId,
            relationshipScore: 50, // Neutral start
            aggressionModifier: 0,
            patience: 50, // Moderate starting patience
            negotiationHistory: []
        };
    }

    /**
     * Calculates the "Effective Aggression" for the current turn.
     * Logic: Base Aggression (Derived from Text) + Logic Modifiers.
     */
    static getEffectiveAggression(persona: PartyIdentity, state: PartyDynamicState): number {
        // 1. Derive Base Aggression from Qualitative Data (Simple Sentiment Mapping for MVP)
        // Hardcoded mapping based on Party ID for now to keep it deterministic without LLM
        let baseAggression = 50;

        // Simple heuristics based on "Red Lines" count and Philosophy keywords
        if (persona.redLines.length > 3) baseAggression += 10;
        if (persona.corePhilosophy.includes('survival')) baseAggression += 20;
        if (persona.rhetoricGuidelines.includes('Aggressive') || persona.rhetoricGuidelines.includes('Combative')) baseAggression += 20;

        // Specific overrides for known parties (mocking the AI understanding)
        if (persona.id === 'AFD' || persona.id === 'BSW') baseAggression = 80;
        if (persona.id === 'SPD' || persona.id === 'CDU') baseAggression = 40; // Governing parties are usually more stable
        if (persona.id === 'FDP') baseAggression = 70; // Struggle for survival

        let aggression = baseAggression;

        // 2. Modifiers
        // If Trust is low, Aggression goes up
        if (state.relationshipScore < 30) aggression += 15;
        if (state.relationshipScore > 70) aggression -= 10;

        // If Patience is low, Aggression spikes (Ultimatum time)
        if (state.patience < 20) aggression += 25;

        // Clamp 0-100
        return Math.max(0, Math.min(100, aggression));
    }

    /**
     * Evaluates a player's offer.
     * Returns a score (0-100) on how acceptable it is.
     */
    static evaluateOffer(
        offeredMinistries: Ministry[],
        persona: PartyIdentity
    ): number {
        let score = 50; // Base satisfaction

        // 1. Ministry Satisfaction
        const desired = persona.preferredMinistries;
        const obtained = offeredMinistries.filter(m => desired.includes(m));

        // Bonus for getting what they want
        score += (obtained.length / desired.length) * 40;

        // Penalty for getting very few ministries (if they are a major partner)
        if (offeredMinistries.length < 2) score -= 20;

        // 2. Persona Specifics (Derived from Red Lines / Philosophy)
        // Higher ministry count is generally better for any party
        if (offeredMinistries.length >= 4) {
            // Good offer
            score += 10;
        }

        return Math.max(0, Math.min(100, score));
    }

    /**
     * Generates a reaction based on the evaluation.
     */
    static determineReaction(
        offerScore: number,
        effectiveAggression: number,
        relationshipScore: number
    ): 'accept' | 'counter' | 'walk_away' {

        // If the offer is amazing, accept.
        if (offerScore > 85) return 'accept';

        // High aggression parties walk away easier
        const walkAwayThreshold = 20 + (effectiveAggression * 0.3); // E.g. Agg 90 -> Threshold 47

        // Relationship buffers the walk away
        const relationshipBuffer = (relationshipScore - 50) * 0.2; // E.g. Rel 80 -> +6 buffer

        if (offerScore < (walkAwayThreshold - relationshipBuffer)) {
            return 'walk_away';
        }

        return 'counter';
    }
}
