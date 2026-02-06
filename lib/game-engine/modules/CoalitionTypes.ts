
export type Party = 'SPD' | 'CDU' | 'GRUNE' | 'FDP' | 'LINKE' | 'AFD' | 'BSW' | 'SSW';
export type Ministry = 'Finanzen' | 'Arbeit & Soziales' | 'Gesundheit' | 'Verteidigung' | 'Justiz' | 'Umwelt' | 'Inneres' | 'Auswärtiges' | 'Wirtschaft' | 'Verkehr' | 'Bildung' | 'Landwirtschaft' | 'Wohnen' | 'Forschung' | 'Digitales' | 'Entwicklung' | 'Kanzleramt';
export type PolicyDomain = 'Wirtschaft' | 'Klima' | 'Soziales' | 'Sicherheit' | 'Europa';
export type SPDFaction = 'seeheimer' | 'forum-dl21' | 'parlamentarisch-links' | 'parteiführung';
export type GenericWing = 'left' | 'center' | 'right';

export interface Politician {
    id: string;
    name: string;
    role: string;
    party: Party;
    image?: string;

    // Qualitative Profile
    bio: string; // "A veteran dealmaker who prefers backroom talks to speeches."
    strengths: string[]; // ["Detail-Oriented", "Trusted by Unions"]
    weaknesses: string[]; // ["Uncharismatic", "Scandal-prone"]

    // Legacy / Relationship data can remain if strictly needed, but let's simplify for MVP
    relationships: Record<string, number>; // politician_id -> chemistry (-100 to +100)
    popularity: number;      // 0-100
    recognition: number;     // 0-100
    trustworthiness: number; // 0-100
    // Runtime Metadata
    chemistry?: number;
    trust?: number;
}

export interface CampaignPromise {
    id: string;
    party: Party;
    category: 'ministry' | 'policy';
    priority: 'high' | 'medium' | 'low';
    text: string;

    ministryPreference?: Ministry;
    policyPreference?: {
        domain: PolicyDomain;
        position: 'progressive' | 'conservative' | 'moderate';
    };
}

export interface CoalitionAgreement {
    id: string;
    parties: Party[];
    leadingParty: Party;
    playerRole: 'chancellor' | 'vice-chancellor';

    ministries: Partial<Record<Ministry, Party>>;
    priorities: Record<PolicyDomain, 'high' | 'medium' | 'low'>;

    stability: number;
    trustLevel: number;
    promiseFulfillment: number;

    partyUnityChange: number;
    pollingChange: number;

    negotiationRounds: number;
    signedDate: { round: number; month: number; year: number };
}

export interface NegotiationState {
    round: number;
    maxRounds: number;
    isActive: boolean;

    playerDemands: {
        ministries: Ministry[];
        policies: Record<PolicyDomain, number>; // 0-100 slider value
    };

    partnerDemands: {
        ministries: Ministry[];
        policies: Record<PolicyDomain, number>;
    };

    assignedNegotiators: Partial<Record<PolicyDomain, string>>; // Domain -> PoliticianID

    trust: number;
    negotiationPower: number; // Calculated live
    concessionsGiven: number;
    concessionsReceived: number;

    history: Array<{
        round: number;
        text: string;
        outcome: 'success' | 'failure' | 'pending';
    }>;
}

export interface Cabinet {
    ministries: Partial<Record<Ministry, {
        politicianId: string;
        performanceRating: number;
        roundsInOffice: number;
    }>>;

    chemistry: number; // 0-100
    effectiveness: number; // 0-100
}


export interface NegotiationPrepData {
    ministryPriority: Ministry[];
    policies: Record<PolicyDomain, {
        value: number; // 0-100 Slider
        guideline: string; // [NEW] Specific instruction e.g. "Do not compromise on debt brake"
    }>;
    negotiators: Record<PolicyDomain, string>;
    generalStrategy: string; // [NEW] Free text vision
}

// Mock Data for MVP

