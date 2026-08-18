import type { Party, Ministry, PolicyCluster } from '@/lib/types/enums';
import type { PartyDynamicState } from '@/lib/types/game-state';
import type { NegotiationPrepData } from '@/lib/types/negotiation';
import { PARTY_IDENTITIES } from '@/lib/game-data/parties';
import { PartyLogic } from './PartyLogic';
import { POLICY_CLUSTER_DISPLAY_NAMES } from '@/lib/types/enums';

export interface NegotiationResponse {
    round: number;
    partnerId: Party;
    mood: {
        satisfaction: number;
        aggression: number;
    };
    text: string;
    counterOffer: {
        ministries: Record<Ministry, Party>;
        policies: Record<PolicyCluster, { level: 'high' | 'medium' | 'low'; party: Party }>;
    };
    decision: 'accept' | 'counter' | 'walk_away';
}

export class AgenticNegotiator {

    /**
     * Simulation of the Partner Agent analyzing the player's opening move.
     */
    static async generateOpeningResponse(
        prepData: NegotiationPrepData,
        partnerId: Party,
        currentYear: number = 2025
    ): Promise<NegotiationResponse> {
        const persona = PARTY_IDENTITIES[partnerId];
        const state = PartyLogic.getInitialState(partnerId);

        // 1. Analyze the Player's Offer (Prep Data)
        // Convert Prep Data to a format capable of being scored
        // For the opening, we assume the player WANTS their priorities
        const offeredMinistriesToPartner: Ministry[] = [];

        // Mock: Assume player gets their top 3, Partner gets rest? 
        // No, prepData only lists Player's priorities. 
        // We need to infer an "Initial Offer" structure or have the Agent propose one.
        // In the flow, the Agent makes the first counter to the Player's "Mandate".

        // Logic: Agent looks at Player's Mandate (Red Lines) and creates a counter-proposal that challenges it based on Aggression.

        // Aggression Calculation
        const aggression = PartyLogic.getEffectiveAggression(persona, state);

        // Ministry Distribution Logic
        const counterMinistries: Partial<Record<Ministry, Party>> = {};
        const allMinistries: Ministry[] = ['Finanzen', 'Arbeit & Soziales', 'Gesundheit', 'Verteidigung', 'Justiz', 'Umwelt', 'Inneres', 'Auswärtiges', 'Wirtschaft', 'Verkehr', 'Bildung', 'Landwirtschaft', 'Wohnen', 'Forschung', 'Digitales', 'Entwicklung', 'Kanzleramt'];

        // Partner takes their preferred ministries first if aggressive
        const myWants = persona.preferredMinistries;

        // Simple draft allocation
        allMinistries.forEach(m => {
            if (m === 'Kanzleramt') {
                counterMinistries[m] = partnerId === 'CDU' ? 'CDU' : 'SPD'; // Determine who is Senior
                return;
            }

            // If partner strongly wants it
            if (myWants.includes(m)) {
                counterMinistries[m] = partnerId;
            } else if (prepData.ministryPriority.includes(m)) {
                // If player wants it, and I don't care -> Player gets it
                counterMinistries[m] = 'SPD'; // Assuming Player is SPD
            } else {
                // Garbage collection / Balance
                counterMinistries[m] = Math.random() > 0.5 ? partnerId : 'SPD';
            }
        });

        // Policy Check
        // If Player has high ambition (value > 80) in a cluster, Partner might challenge it.
        const counterPolicies: Record<string, { level: 'high' | 'medium' | 'low'; party: Party }> = {};
        const positions = prepData.clusterPositions;

        const clusters: PolicyCluster[] = [
            'wirtschaft_arbeit_finanzen',
            'klima_umwelt_infrastruktur',
            'staat_gesellschaft_recht',
            'bildung_zukunft_innovation',
            'aussen_europa_verteidigung',
        ];
        clusters.forEach(c => {
            const playerVal = positions[c].ambition;
            // If player is pushing hard (high value), Partner reacts
            if (playerVal > 80 && aggression > 50) {
                // Pushback
                counterPolicies[c] = { level: 'low', party: partnerId };
            } else {
                // Compromise
                counterPolicies[c] = { level: 'medium', party: 'SPD' };
            }
        });

        // Text Generation (Templates for now)
        let text = `Wir haben Ihre Strategie zur Kenntnis genommen.`;
        if (aggression > 70) {
            text = `Das ist eine Provokation. Wenn Sie bei ${prepData.ministryPriority[0] || 'den Themen'} nicht nachgeben, sehe ich schwarz.`;
        } else if (aggression < 30) {
            text = `Ein vernünftiger Start. Hier sind unsere Anmerkungen.`;
        } else {
            text = `Wir sehen Schnittmengen, aber beim Thema ${persona.preferredMinistries[0]} müssen wir hart bleiben.`;
        }

        // Incorporate Guideline Awareness
        // If player set a strict guideline, Agent comments on it
        const strictCluster = clusters.find(c => positions[c].guideline.length > 5);
        if (strictCluster) {
            const clusterName = POLICY_CLUSTER_DISPLAY_NAMES[strictCluster];
            text += ` Zu Ihrer Anmerkung bezüglich ${clusterName}: Das wird schwierig.`;
        }

        return {
            round: 1,
            partnerId,
            mood: {
                satisfaction: 50, // Neutral start
                aggression
            },
            text,
            counterOffer: {
                ministries: counterMinistries as Record<Ministry, Party>,
                policies: counterPolicies as Record<PolicyCluster, { level: 'high' | 'medium' | 'low'; party: Party }>
            },
            decision: 'counter'
        };
    }
}
