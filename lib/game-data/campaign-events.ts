import type { CampaignDilemma, DilemmaChoice, PendingDilemma } from '../types/campaign';
import { ATTACK_COURSE, attackDilemma, CRISIS_PREFIX, crisisDilemma, NATO_SUMMIT, natoSummitDilemma } from './crisis-events';
import type { ActorAct, Proposal, World, WorldChange } from '../types/world';
import { describeBill } from '../game-engine/world/parties';
import { subjectName, verbFor } from '../game-engine/world/party-names';
import { budgetDilemma, isBudgetDilemma, type BudgetParams } from './budget-events';
import { allianceDilemma, bundesratDilemma, firewallDilemma, generalDebateDilemma, governmentCrisisDilemma, wedgeDilemma } from './opposition-events';
import { playerDecides } from '../game-engine/opposition';

/*
 * Political situations of the 2025 scenario.
 *
 * A situation arises from the calendar (campaign start, televised debate),
 * from the state of the world (problem pressure on an issue, a falling
 * coalition or party mood) or from another actor's initiative. Each choice
 * is a set of acts; their consequences are computed by the world. Authored
 * game scenarios, not reports of real events or causal forecasts.
 */

const adjust = (institution: string, parameter: string, by: number): WorldChange => ({ kind: 'adjust_parameter', institution, parameter, by });
const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
/** A bill a situation's option tables, under a bill's name (not the option's label: second audit, Presse and Vorhaben). */
const propose = (title: string, ...changes: WorldChange[]): ActorAct => ({ kind: 'propose', changes, title });
const CORE = ['labour', 'pensions_social', 'housing'];
/**
 * The situations below are authored for the SPD as the Union's junior
 * partner (their texts and acts name the Union and the SPD's core issues).
 * A player who leads another party meets the situations the world computes
 * for any party (budgets, the partner's initiatives) — situations authored
 * for each party are a gap (G39).
 */
const SPD_JUNIOR: CampaignDilemma['players'] = ['SPD'];