// MOCK DATA REMOVED - NOW IN PartyData.ts

export const INITIAL_SPD_PROMISES: CampaignPromise[] = [
    {
        id: 'spd-1', party: 'SPD', category: 'ministry', priority: 'high',
        text: 'Arbeitsministerium für soziale Gerechtigkeit',
        ministryPreference: 'Arbeit & Soziales'
    },
    {
        id: 'spd-2', party: 'SPD', category: 'policy', priority: 'high',
        text: 'Erhöhung des Mindestlohns auf 15€',
        policyPreference: { domain: 'Soziales', position: 'progressive' }
    },
    {
        id: 'spd-3', party: 'SPD', category: 'ministry', priority: 'medium',
        text: 'Klimaschutzministerium besetzen',
        ministryPreference: 'Umwelt'
    },
    {
        id: 'spd-4', party: 'SPD', category: 'policy', priority: 'medium',
        text: 'Mietpreisbremse verschärfen',
        policyPreference: { domain: 'Wirtschaft', position: 'progressive' }
    }
];

export const INITIAL_CDU_PROMISES: CampaignPromise[] = [
    {
        id: 'cdu-1', party: 'CDU', category: 'ministry', priority: 'high',
        text: 'Finanzministerium zur Haushaltsdisziplin',
        ministryPreference: 'Finanzen'
    },
    {
        id: 'cdu-2', party: 'CDU', category: 'policy', priority: 'high',
        text: 'Schuldenbremse strikt einhalten',
        policyPreference: { domain: 'Wirtschaft', position: 'conservative' }
    },
    {
        id: 'cdu-3', party: 'CDU', category: 'ministry', priority: 'medium',
        text: 'Verteidigungsministerium stärken',
        ministryPreference: 'Verteidigung'
    },
    {
        id: 'cdu-4', party: 'CDU', category: 'policy', priority: 'medium',
        text: 'Migrationsbegrenzung durchsetzen',
        policyPreference: { domain: 'Sicherheit', position: 'conservative' }
    }
];

// ==========================================
// NEW: AGENTIC NEGOTIATION TYPES (V2)
// ==========================================

/**
 * STATIC "DNA" of a Party.
 * These values are constant definitions of the party's fundamental character.
 * Defined in: lib/game-engine/data/PartyData.ts
 */
export interface PartyPersona {
    id: Party;
    /**
     * Readable name of the party.
     */
    name: string;

    /**
     * The core prompted identity of this party.
     * "The Soul" - Describes their fundamental worldview.
     * e.g. "We are the party of fiscal responsibility. We believe in the Swabian housewife."
     */
    corePhilosophy: string;

    /**
     * Keywords or phrases that define their rhetoric.
     * "The Voice" - e.g. "Academic", "Urgent", "Populist", "Statesmanlike"
     */
    rhetoricGuidelines: string;

    /**
     * Hard constraints for the AI.
     * "The Red Lines" - e.g. "No tax increases", "Strict debt brake adherence"
     */
    redLines: string[];

    /**
     * Static wishlist of ministries they covet.
     */
    preferredMinistries: Ministry[];
}

/**
 * DYNAMIC "Mood" of a Party.
 * These values change round-by-round and are stored in GameState.
 */
export interface PartyState {
    id: Party;

    /**
     * 0-100 Scale.
     * Starts at base trust.
     * + Increases when you accept their demands.
     * - Decreases when you aggressively counter.
     * Threshold: Below 20, they break off talks.
     */
    relationshipScore: number;

    /**
     * Current modifier to their base aggression.
     * E.g. +20 if they just won a state election or polls are up.
     */
    aggressionModifier: number;

    /**
     * Patience - how many more rounds they will tolerate before walking away.
     * Decreases each round or after conflicts.
     */
    patience: number;

    /**
     * Memory of past interactions in this session.
     */
    negotiationHistory: {
        round: number;
        action: 'concession' | 'conflict' | 'betrayal';
        intensity: number;
        topic?: string;
    }[];
}
