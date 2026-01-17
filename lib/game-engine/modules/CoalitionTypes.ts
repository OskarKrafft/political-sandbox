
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
    stats: {
        negotiation: number;    // KEY for coalition talks
        governing: number;      // KEY for ministry performance later
        media: number;          // KEY for press conferences
        policy: number;         // KEY for policy implementation
    };
    wing: {
        faction?: SPDFaction;        // Party-specific
        genericWing: GenericWing;   // For cross-party comparisons
        description: string;
    };
    relationships: Record<string, number>; // politician_id -> chemistry (-100 to +100)
    public: {
        popularity: number;      // 0-100
        recognition: number;     // 0-100
        trustworthiness: number; // 0-100
    };
    // Metadata calculated at runtime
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
    policies: Record<PolicyDomain, number>;
    negotiators: Record<PolicyDomain, string>;
}

// Mock Data for MVP

export const MOCK_SPD_POLITICIANS: Politician[] = [
    {
        id: 'spd-klingbeil',
        name: 'Lars Klingbeil',
        role: 'Parteivorsitzender',
        party: 'SPD',
        stats: { negotiation: 85, governing: 78, media: 72, policy: 70 },
        wing: { faction: 'parteiführung', genericWing: 'center', description: 'Pragmatischer Parteiführungskreis' },
        public: { popularity: 65, recognition: 70, trustworthiness: 72 },
        relationships: { 'spd-esken': 90, 'spd-scholz': 75 }
    },
    {
        id: 'spd-esken',
        name: 'Saskia Esken',
        role: 'Parteivorsitzende',
        party: 'SPD',
        stats: { negotiation: 75, governing: 70, media: 80, policy: 72 },
        wing: { faction: 'forum-dl21', genericWing: 'left', description: 'Forum Demokratische Linke' },
        public: { popularity: 55, recognition: 68, trustworthiness: 70 },
        relationships: { 'spd-klingbeil': 90, 'spd-kuhnert': 85 }
    },
    {
        id: 'spd-scholz',
        name: 'Olaf Scholz',
        role: 'Bundeskanzler a.D.',
        party: 'SPD',
        stats: { negotiation: 90, governing: 92, media: 60, policy: 75 },
        wing: { faction: 'seeheimer', genericWing: 'right', description: 'Seeheimer Kreis' },
        public: { popularity: 65, recognition: 95, trustworthiness: 60 },
        relationships: { 'spd-klingbeil': 75, 'spd-kuhnert': 40 }
    },
    {
        id: 'spd-heil',
        name: 'Hubertus Heil',
        role: 'Arbeitsminister',
        party: 'SPD',
        stats: { negotiation: 88, governing: 90, media: 80, policy: 85 },
        wing: { faction: 'parteiführung', genericWing: 'center', description: 'Pragmatiker' },
        public: { popularity: 85, recognition: 80, trustworthiness: 88 },
        relationships: { 'spd-scholz': 80, 'spd-klingbeil': 85 }
    },
    {
        id: 'spd-kuhnert',
        name: 'Kevin Kühnert',
        role: 'Generalsekretär a.D.',
        party: 'SPD',
        stats: { negotiation: 70, governing: 65, media: 90, policy: 80 },
        wing: { faction: 'forum-dl21', genericWing: 'left', description: 'Linker Flügel' },
        public: { popularity: 60, recognition: 75, trustworthiness: 65 },
        relationships: { 'spd-esken': 85, 'spd-scholz': 40 }
    },
    {
        id: 'spd-lauterbach',
        name: 'Karl Lauterbach',
        role: 'Gesundheitsminister',
        party: 'SPD',
        stats: { negotiation: 60, governing: 65, media: 95, policy: 85 },
        wing: { faction: 'parteiführung', genericWing: 'left', description: 'Linker Flügel' },
        public: { popularity: 70, recognition: 98, trustworthiness: 65 },
        relationships: { 'spd-scholz': 60 }
    },
    {
        id: 'spd-giffey',
        name: 'Franziska Giffey',
        role: 'Senatorin',
        party: 'SPD',
        stats: { negotiation: 80, governing: 75, media: 85, policy: 65 },
        wing: { faction: 'seeheimer', genericWing: 'right', description: 'Rechter Flügel' },
        public: { popularity: 60, recognition: 80, trustworthiness: 55 },
        relationships: { 'spd-scholz': 85 }
    },
    {
        id: 'spd-schwesig',
        name: 'Manuela Schwesig',
        role: 'Ministerpräsidentin MV',
        party: 'SPD',
        stats: { negotiation: 85, governing: 88, media: 75, policy: 70 },
        wing: { faction: 'parteiführung', genericWing: 'center', description: 'Landesfürstin' },
        public: { popularity: 75, recognition: 75, trustworthiness: 70 },
        relationships: { 'spd-scholz': 80 }
    },
    {
        id: 'spd-weil',
        name: 'Stephan Weil',
        role: 'Ministerpräsident NDS',
        party: 'SPD',
        stats: { negotiation: 82, governing: 90, media: 60, policy: 75 },
        wing: { faction: 'seeheimer', genericWing: 'right', description: 'Landesfürst' },
        public: { popularity: 65, recognition: 60, trustworthiness: 80 },
        relationships: { 'spd-scholz': 90 }
    },
    {
        id: 'spd-dreyer',
        name: 'Malu Dreyer',
        role: 'Ministerpräsidentin RLP a.D.',
        party: 'SPD',
        stats: { negotiation: 80, governing: 85, media: 80, policy: 75 },
        wing: { faction: 'parteiführung', genericWing: 'center', description: 'Landesfürstin' },
        public: { popularity: 88, recognition: 85, trustworthiness: 90 },
        relationships: { 'spd-scholz': 85 }
    }
];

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