export const CAMPAIGN_DILEMMAS: CampaignDilemma[] = [
  {
    id: 'first-hundred-days', title: 'Die ersten 100 Tage: Profil oder Kompromiss?', players: SPD_JUNIOR, trigger: { kind: 'calendar', round: 4 },
    description: 'Die Koalition steht, doch die Parteibasis wartet auf sichtbare Erfolge. Die Union verlangt einen gemeinsamen Auftritt.',
    choices: [
      { id: 'profile', title: 'Ein eigenes Sozialprogramm vorlegen', description: 'Die SPD wirbt im Alleingang für Rente und Löhne.', acts: [
        { kind: 'communicate', issues: ['pensions_social', 'labour'], stance: 0.9, frame: 'profile', intensity: 'high', channel: 'press' },
        { kind: 'interact', target: 'CDU', interaction: 'unilateral', size: 2 },
      ] },
      { id: 'agreement', title: 'Einen gemeinsamen Fahrplan vereinbaren', description: 'Ein gemeinsamer Auftritt mit der Union.', acts: [
        { kind: 'interact', target: 'CDU', interaction: 'cooperation', size: 2 },
        { kind: 'communicate', issues: [], frame: 'unity', intensity: 'medium', channel: 'press', subject: 'government' },
      ] },
      { id: 'listen', title: 'Mitgliederforen im ganzen Land starten', description: 'Die Parteispitze hört der Basis zu, bevor sie sich festlegt.', acts: [
        { kind: 'interact', target: 'wings', interaction: 'consultation', size: 2 },
        { kind: 'communicate', issues: [], frame: 'listening', intensity: 'low', channel: 'party' },
      ] },
    ],
  },
  {
    id: 'housing', title: 'Mieten steigen, Geduld sinkt', players: SPD_JUNIOR, trigger: { kind: 'issue', issue: 'housing' },
    description: 'Mieterinitiativen verlangen Entlastung. Kommunen warnen vor fehlenden Wohnungen und langen Genehmigungsverfahren.',
    choices: [
      { id: 'cap', title: 'Für strengere Mietregeln streiten', description: 'Den Mieterschutz deutlich verschärfen.', acts: [
        propose('Mieterschutzgesetz', adjust('rent_regulation', 'strictness', 0.25)),
        { kind: 'communicate', issues: ['housing'], stance: 'platform', frame: 'profile', intensity: 'medium', channel: 'press' },
      ] },
      { id: 'build', title: 'Kommunalen Wohnungsbau vereinbaren', description: 'Mit der Union ein Bauprogramm auflegen, das erst nach Jahren wirkt.', acts: [
        propose('Programm für kommunalen Wohnungsbau', adjust('public_housing', 'bnPerYear', 3)),
        { kind: 'interact', target: 'CDU', interaction: 'cooperation', size: 1, issue: 'housing' },
      ] },
      { id: 'defer', title: 'Die Länder entscheiden lassen', description: 'Keine Bundesinitiative; der Union entgegenkommen.', acts: [
        { kind: 'interact', target: 'CDU', interaction: 'concession', size: 1, issue: 'housing' },
      ] },
    ],
  },
  {
    id: 'industry', title: 'Ein Industriestandort steht vor dem Aus', players: SPD_JUNIOR, trigger: { kind: 'issue', issue: 'economy_industry' },
    description: 'Beschäftigte fürchten um ihre Arbeit. Das Unternehmen verlangt staatliche Unterstützung ohne zusätzliche Auflagen.',
    choices: [
      { id: 'conditions', title: 'Hilfe an Beschäftigungsgarantien binden', description: 'Mittel nur gegen Standort- und Jobzusagen.', acts: [
        propose('Industriehilfe mit Beschäftigungsgarantie', adjust('industrial_aid', 'bnPerYear', 3), set('industrial_aid', 'conditionality', 0.8)),
        { kind: 'communicate', issues: ['economy_industry'], stance: 0.8, frame: 'profile', intensity: 'medium', channel: 'press' },
      ] },
      { id: 'quick-aid', title: 'Schnelle Unterstützung zusagen', description: 'Mehr Geld, kaum Bedingungen.', acts: [
        propose('Soforthilfe für den Industriestandort', adjust('industrial_aid', 'bnPerYear', 4), set('industrial_aid', 'conditionality', 0.2)),
      ] },
      { id: 'retraining', title: 'In Qualifizierung statt Rettung investieren', description: 'Den Strukturwandel begleiten statt Standorte zu halten.', acts: [
        propose('Qualifizierungsoffensive', adjust('retraining', 'bnPerYear', 2)),
      ] },
    ],
  },
  {
    id: 'transport', title: 'Das Nahverkehrsversprechen wackelt', players: SPD_JUNIOR, trigger: { kind: 'issue', issue: 'infrastructure' },
    description: 'Länder und Bund streiten über die Finanzierung. Pendlerinnen und Pendler erwarten verlässliche Verbindungen.',
    choices: [
      { id: 'ticket', title: 'Den Ticketpreis stabil halten', description: 'Der Bund erhöht seinen Zuschuss zum Deutschlandticket.', acts: [
        propose('Zuschuss für das Deutschlandticket', adjust('deutschland_ticket', 'subsidyBn', 1.5)),
        { kind: 'communicate', issues: ['infrastructure'], stance: 'platform', frame: 'profile', intensity: 'low', channel: 'press' },
      ] },
      { id: 'network', title: 'Mehr Geld für das Netz aushandeln', description: 'Investitionen in die Schiene, die erst nach Jahren sichtbar werden.', acts: [
        propose('Investitionsprogramm Schiene', adjust('rail_investment', 'bnPerYear', 4)),
      ] },
      { id: 'compromise', title: 'Einen Finanzierungskompromiss schließen', description: 'Fahrgäste zahlen mehr, die Koalition gewinnt Ruhe.', acts: [
        propose('Deutschlandticket: Finanzierungskompromiss', adjust('deutschland_ticket', 'priceEur', 5)),
        { kind: 'interact', target: 'CDU', interaction: 'concession', size: 1, issue: 'infrastructure' },
      ] },
    ],
  },
  {
    id: 'energy', title: 'Heizkosten werden zum Streitfall', players: SPD_JUNIOR, trigger: { kind: 'issue', issue: 'climate_energy' },
    description: 'Haushalte verlangen bezahlbare Energie. Klimaverbände drängen darauf, die langfristige Umstellung nicht zu verschieben.',
    choices: [
      { id: 'targeted', title: 'Haushalte gezielt entlasten', description: 'Stromsteuer und Netzentgelte senken.', acts: [
        propose('Entlastungspaket Heizkosten', adjust('energy_relief', 'bnPerYear', 5)),
        { kind: 'communicate', issues: ['pensions_social'], stance: 0.8, frame: 'profile', intensity: 'low', channel: 'press' },
      ] },
      { id: 'retrofit', title: 'Eine Sanierungsoffensive starten', description: 'Förderung, die Heizkosten erst nach Jahren senkt.', acts: [
        propose('Sanierungsoffensive für Gebäude', adjust('retrofit_programme', 'bnPerYear', 4)),
      ] },
      { id: 'pause', title: 'Die Umstellung langsamer angehen', description: 'Das Tempo der Wärmewende drosseln, wie es die Union verlangt.', acts: [
        propose('Gebäudeenergiegesetz: längere Fristen', adjust('heating_transition', 'pace', -0.3)),
        { kind: 'interact', target: 'CDU', interaction: 'concession', size: 1, issue: 'climate_energy' },
      ] },
    ],
  },
  {
    id: 'schools', title: 'Kommunen schlagen Bildungsalarm', players: SPD_JUNIOR, trigger: { kind: 'issue', issue: 'education' },
    description: 'Marode Schulen und fehlendes Personal prägen die Debatte. Die Zuständigkeiten sind verteilt, die Erwartungen an den Bund hoch.',
    choices: [
      { id: 'pact', title: 'Einen Bund-Länder-Pakt verhandeln', description: 'Gemeinsam mit der Union mehr Bundesmittel für Schulen.', acts: [
        propose('Bund-Länder-Bildungspakt', adjust('education_programme', 'bnPerYear', 2.5)),
        { kind: 'interact', target: 'CDU', interaction: 'cooperation', size: 1, issue: 'education' },
      ] },
      { id: 'campaign', title: 'Öffentlich Druck auf die Länder machen', description: 'Eine Kampagne statt eines Gesetzes.', acts: [
        { kind: 'communicate', issues: ['education'], stance: 0.95, frame: 'profile', intensity: 'high', channel: 'press' },
      ] },
      { id: 'local', title: 'Lokale Modellprojekte fördern', description: 'Begrenzte Mittel, schnell verfügbar.', acts: [
        propose('Modellprojekte Bildung', adjust('education_programme', 'bnPerYear', 0.7)),
      ] },
    ],
  },
  {
    id: 'care', title: 'Pflegekräfte setzen ein Ultimatum', players: SPD_JUNIOR, trigger: { kind: 'issue', issue: 'care_health' },
    description: 'Überlastete Beschäftigte fordern bessere Bedingungen. Einrichtungen warnen vor höheren Beiträgen und Versorgungslücken.',
    choices: [
      { id: 'staff', title: 'Verbindliche Personalstandards durchsetzen', description: 'Mehr Personal pro Patient, höhere Kosten.', acts: [
        propose('Personalstandards in der Pflege', adjust('care_staffing', 'strictness', 0.3)),
      ] },
      { id: 'training', title: 'Ausbildung und Anerkennung ausbauen', description: 'Mehr Fachkräfte — in einigen Jahren.', acts: [
        propose('Ausbildungsoffensive Pflege', adjust('care_training', 'bnPerYear', 1.5)),
      ] },
      { id: 'mediation', title: 'Einen Tarifkompromiss vermitteln', description: 'Eine kleine Verbesserung, gemeinsam mit der Union.', acts: [
        propose('Tarifkompromiss Pflegepersonal', adjust('care_staffing', 'strictness', 0.1)),
        { kind: 'interact', target: 'CDU', interaction: 'cooperation', size: 1, issue: 'care_health' },
      ] },
    ],
  },
  {
    id: 'tax', title: 'Verteilungskonflikt im Haushalt', players: SPD_JUNIOR, trigger: { kind: 'issue', issue: 'budget_taxes' },
    description: 'Haushaltslöcher verschärfen den Streit: Entlastung, Investitionen und Haushaltsdisziplin lassen sich nicht gleichzeitig maximieren.',
    choices: [
      { id: 'wealth', title: 'Höhere Beiträge großer Vermögen fordern', description: 'Öffentlicher Druck auf die Union für eine Vermögensabgabe.', acts: [
        { kind: 'communicate', issues: ['budget_taxes'], stance: 0.95, frame: 'profile', intensity: 'high', channel: 'press' },
        { kind: 'interact', target: 'CDU', interaction: 'public_conflict', size: 2, issue: 'budget_taxes' },
      ] },
      { id: 'investment', title: 'Investitionen durch Umschichtung schützen', description: 'Kürzungen an anderer Stelle, Investitionen bleiben.', acts: [
        propose('Haushaltsbegleitgesetz: Umschichtung für Investitionen', adjust('spending_restraint', 'cutsBn', 5), adjust('infrastructure_fund', 'bnPerYear', 5)),
        { kind: 'interact', target: 'CDU', interaction: 'cooperation', size: 1, issue: 'budget_taxes' },
      ] },
      { id: 'discipline', title: 'Den Sparkurs mittragen', description: 'Konsolidierung nach den Vorstellungen der Union.', acts: [
        propose('Haushaltsbegleitgesetz: Sparpaket', adjust('spending_restraint', 'cutsBn', 10)),
        { kind: 'interact', target: 'CDU', interaction: 'concession', size: 2, issue: 'budget_taxes' },
      ] },
    ],
  },
  {
    id: 'midterm', title: 'Halbzeit: Was bleibt von den Versprechen?', players: SPD_JUNIOR, trigger: { kind: 'calendar', round: 24 },
    description: 'Nach zwei Jahren fordert die Öffentlichkeit eine Bilanz. Die Basis erwartet mehr als den Verweis auf schwierige Kompromisse.',
    choices: [
      { id: 'honesty', title: 'Fortschritte und Versäumnisse offenlegen', description: 'Eine ehrliche Bilanz der Regierung.', acts: [
        { kind: 'communicate', issues: [], frame: 'accountability', intensity: 'medium', channel: 'tv', subject: 'government' },
      ] },
      { id: 'restart', title: 'Einen politischen Neustart verlangen', description: 'Die SPD stellt den Kurs der Koalition öffentlich infrage.', acts: [
        { kind: 'communicate', issues: CORE, stance: 0.9, frame: 'profile', intensity: 'high', channel: 'party' },
        { kind: 'interact', target: 'CDU', interaction: 'public_conflict', size: 2 },
      ] },
      { id: 'unity', title: 'Eine gemeinsame Regierungsbilanz präsentieren', description: 'Gemeinsamer Auftritt mit der Union.', acts: [
        { kind: 'interact', target: 'CDU', interaction: 'cooperation', size: 2 },
        { kind: 'communicate', issues: 'best_record', stance: 'platform', frame: 'achievement', intensity: 'medium', channel: 'tv', subject: 'government' },
      ] },
    ],
  },
  {
    id: 'campaign-launch', title: 'Der Wahlkampf beginnt', players: SPD_JUNIOR, trigger: { kind: 'calendar', round: 42 },
    description: 'Für die letzten Monate braucht die SPD eine glaubwürdige Botschaft. Die Entscheidung prägt das Verhältnis zum Partner.',
    choices: [
      { id: 'record', title: 'Mit der Regierungsbilanz antreten', description: 'Die eigenen Erfolge in der Koalition herausstellen.', acts: [
        { kind: 'communicate', issues: 'best_record', stance: 'platform', frame: 'achievement', intensity: 'high', channel: 'tv' },
        { kind: 'interact', target: 'CDU', interaction: 'cooperation', size: 1 },
      ] },
      { id: 'contrast', title: 'Die Unterschiede zur Union zuspitzen', description: 'Ein eigenständiger, polarisierender Wahlkampf.', acts: [
        { kind: 'communicate', issues: [...CORE, 'budget_taxes'], stance: 'platform', frame: 'profile', intensity: 'high', channel: 'press' },
        { kind: 'interact', target: 'CDU', interaction: 'public_conflict', size: 2 },
      ] },
      { id: 'ground', title: 'Den Haustürwahlkampf ausbauen', description: 'Ortsvereine mobilisieren; die Wirkung baut sich auf.', acts: [
        { kind: 'mobilise', intensity: 'high' },
        { kind: 'interact', target: 'wings', interaction: 'consultation', size: 1 },
      ] },
    ],
  },
  {
    id: 'debate', title: 'Die letzte große Fernsehdebatte', players: SPD_JUNIOR, trigger: { kind: 'calendar', round: 47 },
    description: 'Kurz vor der Wahl steht die Glaubwürdigkeit deiner Bilanz auf dem Prüfstand. Welches Signal setzt du?',
    choices: [
      { id: 'social', title: 'Mit einem sozialen Aufbruch antreten', description: 'Ein klares soziales Profil.', acts: [
        { kind: 'communicate', issues: CORE, stance: 0.9, frame: 'profile', intensity: 'high', channel: 'tv' },
      ] },
      { id: 'competence', title: 'Verlässlichkeit und Kompetenz betonen', description: 'Die stärkste eigene Bilanz in den Mittelpunkt stellen.', acts: [
        { kind: 'communicate', issues: 'best_record', stance: 'platform', frame: 'achievement', intensity: 'high', channel: 'tv' },
      ] },
      { id: 'dialogue', title: 'Kritische Fragen offen beantworten', description: 'Fehler eingestehen und erklären.', acts: [
        { kind: 'communicate', issues: [], frame: 'accountability', intensity: 'high', channel: 'tv' },
      ] },
    ],
  },
  {
    id: 'coalition-crisis', title: 'Der Koalitionspartner droht mit dem Bruch', players: SPD_JUNIOR, trigger: { kind: 'metric_below', metric: 'stability', threshold: 35, cooldown: 6 },
    description: 'Das Vertrauen ist erschöpft. Ohne eine politische Verständigung könnte die Regierung vorzeitig enden.',
    choices: [
      { id: 'concede', title: 'Ein sichtbares Zugeständnis anbieten', description: 'Der Union weit entgegenkommen.', acts: [
        { kind: 'interact', target: 'CDU', interaction: 'concession', size: 3 },
      ] },
      { id: 'mediate', title: 'Einen verbindlichen Kompromiss vermitteln', description: 'Beide Seiten geben nach.', acts: [
        { kind: 'interact', target: 'CDU', interaction: 'cooperation', size: 2 },
        { kind: 'interact', target: 'CDU', interaction: 'concession', size: 1 },
      ] },
      { id: 'confront', title: 'Auf dem eigenen Kurs bestehen', description: 'Öffentlich an den eigenen Positionen festhalten.', acts: [
        { kind: 'interact', target: 'CDU', interaction: 'public_conflict', size: 2 },
        { kind: 'communicate', issues: CORE, stance: 'platform', frame: 'profile', intensity: 'medium', channel: 'press' },
      ] },
    ],
  },
  {
    id: 'party-crisis', title: 'Die Basis stellt die Führung infrage', players: SPD_JUNIOR, trigger: { kind: 'metric_below', metric: 'members', threshold: 35, cooldown: 6 },
    description: 'Ortsvereine verlangen eine Kurskorrektur. Die Unterstützung für die Parteiführung ist gefährlich niedrig.',
    choices: [
      { id: 'participate', title: 'Die Mitglieder über den Kurs mitentscheiden lassen', description: 'Das Parteistatut ändern: Mitgliederentscheide über die Regierungsbeteiligung.', acts: [
        propose('Satzungsänderung: Mitgliederentscheid', set('spd_member_vote', 'enabled', 1)),
        { kind: 'interact', target: 'CDU', interaction: 'unilateral', size: 1 },
      ] },
      { id: 'deliver', title: 'Ein verbindliches Sozialpaket zusagen', description: 'Ein Versprechen an die Basis, das eingelöst werden muss.', acts: [
        { kind: 'communicate', issues: ['pensions_social'], stance: 0.9, frame: 'promise', intensity: 'high', channel: 'party' },
        { kind: 'interact', target: 'wings', interaction: 'consultation', size: 1 },
      ] },
      { id: 'discipline', title: 'Geschlossenheit von der Partei einfordern', description: 'Die Flügel auf Linie bringen, dem Partner Verlässlichkeit zeigen.', acts: [
        { kind: 'interact', target: 'wings', interaction: 'discipline', size: 2 },
        { kind: 'interact', target: 'CDU', interaction: 'cooperation', size: 1 },
      ] },
    ],
  },
];

