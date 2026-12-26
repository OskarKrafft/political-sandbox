/**
 * The player's own model values (owner, October 2026: "everything adjustable
 * and clear; the player chooses the level of detail").
 *
 * Two kinds of values can be set:
 * - the model's coefficients (`MODEL` in constants.ts), stored as overrides in
 *   `World.settings` by path (`situation.crisisFirmness`) and read by the
 *   engine through `model(world)`;
 * - actors' traits (dispositions such as a party's fiscal discipline), changed
 *   on the actor itself (`trait.CDU.fiscalDiscipline`).
 *
 * Every change is an input logged like an assumption (`kind: 'setting'`), so
 * that replay, forecasts and explanations follow it and the final balance can
 * say that a game ran on the player's own values. Values are clamped to a
 * range around the scenario's value; nothing outside the registry can be set.
 */

import type { Actor, Person, World } from '@/lib/types/world';
import { MODEL } from './constants';

type Widen<T> = T extends number ? number : { readonly [K in keyof T]: Widen<T[K]> };
/** The model's coefficients with plain numbers (a world may override any of them). */
export type ModelConstants = Widen<typeof MODEL>;

// ------------------------------------------------------------------
// Reading the model through a world
// ------------------------------------------------------------------

const merged = new Map<string, ModelConstants>();
/** The same overrides object is read many times per month: remember its merged model by identity. */
const byObject = new WeakMap<Record<string, number>, ModelConstants>();

/** The model's coefficients as this world uses them: the defaults with the player's overrides. */
export function model(world?: { settings?: Record<string, number> } | null): ModelConstants {
  const overrides = world?.settings;
  if (!overrides) return MODEL;
  const known = byObject.get(overrides);
  if (known) return known;
  const entries = Object.entries(overrides);
  if (!entries.length) return MODEL;
  const key = JSON.stringify(entries.sort(([a], [b]) => a.localeCompare(b)));
  const cached = merged.get(key);
  if (cached) { byObject.set(overrides, cached); return cached; }
  const copy = structuredClone(MODEL) as unknown as Record<string, unknown>;
  for (const [path, value] of entries) {
    const parts = path.split('.');
    let node = copy;
    for (const part of parts.slice(0, -1)) node = node[part] as Record<string, unknown>;
    node[parts.at(-1)!] = value;
  }
  if (merged.size > 8) merged.clear();
  merged.set(key, copy as unknown as ModelConstants);
  byObject.set(overrides, copy as unknown as ModelConstants);
  return copy as unknown as ModelConstants;
}

/** Every numeric coefficient of the model by path ("legislation.commitment.high"). */
export function modelPaths(node: unknown = MODEL, prefix = ''): { path: string; value: number }[] {
  if (typeof node === 'number') return [{ path: prefix, value: node }];
  if (!node || typeof node !== 'object') return [];
  return Object.entries(node).flatMap(([key, child]) => modelPaths(child, prefix ? `${prefix}.${key}` : key));
}

