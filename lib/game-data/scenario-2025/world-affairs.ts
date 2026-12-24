import type { Actor, GeoSetup } from '@/lib/types/world';

/*
 * The world outside Germany in February 2025 (December 14, 2026; vision
 * pillar 6: "foreign governments"; L6). Four governments act on their own
 * motives — what each does in a month the `geopolitics` mechanic computes
 * from the world and from what Berlin did towards it. Real people appear as
 * they were at the start; what they do in the game is fiction.
 *
 * Sources for the starting picture: Kiel Institute, Ukraine Support Tracker
 * (aid volumes 2024–25); NATO, The Hague Summit Declaration of 25 June 2025
 * (3.5 % core defence by 2035, after the start); MERICS and the German China
 * Strategy of July 2023 (de-risking); Bundesamt für Verfassungsschutz,
 * Verfassungsschutzbericht 2024 (Russian sabotage and hybrid attacks).
 * Every number on the 0–1 scales is a game estimate, adjustable.
 */

/** `relation`: how the government saw Berlin in February 2025, −1 (hostile) to 1 (close); gestures move it from there. */
const power = (id: string, displayName: string, relation: number, identity: string): Actor => ({
  id, kind: 'foreign_power', displayName, identity, weight: 1,
  preferences: { ideal: {}, salience: {} }, traits: { relation }, memory: [],
});

export function foreignActors(): Actor[] {
  return [
    power('usa', 'USA', 0.1, 'Regierung Donald Trump seit Januar 2025. Will, dass Europa mehr für seine Verteidigung zahlt und weniger in die USA exportiert, als es von dort kauft; Zölle sind ihr Hebel, Deals ihr Ziel. Belohnt Zugeständnisse, antwortet auf Widerstand je nach Lage mit Härte oder Einlenken.'),
    power('russia', 'Russland', -0.7, 'Regierung Wladimir Putin, führt seit Februar 2022 einen Angriffskrieg gegen die Ukraine. Drückt, wo der Westen schwach wirkt; antwortet auf Waffen für die Ukraine mit Drohungen, Sabotage, Drohnen und Desinformation; lässt sich durch Stärke abschrecken.'),
    power('china', 'China', 0, 'Regierung Xi Jinping. Größter Handelspartner, Rivale bei Technologie. Will offene Märkte und keine Eindämmung; antwortet auf Abschottung mit Exportkontrollen für Rohstoffe, die Europas Industrie braucht.'),
    power('ukraine', 'Ukraine', 0.5, 'Regierung Wolodymyr Selenskyj. Verteidigt sich seit 2022 gegen Russland und braucht Waffen, Munition und Geld; bittet Deutschland seit 2023 um Marschflugkörper vom Typ Taurus.'),
  ];
}