/**
 * The coalition partner's former authored agenda (before the third slice of
 * M3). Kept only so that saves with one of these situations still pending can
 * resolve it; new initiatives come from the partner's own choice among the
 * whole rule vocabulary (`partnerInitiativeDilemma`).
 */
export interface AgendaItem {
  id: string;
  actor: 'CDU';
  title: string;
  /** Name of the bill if the coalition agrees. */
  proposal: string;
  description: string;
  issue: string;
  change: { institution: string; parameter: string; by: number };
}

export const PARTNER_AGENDA: AgendaItem[] = [
  { id: 'cdu-migration', actor: 'CDU', issue: 'migration', proposal: 'Gesetz zur Begrenzung der Migration', title: 'Die Union verlangt eine härtere Asyl- und Grenzpolitik', description: 'Zurückweisungen an den Grenzen, weniger Familiennachzug, schnellere Verfahren.', change: { institution: 'migration_policy', parameter: 'strictness', by: 0.15 } },
  { id: 'cdu-corporate-tax', actor: 'CDU', issue: 'budget_taxes', proposal: 'Unternehmenssteuerreform', title: 'Die Union will die Unternehmenssteuern senken', description: 'Eine Entlastung für Betriebe soll Investitionen anreizen.', change: { institution: 'corporate_tax', parameter: 'ratePct', by: -3 } },
  { id: 'cdu-defence', actor: 'CDU', issue: 'security_defence', proposal: 'Aufstockung des Verteidigungsetats', title: 'Die Union drängt auf höhere Verteidigungsausgaben', description: 'Die Bundeswehr soll schneller einsatzbereit werden.', change: { institution: 'defence_budget', parameter: 'pctGdp', by: 0.5 } },
  { id: 'cdu-basic-income', actor: 'CDU', issue: 'pensions_social', proposal: 'Gesetz zur Neuen Grundsicherung', title: 'Die Union will das Bürgergeld umbauen', description: 'Eine „Neue Grundsicherung“ mit strengeren Mitwirkungspflichten und niedrigeren Leistungen.', change: { institution: 'basic_income_support', parameter: 'generosity', by: -0.15 } },
  { id: 'cdu-heating', actor: 'CDU', issue: 'climate_energy', proposal: 'Änderung des Gebäudeenergiegesetzes', title: 'Die Union will das Heizungsgesetz zurückdrehen', description: 'Weniger Vorgaben für den Heizungstausch.', change: { institution: 'heating_transition', parameter: 'pace', by: -0.3 } },
  { id: 'cdu-consolidation', actor: 'CDU', issue: 'budget_taxes', proposal: 'Haushaltsbegleitgesetz mit Kürzungen', title: 'Die Union fordert einen Sparhaushalt', description: 'Kürzungen quer durch die Ressorts sollen die Schuldenbremse sichern.', change: { institution: 'spending_restraint', parameter: 'cutsBn', by: 8 } },
];

