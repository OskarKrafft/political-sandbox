import type { Actor, Procedure } from '@/lib/types/world';
import type { Party } from '@/lib/types/enums';

/*
 * Europe in the 2025 scenario (vision Section 4.3 and litmus scenario L1):
 * the European Central Bank and the 26 other member states of the EU.
 *
 * The ECB's mandate and independence are an institution (`ecb_mandate`,
 * institutions.ts); its reaction function is the `monetary_policy`
 * mechanic, which reads that institution. Changing the treaties needs every
 * member state twice: at the intergovernmental conference and in
 * ratification (Art. 48 TEU).
 *
 * Member states judge a change on the issue it moves (for now only `money`:
 * 0 = price stability first and an independent central bank, 1 = growth
 * first and politically steered monetary policy). Positions, the hurdle a
 * treaty change must clear (`treatyAversion`, in points of policy gain) and
 * the risk that ratification fails at home (`ratificationRisk`, e.g. a
 * referendum) are authored estimates of the governments of 2025, not survey
 * data. Population in millions on 1 January 2024 (Eurostat, rounded); it is
 * the weight shown in votes and the basis for qualified majorities later.
 */

export function ecbActor(): Actor {
  return {
    id: 'ecb', kind: 'central_bank', displayName: 'Europäische Zentralbank',
    identity: 'Der EZB-Rat in Frankfurt: das Direktorium und die Präsidentinnen und Präsidenten der nationalen Zentralbanken, darunter die Bundesbank. Vorrangig der Preisstabilität verpflichtet (mittelfristig 2 %), an keine Weisungen gebunden.',
    weight: 1, preferences: { ideal: { money: 0.15 }, salience: { money: 1 } }, traits: {}, memory: [],
  };
}

interface MemberStateSpec {
  id: string; name: string; population: number; euro: boolean; ideal: number; identity: string;
  treatyAversion?: number; ratificationRisk?: number;
}

/**
 * The European party families as the German parties that belong to them (an
 * estimate the EU's legislation rests on, owner October 26): a government of
 * the EPP judges a regulation as the CDU/CSU would, one of the S&D as the SPD,
 * Renew as the FDP; the ECR (Meloni, PiS, ODS) halfway between the Union and
 * the AfD, the Patriots (Orbán, Le Pen, Wilders) and the ESN as the AfD.
 * National status quos differ; the German course stands for all (G23).
 */
type Family = 'EPP' | 'SD' | 'RE' | 'G' | 'LEFT' | 'ECR' | 'PFE' | 'ESN';
const FAMILY: Record<Family, Partial<Record<Party, number>>> = {
  EPP: { CDU: 1 }, SD: { SPD: 1 }, RE: { FDP: 1 }, G: { GRUNE: 1 }, LEFT: { LINKE: 1 }, ECR: { CDU: 0.5, AFD: 0.5 }, PFE: { AFD: 1 }, ESN: { AFD: 1 },
};

export function analogueOf(families: Partial<Record<Family, number>>): Partial<Record<Party, number>> {
  const analogue: Partial<Record<Party, number>> = {};
  for (const [family, share] of Object.entries(families) as [Family, number][]) {
    for (const [party, weight] of Object.entries(FAMILY[family]) as [Party, number][]) analogue[party] = (analogue[party] ?? 0) + share * weight;
  }
  return analogue;
}

/**
 * The governments of the other member states at the start (January 2025),
 * by the European families of the parties in them, weighted roughly by their
 * share of the government's seats: estimates from the coalitions in office.
 */
