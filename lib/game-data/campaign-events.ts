import type { CampaignDilemma } from '../types/campaign';
import type { GameEffect } from '../types/game-state';

// Authored game scenarios, not reports of real events or causal forecasts.
const approval = (delta: number): GameEffect => ({ type: 'adjust_public_approval', delta });
const members = (delta: number): GameEffect => ({ type: 'adjust_member_approval', delta });
const stability = (delta: number): GameEffect => ({ type: 'adjust_coalition_stability', delta });
const poll = (delta: number): GameEffect => ({ type: 'adjust_poll', party: 'SPD', delta });

export const CAMPAIGN_DILEMMAS: CampaignDilemma[] = [
  {
    id: 'first-hundred-days', title: 'Die ersten 100 Tage: Profil oder Kompromiss?',
    description: 'Die Koalition steht, doch die Parteibasis wartet auf sichtbare Erfolge. Die Union verlangt einen gemeinsamen Auftritt.',
    choices: [
      { id: 'profile', title: 'Ein eigenes Sozialprogramm vorlegen', description: 'Die Basis bekommt ein klares Signal. Der Koalitionspartner fühlt sich übergangen.', effects: [members(6), poll(0.5), stability(-5)] },
      { id: 'agreement', title: 'Einen gemeinsamen Fahrplan vereinbaren', description: 'Ein belastbarer Kompromiss stärkt die Regierung, fordert der Basis aber Geduld ab.', effects: [stability(6), members(-2), approval(2)] },
      { id: 'listen', title: 'Mitgliederforen im ganzen Land starten', description: 'Zuhören kostet kurzfristig Aufmerksamkeit und schafft später Vertrauen.', effects: [approval(-2), members(3)], delayed: { afterRounds: 2, title: 'Mitgliederforen zeigen Wirkung', description: 'Die Rückmeldungen aus den Ortsvereinen fließen in die Regierungsarbeit ein.', effects: [members(5), approval(3)] } },
    ],
  },
  {
    id: 'housing', title: 'Mieten steigen, Geduld sinkt',
    description: 'Mieterinitiativen verlangen Entlastung. Kommunen warnen vor fehlenden Wohnungen und langen Genehmigungsverfahren.',
    choices: [
      { id: 'cap', title: 'Für strengere Mietregeln streiten', description: 'Ein deutliches soziales Signal provoziert Streit in der Koalition.', effects: [approval(4), members(3), stability(-5)] },
      { id: 'build', title: 'Kommunalen Wohnungsbau vereinbaren', description: 'Ein Kompromiss wirkt langsam. Bis zur Umsetzung bleibt die Kritik laut.', effects: [approval(-2), stability(2)], delayed: { afterRounds: 3, title: 'Neue Wohnungen werden übergeben', description: 'Das kommunale Bauprogramm sorgt für spürbare Entlastung.', effects: [approval(6), poll(0.6)] } },
      { id: 'defer', title: 'Die Länder entscheiden lassen', description: 'Die Koalition bleibt ruhig; die eigene Basis vermisst Führung.', effects: [stability(4), members(-4), approval(-2)] },
    ],
  },
  {
    id: 'industry', title: 'Ein Industriestandort steht vor dem Aus',
    description: 'Beschäftigte fürchten um ihre Arbeit. Das Unternehmen verlangt staatliche Unterstützung ohne zusätzliche Auflagen.',
    choices: [
      { id: 'conditions', title: 'Hilfe an Beschäftigungsgarantien binden', description: 'Die Gewerkschaften unterstützen den Kurs. Die Verhandlungen belasten das Bündnis.', effects: [members(5), stability(-3)], delayed: { afterRounds: 2, title: 'Beschäftigungsgarantie greift', description: 'Die vereinbarten Standortzusagen sichern Arbeitsplätze.', effects: [approval(4), poll(0.4)] } },
      { id: 'quick-aid', title: 'Schnelle Unterstützung zusagen', description: 'Der unmittelbare Druck sinkt, aber fehlende Bedingungen werden später kritisiert.', effects: [approval(4), stability(3)], delayed: { afterRounds: 3, title: 'Kritik an Unternehmenshilfen', description: 'Die Basis kritisiert, dass öffentliche Hilfe keine verbindlichen Gegenleistungen gesichert hat.', effects: [members(-6), approval(-2)] } },
      { id: 'retraining', title: 'In Qualifizierung statt Rettung investieren', description: 'Ein schwer vermittelbarer Strukturwandel mit späteren Chancen.', effects: [approval(-3), members(-2), stability(4)], delayed: { afterRounds: 3, title: 'Neue berufliche Perspektiven', description: 'Die ersten Beschäftigten finden über das Qualifizierungsprogramm neue Stellen.', effects: [approval(5), members(4)] } },
    ],
  },
  {
    id: 'transport', title: 'Das Nahverkehrsversprechen wackelt',
    description: 'Länder und Bund streiten über die Finanzierung. Pendlerinnen und Pendler erwarten verlässliche Verbindungen.',
    choices: [
      { id: 'ticket', title: 'Den Ticketpreis stabil halten', description: 'Sofortige Entlastung, aber neue Konflikte über die Finanzierung.', effects: [approval(4), poll(0.3), stability(-4)] },
      { id: 'network', title: 'Mehr Geld für das Netz aushandeln', description: 'Bessere Verbindungen brauchen Zeit und kosten vorerst Popularität.', effects: [approval(-2), members(2)], delayed: { afterRounds: 3, title: 'Der neue Fahrplan startet', description: 'Mehr Verbindungen machen den öffentlichen Verkehr attraktiver.', effects: [approval(6), poll(0.5)] } },
      { id: 'compromise', title: 'Einen Finanzierungskompromiss schließen', description: 'Die Koalition gewinnt Planungssicherheit, Fahrgäste zahlen mehr.', effects: [stability(6), approval(-3), members(-2)] },
    ],
  },
  {
    id: 'energy', title: 'Heizkosten werden zum Streitfall',
    description: 'Haushalte verlangen bezahlbare Energie. Klimaverbände drängen darauf, die langfristige Umstellung nicht zu verschieben.',
    choices: [
      { id: 'targeted', title: 'Haushalte gezielt entlasten', description: 'Soziale Unterstützung findet Zustimmung, trifft aber auf Widerstand beim Partner.', effects: [approval(4), members(3), stability(-4)] },
      { id: 'retrofit', title: 'Eine Sanierungsoffensive starten', description: 'Kurzfristiger Unmut steht dauerhaft niedrigeren Kosten gegenüber.', effects: [approval(-3), stability(-2)], delayed: { afterRounds: 4, title: 'Sanierungen senken Heizkosten', description: 'Die ersten geförderten Gebäude verbrauchen deutlich weniger Energie.', effects: [approval(7), members(4), poll(0.7)] } },
      { id: 'pause', title: 'Die Umstellung langsamer angehen', description: 'Die Koalition entspannt sich. Engagierte Parteimitglieder fühlen sich ausgebremst.', effects: [stability(5), approval(2), members(-5)] },
    ],
  },
  {
    id: 'schools', title: 'Kommunen schlagen Bildungsalarm',
    description: 'Marode Schulen und fehlendes Personal prägen die Debatte. Die Zuständigkeiten sind verteilt, die Erwartungen an den Bund hoch.',
    choices: [
      { id: 'pact', title: 'Einen Bund-Länder-Pakt verhandeln', description: 'Die Abstimmung bindet Aufmerksamkeit, schafft aber verlässliche Investitionen.', effects: [approval(-2), stability(2)], delayed: { afterRounds: 3, title: 'Bildungspakt erreicht die Schulen', description: 'Neue Fördermittel werden vor Ort sichtbar.', effects: [approval(6), members(3), poll(0.4)] } },
      { id: 'campaign', title: 'Öffentlich Druck auf die Länder machen', description: 'Klare Forderungen mobilisieren die Basis und belasten die Zusammenarbeit.', effects: [members(5), approval(2), stability(-4)] },
      { id: 'local', title: 'Lokale Modellprojekte fördern', description: 'Begrenzte Hilfe findet einen breiten Konsens, bleibt aber hinter den Erwartungen zurück.', effects: [stability(4), approval(2), members(-2)] },
    ],
  },
  {
    id: 'care', title: 'Pflegekräfte setzen ein Ultimatum',
    description: 'Überlastete Beschäftigte fordern bessere Bedingungen. Einrichtungen warnen vor höheren Beiträgen und Versorgungslücken.',
    choices: [
      { id: 'staff', title: 'Verbindliche Personalstandards durchsetzen', description: 'Die Beschäftigten erhalten Rückhalt; der Koalitionspartner kritisiert die Kosten.', effects: [members(5), approval(3), stability(-5)] },
      { id: 'training', title: 'Ausbildung und Anerkennung ausbauen', description: 'Zusätzliche Fachkräfte kommen erst mit Verzögerung.', effects: [approval(-2), stability(2)], delayed: { afterRounds: 4, title: 'Mehr Fachkräfte in der Pflege', description: 'Die Ausbildungsoffensive entlastet erste Einrichtungen.', effects: [approval(6), members(4)] } },
      { id: 'mediation', title: 'Einen Tarifkompromiss vermitteln', description: 'Eine schnelle Einigung schützt den Zusammenhalt, erfüllt aber nicht alle Forderungen.', effects: [stability(5), approval(2), members(-3)] },
    ],
  },
  {
    id: 'tax', title: 'Verteilungskonflikt im Haushalt',
    description: 'Steuerschätzungen verschärfen den Streit: Entlastung, Investitionen und Haushaltsdisziplin lassen sich nicht gleichzeitig maximieren.',
    choices: [
      { id: 'wealth', title: 'Höhere Beiträge großer Vermögen fordern', description: 'Das soziale Profil wird klarer; die Union droht mit einer Blockade.', effects: [members(6), poll(0.4), stability(-6)] },
      { id: 'investment', title: 'Investitionen durch Umschichtung schützen', description: 'Ein pragmatischer Weg mit unpopulären Einschnitten an anderer Stelle.', effects: [approval(-3), stability(4)], delayed: { afterRounds: 2, title: 'Investitionsmittel fließen', description: 'Die geschützten Programme schaffen sichtbare Fortschritte.', effects: [approval(5), poll(0.4)] } },
      { id: 'discipline', title: 'Den Sparkurs mittragen', description: 'Die Koalition gewinnt Ruhe, die Partei verliert Zuversicht.', effects: [stability(6), members(-5), approval(-2)] },
    ],
  },
  {
    id: 'midterm', title: 'Halbzeit: Was bleibt von den Versprechen?',
    description: 'Nach zwei Jahren fordert die Öffentlichkeit eine Bilanz. Die Basis erwartet mehr als den Verweis auf schwierige Kompromisse.',
    choices: [
      { id: 'honesty', title: 'Fortschritte und Versäumnisse offenlegen', description: 'Offenheit tut zunächst weh, kann aber langfristig Vertrauen aufbauen.', effects: [approval(-3), members(2)], delayed: { afterRounds: 2, title: 'Die ehrliche Bilanz zahlt sich aus', description: 'Verlässliche Nachverfolgung stärkt das Vertrauen in die Regierung.', effects: [approval(6), poll(0.8)] } },
      { id: 'restart', title: 'Einen politischen Neustart verlangen', description: 'Die Partei mobilisiert, die Koalition gerät unter Druck.', effects: [members(7), poll(0.5), stability(-7)] },
      { id: 'unity', title: 'Eine gemeinsame Regierungsbilanz präsentieren', description: 'Geschlossenheit stärkt das Bündnis, lässt das eigene Profil aber verblassen.', effects: [stability(8), approval(3), members(-4)] },
    ],
  },
  {
    id: 'campaign-launch', title: 'Der Wahlkampf beginnt',
    description: 'Für die letzten Monate braucht die SPD eine glaubwürdige Botschaft. Die Entscheidung prägt das Verhältnis zum Partner.',
    choices: [
      { id: 'record', title: 'Mit der Regierungsbilanz antreten', description: 'Gemeinsame Erfolge vermitteln Verlässlichkeit, begeistern aber nicht alle Mitglieder.', effects: [approval(4), stability(5), members(-3), poll(0.5)] },
      { id: 'contrast', title: 'Die Unterschiede zur Union zuspitzen', description: 'Ein eigenständiger Wahlkampf mobilisiert die Partei und verschärft den Koalitionsstreit.', effects: [members(6), poll(1.2), stability(-8)] },
      { id: 'ground', title: 'Den Haustürwahlkampf ausbauen', description: 'Aufwendige Gespräche entfalten ihre Wirkung erst nach einigen Monaten.', effects: [members(-2), approval(-1)], delayed: { afterRounds: 3, title: 'Ortsvereine mobilisieren den Wahlkampf', description: 'Die Gespräche vor Ort erhöhen die Reichweite der Kampagne.', effects: [members(6), poll(1.5), approval(4)] } },
    ],
  },
  {
    id: 'debate', title: 'Die letzte große Fernsehdebatte',
    description: 'Kurz vor der Wahl steht die Glaubwürdigkeit Ihrer Bilanz auf dem Prüfstand. Welches Signal setzen Sie?',
    choices: [
      { id: 'social', title: 'Mit einem sozialen Aufbruch antreten', description: 'Ein klares Profil mobilisiert, stellt aber die Fortsetzung der Koalition infrage.', effects: [members(5), poll(1.3), stability(-6)] },
      { id: 'competence', title: 'Verlässlichkeit und Kompetenz betonen', description: 'Ein ruhiger Auftritt stärkt Vertrauen, begeistert die Basis aber weniger.', effects: [approval(5), poll(0.7), stability(3), members(-3)] },
      { id: 'dialogue', title: 'Kritische Fragen offen beantworten', description: 'Ein riskanter Auftritt zahlt sich erst nach der Debatte aus.', effects: [approval(-2)], delayed: { afterRounds: 2, title: 'Debattenauftritt gewinnt Anerkennung', description: 'Die offene Antwort auf Kritik findet in der Schlussphase der Kampagne Resonanz.', effects: [approval(5), poll(1.2)] } },
    ],
  },
  {
    id: 'coalition-crisis', title: 'Der Koalitionspartner droht mit dem Bruch',
    description: 'Das Vertrauen ist erschöpft. Ohne eine politische Verständigung könnte die Regierung vorzeitig enden.',
    choices: [
      { id: 'concede', title: 'Ein sichtbares Zugeständnis anbieten', description: 'Die Regierung gewinnt Zeit; die Parteibasis trägt den Preis.', effects: [stability(14), members(-7), poll(-0.4)] },
      { id: 'mediate', title: 'Einen verbindlichen Kompromiss vermitteln', description: 'Beide Seiten müssen nachgeben. Die Öffentlichkeit wartet weiter auf Ergebnisse.', effects: [stability(8), approval(-3), members(-2)] },
      { id: 'confront', title: 'Auf dem eigenen Kurs bestehen', description: 'Die Mitglieder honorieren die Haltung. Ein Regierungsbruch wird wahrscheinlicher.', effects: [members(8), poll(0.6), stability(-10)] },
    ],
  },
  {
    id: 'party-crisis', title: 'Die Basis stellt die Führung infrage',
    description: 'Ortsvereine verlangen eine Kurskorrektur. Die Unterstützung für die Parteiführung ist gefährlich niedrig.',
    choices: [
      { id: 'participate', title: 'Die Mitglieder über den Kurs mitentscheiden lassen', description: 'Beteiligung stärkt die Basis und verunsichert den Koalitionspartner.', effects: [members(14), stability(-6), approval(-2)] },
      { id: 'deliver', title: 'Ein verbindliches Sozialpaket zusagen', description: 'Die Basis schöpft Hoffnung. Die spätere Auseinandersetzung mit der Union bleibt.', effects: [members(8), approval(2)], delayed: { afterRounds: 2, title: 'Der Preis des Sozialpakets', description: 'Die zugesagte Profilierung führt zum offenen Streit mit dem Koalitionspartner.', effects: [stability(-6), poll(0.5)] } },
      { id: 'discipline', title: 'Geschlossenheit von der Partei einfordern', description: 'Der Partner begrüßt die Haltung, während sich die Unzufriedenheit intern verschärft.', effects: [stability(7), members(-8), approval(2)] },
    ],
  },
];

export const DILEMMAS_BY_ID = Object.fromEntries(CAMPAIGN_DILEMMAS.map(event => [event.id, event]));
export const REGULAR_DILEMMA_IDS = ['housing', 'industry', 'transport', 'energy', 'schools', 'care', 'tax'];