export function initiativeDilemma(item: AgendaItem): CampaignDilemma {
  const full: WorldChange = adjust(item.change.institution, item.change.parameter, item.change.by);
  const half: WorldChange = adjust(item.change.institution, item.change.parameter, item.change.by / 2);
  const choices: DilemmaChoice[] = [
    { id: 'agree', title: 'Zustimmen', description: 'Die Initiative im Koalitionsausschuss mittragen; danach entscheiden Bundestag und Bundesrat.', acts: [
      { kind: 'propose', changes: [full], author: item.actor, title: item.proposal }, { kind: 'interact', target: item.actor, interaction: 'concession', size: 1, issue: item.issue },
    ] },
    { id: 'soften', title: 'Abschwächen', description: 'Einen Kompromiss mit halber Reichweite aushandeln und ihn gemeinsam einbringen.', acts: [
      { kind: 'propose', changes: [half], author: item.actor, title: `${item.proposal} (Kompromiss)` }, { kind: 'interact', target: item.actor, interaction: 'cooperation', size: 1, issue: item.issue },
    ] },
    { id: 'block', title: 'Blockieren', description: 'Das Vorhaben im Kabinett stoppen — öffentlich und gegen den Willen des Partners.', acts: [
      { kind: 'interact', target: item.actor, interaction: 'public_conflict', size: 2, issue: item.issue },
    ] },
  ];
  return { id: `initiative:${item.id}`, title: item.title, description: item.description, trigger: { kind: 'initiative', actor: item.actor, item: item.id }, choices };
}

