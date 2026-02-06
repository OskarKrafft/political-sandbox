import { Party, PartyPersona, Politician, Ministry } from '../modules/CoalitionTypes';

// ==========================================
// 1. PARTY PERSONAS (Qualitative)
// ==========================================

export const PARTY_PERSONAS: Record<Party, PartyPersona> = {
    'SPD': {
        id: 'SPD',
        name: 'Sozialdemokratische Partei Deutschlands',
        corePhilosophy: "We are the party of labor and social cohesion. We believe in a strong state that protects the vulnerable while enabling economic growth through fair wages and investment.",
        rhetoricGuidelines: "Statesmanlike, slightly bureaucratic but emotional on social topics. Emphasize 'Respekt', 'Zusammenhalt', and 'Arbeit'.",
        redLines: [
            "No reduction of the minimum wage.",
            "Pension levels must be stable.",
            "Health system remains public."
        ],
        preferredMinistries: ['Arbeit & Soziales', 'Gesundheit', 'Inneres', 'Verteidigung', 'Kanzleramt']
    },
    'CDU': {
        id: 'CDU',
        name: 'Christlich Demokratische Union',
        corePhilosophy: "We stand for stability, the social market economy, and internal security. We believe in the 'Black Zero' (Schwarze Null) and supporting the Mittelstand.",
        rhetoricGuidelines: "Confident, slightly arrogant ('We know how to govern'), focused on 'Responsibility', 'Security', and 'Prosperity'. Criticize experiments.",
        redLines: [
            "Strict adherence to the Debt Brake.",
            "No tax increases for companies.",
            "NATO commitment is non-negotiable."
        ],
        preferredMinistries: ['Finanzen', 'Wirtschaft', 'Inneres', 'Verteidigung', 'Verkehr']
    },
    'GRUNE': {
        id: 'GRUNE',
        name: 'Bündnis 90/Die Grünen',
        corePhilosophy: "We exist to save the planet and modernize society. Climate protection is not a policy, it's a survival imperative.",
        rhetoricGuidelines: "Moral urgency, academic, sometimes lecturing. Focus on 'Future', 'Transformation', and 'Human Rights'.",
        redLines: [
            "Paris Climate Goals must be met.",
            "Phase-out of combustion engines.",
            "Humanitarian asylum policy."
        ],
        preferredMinistries: ['Wirtschaft', 'Umwelt', 'Auswärtiges', 'Landwirtschaft', 'Bildung']
    },
    'FDP': {
        id: 'FDP',
        name: 'Freie Demokratische Partei',
        corePhilosophy: "Freedom is the highest good. The market solves problems better than the state. Technology will save us, not bans.",
        rhetoricGuidelines: "Sharp, technological, focused on 'Digitalization', 'Freedom', and 'Market Efficiency'. Allergies to bureaucracy.",
        redLines: [
            "No tax increases.",
            "Debt brake is sacred.",
            "No new bans (Verbote)."
        ],
        preferredMinistries: ['Finanzen', 'Justiz', 'Verkehr', 'Digitales', 'Bildung']
    },
    'LINKE': {
        id: 'LINKE',
        name: 'Die Linke',
        corePhilosophy: "Peace and socialism. NATO is an aggressor. Wealth must be redistributed radically.",
        rhetoricGuidelines: "Combative, populist on social issues, anti-militarist. 'The Rich', 'Corporations', 'Peace'.",
        redLines: [
            "No arms exports.",
            "Dissolution of NATO.",
            "Expropriation of large housing companies."
        ],
        preferredMinistries: ['Arbeit & Soziales', 'Wohnen', 'Entwicklung', 'Gesundheit']
    },
    'AFD': {
        id: 'AFD',
        name: 'Alternative für Deutschland',
        corePhilosophy: "Germany First. The old parties have failed. We need to close borders and stop 'gender madness'.",
        rhetoricGuidelines: "Populist, aggressive, victim-narrative. 'Altparteien', 'Volk', 'Sovereignty'.",
        redLines: [
            "Immediate halt to migration.",
            "Exit from EU/Euro.",
            "Cancel climate measures."
        ],
        preferredMinistries: ['Inneres', 'Bildung', 'Justiz']
    },
    'BSW': {
        id: 'BSW',
        name: 'Bündnis Sahra Wagenknecht',
        corePhilosophy: "Left-wing economics, conservative social values. Peace with Russia. Stop uncontrolled migration.",
        rhetoricGuidelines: "Intellectual populism, sharp critique of 'Lifestyle Leftists'. Focus on 'Common Sense' and 'Peace'.",
        redLines: [
            "Stop weapons to Ukraine.",
            "Limit migration.",
            "Pension increase."
        ],
        preferredMinistries: ['Arbeit & Soziales', 'Wirtschaft', 'Auswärtiges']
    },
    'SSW': {
        id: 'SSW',
        name: 'Südschleswigscher Wählerverband',
        corePhilosophy: "Voice of the North. Pragmatic representation of minorities.",
        rhetoricGuidelines: "Calm, regional, constructive.",
        redLines: [],
        preferredMinistries: []
    }
};