const GOVERNMENTS: Record<string, Partial<Record<Family, number>>> = {
  ms_fr: { RE: 0.6, EPP: 0.4 }, ms_it: { ECR: 0.6, PFE: 0.2, EPP: 0.2 }, ms_es: { SD: 0.8, LEFT: 0.2 }, ms_pl: { EPP: 0.75, RE: 0.1, SD: 0.15 },
  ms_ro: { SD: 0.55, EPP: 0.45 }, ms_nl: { PFE: 0.4, RE: 0.3, EPP: 0.3 }, ms_be: { ECR: 0.3, RE: 0.2, EPP: 0.3, SD: 0.2 }, ms_cz: { ECR: 0.5, EPP: 0.5 },
  ms_se: { EPP: 0.6, RE: 0.1, ECR: 0.3 }, ms_pt: { EPP: 1 }, ms_gr: { EPP: 1 }, ms_hu: { PFE: 1 }, ms_at: { EPP: 0.6, SD: 0.25, RE: 0.15 },
  ms_bg: { EPP: 0.6, SD: 0.25, ECR: 0.15 }, ms_dk: { SD: 0.5, RE: 0.5 }, ms_fi: { EPP: 0.55, ECR: 0.35, RE: 0.1 }, ms_sk: { SD: 0.5, PFE: 0.5 },
  ms_ie: { RE: 0.5, EPP: 0.5 }, ms_hr: { EPP: 0.8, ECR: 0.2 }, ms_lt: { SD: 0.7, PFE: 0.3 }, ms_si: { RE: 0.5, SD: 0.3, LEFT: 0.2 },
  ms_lv: { EPP: 0.5, SD: 0.25, RE: 0.25 }, ms_ee: { RE: 0.75, SD: 0.25 }, ms_cy: { EPP: 0.7, RE: 0.3 }, ms_lu: { EPP: 0.6, RE: 0.4 }, ms_mt: { SD: 1 },
};


const MEMBER_STATES: MemberStateSpec[] = [
  { id: 'ms_fr', name: 'Frankreich', population: 68.4, euro: true, ideal: 0.3, ratificationRisk: 1.5, identity: 'Will eine EZB, die auch Wachstum und Investitionen im Blick hat; ein Referendum wie 2005 ist möglich.' },
  { id: 'ms_it', name: 'Italien', population: 59, euro: true, ideal: 0.35, identity: 'Hohe Schulden machen Zinserhöhungen teuer; kritisiert die EZB, wenn sie zu früh bremst.' },
  { id: 'ms_es', name: 'Spanien', population: 48.6, euro: true, ideal: 0.3, identity: 'Pro-europäisch, wachstumsorientiert, offen für eine breitere Rolle der EZB.' },
  { id: 'ms_pl', name: 'Polen', population: 36.6, euro: false, ideal: 0.2, treatyAversion: 3, identity: 'Nicht im Euro; skeptisch gegenüber jeder Vertragsänderung, die Kompetenzen verschiebt.' },
  { id: 'ms_ro', name: 'Rumänien', population: 19.1, euro: false, ideal: 0.3, identity: 'Nicht im Euro; folgt in Vertragsfragen meist der Mehrheit.' },
  { id: 'ms_nl', name: 'Niederlande', population: 17.9, euro: true, ideal: 0.05, ratificationRisk: 1.5, identity: 'Hüterin der Stabilitätskultur; lehnt jede Aufweichung des EZB-Mandats ab.' },
  { id: 'ms_be', name: 'Belgien', population: 11.8, euro: true, ideal: 0.2, identity: 'Pro-europäisch und kompromissbereit, aber gegen politische Steuerung der Notenbank.' },
  { id: 'ms_cz', name: 'Tschechien', population: 10.9, euro: false, ideal: 0.15, treatyAversion: 3, identity: 'Nicht im Euro; misstrauisch gegenüber Vertragsänderungen.' },
  { id: 'ms_se', name: 'Schweden', population: 10.6, euro: false, ideal: 0.1, identity: 'Nicht im Euro; eigene unabhängige Riksbank als Vorbild.' },
  { id: 'ms_pt', name: 'Portugal', population: 10.6, euro: true, ideal: 0.3, identity: 'Hat in der Eurokrise von der EZB profitiert; offen für ein breiteres Mandat.' },
  { id: 'ms_gr', name: 'Griechenland', population: 10.4, euro: true, ideal: 0.35, identity: 'Hohe Schulden, Erfahrung mit der Eurokrise; wünscht eine EZB, die Wachstum stützt.' },
  { id: 'ms_hu', name: 'Ungarn', population: 9.6, euro: false, ideal: 0.35, treatyAversion: 4, identity: 'Nicht im Euro; nutzt Einstimmigkeit als Hebel in anderen Streitfragen mit der EU.' },
  { id: 'ms_at', name: 'Österreich', population: 9.2, euro: true, ideal: 0.1, identity: 'Stabilitätsorientiert, eng an der Bundesbank-Tradition.' },
  { id: 'ms_bg', name: 'Bulgarien', population: 6.4, euro: false, ideal: 0.25, identity: 'Bereitet 2025 den Beitritt zum Euro vor; will keine Unsicherheit über die Regeln.' },
  { id: 'ms_dk', name: 'Dänemark', population: 6, euro: false, ideal: 0.1, treatyAversion: 3, ratificationRisk: 3, identity: 'Nicht im Euro (Ausnahme); Souveränitätsübertragungen brauchen oft ein Referendum.' },
  { id: 'ms_fi', name: 'Finnland', population: 5.6, euro: true, ideal: 0.1, identity: 'Fiskalisch streng, gegen Vergemeinschaftung und politische Geldpolitik.' },
  { id: 'ms_sk', name: 'Slowakei', population: 5.4, euro: true, ideal: 0.15, treatyAversion: 2.5, identity: 'Im Euro, aber skeptisch gegenüber Lasten für ärmere Mitglieder.' },
  { id: 'ms_ie', name: 'Irland', population: 5.3, euro: true, ideal: 0.15, ratificationRisk: 3, identity: 'Vertragsänderungen mit Souveränitätsfragen müssen in einem Referendum bestehen.' },
  { id: 'ms_hr', name: 'Kroatien', population: 3.9, euro: true, ideal: 0.25, identity: 'Seit 2023 im Euro; folgt in Vertragsfragen meist der Mehrheit.' },
  { id: 'ms_lt', name: 'Litauen', population: 2.9, euro: true, ideal: 0.15, identity: 'Stabilitätsorientiert, eng an den nordischen Partnern.' },
  { id: 'ms_si', name: 'Slowenien', population: 2.1, euro: true, ideal: 0.2, identity: 'Kleines Euro-Mitglied der Mitte.' },
  { id: 'ms_lv', name: 'Lettland', population: 1.9, euro: true, ideal: 0.15, identity: 'Stabilitätsorientiert, eng an den nordischen Partnern.' },
  { id: 'ms_ee', name: 'Estland', population: 1.4, euro: true, ideal: 0.1, identity: 'Strikte Haushalts- und Stabilitätskultur.' },
  { id: 'ms_cy', name: 'Zypern', population: 0.9, euro: true, ideal: 0.3, identity: 'Erfahrung mit der Bankenkrise 2013; offen für eine breitere Rolle der EZB.' },
  { id: 'ms_lu', name: 'Luxemburg', population: 0.7, euro: true, ideal: 0.15, identity: 'Finanzplatz; Interesse an stabilen Regeln und einer unabhängigen Notenbank.' },
  { id: 'ms_mt', name: 'Malta', population: 0.6, euro: true, ideal: 0.25, identity: 'Kleines Euro-Mitglied; folgt in Vertragsfragen meist der Mehrheit.' },
];

