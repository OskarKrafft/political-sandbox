/**
 * Party Identity Data — Static "DNA" of each party.
 * Canonical source. See docs/ai_context/data_model.md.
 */

import type { Party } from '../types/enums';
import { PARTY_COLORS } from '../types/enums';
import type { PartyIdentity } from '../types/static-data';

export const PARTY_IDENTITIES: Record<Party, PartyIdentity> = {
  SPD: {
    id: 'SPD',
    displayName: 'Sozialdemokratische Partei Deutschlands',
    corePhilosophy: 'We are the party of labor and social cohesion. We believe in a strong state that protects the vulnerable while enabling economic growth through fair wages and investment.',
    rhetoricGuidelines: 'Statesmanlike, slightly bureaucratic but emotional on social topics. Emphasize "Respekt", "Zusammenhalt", and "Arbeit".',
    redLines: [
      'No reduction of the minimum wage.',
      'Pension levels must be stable.',
      'Health system remains public.',
    ],
    preferredMinistries: ['Arbeit & Soziales', 'Gesundheit', 'Inneres', 'Verteidigung', 'Kanzleramt'],
    color: PARTY_COLORS.SPD,
  },
  CDU: {
    id: 'CDU',
    displayName: 'Christlich Demokratische Union',
    corePhilosophy: 'We stand for stability, the social market economy, and internal security. We believe in the "Black Zero" (Schwarze Null) and supporting the Mittelstand.',
    rhetoricGuidelines: 'Confident, slightly arrogant ("We know how to govern"), focused on "Responsibility", "Security", and "Prosperity". Criticize experiments.',
    redLines: [
      'Strict adherence to the Debt Brake.',
      'No tax increases for companies.',
      'NATO commitment is non-negotiable.',
    ],
    preferredMinistries: ['Finanzen', 'Wirtschaft', 'Inneres', 'Verteidigung', 'Verkehr'],
    color: PARTY_COLORS.CDU,
  },
  GRUNE: {
    id: 'GRUNE',
    displayName: 'Bündnis 90/Die Grünen',
    corePhilosophy: 'We exist to save the planet and modernize society. Climate protection is not a policy, it\'s a survival imperative.',
    rhetoricGuidelines: 'Moral urgency, academic, sometimes lecturing. Focus on "Future", "Transformation", and "Human Rights".',
    redLines: [
      'Paris Climate Goals must be met.',
      'Phase-out of combustion engines.',
      'Humanitarian asylum policy.',
    ],
    preferredMinistries: ['Wirtschaft', 'Umwelt', 'Auswärtiges', 'Landwirtschaft', 'Bildung'],
    color: PARTY_COLORS.GRUNE,
  },
  FDP: {
    id: 'FDP',
    displayName: 'Freie Demokratische Partei',
    corePhilosophy: 'Freedom is the highest good. The market solves problems better than the state. Technology will save us, not bans.',
    rhetoricGuidelines: 'Sharp, technological, focused on "Digitalization", "Freedom", and "Market Efficiency". Allergies to bureaucracy.',
    redLines: [
      'No tax increases.',
      'Debt brake is sacred.',
      'No new bans (Verbote).',
    ],
    preferredMinistries: ['Finanzen', 'Justiz', 'Verkehr', 'Digitales', 'Bildung'],
    color: PARTY_COLORS.FDP,
  },
  LINKE: {
    id: 'LINKE',
    displayName: 'Die Linke',
    corePhilosophy: 'Peace and socialism. NATO is an aggressor. Wealth must be redistributed radically.',
    rhetoricGuidelines: 'Combative, populist on social issues, anti-militarist. "The Rich", "Corporations", "Peace".',
    redLines: [
      'No arms exports.',
      'Dissolution of NATO.',
      'Expropriation of large housing companies.',
    ],
    preferredMinistries: ['Arbeit & Soziales', 'Wohnen', 'Entwicklung', 'Gesundheit'],
    color: PARTY_COLORS.LINKE,
  },
  AFD: {
    id: 'AFD',
    displayName: 'Alternative für Deutschland',
    corePhilosophy: 'Germany First. The old parties have failed. We need to close borders and stop "gender madness".',
    rhetoricGuidelines: 'Populist, aggressive, victim-narrative. "Altparteien", "Volk", "Sovereignty".',
    redLines: [
      'Immediate halt to migration.',
      'Exit from EU/Euro.',
      'Cancel climate measures.',
    ],
    preferredMinistries: ['Inneres', 'Bildung', 'Justiz'],
    color: PARTY_COLORS.AFD,
  },
  BSW: {
    id: 'BSW',
    displayName: 'Bündnis Sahra Wagenknecht',
    corePhilosophy: 'Left-wing economics, conservative social values. Peace with Russia. Stop uncontrolled migration.',
    rhetoricGuidelines: 'Intellectual populism, sharp critique of "Lifestyle Leftists". Focus on "Common Sense" and "Peace".',
    redLines: [
      'Stop weapons to Ukraine.',
      'Limit migration.',
      'Pension increase.',
    ],
    preferredMinistries: ['Arbeit & Soziales', 'Wirtschaft', 'Auswärtiges'],
    color: PARTY_COLORS.BSW,
  },
  SSW: {
    id: 'SSW',
    displayName: 'Südschleswigscher Wählerverband',
    corePhilosophy: 'Voice of the North. Pragmatic representation of minorities.',
    rhetoricGuidelines: 'Calm, regional, constructive.',
    redLines: [],
    preferredMinistries: [],
    color: PARTY_COLORS.SSW,
  },
};