/**
 * The partner's initiative waiting for the player's answer in the coalition
 * committee (M3, third slice): the partner chose it (a model or the rules,
 * from the whole rule vocabulary); the player agrees, softens it to half its
 * reach or blocks it. The committee then decides with the player's line.
 */
export function partnerInitiativeDilemma(world: World, proposal: Proposal): CampaignDilemma {
  const partner = proposal.author;
  const name = world.actors[partner]?.displayName ?? partner;
  const change = proposal.changes[0];
  const institution = change ? world.institutions[change.institution] : undefined;
  const issue = institution?.issue;
  const what = change && change.kind === 'set_parameter'
    ? describeBill(world, { kind: 'bill', institution: change.institution, parameter: change.parameter, value: change.value }) : proposal.title;
  const origin = world.log.find(entry => entry.id === proposal.sourceLogId);
  const reason = origin?.kind === 'decision' ? origin.description.match(/„[^“]+“$/)?.[0] ?? '' : '';
  const line = (vote: 'yes' | 'no', scale?: number): ActorAct => ({ kind: 'line', proposal: proposal.id, vote, ...(scale !== undefined ? { scale } : {}) });
  const choices: DilemmaChoice[] = [
    { id: 'agree', title: 'Zustimmen', description: 'Die Initiative im Koalitionsausschuss mittragen; danach entscheiden Bundestag und Bundesrat.', acts: [
      line('yes'), { kind: 'interact', target: partner, interaction: 'concession', size: 1, ...(issue ? { issue } : {}) },
    ] },
    { id: 'soften', title: 'Abschwächen', description: 'Zustimmen, aber nur mit halber Reichweite – ein Kompromiss, den beide tragen.', acts: [
      line('yes', 0.5), { kind: 'interact', target: partner, interaction: 'cooperation', size: 1, ...(issue ? { issue } : {}) },
    ] },
    { id: 'block', title: 'Blockieren', description: 'Im Koalitionsausschuss ablehnen — gegen den Willen des Partners, der es sich merkt.', acts: [
      line('no'), { kind: 'interact', target: partner, interaction: 'public_conflict', size: 1, ...(issue ? { issue } : {}) },
    ] },
  ];
  return {
    id: `initiative:${proposal.id}`, title: `${subjectName(name)} ${verbFor(name, 'bringt', 'bringen')} eine Initiative ein: ${institution?.label ?? proposal.title}`,
    description: `${what}.${reason ? ` ${reason}` : ''}`, trigger: { kind: 'initiative', actor: partner as 'CDU', item: proposal.id }, choices,
  };
}