// G23. Fictional first model ballot (month from Jan 2025), term and support
// by family. Independent of Berlin's polls. Neither polls nor actual election dates.
// Columns: left, green, social democrats, liberals, conservatives, national conservatives, radical right.
const BALLOTS: Record<string, number[]> = {
  ms_fr: [27, 48, 14, 8, 15, 20, 10, 4, 29], ms_it: [32, 48, 8, 4, 22, 8, 11, 32, 15],
  ms_es: [29, 48, 9, 4, 32, 3, 35, 3, 14], ms_pl: [33, 48, 4, 2, 8, 9, 34, 32, 11],
  ms_ro: [45, 48, 3, 3, 26, 13, 23, 16, 16], ms_nl: [9, 48, 6, 12, 12, 16, 21, 7, 26],
  ms_be: [43, 48, 10, 8, 21, 19, 13, 16, 13], ms_cz: [10, 48, 6, 3, 8, 12, 17, 18, 36],
  ms_se: [20, 48, 8, 6, 32, 10, 24, 16, 4], ms_pt: [5, 48, 8, 4, 29, 7, 32, 3, 17],
  ms_gr: [28, 48, 19, 3, 20, 4, 37, 10, 7], ms_hu: [15, 48, 3, 3, 9, 7, 29, 3, 46],
  ms_at: [44, 48, 4, 9, 22, 10, 26, 1, 28], ms_bg: [17, 48, 4, 4, 14, 21, 29, 8, 20],
  ms_dk: [21, 48, 8, 12, 25, 27, 13, 8, 7], ms_fi: [26, 48, 9, 9, 23, 14, 22, 17, 6],
  ms_sk: [31, 48, 5, 3, 31, 22, 12, 10, 17], ms_ie: [46, 48, 24, 6, 10, 28, 24, 6, 2],
  ms_hr: [37, 48, 6, 9, 28, 6, 36, 10, 5], ms_lt: [42, 48, 3, 8, 28, 14, 22, 10, 15],
  ms_si: [14, 48, 8, 7, 14, 29, 30, 8, 4], ms_lv: [22, 48, 4, 10, 11, 17, 23, 24, 11],
  ms_ee: [25, 48, 3, 3, 13, 32, 24, 9, 16], ms_cy: [16, 48, 23, 5, 13, 12, 30, 10, 7],
  ms_lu: [35, 48, 6, 10, 21, 21, 31, 8, 3], ms_mt: [24, 48, 2, 2, 49, 1, 43, 2, 1],
};