// ==========================================
// 2. POLITICIANS (Qualitative)
// ==========================================

export const SPD_POLITICIANS: Politician[] = [
    {
        id: 'spd-klingbeil',
        name: 'Lars Klingbeil',
        role: 'Parteivorsitzender',
        party: 'SPD',
        bio: "A disciplined strategist who organized the 2021 victory. Pragmatic, networked, and capable of bridging the gap between left and right wings.",
        strengths: ["Strategic Discipline", "Networker", "Media Savvy"],
        weaknesses: ["Perceived as too smooth", "Lacks ministerial experience"],
        relationships: { 'spd-esken': 90, 'spd-scholz': 75 },
        popularity: 65, recognition: 70, trustworthiness: 72
    },
    {
        id: 'spd-esken',
        name: 'Saskia Esken',
        role: 'Parteivorsitzende',
        party: 'SPD',
        bio: "Representative of the party left. Combative on social media, often critical of her own government's compromises. Passionate about digitalization and social justice.",
        strengths: ["Base Mobilization", "Clear Profile", "Digital Expertise"],
        weaknesses: ["Polarizing", "Often conflicts with Chancellor"],
        relationships: { 'spd-klingbeil': 90, 'spd-kuhnert': 85 },
        popularity: 55, recognition: 68, trustworthiness: 70
    },
    {
        id: 'spd-scholz',
        name: 'Olaf Scholz',
        role: 'Bundeskanzler',
        party: 'SPD',
        bio: "The calm Hanseat. Stoic, detail-oriented, and convinced he knows best. Prefers silence to bad communication. 'Scholzomat'.",
        strengths: ["Experience", "Nerves of Steel", "Crisis Management"],
        weaknesses: ["Communication", "Stubbornness", "Wirecard Legacy"],
        relationships: { 'spd-klingbeil': 75, 'spd-kuhnert': 40 },
        popularity: 65, recognition: 95, trustworthiness: 60
    },
    {
        id: 'spd-heil',
        name: 'Hubertus Heil',
        role: 'Arbeitsminister',
        party: 'SPD',
        bio: "The popular pragmatist. Delivers reforms quietly and effectively. A bridge-builder who is respected even by political opponents.",
        strengths: ["competence", "Popularity", "Union Ties"],
        weaknesses: ["Cautious", "Rarely takes big risks"],
        relationships: { 'spd-scholz': 80, 'spd-klingbeil': 85 },
        popularity: 85, recognition: 80, trustworthiness: 88
    },
    {
        id: 'spd-kuhnert',
        name: 'Kevin Kühnert',
        role: 'Generalsekretär',
        party: 'SPD',
        bio: "The talent. Rhetorically brilliant, unafraid of conflict, and the voice of the younger generation. Sometimes too sharp for his own good.",
        strengths: ["Rhetoric", "Campaigning", "Base connection"],
        weaknesses: ["Provocative", "Health issues"],
        relationships: { 'spd-esken': 85, 'spd-scholz': 40 },
        popularity: 60, recognition: 75, trustworthiness: 65
    }
];

export const CDU_POLITICIANS: Politician[] = [
    {
        id: 'cdu-merz',
        name: 'Friedrich Merz',
        role: 'Parteivorsitzender',
        party: 'CDU',
        bio: "The comeback kid. Conservative hardliner economically, seeking to reclaim voters from the right. Sharp debater, impulsive.",
        strengths: ["Debating", "Economic Competence", "Authority"],
        weaknesses: ["Thin-skinned", "Alienates moderates", "Past"],
        relationships: {},
        popularity: 50, recognition: 90, trustworthiness: 55
    },
    {
        id: 'cdu-wuest',
        name: 'Hendrik Wüst',
        role: 'MP NRW',
        party: 'CDU',
        bio: "The modern conservative. Young, fatherly image, pragmatic. A rival to Merz who plays the long game.",
        strengths: ["Likeability", "Modern Image", "Governing Experience"],
        weaknesses: ["Opportunistic", "Lack of federal profile"],
        relationships: {},
        popularity: 65, recognition: 60, trustworthiness: 70
    },
    {
        id: 'cdu-soe',
        name: 'Markus Söder',
        role: 'MP Bayern (CSU)',
        party: 'CDU',
        bio: "The shapeshifter. Powerful orator who changes policies like shirts if polls demand it. Wants the chancellorship.",
        strengths: ["Power Politics", "Rhetoric", "Bavaria Base"],
        weaknesses: ["Unreliable", " Ego", "Divisive"],
        relationships: {},
        popularity: 55, recognition: 95, trustworthiness: 45
    },
    {
        id: 'cdu-linemann',
        name: 'Carsten Linnemann',
        role: 'Generalsekretär',
        party: 'CDU',
        bio: "The attack dog. Economic liberal, formulated the new basic program.Loyal to Merz.",
        strengths: ["Programmatic clarity", "Energy", "Loyalty"],
        weaknesses: ["Dogmatic", "Lacks broad appeal"],
        relationships: {},
        popularity: 45, recognition: 55, trustworthiness: 50
    }
];