/**
 * A government bill comes to the vote in the Bundestag while the player's
 * party is in opposition (G39, December 3, 2026): self-play found that an
 * opposition player met no political decision in two years. The situation is
 * built from the bill the government itself chose, for any party; the vote is
 * computed as for every bill (the party's line counts with its seats), and the
 * reactions flow through the media, the governing parties' memory and the
 * player's own wings.
 */
export function oppositionBillDilemma(world: World, proposal: Proposal): CampaignDilemma {
  const author = proposal.author;
  const name = world.actors[author]?.displayName ?? author;
  const chancellor = world.meta.chancellorParty ?? author;
  const change = proposal.changes[0];
  const institution = change ? world.institutions[change.institution] : undefined;
  const issue = institution?.issue;
  const issues = issue ? [issue] : 'best_record' as const;
  const what = change && change.kind === 'set_parameter'
    ? describeBill(world, { kind: 'bill', institution: change.institution, parameter: change.parameter, value: change.value }) : proposal.title;
  const governing = world.meta.governingParties as string[];
  const seats = (party: string) => world.variables[`seats.${party}`] ?? 0;
  const total = Object.keys(world.variables).filter(id => id.startsWith('seats.')).reduce((sum, id) => sum + world.variables[id], 0);
  const own = governing.reduce((sum, party) => sum + seats(party), 0);
  const majority = total > 0 && own > total / 2
    ? 'Die Koalition hat ihre eigene Mehrheit: Deine Stimmen entscheiden nicht, aber dein Auftritt prägt, wie das Land darüber redet.'
    : 'Die Koalition hat keine eigene Mehrheit: Es kommt auf die Opposition an.';
  const line = (vote: 'yes' | 'no' | 'free'): ActorAct => ({ kind: 'line', proposal: proposal.id, vote });
  const choices: DilemmaChoice[] = [
    { id: 'oppose', title: 'Dagegen – und laut', description: 'Nein im Bundestag, dazu eine scharfe Rede und Druck in den Talkshows: du stellst die Regierung zur Rede.', acts: [
      line('no'),
      { kind: 'communicate', issues, stance: 'platform', frame: 'accountability', intensity: 'high', channel: 'tv', subject: 'government' },
      { kind: 'interact', target: chancellor, interaction: 'public_conflict', size: 1, ...(issue ? { issue } : {}) },
    ] },
    { id: 'support', title: 'Zustimmen – aus Überzeugung', description: 'Ja im Bundestag: du trägst mit, was du für richtig hältst, und zeigst dich verlässlich.', acts: [
      line('yes'),
      { kind: 'interact', target: chancellor, interaction: 'cooperation', size: 1, ...(issue ? { issue } : {}) },
      { kind: 'communicate', issues, stance: 'policy', frame: 'unity', intensity: 'low', channel: 'press', subject: 'self' },
    ] },
    { id: 'free', title: 'Abstimmung freigeben', description: 'Jede Abgeordnete entscheidet selbst. Das schont die Flügel, wirkt aber unentschlossen.', acts: [
      line('free'),
      { kind: 'communicate', issues, stance: 'platform', frame: 'listening', intensity: 'low', channel: 'party', subject: 'self' },
    ] },
  ];
  return {
    id: `opposition:${proposal.id}`, title: `${subjectName(name)} ${verbFor(name, 'stellt', 'stellen')} „${proposal.title}“ zur Abstimmung`,
    description: `${what}. ${majority}`, trigger: { kind: 'initiative', actor: author as 'CDU', item: proposal.id }, choices,
  };
}