export const FAMILIES = ['LEFT', 'G', 'SD', 'RE', 'EPP', 'ECR', 'PFE'] as const;
export const familyLabel: Record<string, string> = {
  LEFT: 'Linke', G: 'Grüne', SD: 'Sozialdemokraten', RE: 'Liberale', EPP: 'Konservative',
  ECR: 'Nationalkonservative', PFE: 'Radikale Rechte',
};

export function memberStateActors(): Actor[] {
  return MEMBER_STATES.map(spec => ({
    id: spec.id, kind: 'member_state', displayName: spec.name, identity: spec.identity, weight: spec.population,
    preferences: { ideal: { money: spec.ideal }, salience: { money: 1 } },
    traits: { euro: spec.euro ? 1 : 0, treatyAversion: spec.treatyAversion ?? 2, ratificationRisk: spec.ratificationRisk ?? 0.5 },
    election: {
      next: BALLOTS[spec.id][0], term: BALLOTS[spec.id][1],
      cabinet: { ...GOVERNMENTS[spec.id] },
      shares: Object.fromEntries(FAMILIES.map((f, i) => [f, BALLOTS[spec.id][i + 2]])),
    },
    analogue: analogueOf(GOVERNMENTS[spec.id] ?? { EPP: 1 }),
    memory: [],
  }));
}

/** The political groups of the European Parliament after the 2024 election (720 seats; constituent session, July 2024). */
const EP_GROUPS: { id: string; name: string; seats: number; family: Family | null; identity: string }[] = [
  { id: 'ep_epp', name: 'EVP', seats: 188, family: 'EPP', identity: 'Europäische Volkspartei: CDU/CSU, Forza Italia, PO, ÖVP; stärkste Fraktion.' },
  { id: 'ep_sd', name: 'S&D', seats: 136, family: 'SD', identity: 'Sozialdemokraten: SPD, PSOE, PD.' },
  { id: 'ep_pfe', name: 'Patrioten für Europa', seats: 84, family: 'PFE', identity: 'Fidesz, Rassemblement National, PVV, FPÖ.' },
  { id: 'ep_ecr', name: 'EKR', seats: 78, family: 'ECR', identity: 'Europäische Konservative und Reformer: Fratelli d’Italia, PiS, ODS.' },
  { id: 'ep_renew', name: 'Renew Europe', seats: 77, family: 'RE', identity: 'Liberale: FDP, Renaissance, VVD.' },
  { id: 'ep_greens', name: 'Grüne/EFA', seats: 53, family: 'G', identity: 'Grüne und Regionalparteien.' },
  { id: 'ep_left', name: 'Die Linke', seats: 46, family: 'LEFT', identity: 'Linke, La France insoumise, Sumar.' },
  { id: 'ep_esn', name: 'Europa der Souveränen Nationen', seats: 25, family: 'ESN', identity: 'Um die AfD.' },
  { id: 'ep_ni', name: 'Fraktionslose', seats: 33, family: null, identity: 'Ohne Fraktion (unter anderem BSW, Smer, M5S): stimmen uneinheitlich.' },
];

