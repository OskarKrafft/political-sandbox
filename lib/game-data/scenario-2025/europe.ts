import type { Actor, Procedure } from '@/lib/types/world';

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

export function memberStateActors(): Actor[] {
  return MEMBER_STATES.map(spec => ({
    id: spec.id, kind: 'member_state', displayName: spec.name, identity: spec.identity, weight: spec.population,
    preferences: { ideal: { money: spec.ideal }, salience: { money: 1 } },
    traits: { euro: spec.euro ? 1 : 0, treatyAversion: spec.treatyAversion ?? 2, ratificationRisk: spec.ratificationRisk ?? 0.5 },
    memory: [],
  }));
}

/** Ordinary revision of the treaties (Art. 48 TEU), with Germany's ratification by two-thirds majorities. */
export const EU_PROCEDURES: Procedure[] = [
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