export const DILEMMAS_BY_ID: Record<string, CampaignDilemma> = Object.fromEntries([
  ...CAMPAIGN_DILEMMAS.map(dilemma => [dilemma.id, dilemma] as const),
  ...PARTNER_AGENDA.map(item => [`initiative:${item.id}`, initiativeDilemma(item)] as const),
]);

/** The situation a pending dilemma stands for: authored, a partner initiative, or the budget draft built from its stored numbers. */
export function dilemmaFor(pending: PendingDilemma, world: World | null | undefined): CampaignDilemma | null {
  // The world outside (December 14): a foreign crisis and the NATO summit, built from the world.
  if (world && pending.dilemmaId.startsWith(CRISIS_PREFIX)) return crisisDilemma(world, pending);
  if (world && pending.dilemmaId.startsWith(ATTACK_COURSE)) return attackDilemma(world, pending);
  if (world && pending.dilemmaId.startsWith(NATO_SUMMIT)) return natoSummitDilemma(world, pending);
  if (isBudgetDilemma(pending)) return world && pending.params ? budgetDilemma(world, pending.params as unknown as BudgetParams) : null;
  // The opposition's situations (December 2026): built from the world for any party.
  if (world && pending.dilemmaId.startsWith('wedge:')) return wedgeDilemma(world, pending);
  if (world && pending.dilemmaId.startsWith('firewall:')) return firewallDilemma(world, pending);
  if (world && pending.dilemmaId.startsWith('general-debate:')) return generalDebateDilemma(world, pending);
  if (world && pending.dilemmaId.startsWith('government-crisis:')) return governmentCrisisDilemma(world, pending);
  if (pending.dilemmaId.startsWith('bundesrat:')) {
    const proposal = world?.proposals?.find(entry => `bundesrat:${entry.id}` === pending.dilemmaId);
    return world && proposal ? bundesratDilemma(world, proposal) : null;
  }
  if (pending.dilemmaId.startsWith('alliance:')) {
    const proposal = world?.proposals?.find(entry => `alliance:${entry.id}` === pending.dilemmaId);
    return world && proposal ? allianceDilemma(world, proposal, playerDecides(world, proposal)) : null;
  }
  if (pending.dilemmaId.startsWith('opposition:proposal:')) {
    const proposal = world?.proposals?.find(entry => `opposition:${entry.id}` === pending.dilemmaId);
    return world && proposal ? oppositionBillDilemma(world, proposal) : null;
  }
  if (pending.dilemmaId.startsWith('initiative:proposal:')) {
    const proposal = world?.proposals?.find(entry => `initiative:${entry.id}` === pending.dilemmaId);
    return world && proposal ? partnerInitiativeDilemma(world, proposal) : null;
  }
  return DILEMMAS_BY_ID[pending.dilemmaId] ?? null;
}