export function europeanParliamentActors(): Actor[] {
  return EP_GROUPS.map(group => ({
    id: group.id, kind: 'ep_group', displayName: group.name, identity: group.identity, weight: group.seats,
    preferences: { ideal: {}, salience: {} }, traits: {}, memory: [],
    ...(group.family ? { analogue: analogueOf({ [group.family]: 1 }) } : {}),
  }));
}

/** The Commission (von der Leyen II, from December 2024), resting on EPP, S&D and Renew. */
export function commissionActor(): Actor {
  return {
    id: 'eu_commission', kind: 'eu_commission', displayName: 'Europäische Kommission',
    identity: 'Die Kommission von der Leyen II: Sie allein schlägt EU-Gesetze vor und greift Initiativen der Mitgliedstaaten auf, wenn sie ihren Zielen dienen; getragen von EVP, S&D und Renew.',
    weight: 1, preferences: { ideal: {}, salience: {} }, traits: {}, memory: [],
    analogue: analogueOf({ EPP: 0.5, SD: 0.25, RE: 0.25 }),
  };
}

/** Ordinary revision of the treaties (Art. 48 TEU), with Germany's ratification by two-thirds majorities; the ordinary legislative procedure. */
export const EU_PROCEDURES: Procedure[] = [
  {
    // An EU regulation on Germany's initiative: the government pushes it, the Commission takes it up or not, Parliament and Council decide (owner, October 26).
    id: 'eu_legislation', label: 'EU-Verordnung (ordentliches Gesetzgebungsverfahren)', addendum: 'EU-Verordnung',
    legalBasis: 'Art. 289, 294 AEUV; Initiative der Bundesregierung (Art. 241 AEUV)',
    stages: [
      { kind: 'coalition', label: 'Koalitionsausschuss', rule: 'unanimity', months: 1 },
      { kind: 'cabinet', label: 'Kabinett', rule: 'formal', months: 1 },
      { kind: 'commission', label: 'Europäische Kommission (Vorschlag)', rule: 'initiative', months: 6 },
      { kind: 'european_parliament', label: 'Europäisches Parlament', rule: 'majority_cast', months: 6 },
      { kind: 'council', label: 'Rat der EU (qualifizierte Mehrheit)', rule: 'qualified_majority', months: 3 },
    ],
  },
  {
    // A Council decision on the Commission's recommendation, on Germany's request: the national escape clause of the fiscal rules (L3, October 28).
    id: 'eu_council_decision', label: 'Ratsbeschluss auf Empfehlung der Kommission', addendum: 'Ratsbeschluss',
    legalBasis: 'Art. 121 und 126 AEUV; Art. 26 der Verordnung (EU) 2024/1263; Antrag der Bundesregierung',
    stages: [
      { kind: 'coalition', label: 'Koalitionsausschuss', rule: 'unanimity', months: 1 },
      { kind: 'cabinet', label: 'Kabinett', rule: 'formal', months: 1 },
      { kind: 'commission', label: 'Europäische Kommission (Empfehlung)', rule: 'initiative', months: 2 },
      { kind: 'council', label: 'Rat der EU (qualifizierte Mehrheit)', rule: 'qualified_majority', months: 2 },
    ],
  },
  {
    id: 'eu_treaty', label: 'Änderung der EU-Verträge', legalBasis: 'Art. 48 EUV; in Deutschland Art. 23 Abs. 1 Satz 3 i. V. m. Art. 79 Abs. 2 GG',
    stages: [
      { kind: 'coalition', label: 'Koalitionsausschuss', rule: 'unanimity', months: 1 },
      { kind: 'cabinet', label: 'Kabinett', rule: 'formal', months: 1 },
      { kind: 'member_states', label: 'Regierungskonferenz der Mitgliedstaaten', rule: 'unanimity', months: 6 },
      { kind: 'bundestag', label: 'Bundestag (Zweidrittelmehrheit)', rule: 'two_thirds_members', months: 2 },
      { kind: 'bundesrat', label: 'Bundesrat (Zweidrittelmehrheit)', rule: 'two_thirds_votes', months: 1 },
      { kind: 'member_states', label: 'Ratifikation in allen Mitgliedstaaten', rule: 'ratification', months: 12 },
    ],
  },
];