export const GEO_2025: GeoSetup = {
  // Spring 2025: Russia advancing slowly, Ukraine holding at a cost; a US government pressing allies and pausing aid; tension with China
  // after the EU's duties on Chinese electric cars (October 2024). All on 0–1 scales, game estimates.
  start: {
    'geo.ukraine': 0.45, 'geo.russia': 0.6, 'geo.hybrid': 0.4,
    'geo.usCommitment': 0.5, 'geo.usPressure': 0.5, 'geo.chinaTension': 0.4, 'geo.chinaControls': 0,
  },
  // Support for Ukraine is its own conflict line: the AfD and the BSW want a strong army but no weapons for Kyiv, the Greens the
  // opposite of the Linke on both. Positions are estimates from the 2025 manifestos and votes in the Bundestag (Taurus motions of
  // the Union in 2024); everyone else's follow from their positions on security and on democracy and cohesion.
  issue: {
    id: 'ukraine_russia', label: 'Ukraine & Russland', lowPole: 'Ausgleich mit Russland, keine Waffen', highPole: 'volle Unterstützung der Ukraine',
    problemLabel: 'Russlands Krieg gegen die Ukraine', cluster: 'aussen_europa_verteidigung', ministry: 'Verteidigung',
    course: 0.65, problem: 0.6, trend: 0,
    related: [{ issue: 'security_defence', weight: 0.4 }, { issue: 'democracy_society', weight: 0.4 }],
    parties: {
      CDU: { ideal: 0.8, salience: 1.5, reason: 'Forderte 2024 im Bundestag die Lieferung von Taurus.' },
      SPD: { ideal: 0.6, salience: 1, reason: 'Zweitgrößter Unterstützer der Ukraine, aber unter dem bisherigen Kanzler gegen Taurus; ein Teil der Fraktion will Verhandlungen.' },
      GRUNE: { ideal: 0.9, salience: 1.5, reason: 'Für mehr Waffen, auch Taurus.' },
      FDP: { ideal: 0.85, salience: 1, reason: 'Für Taurus und mehr Hilfe.' },
      LINKE: { ideal: 0.2, salience: 1, reason: 'Gegen Waffenlieferungen, für Diplomatie.' },
      AFD: { ideal: 0.08, salience: 2, reason: 'Gegen Waffen und Sanktionen, für Verhandlungen mit Russland.' },
      BSW: { ideal: 0.05, salience: 2.5, reason: 'Frieden mit Russland ist Gründungsthema.' },
      SSW: { ideal: 0.6, salience: 0.5, reason: 'Folgt der Mitte.' },
    },
  },
  // A limited attack on the Baltic borderlands. Its chance is the state of the world (`attack.risk`), not a figure written here.
  attack: {
    crisis: {
      id: 'russia-attack', power: 'russia', issue: 'security_defence', cooldown: 48,
      title: 'Russland greift im Baltikum an',
      description: 'Russische Truppen haben die Grenze überschritten und einen Teil des Grenzgebiets besetzt. Die NATO ruft den Bündnisfall aus. Rund eine Million Menschen leben dort.',
      hazard: { base: 0, drivers: [{ variable: 'attack.risk', above: 0, slope: 1 }] },
      effects: [{ variable: 'attack.occupied', by: 30 }, { variable: 'geo.hybrid', by: 0.2 }, { variable: 'energy.price', by: 20 }],
    },
  },
  // The toll in 2024: 2,088 civilians killed and 9,138 injured (UN Human Rights Monitoring Mission). Displaced: about 6.9 million refugees
  // (UNHCR) and 3.7 million inside the country (IOM) in early 2025. Occupied: about 19 %, about 7 % before February 2022 (Crimea, parts of
  // Donetsk and Luhansk).
  abroad: { harm: 935, displaced: 10.6, occupied: 19, occupiedBefore: 7 },
  // Jobs: Destatis, firms with 50 or more employees at the end of 2024 (press release of April 2, 2025); the rest up to about 7.25 million in all
  // manufacturing (IW 2026: 7.77 million in 2019, about 520,000 fewer by 2025). Exposures are game estimates: competition with Chinese goods,
  // jobs per percent of exports, and the need for rare earths and magnets (KfW Research, Fokus Nr. 516, 2025: 22 % of industry's value added).
  industry: [
    { id: 'cars', label: 'Autoindustrie', jobs: 761, imports: 1.3, exports: 0.6, materials: 2.2 },
    { id: 'machinery', label: 'Maschinenbau', jobs: 948, imports: 1.4, exports: 0.6, materials: 1.5 },
    { id: 'electronics', label: 'Elektronik und Optik', jobs: 319, imports: 1.9, exports: 0.6, materials: 2.2 },
    { id: 'chemicals', label: 'Chemie', jobs: 326, imports: 1.2, exports: 0.5, materials: 0.5 },
    { id: 'other', label: 'Übrige Industrie', jobs: 4896, imports: 0.8, exports: 0.3, materials: 0.7 },
  ],
  crises: [
    {
      id: 'russia-offensive', power: 'russia', issue: 'ukraine_russia', cooldown: 6,
      title: 'Russische Großoffensive: Kyjiw bittet um Hilfe',
      description: 'Russland greift an mehreren Frontabschnitten an. Die ukrainische Regierung bittet Berlin um mehr Waffen – und um Taurus.',
      hazard: { base: 0.012, drivers: [{ variable: 'geo.russia', above: 0.5, slope: 0.12 }, { variable: 'geo.ukraine', below: 0.5, slope: 0.1 }] },
      effects: [{ variable: 'geo.ukraine', by: -0.1 }, { variable: 'geo.russia', by: 0.08 }],
    },
    {
      id: 'sabotage', power: 'russia', issue: 'security_defence', cooldown: 4,
      title: 'Sabotage an Bahn, Stromnetz und Seekabeln',
      description: 'Brandanschläge auf Bahnstrecken, ein beschädigtes Kabel in der Ostsee, Drohnen über Kasernen. Die Spuren führen nach Russland.',
      hazard: { base: 0.012, drivers: [{ variable: 'geo.hybrid', above: 0.3, slope: 0.12 }] },
      effects: [{ variable: 'geo.hybrid', by: 0.08 }, { variable: 'energy.price', by: 10 }],
    },
    {
      id: 'us-tariffs', power: 'usa', issue: 'economy_industry', cooldown: 6,
      title: 'USA verhängen neue Zölle auf EU-Waren',
      description: 'Washington erhebt Strafzölle auf Autos, Maschinen und Stahl und verlangt mehr Verteidigungsausgaben und Käufe in den USA.',
      hazard: { base: 0.01, drivers: [{ variable: 'geo.usPressure', above: 0.4, slope: 0.12 }] },
      effects: [{ variable: 'trade.usTariff', by: 15 }, { variable: 'geo.usPressure', by: 0.05 }],
    },
    {
      id: 'us-aid-halt', power: 'usa', issue: 'ukraine_russia', cooldown: 9,
      title: 'USA stoppen Waffenlieferungen an die Ukraine',
      description: 'Das Weiße Haus setzt Lieferungen und Aufklärungsdaten aus. Europa soll selbst für seine Sicherheit sorgen.',
      hazard: { base: 0.006, drivers: [{ variable: 'geo.usPressure', above: 0.45, slope: 0.08 }, { variable: 'geo.usCommitment', below: 0.5, slope: 0.06 }] },
      effects: [{ variable: 'geo.usCommitment', by: -0.15 }],
    },
    {
      id: 'rare-earths', power: 'china', issue: 'economy_industry', cooldown: 8,
      title: 'China beschränkt die Ausfuhr Seltener Erden',
      description: 'Peking verlangt Lizenzen für Seltene Erden und Magnete. Autowerken und Zulieferern drohen Produktionsstopps.',
      hazard: { base: 0.008, drivers: [{ variable: 'geo.chinaTension', above: 0.35, slope: 0.1 }] },
      effects: [{ variable: 'geo.chinaControls', by: 0.8 }],
    },
    {
      id: 'ceasefire', power: 'ukraine', issue: 'ukraine_russia', cooldown: 12,
      title: 'Verhandlungen über eine Waffenruhe',
      description: 'Unter Vermittlung verhandeln Moskau und Kyjiw über eine Waffenruhe. Europa soll Sicherheitsgarantien geben – und zahlen.',
      hazard: { base: 0.005, drivers: [{ variable: 'geo.russia', below: 0.55, slope: 0.12 }, { variable: 'geo.ukraine', above: 0.5, slope: 0.08 }] },
      effects: [{ variable: 'geo.russia', by: -0.2 }],
    },
    {
      // Last in the list, so that the same seed draws the same other crises as before. Chinese firms produce more than China buys, and the United States shut their market: the goods look for buyers in Europe (ECB blog, July 30, 2025).
      id: 'china-surge', power: 'china', issue: 'economy_industry', cooldown: 18,
      title: 'Billige Autos und Maschinen aus China drängen nach Europa',
      description: 'Chinas Fabriken stellen mehr her, als China kauft, und die USA schotten sich ab. Hier wird vieles billiger, und heimische Werke verlieren Aufträge.',
      hazard: { base: 0.012, drivers: [{ variable: 'geo.usPressure', above: 0.4, slope: 0.06 }, { variable: 'trade.usTariff', above: 2, slope: 0.001 }] },
      effects: [{ variable: 'geo.chinaSurge', by: 0.9 }],
    },
  ],
};