function defaultAt(path: string): number | undefined {
  let node: unknown = MODEL;
  for (const part of path.split('.')) {
    if (!node || typeof node !== 'object') return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'number' ? node : undefined;
}

// ------------------------------------------------------------------
// The registry: labels, groups, ranges
// ------------------------------------------------------------------

const PRIORITY = { high: 'hohe', medium: 'mittlere', low: 'niedrige' } as const;
const INTENSITY = { low: 'niedrig', medium: 'mittel', high: 'hoch' } as const;
const PROCEDURE: Record<string, string> = {
  executive: 'Verordnung', party_statute: 'Satzungsänderung', federal_law: 'Einspruchsgesetz', budget_law: 'Haushaltsgesetz',
  emergency_budget: 'Nachtragshaushalt mit Notlage', consent_law: 'Zustimmungsgesetz', constitutional_amendment: 'Grundgesetzänderung', eu_treaty: 'EU-Vertragsänderung',
};

/** Groups of the model in the order the settings panel shows them, each with its German label. */
export const SETTING_GROUPS = [
  { id: 'situation', label: 'Grundhaltung × Lage' },
  { id: 'legislation', label: 'Gesetzgebung' },
  { id: 'coalition', label: 'Koalition und Partei' },
  { id: 'voters', label: 'Wählerinnen und Wähler' },
  { id: 'media', label: 'Medien und Botschaften' },
  { id: 'problems', label: 'Probleme und Kompetenz' },
  { id: 'lobby', label: 'Verbände' },
  { id: 'fiscal', label: 'Konjunktur und Haushalt' },
  { id: 'climate', label: 'Klima und Emissionen' },
  { id: 'monetary', label: 'Geldpolitik der EZB' },
  { id: 'shocks', label: 'Schocks' },
  { id: 'world', label: 'Welt und Sicherheit' },
  { id: 'parties', label: 'Parteien (Grundhaltungen)' },
  { id: 'wings', label: 'Parteiflügel' },
  { id: 'outlets', label: 'Medien (Akteure)' },
  { id: 'member_states', label: 'EU-Mitgliedstaaten' },
  { id: 'people', label: 'Personal' },
  { id: 'persons', label: 'Personen (Fähigkeiten und Haltung)' },
  { id: 'figures', label: 'Köpfe der anderen Parteien' },
  { id: 'persons_agency', label: 'Personen als Akteure' },
  { id: 'parties_agency', label: 'Parteien als Akteure' },
  { id: 'power', label: 'Machtfragen (Regeln des Wettbewerbs)' },
  { id: 'game_master', label: 'Game Master' },
  { id: 'bargains', label: 'Tauschgeschäft (Suche)' },
] as const;
export type SettingGroup = typeof SETTING_GROUPS[number]['id'];

/** German labels of the model's coefficients, by path, with their group. */
const LABELS: Record<string, [SettingGroup, string]> = {
  'record.halfLife': ['voters', 'Bilanz der Gesetze: Monate, bis die Hälfte der Entlastung einer Regel als Erfolg zählt'],
  'record.approvalWeight': ['voters', 'Bilanz der Gesetze: Gewicht für die Zustimmung zur Regierung'],
  'record.partyWeight': ['voters', 'Bilanz der Gesetze: Gewicht für die Parteien, deren Gesetze es sind und die das Ressort führen'],
  'record.authorShare': ['voters', 'Bilanz der Gesetze: Anteil des Erfolgs, den die Partei des Gesetzes für sich verbucht (Rest: das Ressort)'],
  'record.announcedShare': ['voters', 'Bilanz der Gesetze: Anteil der Entlastung, den Wähler einem beschlossenen, noch nicht wirksamen Gesetz schon anrechnen'],
  'unity.approvalWeight': ['voters', 'Geschlossenheit: Zustimmung, die eine Koalition je 100 Punkte Stabilität unter (oder über) ihrem Start verliert (gewinnt)'],
  'promises.halfLife': ['voters', 'Wahlversprechen: Monate, bis Wähler einen Bruch zur Hälfte vergessen'],
  'promises.voterWeight': ['voters', 'Wahlversprechen: Abzug je Bruch bei eng verbundenen Wählern (Logit)'],
  'promises.othersShare': ['voters', 'Wahlversprechen: Anteil, den auch ungebundene Wähler anrechnen'],
  'emissions.adjustMonths': ['climate', 'Emissionen: Monate, bis Menschen und Bestände einer Regel folgen'],
  'emissions.releaseMonth': ['climate', 'Emissionen: Monat der Emissions- und Projektionsdaten des Umweltbundesamts'],
  'emissions.residualPct': ['climate', 'Emissionen: Rest bei Treibhausgasneutralität, den Senken aufnehmen (% von 1990)'],
  'health.healthExcessPct': ['fiscal', 'Krankenversicherung: Wachstum der Ausgaben über der Lohnsumme (% im Jahr)'],
  'health.careExcessPct': ['fiscal', 'Pflegeversicherung: Wachstum der Ausgaben über der Lohnsumme (% im Jahr)'],
  'health.careMinReserveMonths': ['fiscal', 'Pflegeversicherung: Mindestrücklage (Monatsausgaben); darunter leiht der Bund'],
  'health.rateStep': ['fiscal', 'Krankenversicherung: Schrittweite des Zusatzbeitrags (Punkte)'],
  'laender.standingMood': ['parties_agency', 'Länderchefs: Zustimmung je Punkt, den ihre Partei bundesweit gewinnt oder verliert'],
  'laender.standingWear': ['parties_agency', 'Länderchefs: Zustimmung, die jedes Amtsjahr kostet'],
  'laender.standingCuts': ['parties_agency', 'Länderchefs: Zustimmung je Prozent Kürzungen der Länder'],
  'laender.standingMonths': ['parties_agency', 'Länderchefs: Monate, in denen die Zustimmung ihrer Bilanz folgt'],
  'people.relationHalfLife': ['people', 'Beziehungen: Monate, bis die Hälfte eines Grolls oder einer Bindung vergessen ist'],
  'people.grudgeReplaced': ['people', 'Beziehungen: Groll gegen die Person, für die man das Amt verliert'],
  'people.grudgePassedOver': ['people', 'Beziehungen: Groll gegen die Person, für die man übergangen wird'],
  'people.grudgeContest': ['people', 'Beziehungen: Groll zwischen Herausforderer und Vorsitz'],
  'people.grudgeCriticism': ['people', 'Beziehungen: Groll nach öffentlicher Kritik'],
  'people.bondSupport': ['people', 'Beziehungen: Bindung, wenn jemand dem Vorsitz den Rücken stärkt'],
  'people.rivalryThreshold': ['people', 'Beziehungen: ab hier Rivalität'],
  'people.reconcileGain': ['people', 'Aussprache: Annäherung beider Seiten bei bester Verhandlungskunst'],
  'people.reconcileCooldown': ['people', 'Aussprache: Monate, bis dieselben zwei wieder an einen Tisch kommen'],
  'people.bridgeShare': ['people', 'TV-Interview: wie weit eine Brücke auf den Partner zugeht'],
  'people.sharpenStep': ['people', 'TV-Interview: wie weit eine Zuspitzung über das Programm hinausgeht'],
  'people.rivalryCriticism': ['people', 'Rivalität: Gewicht auf dem Motiv, den Vorsitz zu kritisieren'],
  'people.rivalryChallenge': ['people', 'Rivalität: Gewicht auf dem Motiv, den Vorsitz herauszufordern'],
  'people.rivalrySatisfaction': ['people', 'Rivalität: Zufriedenheit je Monat, in dem ein Rivale höher steht'],
  'people.rivalryCapacity': ['people', 'Rivalität: Gestaltungskraft je Paar von Rivalen im Amt'],
  'people.rivalryCapacityMax': ['people', 'Rivalität: höchstens so viel Gestaltungskraft'],
  'people.scandalRate': ['people', 'Skandale (nur fiktive Talente): Wahrscheinlichkeit je Monat bei Beliebtheit 50'],
  'people.scandalPopularity': ['people', 'Skandale: Verlust an Beliebtheit'],
  'people.scandalLasting': ['people', 'Skandale: dauerhafter Verlust an Ansehen'],
  'people.scandalCooldown': ['people', 'Skandale: Monate bis zum nächsten möglichen'],
  'people.scandalResign': ['people', 'Skandale: Druck zum Rücktritt aus dem Amt'],
  'euFiscal.assessmentMonth': ['fiscal', 'EU-Fiskalregeln: Monat der Bewertung durch die Kommission'],
  'euFiscal.edpPremium': ['fiscal', 'EU-Defizitverfahren: Aufschlag auf die Rendite von Bundesanleihen (Prozentpunkte)'],
  'pensions.pensionerGrowth': ['fiscal', 'Rente: Wachstum der Zahl der Renten im Jahr (%)'],
  'pensions.contributorGrowth': ['fiscal', 'Rente: Wachstum der Zahl der Beitragszahler im Jahr (%)'],
  'pensions.corridorLow': ['fiscal', 'Rente: Untergrenze der Rücklage (Monatsausgaben)'],
  'pensions.corridorHigh': ['fiscal', 'Rente: Obergrenze der Rücklage (Monatsausgaben)'],
  'pensions.grantRateElasticity': ['fiscal', 'Rente: Bundeszuschuss je relativer Änderung des Beitragssatzes'],
  'pensions.rateStep': ['fiscal', 'Rente: Schrittweite des Beitragssatzes (Punkte)'],
  'pensions.agePensioners': ['fiscal', 'Rente: weniger Renten je Jahr späteren Renteneintritts (Anteil)'],
  'pensions.ageContributors': ['fiscal', 'Rente: mehr Beitragszahler je Jahr späteren Renteneintritts (Anteil)'],
  'pensions.ageEurPerYear': ['fiscal', 'Rente: Rentenverlust je Jahr späteren Renteneintritts (€ je Haushalt und Jahr)'],
  'pensions.agePhaseIn': ['fiscal', 'Rente: so viele Jahre rückt das geltende Rentenalter jeden Januar auf das gesetzliche zu'],
  'pensions.laborCostPressure': ['fiscal', 'Rente: Problemdruck Wirtschaft je Beitragspunkt über dem Start'],
  'pensions.employeeEurPerPoint': ['fiscal', 'Rente: Arbeitnehmeranteil je Beitragspunkt (€ je Haushalt und Jahr)'],
  'pensions.employerEurPerPoint': ['fiscal', 'Rente: Arbeitgeberanteil je Beitragspunkt (€ je Haushalt und Jahr)'],
  'broadcasting.independenceLine': ['media', 'Rundfunk: bis zu diesem Anteil Staatsnaher bleiben die Gremien plural'],
  'broadcasting.captureTone': ['media', 'Rundfunk: wie weit ein abhängiger Sender zugunsten derer berichtet, die seine Gremien besetzen'],
  'broadcasting.reachElasticity': ['media', 'Rundfunk: Reichweite je Anteil des Beitrags (Elastizität)'],
  'broadcasting.maxReach': ['media', 'Rundfunk: höchste Reichweite gegenüber dem Start'],
  'broadcasting.powerWeight': ['power', 'Machtfrage Rundfunk: Wert der vollen Kontrolle über einen Sender mit dem ganzen Publikum'],
  'norms.attemptShare': ['power', 'Normbrüche: Gewicht eines Versuchs (Anteil eines beschlossenen Gesetzes)'],
  'norms.halfLife': ['power', 'Normbrüche: Monate, bis Wählerinnen und Wähler die Hälfte vergessen haben'],
  'norms.voterWeight': ['voters', 'Normbrüche: Nutzenabzug je Punkt der Bilanz einer Partei (bei voller Verpflichtung auf demokratische Normen)'],
  'norms.protestThreshold': ['lobby', 'Zivilgesellschaft: protestiert ab diesem Vorteil des Urhebers in Machtfragen'],
  'norms.protestScale': ['lobby', 'Zivilgesellschaft: Stärke des Protests je Punkt des Vorteils'],
  proximityWeight: ['voters', 'Gewicht der inhaltlichen Nähe zu einer Partei'],
  competenceWeight: ['voters', 'Gewicht der zugeschriebenen Kompetenz'],
  partyMediaWeight: ['voters', 'Gewicht der Berichterstattung über Parteien'],
  mobilisationWeight: ['voters', 'Gewicht der Mobilisierung'],
  approvalPositionWeight: ['voters', 'Zustimmung: Gewicht des Regierungskurses'],
  approvalProblemWeight: ['voters', 'Zustimmung: Gewicht der Problemlage'],
  approvalMediaWeight: ['voters', 'Zustimmung: Gewicht der Medien'],
  approvalAttrition: ['voters', 'Abnutzung im Amt pro Monat (zu Beginn der Amtszeit)'],
  approvalHoneymoonMonths: ['voters', 'Abnutzung im Amt: Monate, bis die Schonzeit vorbei ist und die Abnutzung abflacht'],
  accountability: ['voters', 'Anteil des Regierungshandelns am Bild einer Regierungspartei'],
  ministryResponsibility: ['voters', 'Verantwortung des Ressorts für sein Thema'],
  credibilityGap: ['voters', 'Abschlag für Worte ohne Taten'],
  minimumCredibility: ['voters', 'Mindestglaubwürdigkeit einer Botschaft'],
  salienceProblemBase: ['voters', 'Grundwichtigkeit eines Themas'],
  salienceMediaBoost: ['voters', 'Wichtigkeit durch Medienpräsenz'],
  fiscalCostPressure: ['problems', 'Haushaltsdruck je Mrd. € Programmkosten'],
  problemTaper: ['problems', 'Abflachen nahe am Rand'],
  competenceProblemSensitivity: ['problems', 'Kompetenz: Reaktion auf die Problemlage'],
  competenceMediaSensitivity: ['problems', 'Kompetenz: Reaktion auf die Medien'],
  competenceReversion: ['problems', 'Kompetenz: Rückkehr zum Startwert pro Monat'],
  profileHalfLife: ['media', 'Halbwertszeit von Botschaften (Monate)'],
  memoryHalfLife: ['coalition', 'Halbwertszeit des Gedächtnisses (Monate)'],
  mobilisationDecay: ['media', 'Verbleib der Mobilisierung pro Monat'],
  narrativeFloor: ['media', 'Aufmerksamkeit, unter der eine Geschichte endet'],
  saturation: ['media', 'Sättigung bei wiederholten Geschichten'],
  criticTone: ['media', 'Ton über die Regierung, wenn die Opposition sie zur Rede stellt'],
  criticToneAgreement: ['media', 'So viel härter urteilt ein Medium über die Regierung, das die Forderung der Opposition teilt'],
  wingPositionWeight: ['coalition', 'Flügel: Gewicht des Parteikurses'],
  wingProfileWeight: ['coalition', 'Flügel: Gewicht des Profils gegenüber dem Partner'],
  wingPollWeight: ['coalition', 'Flügel: Gewicht der Umfragen'],
  wingInertiaFactor: ['coalition', 'Flügel: Trägheit'],
  partnerPolicyWeight: ['coalition', 'Partner: Gewicht der Politik'],
  partnerInertiaFactor: ['coalition', 'Partner: Trägheit'],
  stabilityPartnerWeight: ['coalition', 'Stabilität: Gewicht der Zufriedenheit des Partners'],
  stabilityMembersWeight: ['coalition', 'Stabilität: Gewicht der Mitglieder'],
  stabilityInertiaFactor: ['coalition', 'Stabilität: Trägheit'],
  shockProbability: ['shocks', 'Wahrscheinlichkeit eines Schocks pro Monat'],
  shockMin: ['shocks', 'Kleinste Stärke eines Schocks'],
  shockMax: ['shocks', 'Größte Stärke eines Schocks'],
  profileMaxStrength: ['media', 'Größte Stärke eines Profils'],
  'legislation.organisingWeight': ['legislation', 'Wie stark Parteien den künftigen Einfluss von Verbänden abwägen'],
  'legislation.policyWeight': ['legislation', 'Gewicht der Politik'],
  'legislation.coalitionBase': ['legislation', 'Grundwohlwollen im Koalitionsausschuss'],
  'legislation.goodwillWeight': ['legislation', 'Gewicht des Koalitionsklimas'],
  'legislation.memoryWeight': ['legislation', 'Gewicht früherer Zugeständnisse und Konflikte'],
  'legislation.oppositionReluctance': ['legislation', 'Zurückhaltung der Opposition'],
  'legislation.abstainBand': ['legislation', 'Spanne, in der sich Akteure enthalten'],
  'legislation.dayForm': ['legislation', 'Tagesform im Koalitionsausschuss: so weit kann ein knappes Urteil am Tag der Entscheidung kippen'],
  'legislation.conferenceMoodWeight': ['legislation', 'Parteitag: Gewicht der Stimmung'],
  'legislation.fiscalWeight': ['legislation', 'Gewicht der Haushaltsdisziplin'],
  'legislation.fiscalBaseShare': ['legislation', 'Kosten zählen auch bei Spielraum (Anteil)'],
  'legislation.laenderRevenueTolerance': ['legislation', 'Länder: tolerierter Einnahmeausfall (Mrd. €)'],
  'legislation.laenderRevenueWeight': ['legislation', 'Länder: Gewicht der Einnahmen'],
  'legislation.lawStory': ['media', 'Aufmerksamkeit für ein beschlossenes Gesetz'],
  'legislation.lawToneAgreement': ['media', 'So sehr folgt der Ton über ein beschlossenes Gesetz der Linie des Mediums'],
  'legislation.defeatStory': ['media', 'Aufmerksamkeit für ein gescheitertes Regierungsgesetz'],
  'legislation.defeatTone': ['media', 'Ton über ein gescheitertes Regierungsgesetz'],
  'legislation.defeatToneAgreement': ['media', 'So viel milder urteilt ein Medium, das das Gesetz wollte'],
  'organisation.maxMonthlyChange': ['lobby', 'Verbände: Mitglieder ändern sich höchstens um diesen Anteil im Monat'],
  'organisation.minFactor': ['lobby', 'Verbände: kleinste Kampagnenstärke durch Mitgliederschwund (× Start)'],
  'organisation.maxFactor': ['lobby', 'Verbände: größte Kampagnenstärke durch Mitgliederzuwachs (× Start)'],
  'organisation.minFunding': ['lobby', 'Verbände: Anteil der Kosten einer vollen Kampagne, den die Kasse mindestens decken muss'],
  'organisation.sayReach': ['lobby', 'Mitbestimmung: wie viel mehr Menschen dieselbe Werbung mit einem Rat erreicht (×)'],
  'organisation.sayCostCut': ['lobby', 'Mitbestimmung: um diesen Anteil kostet Mitmachen mit einem Rat weniger'],
  'organisation.sayGround': ['lobby', 'Mitbestimmung: ab diesem Anteil der Betroffenen kämpfen Verbände mit voller Kraft darum'],
  'organisation.maxFocus': ['lobby', 'Verbände: größter Teil der Werbung, der gezielt dorthin geht, wo Menschen mitreden'],
  'organisation.focusStep': ['lobby', 'Verbände: Teil der Werbung, der im Monat verlagert wird'],
  'organisation.lawResponse': ['lobby', 'Verbände: wie stark ein gewonnenes oder verlorenes Gesetz die Eintritte ändert'],
  'organisation.lawHalfLife': ['lobby', 'Verbände: Monate, bis die Hälfte dieser Wirkung verflogen ist'],
  'lobby.controlStake': ['lobby', 'Verbände: Gewicht der Kontrolle über öffentliche Wohnungen (in Einheiten der Schwelle)'],
  'alliances.term': ['lobby', 'Bündnisse: Laufzeit in Monaten'],
  'alliances.campaigns': ['lobby', 'Bündnisse: was der Verband einsetzt (in Kampagnen seiner Kasse)'],
  'alliances.reserve': ['lobby', 'Bündnisse: was er für eigene Kampagnen zurückhält (in Kampagnen)'],
  'alliances.worth': ['lobby', 'Bündnisse: was das versprochene Gesetz dem Verband wert sein muss'],
  'alliances.opposition': ['lobby', 'Bündnisse: Gewicht des Wortes einer Partei ohne Regierungsamt'],
  'alliances.kept': ['lobby', 'Bündnisse: Gewicht des Wortes einer Partei, die zuletzt Wort hielt'],
  'alliances.grudge': ['lobby', 'Bündnisse: Monate, die ein gebrochenes Wort nachwirkt'],
  'alliances.delivery': ['lobby', 'Bündnisse: Monate vor der Frist, ab denen Parteien das Versprochene einbringen'],
  'voters.halfLife': ['parties_agency', 'Eigene Wähler: Monate, bis eine Partei die Hälfte dessen hört, was sich bei ihnen geändert hat'],
  'voters.weight': ['parties_agency', 'Eigene Wähler: Gewicht ihres Vorteils im Urteil einer Partei, die ihnen ganz folgt'],
  'voters.max': ['parties_agency', 'Eigene Wähler: wie weit sie das Urteil über ein Gesetz höchstens verschieben'],
  'voters.voice': ['parties_agency', 'Eigene Wähler: wie viel lauter ein Wunsch wird, wenn der Verband dahinter doppelt so viele Mitglieder hat'],
  'voters.livedHalfLife': ['parties_agency', 'Gewöhnung: Monate, bis ein neuer Kurs zur Hälfte als der gilt, mit dem man lebt'],
  'experience.learning': ['problems', 'Erfahrung: wie schnell Menschen aus gelieferten oder fehlenden Wohnungen lernen'],
  'experience.halfLife': ['problems', 'Erfahrung: Monate, bis die Hälfte davon verblasst ist'],
  'experience.promiseMonths': ['problems', 'Erfahrung: Monate, die eine Ankündigung am Ergebnis gemessen wird'],
  'experience.positionShift': ['problems', 'Erfahrung: wie weit sie verschiebt, was Menschen wollen (Skala 0–1)'],
  'experience.joins': ['problems', 'Erfahrung: wie stark sie Eintritte in Verbände ändern kann'],
  'experience.notice': ['problems', 'Erfahrung: ab welcher Veränderung die Monatsbilanz davon berichtet'],
  'housing.spareCapacity': ['problems', 'Wohnungsbau: freie Kapazität der Bauwirtschaft (Tsd. Wohnungen im Jahr)'],
  'housing.bindingCost': ['problems', 'Wohnungsbau: wie stark längere Mietbindungen eine Wohnung verteuern (Exponent)'],
  'housing.affordableShare': ['problems', 'Wohnungsbau: Anteil der Entlastung, der mit der Mietbindung endet'],
  'lobby.threshold': ['lobby', 'Schwelle für eine Kampagne (€ pro Haushalt und Monat)'],
  'lobby.weight': ['lobby', 'Druck einer Kampagne auf nahe Parteien'],
  'lobby.intensity': ['lobby', 'Aufmerksamkeit einer Kampagne'],
  'lobby.intensityPerStrength': ['lobby', 'Zusätzliche Aufmerksamkeit je Stärke'],
  'fiscal.gapPersistence': ['fiscal', 'Beharrung der Produktionslücke pro Monat'],
  'fiscal.shockOutput': ['fiscal', 'Wirtschaftsschock: Wirkung auf die Produktionslücke'],
  'fiscal.energyShockOutput': ['fiscal', 'Energiepreise: Verlust an Produktionslücke bei 100 % über dem Start'],
  'fiscal.energyShockInflation': ['fiscal', 'Energiepreise: Inflation bei einem Anstieg um 100 %'],
  'subnational.cycle': ['fiscal', 'Länder und Kommunen: Einnahmen je Punkt Produktionslücke (%)'],
  'subnational.consolidationMonths': ['fiscal', 'Länder: Monate, in denen sie eine Lücke über der Schuldenbremse schließen'],
  'subnational.municipalShare': ['fiscal', 'Kommunen: Anteil an Mehreinnahmen der Länder aus Bundesregeln'],
  'subnational.socialSensitivity': ['fiscal', 'Kommunen: Sozialausgaben je Punkt Arbeitslosigkeit über dem Start (%)'],
  'subnational.investmentPressure': ['fiscal', 'Kommunen: Problemdruck Infrastruktur je Punkt Defizitquote über dem Start'],
  'subnational.schoolPressure': ['fiscal', 'Länder: Problemdruck Bildung je Prozent der Ausgaben, die die Schuldenbremse kürzt'],
  'subnational.stressTolerance': ['legislation', 'Länder: weniger Toleranz für Einnahmeausfälle je Punkt Defizitquote über dem Start (Anteil)'],
  'trade.usShare': ['fiscal', 'Handel: Anteil der USA an den deutschen Exporten'],
  'trade.tariffElasticity': ['fiscal', 'Handel: Exportverlust in die USA je Prozentpunkt Zoll (%)'],
  'trade.fxElasticity': ['fiscal', 'Handel: Exportverlust je Prozent Aufwertung des Euro'],
  'trade.foreignElasticity': ['fiscal', 'Handel: Exportgewinn je Punkt Produktionslücke im übrigen Euroraum'],
  'trade.adjustment': ['fiscal', 'Handel: monatliche Anpassung der Exporte'],
  'trade.valueAddedShare': ['fiscal', 'Handel: Wertschöpfung in Exporten (Anteil am BIP)'],
  'trade.fxRate': ['fiscal', 'Wechselkurs: Aufwertung je Punkt EZB-Zins über dem Start (%)'],
  'trade.fxCredibility': ['fiscal', 'Wechselkurs: Abwertung je verlorenem Punkt Glaubwürdigkeit der EZB (%)'],
  'trade.fxAdjustment': ['fiscal', 'Wechselkurs: monatliche Anpassung'],
  'trade.importPassThrough': ['fiscal', 'Wechselkurs: Inflation je Prozent Abwertung (Importpreise)'],
  'trade.tariffDecay': ['fiscal', 'US-Zölle: monatliches Abklingen (Verhandlungen)'],
  'trade.energyDecay': ['fiscal', 'Energiepreise: monatliches Abklingen'],
  'trade.industryPressure': ['fiscal', 'Handel: Problemdruck Industrie je Prozent Exporte unter Trend'],
  'trade.energyPressure': ['fiscal', 'Energiepreise: Problemdruck Energie je 100 % über dem Start'],
  'geo.otherEuropeAidBn': ['world', 'Ukraine: Militärhilfe des übrigen Europas (Mrd. € im Jahr)'],
  'geo.usAidBn': ['world', 'Ukraine: Militärhilfe der USA beim Engagement des Starts (Mrd. € im Jahr)'],
  'geo.longRangeWeight': ['world', 'Ukraine: Mehrwirkung der Hilfe mit weitreichenden Waffen (Taurus)'],
  'geo.ukraineSupport': ['world', 'Ukraine: Lage je 100 % mehr westlicher Unterstützung'],
  'geo.ukraineRussia': ['world', 'Ukraine: Lage je Punkt russischen Drucks über dem Start'],
  'geo.ukraineAdjust': ['world', 'Ukraine: monatliche Anpassung der Lage'],
  'geo.russiaWeakness': ['world', 'Russland: mehr Druck je Punkt, den die Ukraine schwächer ist'],
  'geo.russiaUs': ['world', 'Russland: mehr Druck je Punkt weniger US-Engagement'],
  'geo.russiaDeterrence': ['world', 'Russland: weniger Druck je Punkt Abschreckung über dem Start'],
  'geo.russiaAdjust': ['world', 'Russland: monatliche Anpassung des Drucks'],
  'geo.hybridAid': ['world', 'Hybride Angriffe: mehr je 100 % mehr deutscher Hilfe'],
  'geo.hybridLongRange': ['world', 'Hybride Angriffe: mehr bei Lieferung weitreichender Waffen'],
  'geo.hybridDeterrence': ['world', 'Hybride Angriffe: weniger je Punkt Abschreckung über dem Start'],
  'geo.hybridRelation': ['world', 'Hybride Angriffe: weniger je Punkt besserer Beziehung zu Moskau'],
  'geo.hybridAdjust': ['world', 'Hybride Angriffe: monatliche Anpassung'],
  'geo.natoDemandPct': ['world', 'NATO: Verteidigungsausgaben, die das Bündnis verlangt (% des BIP)'],
  'geo.usDefence': ['world', 'USA: weniger Druck je Punkt Abschreckung über dem Start'],
  'geo.usRelation': ['world', 'USA: weniger Druck je Punkt besserer Beziehung'],
  'geo.usCounter': ['world', 'USA: Reaktion auf EU-Gegenzölle von 25 %'],
  'geo.usAdjust': ['world', 'USA: monatliche Anpassung des Drucks'],
  'geo.usTariffStep': ['world', 'USA: Zollpunkte je Monat und Punkt Druck über dem Start'],
  'geo.commitmentPressure': ['world', 'USA: weniger Engagement in Europa je Punkt Druck'],
  'geo.commitmentRelation': ['world', 'USA: mehr Engagement je Punkt besserer Beziehung'],
  'geo.commitmentAdjust': ['world', 'USA: monatliche Anpassung des Engagements'],
  'geo.chinaDerisk': ['world', 'China: mehr Spannung je Punkt De-Risking über dem Start'],
  'geo.chinaRelation': ['world', 'China: weniger Spannung je Punkt besserer Beziehung'],
  'geo.chinaAdjust': ['world', 'China: monatliche Anpassung der Spannung'],
  'geo.controlsDecay': ['world', 'China: monatliches Abklingen von Exportkontrollen'],
  'geo.controlsOutput': ['world', 'China: Verlust an Produktionslücke bei vollen Exportkontrollen (Punkte)'],
  'geo.resilience': ['world', 'China: Anteil des Schadens, den volles De-Risking abfängt'],
  'geo.chinaShare': ['world', 'Handel: Anteil Chinas an den deutschen Exporten'],
  'geo.tensionExports': ['world', 'Handel: Exportverlust nach China je Punkt Spannung (%)'],
  'geo.threatPressure': ['world', 'Problemdruck Sicherheit je Punkt Bedrohung über dem Start'],
  'geo.warPressure': ['world', 'Problemdruck Krieg je Punkt Lage über dem Start'],
  'geo.refugeePressure': ['world', 'Problemdruck Migration je Punkt, den die Ukraine schwächer ist'],
  'geo.relationHalfLife': ['world', 'Beziehungen: Monate, bis die Hälfte einer Geste vergessen ist'],
  'geo.crisisRate': ['world', 'Krisen: Faktor auf ihre Wahrscheinlichkeit'],
  'geo.counterTariffInflation': ['world', 'Gegenzölle: Inflation je Zollpunkt bei Einführung'],
  'abroad.civilScaleBn': ['world', 'Ukraine: zivile Hilfe, ab der der Nutzen nachlässt (Mrd. €)'],
  'abroad.farShare': ['world', 'Ukraine: Anteil ziviler Opfer durch weitreichende Waffen'],
  'abroad.frontHarm': ['world', 'Ukraine: mehr zivile Opfer nahe der Front je Punkt schwächerer Lage'],
  'abroad.airDefence': ['world', 'Ukraine: weniger Opfer durch Luftabwehr je 100 % mehr Militärhilfe'],
  'abroad.protection': ['world', 'Ukraine: weniger Opfer durch volle zivile Hilfe'],
  'abroad.harmAdjust': ['world', 'Ukraine: monatliche Anpassung der zivilen Opfer'],
  'abroad.groundPct': ['world', 'Ukraine: Gebietsverlust im Monat bei der Lage vom Start (Prozentpunkte)'],
  'abroad.groundSlope': ['world', 'Ukraine: schnellerer Gebietsverlust je Punkt schwächerer Lage'],
  'abroad.withdrawalAdjust': ['world', 'Ukraine: monatlicher Abzug nach einer Einigung'],
  'abroad.strikeServices': ['world', 'Ukraine: Versorgung, die 100 % mehr Angriffe kosten'],
  'abroad.civilServices': ['world', 'Ukraine: Versorgung durch volle zivile Hilfe'],
  'abroad.airServices': ['world', 'Ukraine: Versorgung durch Luftabwehr je 100 % mehr Militärhilfe'],
  'abroad.servicesAdjust': ['world', 'Ukraine: monatliche Anpassung der Versorgung'],
  'abroad.displacedHarm': ['world', 'Ukraine: Vertriebene je 100 % mehr zivile Opfer'],
  'abroad.displacedServices': ['world', 'Ukraine: Vertriebene bei Ausfall aller Versorgung'],
  'abroad.displacedOccupied': ['world', 'Ukraine: Vertriebene je neu besetztem Gebiet'],
  'abroad.fleeAdjust': ['world', 'Ukraine: monatliche Anpassung, wenn Menschen fliehen'],
  'abroad.returnAdjust': ['world', 'Ukraine: monatliche Anpassung, wenn Menschen zurückkehren'],
  'abroad.unguaranteed': ['world', 'Waffenruhe: Vertrauen ohne Garantie'],
  'abroad.economyServices': ['world', 'Ukraine: Wirtschaft je Punkt Versorgung'],
  'abroad.economyDisplaced': ['world', 'Ukraine: Wirtschaft je Prozent mehr Vertriebene'],
  'abroad.trucePayoff': ['world', 'Ukraine: Wirtschaft in einer gesicherten Waffenruhe'],
  'abroad.economyAdjust': ['world', 'Ukraine und Russland: monatliche Anpassung der Wirtschaft'],
  'abroad.civilState': ['world', 'Ukraine: Staat durch volle zivile Hilfe'],
  'abroad.armsState': ['world', 'Ukraine: Staat je 100 % mehr Militärhilfe'],
  'abroad.stateEconomy': ['world', 'Ukraine und Russland: Staat je Punkt Wirtschaft'],
  'abroad.stateOccupied': ['world', 'Ukraine: Staat je Prozentpunkt besetztes Gebiet'],
  'abroad.stateAdjust': ['world', 'Ukraine, Russland, China: monatliche Anpassung des Staates'],
  'abroad.stateFront': ['world', 'Ukraine: Lage an der Front je 100 % Staat'],
  'abroad.peopleHarm': ['world', 'Ukraine: Leben der Menschen je 100 % mehr Opfer'],
  'abroad.peopleServices': ['world', 'Ukraine: Leben der Menschen je Punkt Versorgung'],
  'abroad.peopleOccupied': ['world', 'Ukraine: Leben der Menschen je Prozentpunkt besetztes Gebiet'],
  'abroad.peopleDisplaced': ['world', 'Ukraine: Leben der Menschen je Prozent mehr Vertriebene'],
  'abroad.peopleAdjust': ['world', 'Monatliche Anpassung: Leben der Menschen und Chinas Industrie'],
  'abroad.warDrain': ['world', 'Russland: Wirtschaft je 100 % mehr Krieg'],
  'abroad.supportDrain': ['world', 'Russland: Wirtschaft je 100 % mehr westliche Hilfe'],
  'abroad.reliefPayoff': ['world', 'Russland: Wirtschaft, wenn Sanktionen fallen'],
  'abroad.warControl': ['world', 'Russland: Zugriff des Staates je 100 % mehr Krieg'],
  'abroad.warBurden': ['world', 'Russland: Leben der Menschen je 100 % mehr Krieg'],
  'abroad.peopleEconomy': ['world', 'Russland: Leben der Menschen je Punkt Wirtschaft'],
  'abroad.truceEffort': ['world', 'Russland: Kriegsaufwand in einer Waffenruhe'],
  'abroad.economyPressure': ['world', 'Russland: weniger Druck je 100 % schwächerer Wirtschaft'],
  'abroad.trucePressure': ['world', 'Russland: weniger Druck in einer Waffenruhe'],
  'abroad.truceIntensity': ['world', 'Waffenruhe: verbleibende Gewalt'],
  'abroad.surgeIndustry': ['world', 'China: Industrie in einer vollen Exportwelle'],
  'abroad.tariffBite': ['world', 'China: was EU-Zölle von 100 % davon nehmen'],
  'abroad.tensionIndustry': ['world', 'China: Industrie je Punkt Spannung'],
  'abroad.surgeSubsidies': ['world', 'China: Staat, was Subventionen in einer vollen Exportwelle kosten'],
  'abroad.surgeWages': ['world', 'China: Leben der Menschen in einer vollen Exportwelle'],
  'abroad.talksBase': ['world', 'Verhandlungen: Wahrscheinlichkeit im Monat'],
  'abroad.talksUs': ['world', 'Verhandlungen: häufiger je Punkt weniger Engagement der USA'],
  'abroad.talkMonths': ['world', 'Verhandlungen: Monate bis zur Entscheidung'],
  'abroad.guaranteeBase': ['world', 'Garantie: Wert ohne Weiteres'],
  'abroad.guaranteeDeterrence': ['world', 'Garantie: Wert je Punkt Abschreckung'],
  'abroad.guaranteeSupport': ['world', 'Garantie: Wert je 100 % mehr Militärhilfe'],
  'abroad.kyivBase': ['world', 'Kyjiw: Bereitschaft zu einer Einigung'],
  'abroad.kyivExhaustion': ['world', 'Kyjiw: Erschöpfung je Punkt schwächerer Lage'],
  'abroad.kyivConfidence': ['world', 'Kyjiw: Hoffnung auf mehr je Punkt besserer Lage'],
  'abroad.kyivSuffering': ['world', 'Kyjiw: Gewicht dessen, was die Menschen ertragen'],
  'abroad.kyivLand': ['world', 'Kyjiw: gegen den Verlust der besetzten Gebiete'],
  'abroad.kyivReturn': ['world', 'Kyjiw: für die Rückgabe der Gebiete'],
  'abroad.kyivGuarantee': ['world', 'Kyjiw: Gewicht einer glaubwürdigen Garantie'],
  'abroad.kyivAlone': ['world', 'Kyjiw: gegen eine Einigung ohne Garantie'],
  'abroad.kyivRelief': ['world', 'Kyjiw: gegen das Ende der Sanktionen'],
  'abroad.moscowBase': ['world', 'Moskau: Bereitschaft zu einer Einigung'],
  'abroad.moscowLand': ['world', 'Moskau: für das eroberte Gebiet'],
  'abroad.moscowLoss': ['world', 'Moskau: gegen einen Abzug'],
  'abroad.moscowWinning': ['world', 'Moskau: gegen ein Ende, solange es vorankommt'],
  'abroad.moscowExhaustion': ['world', 'Moskau: Gewicht der erschöpften Wirtschaft'],
  'abroad.moscowGuarantee': ['world', 'Moskau: gegen eine europäische Garantie'],
  'abroad.moscowRelief': ['world', 'Moskau: für das Ende der Sanktionen'],
  'abroad.breakBase': ['world', 'Waffenruhe: Bruch im Monat von selbst'],
  'abroad.breakPressure': ['world', 'Waffenruhe: Bruch je Punkt russischer Druck'],
  'abroad.breakWeakness': ['world', 'Waffenruhe: Bruch je Punkt schwächerer Ukraine'],
  'abroad.breakGuarantee': ['world', 'Waffenruhe: was eine glaubwürdige Garantie davon nimmt'],
  'abroad.breakFront': ['world', 'Waffenruhe: Lage, die ein Bruch kostet'],
  'abroad.displacedMigration': ['world', 'Problemdruck Migration je Vertriebene aus der Ukraine'],
  'abroad.forecastMonths': ['world', 'Ukraine: Monate, die eine Vorschau vorausblickt'],
  'attack.strengthBase': ['world', 'Baltikum: Verteidigung ohne Deutschland und die USA'],
  'attack.strengthArmy': ['world', 'Baltikum: Verteidigung je Punkt deutscher Abschreckung'],
  'attack.strengthUs': ['world', 'Baltikum: Verteidigung je Punkt Engagement der USA'],
  'attack.strengthPresence': ['world', 'Baltikum: Verteidigung durch viele deutsche Truppen vor Ort'],
  'attack.presenceScaleBn': ['world', 'Baltikum: Truppen vor Ort, ab denen der Nutzen nachlässt (Mrd. €)'],
  'attack.presenceArms': ['world', 'Baltikum: wie sehr Truppen vor Ort als Aufrüstung gelten'],
  'attack.riskBase': ['world', 'Angriff in Europa: Risiko im Monat am Start'],
  'attack.riskOpportunity': ['world', 'Angriff in Europa: mehr Risiko je Punkt fehlender Verteidigung'],
  'attack.riskPressure': ['world', 'Angriff in Europa: mehr Risiko je Punkt russischem Druck'],
  'attack.riskFreedForces': ['world', 'Angriff in Europa: mehr Risiko, wenn eine Waffenruhe Truppen freisetzt'],
  'attack.riskSpiral': ['world', 'Angriff in Europa: mehr Risiko je Punkt Aufrüstung (mal Annahme)'],
  'attack.readinessStart': ['world', 'Zivilschutz: was am Start steht'],
  'attack.protectionScaleBn': ['world', 'Zivilschutz: Geld, ab dem der Nutzen nachlässt (Mrd. €)'],
  'attack.readinessAdjust': ['world', 'Zivilschutz: monatlicher Aufbau'],
  'attack.peopleMillion': ['world', 'Baltikum: Menschen im Grenzgebiet (Mio.)'],
  'attack.firstStrike': ['world', 'Baltikum: im ersten Schlag besetzt (%)'],
  'attack.ground': ['world', 'Baltikum: Gelände, das im Monat den Besitzer wechselt'],
  'attack.grab': ['world', 'Baltikum: Wucht des Angriffs'],
  'attack.trapped': ['world', 'Baltikum: wer hinter der Front nicht mehr fliehen kann'],
  'attack.leaveAdjust': ['world', 'Evakuierung: Tempo ohne Zivilschutz'],
  'attack.leaveReadiness': ['world', 'Evakuierung: Tempo durch Zivilschutz'],
  'attack.harmFighting': ['world', 'Baltikum: zivile Opfer im Monat, wenn alle blieben'],
  'attack.shelter': ['world', 'Zivilschutz: was er an Opfern verhindert'],
  'attack.harmOccupation': ['world', 'Baltikum: zivile Opfer im Monat unter voller Besatzung'],
  'attack.attackedBase': ['world', 'Angegriffenes Land: Bereitschaft zu einem Ende an der Front'],
  'attack.attackedLand': ['world', 'Angegriffenes Land: gegen den Verlust von Land'],
  'attack.attackedToll': ['world', 'Angegriffenes Land: Gewicht der zivilen Opfer'],
  'attack.attackedHope': ['world', 'Angegriffenes Land: Hoffnung, Land zurückzuholen'],
  'attack.russiaBase': ['world', 'Moskau: Bereitschaft, im Baltikum aufzuhören'],
  'attack.russiaLand': ['world', 'Moskau: für das besetzte Land im Baltikum'],
  'attack.russiaHope': ['world', 'Moskau: Hoffnung auf mehr Gelände'],
  'attack.outlookMonths': ['world', 'Baltikum: Monate, die eine Aussicht vorausblickt'],
  'attack.outlookSpread': ['world', 'Baltikum: Unsicherheit der Verteidigung'],
  'attack.outlookHarm': ['world', 'Baltikum: Unsicherheit der zivilen Opfer'],
  'attack.forecastMonths': ['world', 'Vorbereitung: Monate, die eine Vorschau vorausblickt'],
  'attack.askAgain': ['world', 'Baltikum: Monate bis zur nächsten Entscheidung'],
  'attack.effort.defend': ['world', 'Baltikum: Gegenwehr (Zurückschlagen)'],
  'attack.effort.evacuate': ['world', 'Baltikum: Gegenwehr (Evakuieren)'],
  'attack.effort.negotiate': ['world', 'Baltikum: Gegenwehr (Verhandeln)'],
  'attack.leave.defend': ['world', 'Baltikum: Anteil der Evakuierten (Zurückschlagen)'],
  'attack.leave.evacuate': ['world', 'Baltikum: Anteil der Evakuierten (Evakuieren)'],
  'attack.leave.negotiate': ['world', 'Baltikum: Anteil der Evakuierten (Verhandeln)'],
  'attack.intensity.defend': ['world', 'Baltikum: Härte der Kämpfe (Zurückschlagen)'],
  'attack.intensity.evacuate': ['world', 'Baltikum: Härte der Kämpfe (Evakuieren)'],
  'attack.intensity.negotiate': ['world', 'Baltikum: Härte der Kämpfe (Verhandeln)'],
  'chinaTrade.importsBn': ['world', 'China: Importe im Jahr (Mrd. €)'],
  'chinaTrade.surgePricePct': ['world', 'China: wie viel billiger eine volle Importwelle Waren macht (%)'],
  'chinaTrade.surgeDecay': ['world', 'China: monatliches Abebben einer Importwelle'],
  'chinaTrade.priceAdjust': ['world', 'China: monatliche Anpassung der Importpreise'],
  'chinaTrade.consumerShare': ['world', 'China: Anteil der Importe, der bei Haushalten ankommt'],
  'chinaTrade.passThrough': ['world', 'China: Anteil einer Preisänderung, den Haushalte spüren'],
  'chinaTrade.consumptionBn': ['world', 'Privater Konsum im Jahr (Mrd. €)'],
  'chinaTrade.industryLossPct': ['world', 'Industrie: Stellen, die eine volle, dauerhafte Importwelle kostet (%)'],
  'chinaTrade.outputPerIndustry': ['world', 'Industrie: Wirtschaftsleistung je Prozent verlorener Industrie (Punkte)'],
  'chinaTrade.competitionAdjust': ['world', 'Industrie: monatliche Anpassung an die Konkurrenz'],
  'chinaTrade.jobsAdjust': ['world', 'Industrie: monatliche Anpassung der Stellen an die Aufträge'],
  'chinaTrade.supplyLossPct': ['world', 'Industrie: Stellen, die ein voller Rohstoffstopp kostet (%)'],
  'chinaTrade.netLossEur': ['world', 'Industrie: Nettoeinkommen, das mit einer Stelle verloren geht (€ im Monat)'],
  'chinaTrade.tariffTension': ['world', 'China: mehr Spannung bei Schutzzöllen von 100 %'],
  'chinaTrade.supplierMonths': ['world', 'Zweite Lieferanten: Monate, bis sie liefern'],
  'chinaTrade.supplierFade': ['world', 'Zweite Lieferanten: monatlicher Schwund ohne Förderung'],
  'chinaTrade.forecastMonths': ['world', 'China: Monate, die eine Vorschau vorausblickt'],
  'fiscal.inflationTarget': ['fiscal', 'Inflationsanker ohne EZB (%)'],
  'fiscal.phillips': ['fiscal', 'Phillips-Kurve: Inflation je Punkt Produktionslücke'],
  'fiscal.inflationAdjustment': ['fiscal', 'Anpassung der Inflation pro Monat'],
  'fiscal.okun': ['fiscal', 'Okun: Arbeitslosigkeit je Punkt Produktionslücke'],
  'fiscal.unemploymentAdjustment': ['fiscal', 'Anpassung der Arbeitslosigkeit pro Monat'],
  'fiscal.inflationYieldPassThrough': ['fiscal', 'Rendite je Punkt Inflation (ohne EZB)'],
  'fiscal.averageMaturityYears': ['fiscal', 'Mittlere Restlaufzeit der Bundesschulden (Jahre)'],
  'fiscal.cyclicalSemiElasticity': ['fiscal', 'Budgetsemielastizität (Konjunkturkomponente)'],
  'fiscal.gapPressure': ['fiscal', 'Problemdruck Haushalt je % des BIP über der Schuldenbremse'],
  'fiscal.interestPressure': ['fiscal', 'Problemdruck Haushalt je Punkt Zinslast'],
  'fiscal.outputGapRelief': ['fiscal', 'Entlastung Wirtschaft je Punkt Produktionslücke'],
  'fiscal.unemploymentPressure': ['fiscal', 'Problemdruck Arbeit je Punkt Arbeitslosigkeit'],
  'fiscal.laenderRevenueWeight': ['fiscal', 'Gewicht der Ländereinnahmen beim Haushaltsdruck'],
  'fiscal.inflationPressure': ['fiscal', 'Problemdruck Teuerung je Punkt Inflation'],
  'fiscal.expectationsPressure': ['fiscal', 'Problemdruck Teuerung je Punkt Inflationserwartung'],
  'situation.electionWindow': ['situation', 'Wahlfenster (Monate vor der Wahl)'],
  'situation.budgetPressure': ['situation', 'Haushaltsdisziplin je Punkt Haushaltsdruck'],
  'situation.financeMinistry': ['situation', 'Haushaltsdisziplin: Faktor Finanzministerium'],
  'situation.excessiveDeficit': ['situation', 'Haushaltsdisziplin: Faktor während eines EU-Defizitverfahrens'],
  'situation.crisisDiscipline': ['situation', 'Haushaltsdisziplin: Faktor Krise'],
  'situation.electionDiscipline': ['situation', 'Haushaltsdisziplin: Anteil, der bis zur Wahl verloren geht'],
  'situation.gapTolerance': ['situation', 'Steuer-Toleranz je % des BIP Lücke'],
  'situation.crisisTaxTolerance': ['situation', 'Steuer-Toleranz: Faktor Krise'],
  'situation.electionTaxTolerance': ['situation', 'Steuer-Toleranz: Anteil, der bis zur Wahl verloren geht'],
  'situation.bandClimate': ['situation', 'Vertragsreichweite je Einheit Koalitionsklima'],
  'situation.bandReciprocity': ['situation', 'Vertragsreichweite je Einheit Zugeständnisse'],
  'situation.electionBand': ['situation', 'Vertragsreichweite: Anteil, der bis zur Wahl verloren geht'],
  'situation.lossAversion': ['situation', 'Geldbeutel: Faktor für Verluste'],
  'situation.costOfLiving': ['situation', 'Geldbeutel je Punkt Teuerung'],
  'situation.electionPocketbook': ['situation', 'Geldbeutel: Zusatzgewicht im Wahlmonat'],
  'situation.capacity': ['situation', 'Gestaltungskraft: Grundwert'],
  'situation.ministryBase': ['situation', 'Gestaltungskraft: Sockel ohne Ministerien'],
  'situation.ministryWeight': ['situation', 'Gestaltungskraft: je Anteil der Ministerien'],
  'situation.stabilityBase': ['situation', 'Gestaltungskraft: Sockel ohne Stabilität'],
  'situation.stabilityReference': ['situation', 'Gestaltungskraft: Bezugsstabilität'],
  'situation.sizeCost': ['situation', 'Gestaltungskraft: Kosten je Einheit Kursänderung'],
  'situation.sizeCostCap': ['situation', 'Gestaltungskraft: höchste Kosten für die Größe'],
  'parties.responseMotive': ['parties_agency', 'Parteien: Vorrang einer Antwort auf deinen Zug'],
  'parties.owedMotive': ['parties_agency', 'Parteien: Vorrang eines im Bündnis versprochenen Entwurfs'],
  'parties.responseCooldown': ['parties_agency', 'Parteien: Monate, bis eine Partei wieder auf deinen Zug antwortet'],
  'parties.respondOpenBelow': ['parties_agency', 'Parteien: Zufriedenheit, unter der der Juniorpartner offen für dein Angebot ist'],
  'situation.oppositionMotionShare': ['situation', 'Gestaltungskraft: Anteil, den ein Oppositionsantrag bindet (gegenüber einem Regierungsentwurf)'],
  'situation.redLineCost': ['situation', 'Rote Linien: Kosten einer Überschreitung'],
  'situation.crisisFirmness': ['situation', 'Rote Linien: Faktor Krise'],
  'situation.gapFirmness': ['situation', 'Rote Linien: Aufweichung je % des BIP Lücke (Haushaltslinien)'],
  'situation.electionFirmness': ['situation', 'Rote Linien: zusätzliche Festigkeit im Wahlmonat'],
  'situation.taxOvershootCap': ['situation', 'Rote Linien: höchster Faktor bei überschrittener Steuer-Toleranz'],
  'situation.consentedResentment': ['situation', 'Rote Linien: Unmut bei selbst mitgetragenem Gesetz (Faktor)'],
  'monetary.inflationTarget': ['monetary', 'Inflationsziel (%)'],
  'monetary.inflationResponse': ['monetary', 'Reaktion auf Inflation (unabhängige Bank)'],
  'monetary.dependentInflationResponse': ['monetary', 'Reaktion auf Inflation (weisungsgebundene Bank)'],
  'monetary.outputResponse': ['monetary', 'Reaktion auf die Produktionslücke bei vollem Gewicht'],
  'monetary.politicalDiscount': ['monetary', 'Politischer Zinsabschlag (Punkte)'],
  'monetary.inflationBias': ['monetary', 'Inflationsaufschlag einer weisungsgebundenen Bank (Punkte)'],
  'monetary.lowerBound': ['monetary', 'Zinsuntergrenze (%)'],
  'monetary.step': ['monetary', 'Zinsschritt (Punkte)'],
  'monetary.largeStepGap': ['monetary', 'Abstand zur Regel für größere Schritte (Punkte)'],
  'monetary.largeSteps': ['monetary', 'Höchstzahl an Schritten auf einmal'],
  'monetary.deadband': ['monetary', 'Abstand zur Regel, ab dem die EZB handelt (Punkte)'],
  'monetary.rateChannel': ['monetary', 'Zinskanal: Produktionslücke je Punkt Realzins pro Monat'],
  'monetary.yieldPassThrough': ['monetary', 'Rendite je Punkt Leitzins'],
  'monetary.expectationsYield': ['monetary', 'Rendite je Punkt Inflationserwartung'],
  'monetary.credibilityPremium': ['monetary', 'Risikoaufschlag je verlorener Glaubwürdigkeit'],
  'monetary.expectationsAdjustment': ['monetary', 'Anpassung der Erwartungen pro Monat'],
  'monetary.credibilityGain': ['monetary', 'Aufbau von Glaubwürdigkeit pro Monat'],
  'monetary.credibilityLoss': ['monetary', 'Verlust von Glaubwürdigkeit pro Monat'],
  'monetary.trackRecordTolerance': ['monetary', 'Tolerierte Zielverfehlung (Punkte)'],
  'monetary.trackRecordPenalty': ['monetary', 'Glaubwürdigkeitsverlust je weiterem Punkt'],
  'monetary.doubtWeight': ['monetary', 'Gewicht von Zweifeln an der Unabhängigkeit'],
  'monetary.doubtDecay': ['monetary', 'Verbleib der Zweifel pro Monat'],
  'monetary.restShockShare': ['monetary', 'Anteil deutscher Schocks im übrigen Euroraum'],
  'people.talkWeight': ['people', 'Gespräch: höchste Wirkung auf eine Entscheidung'],
  'people.talkFloor': ['people', 'Gespräch: Anteil, den auch schwache Verhandler erreichen'],
  'people.fieldBonus': ['people', 'Gespräch: Faktor bei Entwürfen im eigenen Fachgebiet'],
  'people.repeatDecay': ['people', 'Gespräch: Gewicht jedes weiteren Gesprächs (Anteil)'],
  'people.practiceGrowth': ['people', 'Entwicklung: Wachstum durch einen Auftrag (Anteil am Spielraum)'],
  'people.officeGrowth': ['people', 'Entwicklung: monatliches Wachstum im Amt (Anteil am Spielraum)'],
  'people.settlingFactor': ['people', 'Einarbeitung: Faktor auf die Fachkenntnis'],
  'people.settlingMonths': ['people', 'Einarbeitung: Monate'],
  'people.capacitySpread': ['people', 'Gestaltungskraft je Punkt Fachkenntnis der Ministerinnen und Minister'],
  'people.doubleOfficeFocus': ['people', 'Parteivorsitz und Ministerium zugleich: Anteil der Fachkenntnis, den das Ressort bekommt'],
  'people.cabinetChairWeight': ['people', 'Parteivorsitz am Kabinettstisch: Faktor auf Gespräche mit dem Koalitionspartner'],
  'people.capacityCenter': ['people', 'Gestaltungskraft: Fachkenntnis, bei der sie unverändert bleibt'],
  'people.appearancesPerMonth': ['people', 'Auftritt: Sendeplätze der Partei pro Monat'],
  'people.mobilisationsPerMonth': ['people', 'Basisarbeit: Mobilisierungen der Mitglieder pro Monat'],
  'people.appearanceMedium': ['people', 'Auftritt: nötige Auftrittsstärke für mittlere Wirkung'],
  'people.appearanceHigh': ['people', 'Auftritt: nötige Auftrittsstärke für hohe Wirkung'],
  'people.popularityGain': ['people', 'Auftritt: Gewinn an Beliebtheit'],
  'people.popularityDrift': ['people', 'Beliebtheit: Rückkehr zum Ausgangswert pro Monat'],
  'people.baseMedium': ['people', 'Basisarbeit: nötige Organisationsstärke für ein mittleres Gespräch'],
  'people.baseLarge': ['people', 'Basisarbeit: nötige Organisationsstärke für ein großes Gespräch'],
  'people.ministryPush': ['people', 'Ressortarbeit: Monate, die eine Umsetzung vorrückt'],
  'people.satisfactionInOffice': ['people', 'Zufriedenheit: Gewinn pro Monat im Amt'],
  'people.satisfactionTarget': ['people', 'Zufriedenheit: Zielwert im Amt'],
  'people.passedOver': ['people', 'Zufriedenheit: Verlust ohne Amt je Punkt Ehrgeiz über 10'],
  'people.dismissal': ['people', 'Zufriedenheit: Verlust bei Entlassung'],
  'people.appointment': ['people', 'Zufriedenheit: Gewinn bei Berufung'],
  'people.criticismThreshold': ['people', 'Öffentliche Kritik: unter dieser Zufriedenheit'],
  'people.criticismLoyalty': ['people', 'Öffentliche Kritik: bei Loyalität unter'],
  'people.criticismCooldown': ['people', 'Öffentliche Kritik: Monate bis zur nächsten'],
  'persons.statementStake': ['persons_agency', 'Stellungnahme: nötiger Einsatz (Entscheidungseinheiten)'],
  'persons.voiceWeight': ['persons_agency', 'Stellungnahme: Gewicht in der Entscheidung der eigenen Partei'],
  'persons.statementsPerMonth': ['persons_agency', 'Stellungnahmen pro Monat (Grundwert; die Lage verschiebt ihn)'],
  'persons.statementIntensity': ['persons_agency', 'Stellungnahme: Aufmerksamkeit der Geschichte'],
  'persons.dissentStake': ['persons_agency', 'Abweichen: nötiger Einsatz gegen die Parteilinie'],
  'persons.loyaltyCost': ['persons_agency', 'Kosten je Loyalitätspunkt über 10, wenn jemand gegen die Partei handelt'],
  'persons.disciplineCost': ['persons_agency', 'Zusätzliche Kosten des Abweichens in einer Regierungspartei'],
  'persons.criticiseMood': ['persons_agency', 'Kritik an der Führung: Flügelstimmung (oder Mitglieder) unter'],
  'persons.criticismsPerMonth': ['persons_agency', 'Öffentliche Kritik an einer Führung pro Monat (Grundwert; die Lage verschiebt ihn)'],
  'persons.voiceCooldown': ['persons_agency', 'Monate zwischen zwei Stellungnahmen derselben Person'],
  'persons.resignSatisfaction': ['persons_agency', 'Rücktritt unter dieser Zufriedenheit'],
  'persons.resignStake': ['persons_agency', 'Rücktritt über ein Gesetz mit diesem Verlust an Überzeugung'],
  'persons.challengeAmbition': ['persons_agency', 'Kampfkandidatur: nötiger Ehrgeiz'],
  'persons.challengePopularity': ['persons_agency', 'Kampfkandidatur: nötige Beliebtheit'],
  'persons.challengeMargin': ['persons_agency', 'Kampfkandidatur: Mitgliederzustimmung höchstens so weit über der Schwelle'],
  'persons.challengeLead': ['persons_agency', 'Kampfkandidatur auch bei so viel mehr Beliebtheit als der Vorsitz (Punkte)'],
  'persons.cabinetChairExposure': ['persons_agency', 'Kampfkandidatur: Zuschlag, wenn der Vorsitz am Kabinettstisch sitzt und die Mitglieder unzufrieden sind'],
  'persons.backingWeight': ['persons_agency', 'Parteitag: Gewicht deiner Unterstützung'],
  'persons.contestDefeat': ['persons_agency', 'Unterlegene Herausforderung: Verlust an Zufriedenheit'],
  'persons.challengerWing': ['persons_agency', 'Kampfkandidatur: Neigung der Flügel zu ihren eigenen Leuten'],
  'persons.motionGain': ['persons_agency', 'Parteitagsantrag: Mindestgewinn des Flügels aus dem Entwurf'],
  'persons.motionMood': ['persons_agency', 'Parteitagsantrag: Stimmung des Flügels, unter der er die Führung binden will'],
  'persons.motionCooldown': ['persons_agency', 'Parteitagsantrag: Monate bis zum nächsten Antrag'],
  'persons.delegates': ['persons_agency', 'Parteitag: Delegierte'],
  'persons.motionPolicy': ['persons_agency', 'Parteitagsantrag: Gewicht dessen, was der Entwurf dem Flügel bringt'],
  'persons.motionMoodWeight': ['persons_agency', 'Parteitagsantrag: Gewicht des Misstrauens gegen die Führung'],
  'persons.motionOwnWing': ['persons_agency', 'Parteitagsantrag: Neigung der Antragsteller'],
  'persons.motionSteepness': ['persons_agency', 'Parteitagsantrag: Steilheit der Zustimmung'],
  'persons.motionOpen': ['persons_agency', 'Parteitagsantrag: Anteil Unentschiedener bei offener Lage'],
  'persons.speechWeight': ['persons_agency', 'Parteitag: Wirkung der Rede des Vorsitzes (bei bester Medienkunst)'],
  'persons.amendBonus': ['persons_agency', 'Parteitag: Zustimmung für einen Änderungsantrag, der das Ziel hält'],
  'persons.challengerPopularity': ['persons_agency', 'Kampfkandidatur: Gewicht des Unterschieds an Beliebtheit'],
  'persons.vacancyMonths': ['persons_agency', 'Unbesetztes Parteiamt: Monate, bis Parteitag, Fraktion oder Vorstand selbst wählen'],
  'persons.vacancyFit': ['persons_agency', 'Selbst gewählte Parteiämter: Gewicht der Eignung für das Amt'],
  'persons.pollDrop': ['persons_agency', 'Andere Parteien: Umfrageverlust für Machtkämpfe und Rücktritte (Anteil)'],
  'persons.defectLoyalty': ['persons_agency', 'Parteiwechsel: Loyalität unter'],
  'persons.defectSatisfaction': ['persons_agency', 'Parteiwechsel: Zufriedenheit unter'],
  'persons.defectMargin': ['persons_agency', 'Parteiwechsel: so viel näher an der anderen Partei'],
  'persons.defectMinPoll': ['persons_agency', 'Parteiwechsel nur zu Parteien mit mindestens diesem Umfragewert (%)'],
  'persons.splitMood': ['persons_agency', 'Abspaltung: Flügelstimmung, unter der Abgeordnete folgen'],
  'persons.foundAmbition': ['persons_agency', 'Parteigründung: Ehrgeiz mindestens'],
  'persons.foundPopularity': ['persons_agency', 'Parteigründung: Beliebtheit mindestens'],
  'persons.foundFollowers': ['persons_agency', 'Parteigründung: Gefolgsleute mindestens'],
  'persons.foundCooldown': ['persons_agency', 'Monate, bevor sich dieselbe Partei wieder spaltet'],
  'persons.splitVoters': ['persons_agency', 'Parteigründung: Anteil der Wählerinnen, die sofort folgen würden (× Flügelgewicht, Aufruhr, Beliebtheit)'],
  'persons.cooldown': ['persons_agency', 'Monate zwischen zwei Handlungen derselben Person'],
  'persons.dramaticPerMonth': ['persons_agency', 'Rücktritte, Kampfkandidaturen und Austritte pro Monat (Grundwert; die Lage verschiebt ihn)'],
  'persons.attentionPerBill': ['persons_agency', 'Aufmerksamkeit: Stellungnahmen je strittigem Entwurf'],
  'persons.attentionElection': ['persons_agency', 'Aufmerksamkeit: mehr Streit vor der Wahl'],
  'persons.attentionCrisis': ['persons_agency', 'Aufmerksamkeit: mehr Wortmeldungen in der Krise'],
  'persons.unrestScale': ['persons_agency', 'Aufmerksamkeit: Punkte Mitgliederzustimmung unter Start, die die Kritik verdoppeln'],
  'persons.turmoilFactor': ['persons_agency', 'Aufmerksamkeit: dramatische Schritte bei Unruhe in der Partei (×)'],
  'parties.breakRanks': ['parties_agency', 'Regierungspartei stimmt einem Oppositionsantrag nur bei diesem Gewinn zu (Entscheidungseinheiten)'],
  'parties.billStake': ['parties_agency', 'Antrag: nötiger Gewinn für die Partei (Entscheidungseinheiten)'],
  'parties.wedgeWeight': ['parties_agency', 'Opposition: Gewicht eines Antrags, der die Koalition spaltet'],
  'parties.billCooldown': ['parties_agency', 'Monate zwischen zwei Anträgen einer Partei'],
  'parties.reversalMotive': ['parties_agency', 'Antrieb, ein fremdes Gesetz zurückzunehmen'],
  'parties.retryCooldown': ['parties_agency', 'Monate, bevor eine Partei dieselbe Regel erneut beantragt'],
  'parties.initiativeStart': ['parties_agency', 'Erste Initiative des Koalitionspartners frühestens in Runde'],
  'parties.campaignStake': ['parties_agency', 'Kampagne: nötiger Abstand zum Regierungskurs × Bedeutung'],
  'parties.campaignCooldown': ['parties_agency', 'Monate zwischen zwei Kampagnen einer Partei'],
  'parties.campaignIntensity': ['parties_agency', 'Kampagne: Aufmerksamkeit der Geschichte'],
  'eu.commissionThreshold': ['legislation', 'EU: Mindestgewinn, ab dem die Kommission eine Initiative aufgreift (Entscheidungseinheiten)'],
  'eu.electionEconomy': ['legislation', 'EU-Wahlen · Wirtschaftslage und Amtsbonus'],
  'eu.electionSwing': ['legislation', 'EU-Wahlen · Wechselbereitschaft vor Ort'],
  'freight.duisburgMargin': ['fiscal', 'Hafenbahn Duisburg · jährlicher Betriebsüberschuss in % der Baukosten'],
  'freight.leipzigMargin': ['fiscal', 'Güterhof Leipzig · jährlicher Betriebsüberschuss in % der Baukosten'],
  'freight.premium': ['fiscal', 'Güterverkehr · Renditeaufschlag der Betreiber auf Bundesanleihen in Prozentpunkten'],
  'international.mediation': ['fiscal', 'Gaza · Einfluss deutscher Vermittlung auf die Verknüpfung von Waffenruhe und Freilassung'],
  'international.compliance': ['fiscal', 'Gaza · Verhandlungsdruck durch einen UN-Beschluss'],
  'international.breakdown': ['fiscal', 'Gaza · Monatliches Grundrisiko für das Ende einer Waffenruhe'],
  'international.access': ['fiscal', 'Gaza · Zugang für Hilfslieferungen bei Kämpfen'],
  'international.race': ['fiscal', 'KI · Investitionsdruck durch einen Rückstand'],
  'international.finance': ['fiscal', 'KI · Einfluss der Finanzierungskosten auf Investitionen'],
  'international.depreciation': ['fiscal', 'KI · Monatlicher Wertverlust öffentlicher Rechner'],
  'international.substitution': ['fiscal', 'KI · Eigener Betrieb je Milliarde offener Rechenleistung'],
  'eu.band': ['legislation', 'EU: Staaten und Fraktionen enthalten sich darunter (Entscheidungseinheiten)'],
  'generated.directionEpsilon': ['legislation', 'Generierte Mechanik: kleinste Wirkung, die im Selbsttest als Richtung zählt'],
  'bodies.deadband': ['legislation', 'Gremien: Mitglieder enthalten sich, wenn ein Entwurf ihre Ziele um weniger bewegt (Entscheidungseinheiten)'],
  'agenda.pending': ['media', 'Neues Thema: Aufmerksamkeit, solange ein Entwurf dazu ansteht (Anteil)'],
  'agenda.media': ['media', 'Neues Thema: Aufmerksamkeit durch Berichterstattung (Anteil)'],
  'agenda.rise': ['media', 'Neues Thema: Anstieg der Aufmerksamkeit pro Monat (Anteil der Lücke)'],
  'agenda.decay': ['media', 'Neues Thema: Abklingen der Aufmerksamkeit pro Monat (Anteil der Lücke)'],
  'laender.personalVote': ['parties_agency', 'Landtagswahl: Punkte, die ein Regierungschef bei voller Zustimmung seiner Partei bringt'],
  'laender.standingFloor': ['parties_agency', 'Landtagswahl: Zustimmung zum Regierungschef (%), bis zu der er keine Stimmen bringt'],
  'laender.newHeadStanding': ['parties_agency', 'Landtagswahl: Zustimmung zu einem neuen, noch unbekannten Regierungschef (%)'],
  'laender.rally': ['parties_agency', 'Landtagswahl: Anteil der Wähler anderer Parteien, die sich hinter der Regierungspartei sammeln, wenn eine Partei vorn liegt, mit der niemand regieren will'],
  'laender.rallyReach': ['parties_agency', 'Landtagswahl: Rückstand (Punkte), ab dem sich niemand mehr sammelt'],
  'laender.officeValue': ['parties_agency', 'Landesregierung: Wert der Ämter für die führende Partei'],
  'laender.continuity': ['parties_agency', 'Landesregierung: Bonus, die bisherige Koalition fortzusetzen'],
  'power.seatWeight': ['power', 'Wert eines Prozentpunkts der Sitze für eine Partei (Entscheidungseinheiten)'],
  'power.courtWeight': ['power', 'Wert, die Verfassungsrichter ohne die Opposition wählen zu können (Entscheidungseinheiten)'],
  'power.normWeight': ['power', 'Gewicht der Zurückhaltung gegen einen Vorteil für den Urheber'],
  'power.vetoWeight': ['power', 'Wert des Vetos des Bundesrates (× Anteil der Stimmen, den die Mehrheit im Bund nicht hält, bzw. den die Partei über ihre Länder hält)'],
  'power.amendWeight': ['power', 'Wert, das Grundgesetz ohne die Opposition ändern zu können (Entscheidungseinheiten)'],
  'power.voidedShare': ['power', 'Anteil eines Gewinns, den Karlsruhe kassieren würde, der trotzdem zählt'],
  'power.judgeTerm': ['power', 'Amtszeit der Verfassungsrichter (Monate)'],
  'power.hardballFactor': ['power', 'Zurückhaltung, nachdem ein Rivale die Regeln gegen die Partei geändert hat (×)'],
  'power.hardballMemory': ['power', 'Monate, die eine Partei das erinnert'],
  'parties.actsPerMonth': ['parties_agency', 'Eigene Schritte der Parteien pro Monat (Grundwert; die Lage verschiebt ihn)'],
  'parties.partnerTension': ['parties_agency', 'Mehr Schritte, wenn der Koalitionspartner unzufrieden ist (×)'],
  'parties.courtingWeight': ['coalition', 'Koalitionspartner: wie sehr Angebote der Opposition ihn verunsichern (Ausweg)'],
  'parties.courtingFloor': ['coalition', 'Anteil davon, wenn es keine andere Mehrheit gibt, weder im Bundestag noch nach Umfragen'],
  'parties.courtingPolls': ['coalition', 'Anteil davon, wenn es eine andere Mehrheit erst nach einer Neuwahl gäbe'],
  'parties.disciplineStake': ['coalition', 'Regierungspartei nimmt es ab diesem Gewinn übel, gegen einen Oppositionsantrag stimmen zu müssen (Koalitionszwang)'],
  'parties.conciliateBelow': ['coalition', 'Regierung ohne Sie: Die Kanzlerpartei kommt dem Partner unter dieser Zufriedenheit entgegen'],
  'parties.conciliateCooldown': ['coalition', 'Regierung ohne Sie: Monate zwischen zwei Zugeständnissen der Kanzlerpartei'],
  'parties.exitHorizon': ['coalition', 'Regierung ohne Sie: In so vielen Monaten vor der regulären Wahl verlässt kein Partner mehr die Koalition'],
  'parties.electionFear': ['coalition', 'Angst vor der Neuwahl: um so viel sinkt die Austrittsschwelle je Anteil an Sitzen, den der Partner nach heutigen Umfragen verlöre'],
  'parties.exitFloor': ['coalition', 'Die Austrittsschwelle sinkt durch die Angst vor der Neuwahl höchstens auf diesen Anteil'],
  'parties.wingStake': ['parties_agency', 'Flügel merkt sich ein Nein zu einem Antrag ab diesem Gewinn'],
  'persons.talentsByGm': ['persons_agency', 'Überzeugungen von Talenten setzt der Game Master (1 = ja, 0 = die Regeln: Abweichungen vom Flügel)'],
  'persons.talentSpread': ['persons_agency', 'Spielraum für Überzeugungen von Talenten (Abweichung vom Flügel)'],
  'bargains.cushionCoalition': ['bargains', 'Puffer im Koalitionsausschuss: so weit über einem Ja muss der Partner liegen'],
  'bargains.cushionBundestag': ['bargains', 'Puffer im Bundestag: Anteil der Sitze über der nötigen Mehrheit'],
  'bargains.cushionBundesrat': ['bargains', 'Puffer im Bundesrat: Länderstimmen über der nötigen Mehrheit'],
  'bargains.maxShare': ['bargains', 'Größter Preis: Anteil am Spielraum einer Regel'],
  'bargains.maxPrices': ['bargains', 'Höchstens so viele Preise in einem Paket'],
  'bargains.pricesPerBlocker': ['bargains', 'Geprüfte Preise je blockierender Partei und Schritt'],
  'gm.minFactor': ['game_master', 'Rote Linien: kleinster Faktor des Game Masters auf die Festigkeit'],
  'gm.maxFactor': ['game_master', 'Rote Linien: größter Faktor des Game Masters auf die Festigkeit'],
  'gm.rejudgeShift': ['game_master', 'Neue Einschätzung, wenn sich die Festigkeit nach Regel um diesen Anteil verschoben hat'],
  'gm.judgeAll': ['game_master', 'Jede überschrittene rote Linie einschätzen, auch wo es nichts entscheidet (1 = ja, 0 = nur wo es entscheiden kann)'],
};
for (const [level, label] of Object.entries(PRIORITY)) {
  LABELS[`legislation.commitment.${level}`] = ['legislation', `Bindung durch den Koalitionsvertrag (${label} Priorität)`];
  LABELS[`legislation.agreementBand.${level}`] = ['legislation', `Reichweite des Koalitionsvertrags (${label} Priorität)`];
}
for (const [level, label] of Object.entries(INTENSITY)) {
  LABELS[`intensity.${level}`] = ['media', `Aufmerksamkeit einer Botschaft (${label})`];
  LABELS[`profileShift.${level}`] = ['media', `Profilwirkung einer Botschaft (${label})`];
  LABELS[`mobilisation.${level}`] = ['media', `Mobilisierung durch eine Kampagne (${label})`];
}
for (const [id, label] of Object.entries(PROCEDURE)) LABELS[`situation.procedureCost.${id}`] = ['situation', `Gestaltungskraft: Kosten eines Entwurfs (${label})`];

/** Coefficients that only take whole numbers. */
const INTEGER = new Set(['promises.halfLife', 'record.halfLife', 'approvalHoneymoonMonths', 'subnational.consolidationMonths', 'bargains.cushionBundesrat', 'bargains.maxPrices', 'bargains.pricesPerBlocker', 'gm.judgeAll', 'parties.billCooldown', 'parties.retryCooldown', 'parties.initiativeStart', 'parties.campaignCooldown', 'parties.responseCooldown', 'persons.challengeLead', 'persons.contestDefeat', 'persons.motionCooldown', 'persons.delegates', 'people.reconcileCooldown', 'persons.voiceCooldown', 'persons.cooldown', 'persons.talentsByGm', 'persons.challengeAmbition', 'persons.defectLoyalty', 'situation.electionWindow', 'monetary.largeSteps', 'situation.capacity', 'situation.stabilityReference', 'people.settlingMonths', 'people.ministryPush', 'people.criticismCooldown', 'people.appearancesPerMonth', 'people.mobilisationsPerMonth', 'power.judgeTerm', 'power.hardballMemory', 'persons.foundAmbition', 'persons.foundPopularity', 'persons.foundFollowers', 'persons.foundCooldown']);
/** Coefficients that are shares or monthly persistence (0 to just below 1). */
const SHARE = new Set(['international.mediation', 'international.access', 'international.depreciation', 'international.breakdown', 'international.compliance', 'organisation.maxFocus', 'organisation.focusStep', 'organisation.lawResponse', 'organisation.sayCostCut', 'organisation.maxMonthlyChange', 'organisation.minFactor', 'organisation.minFunding', 'housing.affordableShare', 'promises.othersShare', 'record.authorShare', 'record.announcedShare', 'bargains.cushionBundestag', 'bargains.maxShare', 'fiscal.gapPersistence', 'monetary.doubtDecay', 'mobilisationDecay', 'shockProbability', 'minimumCredibility', 'accountability', 'ministryResponsibility',
  'situation.electionDiscipline', 'situation.electionTaxTolerance', 'situation.electionBand', 'situation.consentedResentment', 'monetary.restShockShare', 'legislation.fiscalBaseShare', 'legislation.lawStory', 'legislation.defeatStory',
  'people.talkFloor', 'people.repeatDecay', 'people.practiceGrowth', 'people.officeGrowth', 'people.settlingFactor', 'people.doubleOfficeFocus', 'people.popularityDrift', 'gm.rejudgeShift', 'persons.pollDrop', 'power.voidedShare', 'power.hardballFactor', 'laender.rally','agenda.pending', 'agenda.media', 'agenda.rise', 'agenda.decay', 'trade.usShare', 'trade.adjustment', 'trade.valueAddedShare', 'trade.fxAdjustment', 'trade.tariffDecay', 'trade.energyDecay', 'geo.ukraineAdjust', 'geo.russiaAdjust', 'geo.hybridAdjust', 'geo.usAdjust', 'geo.commitmentAdjust', 'geo.chinaAdjust', 'geo.controlsDecay', 'geo.resilience', 'geo.chinaShare', 'subnational.municipalShare', 'subnational.stressTolerance', 'norms.attemptShare', 'broadcasting.independenceLine', 'pensions.grantRateElasticity', 'pensions.agePensioners', 'pensions.ageContributors']);

/** German labels of actor traits (dispositions), with the actor kinds they are offered for and their range. */
const TRAITS: Record<string, { label: string; max: number; integer?: boolean }> = {
  fiscalDiscipline: { label: 'Haushaltsdisziplin (Grundhaltung)', max: 3 },
  taxAversion: { label: 'Steuerskepsis', max: 2 },
  taxIncreaseLimitPct: { label: 'Toleranz für Steuererhöhungen (% des BIP, Grundhaltung)', max: 2 },
  redLinePenalty: { label: 'Unmut über überschrittene rote Linien', max: 4 },
  lossAversion: { label: 'Verlustaversion', max: 4 },
  exitThreshold: { label: 'Verlässt die Koalition unter dieser Stabilität', max: 60, integer: true },
  pollSensitivity: { label: 'Reaktion auf Umfragen', max: 4 },
  rivalryAversion: { label: 'Abneigung gegen Profilierung des Partners', max: 4 },
  profileAppetite: { label: 'Wunsch nach eigenem Profil', max: 4 },
  leadershipThreshold: { label: 'Stürzt die Führung unter dieser Mitgliederzustimmung', max: 60, integer: true },
  engagement: { label: 'Engagement', max: 2 },
  skepticism: { label: 'Skepsis', max: 2 },
  candour: { label: 'Offenheit', max: 2 },
  treatyAversion: { label: 'Hürde gegen Vertragsänderungen', max: 2 },
  ratificationRisk: { label: 'Risiko bei der Ratifikation', max: 4 },
  cooperation_AFD: { label: 'Stimmt Anträgen der AfD zu (0 = nie, Brandmauer)', max: 1 },
  cooperation_LINKE: { label: 'Stimmt Anträgen der Linken zu (0 = nie)', max: 1 },
  forbearance: { label: 'Zurückhaltung in Machtfragen (Grundhaltung, 0–1)', max: 1 },
  normCommitment: { label: 'Verpflichtung auf demokratische Normen (bestraft Normbrüche selbst, 0–1)', max: 1 },
  coalition_AFD: { label: 'Regiert mit der AfD (0 = nie; sonst gilt die Brandmauer bei Abstimmungen)', max: 1 },
};
const TRAIT_GROUP: Partial<Record<Actor['kind'], SettingGroup>> = { party: 'parties', wing: 'wings', media_outlet: 'outlets', member_state: 'member_states', voter_segment: 'voters' };

/**
 * What kind of value a setting is (review, October 2026: distinguish them):
 * an actor's disposition, a situational factor of the owner's rule
 * "disposition × situation", or a technical coefficient of the model's
 * calibration. Contested assumptions are not settings; they have their own panel.
 */
export type SettingKind = 'disposition' | 'situation' | 'coefficient';

export interface SettingDefinition {
  id: string;
  kind: SettingKind;
  group: SettingGroup;
  label: string;
  /** For actor traits: the actor's name. */
  actor?: string;
  min: number;
  max: number;
  step: number;
  /** The scenario's value. */
  standard: number;
  /** The value this world uses. */
  value: number;
  changed: boolean;
}

function niceStep(min: number, max: number, integer: boolean): number {
  if (integer) return 1;
  const raw = (max - min) / 200;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map(factor => factor * magnitude).find(step => step >= raw) ?? magnitude * 10;
}

function coefficientRange(path: string, standard: number): { min: number; max: number } {
  if (path === 'monetary.lowerBound') return { min: -2, max: 2 };
  if (path.endsWith('inflationTarget')) return { min: 0, max: 5 };
  if (SHARE.has(path)) return { min: 0, max: 0.99 };
  if (path === 'situation.electionWindow') return { min: 1, max: 36 };
  if (path === 'gm.judgeAll' || path === 'persons.talentsByGm') return { min: 0, max: 1 };
  if (path === 'persons.challengeAmbition' || path === 'persons.defectLoyalty') return { min: 1, max: 21 };
  if (standard > 0) return { min: 0, max: Math.max(1, 4 * standard) };
  if (standard < 0) return { min: 4 * standard, max: 0 };
  return { min: 0, max: 1 };
}

/** The scenario's value of a setting (before the player changed it), or undefined for unknown ids. */
export function standardValue(world: World, id: string): number | undefined {
  const first = world.log.find(entry => entry.kind === 'setting' && entry.setting === id);
  if (first && first.kind === 'setting') return first.from;
  if (id.startsWith('trait.')) {
    const [, actor, trait] = id.split('.');
    return world.actors[actor]?.traits[trait];
  }
  if (id.startsWith('person.')) return personValue(world, id);
  return defaultAt(id);
}

/**
 * A person's ability or disposition: `person.<id>.<attribute>`; their
 * followers in the Bundestag (`person.<id>.followers`) and a conviction, as an
 * offset from their wing's ideal (`person.<id>.conviction.<issue>`, G29).
 */
const PERSON_ATTRIBUTES: Record<string, string> = {
  negotiation: 'Verhandlung', media: 'Auftritt', expertise: 'Fachkenntnis', organisation: 'Organisation',
  potential: 'Potenzial', ambition: 'Ehrgeiz', loyalty: 'Loyalität',
};
/** What matters about the other parties' figures: they hold none of the player's offices. */
const FIGURE_ATTRIBUTES = ['ambition', 'loyalty'];
const SKILL_KEYS = new Set(['negotiation', 'media', 'expertise', 'organisation']);
const CONVICTION_RANGE = 0.5;

const personEntry = (world: World, id: string): Person | undefined => world.people?.persons[id] ?? world.people?.figures?.[id];

function personValue(world: World, id: string): number | undefined {
  const [, person, attribute, issue] = id.split('.');
  const entry = personEntry(world, person);
  if (!entry) return undefined;
  if (attribute === 'conviction') return world.issues[issue] ? entry.convictions?.[issue] ?? 0 : undefined;
  if (attribute === 'followers') return entry.followers ?? 0;
  if (!PERSON_ATTRIBUTES[attribute]) return undefined;
  return SKILL_KEYS.has(attribute) ? entry.skills[attribute as keyof typeof entry.skills] : (entry as unknown as Record<string, number>)[attribute];
}

/** The issues on which a person's conviction can be set: those they hold one on, and the four their wing (or party) cares most about. */
function convictionIssues(world: World, person: Person): string[] {
  const wing = person.wing ? world.actors[person.wing] : undefined;
  const base = wing && wing.party === person.party ? wing : world.actors[person.party];
  const salient = Object.keys(world.issues)
    .filter(issue => base?.preferences.ideal[issue] !== undefined)
    .sort((a, b) => (base!.preferences.salience[b] ?? 0) - (base!.preferences.salience[a] ?? 0) || a.localeCompare(b))
    .slice(0, 4);
  return [...new Set([...Object.keys(person.convictions ?? {}).filter(issue => world.issues[issue]), ...salient])];
}

/** The value a world uses now. */
export function settingValue(world: World, id: string): number | undefined {
  if (id.startsWith('trait.')) {
    const [, actor, trait] = id.split('.');
    return world.actors[actor]?.traits[trait];
  }
  if (id.startsWith('person.')) return personValue(world, id);
  return world.settings?.[id] ?? defaultAt(id);
}

/** Every value the player can set in this world: the model's coefficients and the actors' traits. */
export function settingDefinitions(world: World): SettingDefinition[] {
  const definitions: SettingDefinition[] = [];
  for (const { path, value: standard } of modelPaths()) {
    const [group, label] = LABELS[path] ?? ['situation', path];
    const integer = INTEGER.has(path);
    const { min, max } = coefficientRange(path, standard);
    const value = settingValue(world, path)!;
    definitions.push({ id: path, kind: group === 'situation' ? 'situation' : 'coefficient', group, label, min, max, step: niceStep(min, max, integer), standard, value, changed: Math.abs(value - standard) > 1e-12 });
  }
  for (const actor of Object.values(world.actors)) {
    const group = TRAIT_GROUP[actor.kind];
    if (!group) continue;
    for (const [trait, value] of Object.entries(actor.traits)) {
      const spec = TRAITS[trait];
      if (!spec) continue;
      const id = `trait.${actor.id}.${trait}`;
      const standard = standardValue(world, id) ?? value;
      const max = Math.max(spec.max, standard);
      const min = Math.min(0, 2 * standard);
      definitions.push({
        id, kind: 'disposition', group, label: spec.label, actor: actor.displayName, min, max, step: niceStep(min, max, !!spec.integer),
        standard, value, changed: Math.abs(value - standard) > 1e-12,
      });
    }
  }
  // People: abilities grow during the game, so the standard is the value before the player's first change.
  const personSetting = (person: Person, group: SettingGroup, attribute: string, label: string, min: number, max: number, step: number) => {
    const id = `person.${person.id}.${attribute}`;
    const value = personValue(world, id)!;
    const standard = standardValue(world, id) ?? value;
    definitions.push({ id, kind: 'disposition', group, label, actor: person.name, min, max, step, standard, value, changed: Math.abs(value - standard) > 1e-12 });
  };
  // Persons as actors (G29): followers and convictions are game estimates, adjustable like abilities.
  const agency = (person: Person, group: SettingGroup) => {
    if (person.seat || person.followers) personSetting(person, group, 'followers', 'Gefolgsleute im Bundestag (Schätzung)', 0, 40, 1);
    for (const issue of convictionIssues(world, person)) {
      const definition = world.issues[issue];
      personSetting(person, group, `conviction.${issue}`, `Überzeugung: ${definition.label} (Abweichung vom Flügel; + = „${definition.highPole}“)`, -CONVICTION_RANGE, CONVICTION_RANGE, 0.05);
    }
  };
  for (const person of Object.values(world.people?.persons ?? {})) {
    for (const [attribute, label] of Object.entries(PERSON_ATTRIBUTES)) personSetting(person, 'persons', attribute, label, 1, 20, 0.5);
    agency(person, 'persons');
  }
  for (const person of Object.values(world.people?.figures ?? {})) {
    for (const attribute of FIGURE_ATTRIBUTES) personSetting(person, 'figures', attribute, PERSON_ATTRIBUTES[attribute], 1, 20, 0.5);
    agency(person, 'figures');
  }
  return definitions;
}

/** The definition of one setting, or null if the world does not offer it. */
export function settingDefinition(world: World, id: string): SettingDefinition | null {
  if (id.startsWith('trait.') || id.startsWith('person.')) return settingDefinitions(world).find(definition => definition.id === id) ?? null;
  const standard = defaultAt(id);
  if (standard === undefined) return null;
  const integer = INTEGER.has(id);
  const { min, max } = coefficientRange(id, standard);
  const [group, label] = LABELS[id] ?? ['situation', id];
  const value = settingValue(world, id)!;
  return { id, kind: group === 'situation' ? 'situation' : 'coefficient', group, label, min, max, step: niceStep(min, max, integer), standard, value, changed: Math.abs(value - standard) > 1e-12 };
}

/**
 * The player sets a model value. Clamped to its range (whole numbers where
 * required); a value equal to the scenario's removes the override. Logged as
 * an input so that replays reproduce it. Unknown ids and no-ops return the
 * world unchanged.
 */
export function setModelValue(world: World, id: string, value: number): World {
  const definition = settingDefinition(world, id);
  if (!definition || !Number.isFinite(value)) return world;
  let next = Math.min(definition.max, Math.max(definition.min, value));
  if (definition.step === 1 && Number.isInteger(definition.standard)) next = Math.round(next);
  if (Math.abs(next - definition.value) < 1e-12) return world;
  const updated = structuredClone(world);
  if (id.startsWith('trait.')) {
    const [, actor, trait] = id.split('.');
    updated.actors[actor].traits[trait] = next;
  } else if (id.startsWith('person.')) {
    const [, person, attribute, issue] = id.split('.');
    const target = updated.people!.persons[person] ?? updated.people!.figures![person];
    if (attribute === 'conviction') target.convictions = { ...(target.convictions ?? {}), [issue]: next };
    else if (SKILL_KEYS.has(attribute)) target.skills[attribute as keyof typeof target.skills] = next;
    else (target as unknown as Record<string, number>)[attribute] = next;
  } else {
    const settings = { ...(updated.settings ?? {}) };
    if (Math.abs(next - definition.standard) < 1e-12) delete settings[id];
    else settings[id] = next;
    updated.settings = settings;
  }
  updated.log.push({ id: `setting:${updated.meta.round}:${updated.log.length}`, round: updated.meta.round, kind: 'setting', setting: id, value: next, from: definition.value });
  return updated;
}

/** The values that differ from the scenario's, for the final balance and the explanations. */
export function changedSettings(world: World): SettingDefinition[] {
  const touched = new Set(world.log.flatMap(entry => entry.kind === 'setting' ? [entry.setting] : []));
  return [...touched].map(id => settingDefinition(world, id)).filter((definition): definition is SettingDefinition => !!definition && definition.changed);
}

/** "Rote Linien: Faktor Krise 0,6 → 0,4" */
export function formatSetting(definition: SettingDefinition): string {
  const number = (value: number) => value.toLocaleString('de-DE', { maximumFractionDigits: 4 });
  return `${definition.actor ? `${definition.actor}: ` : ''}${definition.label} ${number(definition.standard)} → ${number(definition.value)}`;
}
