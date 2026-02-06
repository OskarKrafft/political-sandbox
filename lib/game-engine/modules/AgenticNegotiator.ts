import { NegotiationPrepData, Party, PartyState, Ministry, PolicyDomain } from './CoalitionTypes';
import { PARTY_PERSONAS } from '../data/PartyData';
import { PartyLogic } from './PartyLogic';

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
        policies: Record<PolicyDomain, { level: 'high' | 'medium' | 'low'; party: Party }>;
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
        const persona = PARTY_PERSONAS[partnerId];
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
        // If Player has high ambition (value > 80) in a domain, Partner might challenge it.
        const counterPolicies: any = {};
        const policies = prepData.policies;

        const domains: PolicyDomain[] = ['Wirtschaft', 'Klima', 'Soziales', 'Sicherheit', 'Europa'];
        domains.forEach(d => {
            const playerVal = policies[d].value;
            // If player is pushing hard (high value), Partner reacts
            if (playerVal > 80 && aggression > 50) {
                // Pushback
                counterPolicies[d] = { level: 'low', party: partnerId };
            } else {
                // Compromise
                counterPolicies[d] = { level: 'medium', party: 'SPD' };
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
        const strictDomain = domains.find(d => policies[d].guideline.length > 5);
        if (strictDomain) {
            text += ` Zu Ihrer Anmerkung bezüglich ${strictDomain}: Das wird schwierig.`;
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
                policies: counterPolicies
            },
            decision: 'counter'
        };
    }
}
