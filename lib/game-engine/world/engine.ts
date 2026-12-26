/**
 * World engine: creation and calibration, actor acts, monthly steps,
 * invariants and replay. The engine is the only writer of the world
 * (data model, Section 4); everything here is a pure function.
 */

import type { Party } from '@/lib/types/enums';
import type {
  Actor, ActorAct, Assumption, IssueDefinition, LogEntry, MemoryEntry, Narrative,
  ShockTemplate, StanceSpec, VariableDefinition, World, WorldChange, WorldStart, Institution, MetricExplanation, Procedure, FiscalSetup, EmissionsSetup, HousingSetup,
  PersonDefinition, TalentPool, GeoSetup,
} from '@/lib/types/world';
import { initialFreight } from './freight';
import { initialInternational } from './international';
import { MODEL } from './constants';
import { climateTarget, projectedEmissions, sectorTrend } from './emissions';
import { model, setModelValue } from './settings';
import { runMechanic } from './context';
import { clamp, logit, softmax } from './math';
import { captureAt, mediaRules } from './broadcasting';
import { mechanicsOf } from './mechanics';
import { applyChange, parameterChangeText, parameterChangeWords } from './changes';
import { changeImpact, firstStageFor, procedureFor, scaleChanges, type ChangeImpact } from './legislation';
import { calendarMonth, calendarYear, evaluateBudget, monthsToNextBudgetYear, programmeBudget, projectBudget, worldAssumptions } from './fiscal';
import {
  actorsOfKind, approvalGroups, definitionFor, issueIds, partyIds, partyUtilityGroups, perceivedStance,
  segmentExposure, segmentSalience, sumValues, wingsOf, type Getter,
} from './model';
import { coverageTone } from './media-norm';
import { seedState } from './rng';
import { createPeople } from './people-model';
import { normaliseShares } from './elections';
import { coalitionPair } from './formation';
import { withArticle } from './party-names';
import { geoVariables } from './geopolitics';
import { ABROAD_SINCE, CIVIL_AID, defineAbroad, termsText } from './abroad';
import { ARMS_SPIRAL, ATTACK_SINCE, CIVIL_PROTECTION, COURSE_LABELS, defineAttack, PRESENCE } from './attack';
import { CHINA_TARIFFS, CHINA_TRADE_SINCE, defineIndustry, INDUSTRY_CHANNEL } from './china-trade';
import { addIssue } from './grown-issues';
import { ALLIANCES_SINCE } from './alliances';
import { VOTERS_SINCE } from './voters';
import { EXPERIENCE_SINCE, expectationId, learntFrom, UNDECIDED } from './experience';
import { ORGANISATIONS_SINCE, ORGANISING_SINCE, WORKPLACES_SINCE } from './organisations';
import { TENANT_CONTROL } from './distribution';
import { HOME_OWNERS, HOUSING_SINCE, OWNER_LABELS, OWNERSHIP_SINCE } from './housing';

export interface ScenarioDefinition {
  id: string;
  player: Party;
  issues: IssueDefinition[];
  basePolicy: Record<string, number>;
  initialProblems: Record<string, number>;
  competence: Record<Party, Record<string, number>>;
  actors(): Actor[];
  institutions(): Institution[];
  assumptions(): Assumption[];
  shocks: ShockTemplate[];
  /** How decisions are made (data model 2.4). */
  procedures: Procedure[];
  /** Bundestag seats per party at the start. */
  seats: Record<Party, number>;
  /** The federal budget and the economy at the start (vision Section 7). */
  fiscal?: FiscalSetup;
  /** Greenhouse gas emissions by sector at the start (October 28). */
  emissions?: EmissionsSetup;
  /** The rented homes at the start (L10, T2). */
  housing?: HousingSetup;
  /** Round of the next general election. */
  electionRound?: number;
  /** The player's party's people at the start (data model 2.10). */
  people?: PersonDefinition[];
  /** Leading figures of the other parties (G29: persons as actors). */
  figures?: PersonDefinition[];
  /** Names for fictional talents who come up during the game. */
  talentPool?: TalentPool;
  /** The Länder at the polls (G32): each Land's party strength at the start and its next Landtag election. */
  laender?: { land: string; shares: Partial<Record<Party, number>>; nextRound: number; termMonths: number }[];
  /**
   * How segments voted at the start where surveys say so (G14): segment →
   * party → percent of the segment's vote. The start fits each anchored cell
   * together with the national polls; cells without data follow the model.
   */
  segmentVotes?: Record<string, Partial<Record<Party, number>>>;
  /**
   * Promises a party broke in the rules the scenario starts with (October 27):
   * a historical fact that seeds the start, counted once in the party's record.
   */
  brokenPromises?: { party: Party; label: string; source: string }[];
  /** The world outside (December 14): foreign powers' starting state, the crisis library and a conflict line opened after calibration. */
  geo?: GeoSetup;
}

export type { WorldStart };

/** Headline variables recorded every month for charts and trends. */
export function headlineVariables(world: World): string[] {
  const player = world.meta.player;
  // The player's partner, or in opposition the government's junior partner (the coalition the opposition presses).
  const partner = coalitionPair(world)?.partner ?? world.meta.partner;
  return [
    'gov.approval', `members.${player}`, 'coalition.stability',
    ...(partner ? [`satisfaction.${partner}`, `trust.${partner}`] : []),
    ...partyIds(world).map(party => `poll.${party}`),
    ...wingsOf(world, player).map(wing => `wing.${wing.id}`),
    ...issueIds(world).map(issue => `problem.${issue}`),
    ...issueIds(world).map(issue => `policy.${issue}`),
    'macro.growth', 'macro.unemployment', 'macro.inflation', 'budget.borrowing', 'budget.gap', 'debt.ratio',
    'macro.bondYield', 'ecb.policyRate', 'macro.inflationExpectations', 'gg.deficitPct', 'gg.debtRatio',
  ].filter(id => world.variables[id] !== undefined);
}

function family(world: World, id: string, label: string, unit: string, min: number, max: number, kind: VariableDefinition['kind'], derivedBy?: string) {
  world.variableDefinitions[id] = { id, label, unit, min, max, kind, derivedBy, provenance: 'scenario' };
}

/** Sets a starting value; the variable must belong to a defined family. */
function define(world: World, id: string, value: number) {
  if (!definitionFor(world, id)) throw new Error(`No definition for ${id}`);
  world.variables[id] = value;
}

const getter = (world: World): Getter => (id: string) => {
  const value = world.variables[id];
  if (value === undefined) throw new Error(`unknown variable ${id}`);
  return value;
};

export function createWorld(scenario: ScenarioDefinition, start: WorldStart): World {
  const player = scenario.player;
  // The player's partner, if the player's party governs; a government without it is still the government.
  const partner = start.coalition.partners.includes(player) ? start.coalition.partners.find(party => party !== player) ?? null : null;
  const governing = [...start.coalition.partners];
  const ministries = Object.fromEntries(Object.entries(start.coalition.ministryAllocation).filter(([, party]) => !!party)) as Record<string, Party>;
  const world: World = {
    meta: {
      schemaVersion: 1, scenarioId: scenario.id, seed: start.seed, rng: seedState(start.seed), round: start.round, startRound: start.round,
      player, partner, chancellorParty: start.coalition.leadingParty, governingParties: governing, ministries,
      agreement: start.agreement?.policyPriorities ?? {}, coalitionEndedBy: null,
      ...(scenario.electionRound !== undefined ? { electionRound: scenario.electionRound } : {}),
      ...(start.pendingFormation ? { formationPending: true } : {}),
      start: structuredClone(start),
    },
    issues: Object.fromEntries(scenario.issues.map(issue => [issue.id, issue])),
    variables: {}, variableDefinitions: {},
    actors: Object.fromEntries(scenario.actors().map(actor => [actor.id, actor])),
    institutions: Object.fromEntries(scenario.institutions().map(institution => [institution.id, institution])),
    assumptions: Object.fromEntries(scenario.assumptions().map(assumption => [assumption.id, assumption])),
    narratives: [], shocks: scenario.shocks, log: [], trace: [], history: {}, termCache: {},
    procedures: Object.fromEntries(scenario.procedures.map(procedure => [procedure.id, procedure])),
    proposals: [],
  };
  // Rebuild earlier campaigns with the institutions and mechanics present at their start.
  if ((start.model ?? 1) < 16) delete world.institutions.freight_grants;
  else if (scenario.fiscal && world.institutions.freight_grants && world.institutions.infrastructure_fund) world.freight = initialFreight();
  if ((start.model ?? 1) < 15) {
    for (const actor of Object.values(world.actors)) delete actor.election;
    for (const id of ['gaza_relief','gaza_mediation','compute_access','shared_revenue']) delete world.institutions[id];
  } else if (world.institutions.gaza_relief && world.institutions.compute_access) {
    world.international = initialInternational(start.round);
    for (const actor of Object.values(world.actors)) {
      if (actor.election) while (actor.election.next <= start.round) actor.election.next += actor.election.term;
    }
  }
  if ((start.model ?? 1) < ORGANISATIONS_SINCE) {
    for (const group of actorsOfKind(world, 'interest_group')) delete group.organisation;
    delete world.assumptions.membership_power;
  }
  if ((start.model ?? 1) >= ALLIANCES_SINCE) world.alliances = [];
  if ((start.model ?? 1) >= VOTERS_SINCE) world.voters = { follow: 0, start: {}, now: {}, habituation: 0, courses: {} };
  // Before Russia could attack in Europe, there was nothing to prepare for.
  if ((start.model ?? 1) < ATTACK_SINCE) {
    delete world.institutions[CIVIL_PROTECTION];
    delete world.institutions[PRESENCE];
    delete world.assumptions[ARMS_SPIRAL];
  }
  // Before the war had people, states and talks, there was no civil aid to decide on.
  if ((start.model ?? 1) < ABROAD_SINCE) delete world.institutions[CIVIL_AID];
  // Before trade with China divided households and branches, there were no duties on its goods and no channel for industrial jobs.
  if ((start.model ?? 1) < CHINA_TRADE_SINCE) {
    delete world.institutions[CHINA_TARIFFS];
    delete world.assumptions.china_shock;
    const without = (channels: Record<string, number>) => Object.fromEntries(Object.entries(channels).filter(([channel]) => channel !== INDUSTRY_CHANNEL));
    for (const actor of Object.values(world.actors)) {
      if (actor.interests) actor.interests = without(actor.interests);
      if (actor.household) actor.household = { ...actor.household, exposure: without(actor.household.exposure) };
    }
  }
  // Before the mechanisms left housing, no law changed who organises at work.
  if ((start.model ?? 1) < WORKPLACES_SINCE) {
    delete world.institutions.works_councils;
    delete world.assumptions.workplace_say;
    delete world.assumptions.works_council_firms;
  }
  if ((start.model ?? 1) < VOTERS_SINCE) {
    delete world.assumptions.voter_responsiveness;
    delete world.assumptions.reform_habituation;
  }
  if ((start.model ?? 1) < EXPERIENCE_SINCE) {
    delete world.assumptions.lived_experience;
    delete world.assumptions.relief_organising;
  }
  // Before groups chose where to organise and fought for their ground, they weighed money only.
  if ((start.model ?? 1) < ORGANISING_SINCE) {
    for (const group of actorsOfKind(world, 'interest_group')) {
      if (group.interests?.[TENANT_CONTROL] === undefined) continue;
      group.interests = { ...group.interests };
      delete group.interests[TENANT_CONTROL];
    }
    delete world.assumptions.threat_mobilisation;
    delete world.assumptions.victory_effect;
  }
  // Before homes changed owner and tenants had a say, there was no rule for either.
  if ((start.model ?? 1) < OWNERSHIP_SINCE) {
    for (const institution of Object.values(world.institutions)) if (institution.transfer || institution.participation) delete world.institutions[institution.id];
    delete world.assumptions.tenant_say;
  }
  // Before homes were a stock, a housing programme's effect phased in like any other rule's.
  if ((start.model ?? 1) < HOUSING_SINCE) {
    for (const { delivery, parameters, effective, parameterDefinitions, ...institution } of Object.values(world.institutions)) {
      if (!delivery) continue;
      const without = <T>({ [delivery.binding]: _, ...rest }: Record<string, T>) => rest;
      world.institutions[institution.id] = { ...institution, parameters: without(parameters), effective: without(effective), parameterDefinitions: without(parameterDefinitions) };
    }
    delete world.assumptions.construction_capacity;
  } else if (scenario.housing) defineHousing(world, scenario.housing);
  // The player's people in their offices (data model 2.10): the chosen team, or the recommended one.
  const people = createPeople(world, scenario.people ?? [], start.team, scenario.talentPool, scenario.figures);
  if (people) world.people = people;
  const issues = issueIds(world);
  const parties = partyIds(world);
  const segments = actorsOfKind(world, 'voter_segment');
  const wings = wingsOf(world, player);

  family(world, 'months.inOffice', 'Monate im Amt', 'Monate', 0, 600, 'derived', 'clock');
  family(world, 'seats.*', 'Sitze im Bundestag', 'Sitze', 0, 1000, 'state');
  family(world, 'landPoll.*', 'Parteistärke im Land', '%', 0, 100, 'derived', 'laender');
  family(world, 'landElection.*', 'Nächste Landtagswahl', 'Runde', 0, 10000, 'state', 'laender');
  family(world, 'landTerm.*', 'Wahlperiode des Landtags', 'Monate', 12, 120, 'calibration');
  family(world, 'court.partisan.*', 'Verfassungsrichter, die eine Regierungsmehrheit mit dieser Partei allein gewählt hat', 'Anteil', 0, 1, 'state', 'court');
  family(world, 'fiscal.programmeCosts', 'Zusätzliche Programmkosten', 'Mrd. €/Jahr', -500, 500, 'derived', 'problems');
  family(world, 'policy.*', 'Regierungskurs', 'Position 0–1', 0, 1, 'derived', 'policy');
  family(world, 'problem.*', 'Problemdruck', 'Index 0–1', 0, 1, 'state', 'problems');
  family(world, 'problemDelta.*', 'Veränderung des Problemdrucks', 'Index', -1, 1, 'derived', 'problems');
  family(world, 'record.*', 'Bilanz der Gesetze: Entlastung, die Wähler der Regierung anrechnen', 'Index', -50, 50, 'state', 'problems');
  family(world, 'shock.*', 'Exogener Schock', 'Index', 0, 1, 'state', 'shocks');
  family(world, 'salience.*', 'Öffentliche Wichtigkeit', 'Anteil', 0, 1, 'derived', 'opinion');
  family(world, 'attention.*', 'Aufmerksamkeit für ein neues Thema', 'Anteil', 0, 1, 'state', 'agenda');
  family(world, 'poll.*', 'Umfrage', '%', 0, 100, 'derived', 'opinion');
  family(world, 'mobilisation.*', 'Mobilisierung', 'Index 0–1', 0, 1, 'state', 'profiles');
  family(world, 'norms.*', 'Normbrüche: Bilanz der Partei', 'Punkte', 0, 1000, 'derived', 'norms');
  family(world, 'promises.*', 'Gebrochene Wahlversprechen: Bilanz der Partei', 'Brüche', 0, 1000, 'state', 'promises');
  family(world, 'media.reach.*', 'Reichweite des Senders gegenüber dem Start', 'Faktor', 0, 2, 'derived', 'broadcasting');
  family(world, 'media.capture.*', 'Abhängigkeit des Senders von denen, die seine Gremien besetzen', 'Anteil', 0, 1, 'derived', 'broadcasting');
  family(world, 'competence.*', 'Kompetenzzuschreibung', 'Index 0–1', 0, 1, 'state', 'competence');
  family(world, 'profile.*', 'Jüngste Botschaft', 'Position 0–1', 0, 1, 'state');
  family(world, 'profileStrength.*', 'Nachhall der Botschaft', 'Index 0–1', 0, 1, 'state', 'profiles');
  family(world, 'stance.*', 'Wahrgenommene Position', 'Position 0–1', 0, 1, 'derived', 'stances');
  family(world, 'approval.*', 'Zustimmung im Segment', 'Anteil', 0, 1, 'derived', 'opinion');
  family(world, 'gov.approval', 'Zustimmung zur Regierung', '%', 0, 100, 'derived', 'opinion');
  family(world, 'wing.*', 'Zufriedenheit des Flügels', 'Index 0–100', 0, 100, 'derived', 'party');
  family(world, 'members.*', 'Mitgliederzustimmung', 'Index 0–100', 0, 100, 'derived', 'party');
  family(world, 'satisfaction.*', 'Zufriedenheit des Partners', 'Index 0–100', 0, 100, 'derived', 'coalition');
  family(world, 'trust.*', 'Vertrauen des Partners', 'Index 0–100', 0, 100, 'derived', 'coalition');
  family(world, 'coalition.stability', 'Koalitionsstabilität', 'Index 0–100', 0, 100, 'derived', 'coalition');
  family(world, 'reference.*', 'Ausgangswert', 'wie Bezugsgröße', -1000, 1000, 'calibration');
  family(world, 'calibration.*', 'Kalibrierungskonstante', 'Logit', -50, 50, 'calibration');

  define(world, 'months.inOffice', 0);
  for (const party of partyIds(world)) define(world, `seats.${party}`, scenario.seats[party] ?? 0);
  // The Länder at the polls: their 2025 results (normalised over the modelled parties) and their calendar.
  for (const land of scenario.laender ?? []) {
    if (!world.actors[land.land]) continue;
    const shares = normaliseShares(Object.fromEntries(partyIds(world).map(party => [party, land.shares[party] ?? 0])));
    for (const party of partyIds(world)) {
      define(world, `landPoll.${land.land}.${party}`, shares[party]);
      define(world, `reference.landPoll.${land.land}.${party}`, land.shares[party] ?? 0);
    }
    define(world, `landElection.${land.land}`, land.nextRound);
    define(world, `landTerm.${land.land}`, land.termMonths);
  }
  // In 2025 every judge was elected across the camps (two thirds in Bundestag and Bundesrat).
  if (world.institutions.constitutional_court) for (const party of partyIds(world)) define(world, `court.partisan.${party}`, 0);
  // Outlets a rule governs start as independent as the boards of 2025 and with their audience (L7).
  for (const institution of mediaRules(world)) {
    define(world, `media.reach.${institution.media!.outlet}`, 1);
    define(world, `media.capture.${institution.media!.outlet}`, captureAt(world, institution.media!.stateShare ? institution.parameters[institution.media!.stateShare] : 0));
  }
  define(world, 'fiscal.programmeCosts', 0);
  for (const issue of issues) {
    define(world, `policy.${issue}`, scenario.basePolicy[issue]);
    define(world, `reference.policy.${issue}`, scenario.basePolicy[issue]);
    define(world, `reference.course.${issue}`, scenario.basePolicy[issue]);
    define(world, `problem.${issue}`, scenario.initialProblems[issue]);
    define(world, `reference.problem.${issue}`, scenario.initialProblems[issue]);
    define(world, `problemDelta.${issue}`, 0);
    define(world, `record.${issue}`, 0);
    define(world, `shock.${issue}`, 0);
    define(world, `salience.${issue}`, 0);
  }
  for (const party of parties) {
    define(world, `poll.${party}`, start.targets.polls[party] ?? 0);
    define(world, `reference.poll.${party}`, Math.max(0.1, start.targets.polls[party] ?? 0));
    define(world, `calibration.intercept.${party}`, 0);
    define(world, `mobilisation.${party}`, 0);
    define(world, `norms.${party}`, 0);
    define(world, `promises.${party}`, (scenario.brokenPromises ?? []).filter(entry => entry.party === party).length);
    for (const issue of issues) {
      const platform = world.actors[party].preferences.ideal[issue];
      define(world, `competence.${party}.${issue}`, scenario.competence[party][issue]);
      define(world, `reference.competence.${party}.${issue}`, scenario.competence[party][issue]);
      define(world, `profile.${party}.${issue}`, platform);
      define(world, `profileStrength.${party}.${issue}`, 0);
      define(world, `stance.${party}.${issue}`, platform);
    }
  }
  const get = getter(world);
  for (const party of parties) {
    for (const issue of issues) {
      const stance = perceivedStance(world, get, party, issue);
      world.variables[`stance.${party}.${issue}`] = stance;
      define(world, `reference.stance.${party}.${issue}`, stance);
    }
  }

  // --- Approval: all relative terms are zero at the start, so the constant is the target's logit.
  const approvalTarget = clamp(start.targets.approval / 100, 0.02, 0.98);
  define(world, 'gov.approval', approvalTarget * 100);
  define(world, 'calibration.gov', logit(approvalTarget));
  for (const segment of segments) {
    define(world, `approval.${segment.id}`, approvalTarget);
    define(world, `reference.approval.${segment.id}`, approvalTarget);
  }
  const startCheck = approvalGroups(world, get, segments[0], segmentSalience(world, get, segments[0], segmentExposure(world, segments[0])), segmentExposure(world, segments[0]), 0);
  if (Math.abs(sumValues(startCheck)) > 1e-9) throw new Error('Approval terms must be zero at the start');

  // --- Party intercepts: iterative proportional fitting to the starting polls.
  const totalPoll = parties.reduce((sum, party) => sum + Math.max(0.05, start.targets.polls[party] ?? 0), 0);
  const targetShare = Object.fromEntries(parties.map(party => [party, Math.max(0.05, start.targets.polls[party] ?? 0) / totalPoll]));
  const params = { months: 0, costOfRuling: 0, retrospective: 0 };
  const baseUtilities = segments.map(segment => {
    const exposure = segmentExposure(world, segment);
    const salience = segmentSalience(world, get, segment, exposure);
    return parties.map(party => (segment.affinity?.[party] ?? 0)
      + sumValues(partyUtilityGroups(world, get, segment, party, salience, exposure, approvalTarget, params)));
  });
  const intercepts = parties.map(() => 0);
  // Survey anchors (G14): a segment's offset for a party fits its share in that segment, the intercepts the national polls.
  const anchors = segments.map(segment => parties.map(party => {
    const value = scenario.segmentVotes?.[segment.id]?.[party];
    return value === undefined ? null : Math.min(0.95, Math.max(0.005, value / 100));
  }));
  const offsets = segments.map(() => parties.map(() => 0));
  const utility = (k: number, j: number) => baseUtilities[k][j] + intercepts[j] + offsets[k][j];
  for (let iteration = 0; iteration < 400; iteration++) {
    segments.forEach((_, k) => {
      if (!anchors[k].some(value => value !== null)) return;
      const shares = softmax(parties.map((__, j) => utility(k, j)));
      anchors[k].forEach((target, j) => { if (target !== null) offsets[k][j] += Math.log(target / shares[j]); });
    });
    const modelShare = parties.map((_, index) => segments.reduce((sum, segment, k) =>
      sum + segment.weight * softmax(parties.map((__, j) => utility(k, j)))[index], 0));
    parties.forEach((party, index) => { intercepts[index] += Math.log(targetShare[party] / modelShare[index]); });
  }
  segments.forEach((segment, k) => anchors[k].forEach((target, j) => {
    if (target !== null) define(world, `calibration.segment.${segment.id}.${parties[j]}`, offsets[k][j]);
  }));
  parties.forEach((party, index) => {
    world.variables[`calibration.intercept.${party}`] = intercepts[index];
    world.variables[`poll.${party}`] = 100 * targetShare[party];
    world.variables[`reference.poll.${party}`] = 100 * targetShare[party];
  });

  // --- Wings and members. Wing moods keep their differences but are shifted so
  // that their weighted average reproduces the member approval target.
  const wingWeight = wings.reduce((sum, wing) => sum + wing.weight, 0);
  const wingTarget = (id: string) => start.targets.wings[id] ?? start.targets.members;
  const wingAverage = wings.reduce((sum, wing) => sum + wing.weight / wingWeight * wingTarget(wing.id), 0);
  const wingOffset = start.targets.members - wingAverage;
  let members = 0;
  for (const wing of wings) {
    const target = clamp((wingTarget(wing.id) + wingOffset) / 100, 0.02, 0.98);
    define(world, `wing.${wing.id}`, target * 100);
    define(world, `calibration.wing.${wing.id}`, logit(target));
    const salienceTotal = issues.reduce((sum, issue) => sum + wing.preferences.salience[issue], 0);
    const contrast = partner ? issues.reduce((sum, issue) => sum + wing.preferences.salience[issue] / salienceTotal
      * Math.abs(world.variables[`stance.${player}.${issue}`] - world.variables[`stance.${partner}.${issue}`]), 0) : 0;
    define(world, `reference.contrast.${wing.id}`, contrast);
    members += wing.weight / wingWeight * target * 100;
  }
  define(world, `members.${player}`, wings.length ? members : start.targets.members);

  // --- Partner and stability.
  if (partner) {
    const actor = world.actors[partner];
    const salienceTotal = issues.reduce((sum, issue) => sum + actor.preferences.salience[issue], 0);
    const contrast = issues.reduce((sum, issue) => sum + actor.preferences.salience[issue] / salienceTotal
      * Math.abs(world.variables[`stance.${player}.${issue}`] - actor.preferences.ideal[issue]), 0);
    const priorities = Object.values(world.meta.agreement);
    const partnerHigh = priorities.filter(priority => priority?.owningParty === partner && priority.level === 'high').length;
    const playerHigh = priorities.filter(priority => priority?.owningParty === player && priority.level === 'high').length;
    const satisfaction = clamp(start.targets.partnerSatisfaction ?? 55 + 6 * (partnerHigh - playerHigh), 30, 85);
    define(world, 'reference.contrast.partner', contrast);
    define(world, `satisfaction.${partner}`, satisfaction);
    define(world, `trust.${partner}`, 50);
    define(world, 'calibration.partner', logit(satisfaction / 100));
    const stability = clamp(start.targets.stability, 5, 95);
    define(world, 'coalition.stability', stability);
    define(world, 'reference.coalition.stability', stability);
    define(world, 'calibration.stability', logit(stability / 100) - model(world).stabilityPartnerWeight * (satisfaction - 50) / 50 - model(world).stabilityMembersWeight * (world.variables[`members.${player}`] - 50) / 50);
  }

  for (const group of actorsOfKind(world, 'interest_group')) {
    if (!group.organisation) continue;
    family(world, 'organisation.members.*', 'Mitglieder', 'Tsd.', 0, 1e6, 'state', 'organisations');
    family(world, 'organisation.funds.*', 'Kampagnenkasse', 'Mio. €', 0, 1e6, 'state', 'organisations');
    define(world, `organisation.members.${group.id}`, group.organisation.members);
    define(world, `organisation.funds.${group.id}`, group.organisation.fund);
    if ((start.model ?? 1) < ORGANISING_SINCE) continue;
    family(world, 'organisation.focus.*', 'Gezielte Werbung, wo Menschen mitreden', 'Anteil', 0, 1, 'state', 'organisations');
    family(world, 'organisation.alarm.*', 'Nachhall verlorener Gesetze', 'Index', 0, 2, 'state', 'organisations');
    family(world, 'organisation.victory.*', 'Nachhall gewonnener Gesetze', 'Index', 0, 2, 'state', 'organisations');
    for (const kind of ['focus', 'alarm', 'victory']) define(world, `organisation.${kind}.${group.id}`, 0);
  }
  if ((start.model ?? 1) >= EXPERIENCE_SINCE) for (const institution of learntFrom(world)) {
    family(world, `expectation.${institution.id}.*`, `Vertrauen, dass „${institution.label}“ ankommt`, 'Anteil', 0, 1, 'state', 'experience');
    for (const segment of actorsOfKind(world, 'voter_segment')) define(world, expectationId(institution.id, segment.id), UNDECIDED);
  }
  if (scenario.fiscal) defineFiscal(world, scenario.fiscal, getter(world));
  if (scenario.emissions && scenario.fiscal) defineEmissions(world, scenario.emissions);
  // The world outside, after the calibration: its conflict line enters neutrally (voters weigh it as it reaches the agenda).
  if (scenario.geo) {
    geoVariables(world, scenario.geo, (id, label, unit, min, max, kind, derivedBy) => family(world, id, label, unit, min, max, kind, derivedBy));
    if (scenario.geo.industry && (start.model ?? 1) >= CHINA_TRADE_SINCE) defineIndustry(world, scenario.geo.industry, (id, label, unit, min, max, kind, derivedBy) => family(world, id, label, unit, min, max, kind, derivedBy));
    if (scenario.geo.abroad && (start.model ?? 1) >= ABROAD_SINCE) defineAbroad(world, scenario.geo.abroad, (id, label, unit, min, max, kind, derivedBy) => family(world, id, label, unit, min, max, kind, derivedBy));
    if (scenario.geo.attack && (start.model ?? 1) >= ATTACK_SINCE) defineAttack(world, scenario.geo.attack, (id, label, unit, min, max, kind, derivedBy) => family(world, id, label, unit, min, max, kind, derivedBy));
    if (scenario.geo.issue) addIssue(world, scenario.geo.issue, 'scenario');
  }

  for (const id of headlineVariables(world)) world.history[id] = [world.variables[id]];
  return world;
}

/** Homes at the start (L10, T2): the rented stock by owner, and nothing under construction yet. */
function defineHousing(world: World, setup: HousingSetup) {
  world.housing = { projects: [], funding: {} };
  family(world, 'reference.housing.*', 'Ausgangswert: Mietwohnungen', 'Tsd. Wohnungen', 0, 1e5, 'calibration');
  const stock = (id: string, label: string, value: number) => {
    family(world, `housing.${id}`, label, 'Tsd. Wohnungen', 0, 1e5, 'state', 'housing');
    define(world, `housing.${id}`, value);
  };
  for (const owner of HOME_OWNERS) stock(`homes.${owner}`, `Mietwohnungen: ${OWNER_LABELS[owner]}`, setup.homes[owner]);
  stock('bound', 'Mietwohnungen mit bezahlbarer Bindung', setup.bound);
  for (const [id, value] of [...HOME_OWNERS.map(owner => [`homes.${owner}`, setup.homes[owner]] as const), ['bound', setup.bound] as const]) define(world, `reference.housing.${id}`, value);
  stock('building', 'Geförderte Wohnungen im Bau', 0);
  stock('completed', 'Geförderte Wohnungen, seit dem Start fertig', 0);
  stock('occupied', 'Geförderte Wohnungen, seit dem Start bezogen', 0);
  if (Object.values(world.institutions).some(institution => institution.transfer)) {
    stock('bought', 'Wohnungen, seit dem Start von der öffentlichen Hand gekauft', 0);
    stock('sold', 'Wohnungen, seit dem Start von der öffentlichen Hand verkauft', 0);
  }
}

/** Greenhouse gas emissions at the start (October 28): each sector at its starting rate, the year's account so far, the projection. */
function defineEmissions(world: World, setup: EmissionsSetup) {
  world.emissions = structuredClone(setup);
  family(world, 'emissions.*', 'Treibhausgasemissionen', 'Mio. t CO₂-Äq./Jahr', 0, 1e5, 'derived', 'emissions');
  family(world, 'emissions.policy.*', 'Wirkung der Regeln auf die Emissionen eines Sektors, wie sie gerade greift', 'Anteil', -1, 1, 'state', 'emissions');
  for (const sector of setup.sectors) family(world, `emissions.${sector.id}`, `Emissionen: ${sector.label}`, 'Mio. t CO₂-Äq./Jahr', 0, 1e5, 'derived', 'emissions');
  family(world, 'emissions.total', 'Treibhausgasemissionen insgesamt', 'Mio. t CO₂-Äq./Jahr', 0, 1e5, 'derived', 'emissions');
  family(world, 'emissions.reductionPct', 'Minderung gegenüber 1990', '%', -100, 100, 'derived', 'emissions');
  family(world, 'emissions.yearToDate', 'Emissionen des laufenden Jahres bisher', 'Mio. t CO₂-Äq.', 0, 1e5, 'state', 'emissions');
  family(world, 'emissions.lastYear', 'Emissionen des Vorjahres', 'Mio. t CO₂-Äq.', 0, 1e5, 'state', 'emissions');
  family(world, 'emissions.previousYear', 'Emissionen des Jahres davor', 'Mio. t CO₂-Äq.', 0, 1e5, 'state', 'emissions');
  family(world, 'emissions.projection', 'Projektion für das nächste Zieljahr (mit den geltenden Regeln)', 'Mio. t CO₂-Äq./Jahr', 0, 1e5, 'derived', 'emissions');
  family(world, 'emissions.allowed', 'Erlaubte Emissionen im nächsten Zieljahr (Klimaschutzgesetz)', 'Mio. t CO₂-Äq./Jahr', 0, 1e5, 'derived', 'emissions');
  family(world, 'emissions.gap', 'Lücke zum nächsten Klimaziel', 'Mio. t CO₂-Äq./Jahr', -1e5, 1e5, 'derived', 'emissions');
  family(world, 'emissions.targetYear', 'Nächstes Zieljahr des Klimaschutzgesetzes', 'Jahr', 0, 3000, 'derived', 'emissions');
  // Round 0 is January of the start year, when the sectors' rates were set; a later start has run on their trends.
  const round = world.meta.round;
  const totalAt = (month: number) => setup.sectors.reduce((sum, sector) => sum + sectorTrend(sector, month), 0);
  for (const sector of setup.sectors) {
    define(world, `emissions.${sector.id}`, sectorTrend(sector, round));
    define(world, `emissions.policy.${sector.id}`, 0);
  }
  const total = totalAt(round);
  define(world, 'emissions.total', total);
  define(world, 'emissions.reductionPct', (1 - total / setup.baseYearMt) * 100);
  // The months of this year so far, each at its rate.
  let toDate = 0;
  for (let month = round - calendarMonth(round) + 1; month <= round; month++) toDate += totalAt(month) / 12;
  define(world, 'emissions.yearToDate', toDate);
  define(world, 'emissions.lastYear', setup.before[1]);
  define(world, 'emissions.previousYear', setup.before[0]);
  const year = calendarYear(world, world.meta.round);
  const target = climateTarget(world, year + 1);
  const projection = projectedEmissions(world, target?.year ?? year + 5);
  define(world, 'emissions.projection', projection);
  define(world, 'emissions.allowed', target?.allowedMt ?? 0);
  define(world, 'emissions.gap', target ? projection - target.allowedMt : 0);
  define(world, 'emissions.targetYear', target?.year ?? 0);
}

/**
 * The economy and the federal budget at the start. The debt brake's
 * residual allowance (financial transactions and other items) is calibrated
 * so that the starting budget complies, as the 2025 budget did.
 */
function defineFiscal(world: World, setup: FiscalSetup, get: (id: string) => number) {
  world.fiscal = { calendarYear: setup.calendarYear, lines: structuredClone(setup.lines), householdsMillion: setup.householdsMillion };
  const exact = (id: string, label: string, unit: string, min: number, max: number, kind: VariableDefinition['kind'], derivedBy?: string) =>
    family(world, id, label, unit, min, max, kind, derivedBy);
  exact('macro.gdp', 'Bruttoinlandsprodukt (nominal)', 'Mrd. €/Jahr', 0, 1e6, 'derived', 'economy');
  exact('macro.potential', 'Produktionspotenzial (nominal)', 'Mrd. €/Jahr', 0, 1e6, 'state', 'economy');
  exact('macro.outputGap', 'Produktionslücke', '% des Potenzials', -30, 30, 'state', 'economy');
  exact('macro.growth', 'Wirtschaftswachstum (real)', '% p. a.', -30, 30, 'derived', 'economy');
  exact('macro.inflation', 'Inflation', '%', -10, 50, 'state', 'economy');
  exact('macro.unemployment', 'Arbeitslosenquote', '%', 0, 50, 'state', 'economy');
  exact('macro.bondYield', 'Rendite zehnjähriger Bundesanleihen', '%', -5, 30, 'derived', 'economy');
  exact('line.*', 'Haushaltsposten des Bundes', 'Mrd. €/Jahr', -1e5, 1e5, 'derived', 'public_finances');
  for (const line of setup.lines) exact(`line.${line.id}`, line.label, 'Mrd. €/Jahr', -1e5, 1e5, 'derived', 'public_finances');
  exact('budget.spending', 'Ausgaben des Bundes', 'Mrd. €/Jahr', -1e5, 1e5, 'derived', 'public_finances');
  exact('budget.revenue', 'Einnahmen des Bundes', 'Mrd. €/Jahr', -1e5, 1e5, 'derived', 'public_finances');
  exact('budget.balance', 'Finanzierungssaldo des Bundes', 'Mrd. €/Jahr', -1e5, 1e5, 'derived', 'public_finances');
  exact('budget.borrowing', 'Neuverschuldung des Bundes', 'Mrd. €/Jahr', -1e5, 1e5, 'derived', 'public_finances');
  exact('budget.allowed', 'Erlaubte Kreditaufnahme (Schuldenbremse)', 'Mrd. €/Jahr', -1e5, 1e5, 'derived', 'public_finances');
  exact('budget.gap', 'Überschreitung der Schuldenbremse', 'Mrd. €/Jahr', 0, 1e5, 'derived', 'public_finances');
  exact('budget.room', 'Spielraum unter der Schuldenbremse', 'Mrd. €/Jahr', -1e5, 1e5, 'derived', 'public_finances');
  exact('budget.plannedRoom', 'Geplanter Spielraum im nächsten Haushaltsjahr', 'Mrd. €/Jahr', -1e5, 1e5, 'derived', 'public_finances');
  exact('budget.discretionary', 'Haushaltswirkung beschlossener Regeln', 'Mrd. €/Jahr', -1e5, 1e5, 'derived', 'public_finances');
  exact('budget.laenderRevenue', 'Mehreinnahmen der Länder', 'Mrd. €/Jahr', -1e5, 1e5, 'derived', 'public_finances');
  exact('budget.provisional', 'Vorläufige Haushaltsführung', '0/1', 0, 1, 'derived', 'public_finances');
  exact('debtBrake.*', 'Komponente der Schuldenbremse', 'Mrd. €/Jahr', -1e5, 1e5, 'derived', 'public_finances');
  exact('debt.federal', 'Schulden des Bundes', 'Mrd. €', 0, 1e6, 'state', 'public_finances');
  exact('debt.ratio', 'Schuldenquote des Bundes', '% des BIP', 0, 1000, 'derived', 'public_finances');
  exact('debt.effectiveRate', 'Durchschnittszins der Bundesschulden', '%', -5, 30, 'state', 'public_finances');
  exact('reference.macro.gdp', 'Ausgangswert: BIP', 'Mrd. €/Jahr', 0, 1e6, 'calibration');
  exact('calibration.potentialGrowth', 'Potenzialwachstum (real)', '% p. a.', -5, 10, 'calibration');
  exact('calibration.naturalUnemployment', 'Strukturelle Arbeitslosenquote', '%', 0, 50, 'calibration');
  exact('calibration.debtBrakeOther', 'Schuldenbremse: finanzielle Transaktionen und Sonstiges', 'Mrd. €/Jahr', -1e4, 1e4, 'calibration');

  const gdp = setup.gdpBn;
  define(world, 'macro.gdp', gdp);
  define(world, 'macro.potential', gdp / (1 + setup.outputGapPct / 100));
  define(world, 'macro.outputGap', setup.outputGapPct);
  define(world, 'macro.growth', setup.growthPct);
  define(world, 'macro.inflation', setup.inflationPct);
  define(world, 'macro.unemployment', setup.unemploymentPct);
  define(world, 'macro.bondYield', setup.bondYieldPct);
  define(world, 'reference.macro.gdp', gdp);
  define(world, 'reference.macro.outputGap', setup.outputGapPct);
  define(world, 'reference.macro.unemployment', setup.unemploymentPct);
  define(world, 'reference.macro.inflation', setup.inflationPct);
  define(world, 'reference.macro.bondYield', setup.bondYieldPct);
  define(world, 'calibration.potentialGrowth', setup.potentialGrowthPct);
  define(world, 'calibration.naturalUnemployment', setup.unemploymentPct + model(world).fiscal.okun * setup.outputGapPct);
  define(world, 'calibration.debtBrakeOther', 0);
  define(world, 'debt.federal', setup.debtBn);
  define(world, 'debt.ratio', setup.debtBn / gdp * 100);
  define(world, 'reference.debt.ratio', setup.debtBn / gdp * 100);
  define(world, 'debt.effectiveRate', setup.interestBn / setup.debtBn * 100);

  // The ECB and the euro area (monetary_policy mechanic).
  if (setup.monetary) {
    const monetary = setup.monetary;
    exact('ecb.policyRate', 'Einlagesatz der EZB', '%', -1, 20, 'state', 'monetary_policy');
    exact('ecb.credibility', 'Glaubwürdigkeit der EZB', 'Anteil 0–1', 0, 1, 'state', 'monetary_policy');
    exact('ecb.doubt', 'Zweifel der Märkte an der Unabhängigkeit der EZB', 'Anteil 0–1', 0, 1, 'state', 'monetary_policy');
    exact('macro.inflationExpectations', 'Langfristige Inflationserwartungen', '%', -5, 50, 'state', 'monetary_policy');
    exact('euro.inflation', 'Inflation im Euroraum', '%', -10, 50, 'derived', 'monetary_policy');
    exact('euro.outputGap', 'Produktionslücke im Euroraum', '% des Potenzials', -30, 30, 'derived', 'monetary_policy');
    exact('euro.restInflation', 'Inflation im übrigen Euroraum', '%', -10, 50, 'state', 'monetary_policy');
    exact('euro.restOutputGap', 'Produktionslücke im übrigen Euroraum', '% des Potenzials', -30, 30, 'state', 'monetary_policy');
    exact('calibration.neutralRate', 'Neutraler Realzins', '%', -5, 10, 'calibration');
    exact('calibration.germanyShare', 'Anteil Deutschlands am BIP des Euroraums', 'Anteil 0–1', 0, 1, 'calibration');
    const rest = (value: number, german: number) => (value - monetary.germanyShare * german) / (1 - monetary.germanyShare);
    define(world, 'ecb.policyRate', monetary.policyRatePct);
    define(world, 'ecb.credibility', monetary.credibility);
    define(world, 'ecb.doubt', 0);
    define(world, 'macro.inflationExpectations', monetary.expectationsPct);
    define(world, 'euro.inflation', monetary.euroInflationPct);
    define(world, 'euro.outputGap', monetary.euroOutputGapPct);
    define(world, 'euro.restInflation', rest(monetary.euroInflationPct, setup.inflationPct));
    define(world, 'euro.restOutputGap', rest(monetary.euroOutputGapPct, setup.outputGapPct));
    define(world, 'calibration.neutralRate', monetary.neutralRealRatePct);
    define(world, 'calibration.germanyShare', monetary.germanyShare);
    define(world, 'reference.ecb.policyRate', monetary.policyRatePct);
    define(world, 'reference.ecb.credibility', monetary.credibility);
    define(world, 'reference.macro.inflationExpectations', monetary.expectationsPct);
    exact('reference.euro.restOutputGap', 'Ausgangswert: Produktionslücke im übrigen Euroraum', '% des Potenzials', -30, 30, 'calibration');
    define(world, 'reference.euro.restOutputGap', rest(monetary.euroOutputGapPct, setup.outputGapPct));
  }
  // The Länder and the municipalities as budgets (G8; October 26): their 2024 levels, measured against the start.
  // The statutory pension insurance as a fund (October 26): its 2024 accounts; the rate the formula keeps.
  if (setup.pensions) {
    const pensions = setup.pensions;
    for (const [id, label, unit] of [['pension.rate', 'Beitragssatz der Rentenversicherung', '%'], ['pension.neededRate', 'Beitragssatz, den die Formel verlangt', '%'],
      ['pension.contributions', 'Beitragseinnahmen der Rentenversicherung', 'Mrd. €/Jahr'], ['pension.grants', 'Bundeszuschüsse an die Rentenversicherung', 'Mrd. €/Jahr'],
      ['pension.spending', 'Ausgaben der Rentenversicherung', 'Mrd. €/Jahr'], ['pension.balance', 'Saldo der Rentenversicherung', 'Mrd. €/Jahr'],
      ['pension.reserve', 'Nachhaltigkeitsrücklage', 'Mrd. €'], ['pension.reserveMonths', 'Nachhaltigkeitsrücklage in Monatsausgaben', 'Monate'],
      ['pension.extraSubsidy', 'Zusätzliche Bundesmittel über der Beitragsobergrenze', 'Mrd. €/Jahr'], ['pension.retirementAge', 'Regelaltersgrenze, die gerade gilt', 'Jahre']] as const) {
      exact(id, label, unit, -1e5, 1e5, ['pension.rate', 'pension.neededRate', 'pension.reserve', 'pension.retirementAge'].includes(id) ? 'state' : 'derived', 'pensions');
    }
    for (const [id, value] of [['rate', pensions.ratePct], ['spending', pensions.spendingBn], ['grants', pensions.federalGrantsBn], ['base', pensions.contributionsBn / pensions.ratePct * 100]] as const) {
      exact(`reference.pension.${id}`, `Ausgangswert: pension.${id}`, id === 'rate' ? '%' : 'Mrd. €/Jahr', -1e5, 1e5, 'calibration');
      define(world, `reference.pension.${id}`, value);
    }
    define(world, 'pension.rate', pensions.ratePct);
    define(world, 'pension.neededRate', pensions.ratePct);
    define(world, 'pension.contributions', pensions.contributionsBn);
    define(world, 'pension.grants', pensions.federalGrantsBn);
    define(world, 'pension.spending', pensions.spendingBn);
    define(world, 'pension.balance', pensions.contributionsBn + pensions.federalGrantsBn - pensions.spendingBn);
    define(world, 'pension.reserve', pensions.reserveBn);
    define(world, 'pension.reserveMonths', pensions.reserveBn / (pensions.spendingBn / 12));
    define(world, 'pension.extraSubsidy', 0);
    define(world, 'pension.retirementAge', 67);
  }
  // Health and long-term care insurance as funds (October 28): the start year's accounts; contributions fit the rest.
  if (setup.health) {
    const { health, care, unemploymentRatePct } = setup.health;
    for (const [id, label, unit, kind] of [
      ['health.addOn', 'Durchschnittlicher Zusatzbeitrag der Krankenkassen', '%', 'state'], ['health.rate', 'Beitragssatz der Krankenversicherung (mit Zusatzbeitrag)', '%', 'derived'],
      ['health.spending', 'Ausgaben der Krankenversicherung', 'Mrd. €/Jahr', 'derived'], ['health.grant', 'Bundeszuschuss an die Krankenversicherung', 'Mrd. €/Jahr', 'derived'],
      ['health.contributions', 'Beitragseinnahmen der Krankenversicherung', 'Mrd. €/Jahr', 'derived'], ['health.balance', 'Saldo der Krankenversicherung', 'Mrd. €/Jahr', 'derived'],
      ['care.rate', 'Beitragssatz der Pflegeversicherung', '%', 'derived'], ['care.spending', 'Ausgaben der Pflegeversicherung', 'Mrd. €/Jahr', 'derived'],
      ['care.grant', 'Bundeszuschuss an die Pflegeversicherung', 'Mrd. €/Jahr', 'derived'], ['care.contributions', 'Beitragseinnahmen der Pflegeversicherung', 'Mrd. €/Jahr', 'derived'],
      ['care.balance', 'Saldo der Pflegeversicherung', 'Mrd. €/Jahr', 'derived'], ['care.reserve', 'Rücklage der Pflegeversicherung', 'Mrd. €', 'state'],
      ['care.loans', 'Darlehen des Bundes an die Pflegeversicherung', 'Mrd. €', 'state'], ['care.loansAtYearStart', 'Darlehen zu Jahresbeginn', 'Mrd. €', 'state'],
      ['social.contributionRate', 'Sozialversicherungsbeiträge zusammen', '% des Bruttolohns', 'derived'],
    ] as const) exact(id, label, unit, -1e5, 1e5, kind, 'health_funds');
    const rate = health.generalRatePct + health.addOnPct;
    for (const [id, value, unit] of [
      ['reference.health.base', (health.spendingBn - health.federalGrantBn) / rate * 100, 'Mrd. €/Jahr'], ['reference.health.spending', health.spendingBn, 'Mrd. €/Jahr'],
      ['reference.health.generalRate', health.generalRatePct, '%'], ['reference.health.rate', rate, '%'],
      ['reference.care.base', care.contributionsBn / care.ratePct * 100, 'Mrd. €/Jahr'], ['reference.care.spending', care.spendingBn, 'Mrd. €/Jahr'], ['reference.care.rate', care.ratePct, '%'],
      ['reference.social.unemploymentRate', unemploymentRatePct, '%'],
    ] as const) {
      exact(id, `Ausgangswert: ${id.slice('reference.'.length)}`, unit, -1e5, 1e5, 'calibration');
      define(world, id, value);
    }
    define(world, 'health.addOn', health.addOnPct);
    define(world, 'health.rate', rate);
    define(world, 'health.spending', health.spendingBn);
    define(world, 'health.grant', health.federalGrantBn);
    define(world, 'health.contributions', health.spendingBn - health.federalGrantBn);
    define(world, 'health.balance', 0);
    define(world, 'care.rate', care.ratePct);
    define(world, 'care.spending', care.spendingBn);
    define(world, 'care.grant', 0);
    define(world, 'care.contributions', care.contributionsBn);
    define(world, 'care.balance', care.contributionsBn - care.spendingBn);
    define(world, 'care.reserve', care.reserveBn);
    define(world, 'care.loans', 0);
    define(world, 'care.loansAtYearStart', 0);
    define(world, 'social.contributionRate', (world.variables['pension.rate'] ?? 0) + rate + care.ratePct + unemploymentRatePct);
  }
  if (setup.subnational) {
    const { laender, kommunen } = setup.subnational;
    for (const [id, label] of [['laender.revenue', 'Einnahmen der Länder'], ['laender.spending', 'Ausgaben der Länder'], ['laender.balance', 'Finanzierungssaldo der Länder'],
      ['kommunen.revenue', 'Einnahmen der Kommunen'], ['kommunen.spending', 'Ausgaben der Kommunen'], ['kommunen.social', 'Sozialausgaben der Kommunen'], ['kommunen.balance', 'Finanzierungssaldo der Kommunen']] as const) {
      exact(id, label, 'Mrd. €/Jahr', -1e5, 1e5, 'derived', 'subnational');
    }
    exact('laender.stress', 'Defizitquote der Länder über dem Start (vor Kürzungen)', 'Punkte', -100, 100, 'derived', 'subnational');
    exact('laender.allowed', 'Kreditrahmen der Länder unter der Schuldenbremse', 'Mrd. €/Jahr', -1e5, 1e5, 'derived', 'subnational');
    exact('laender.cuts', 'Kürzungen der Länder unter der Schuldenbremse', 'Mrd. €/Jahr', 0, 1e5, 'state', 'subnational');
    exact('kommunen.stress', 'Defizitquote der Kommunen über dem Start', 'Punkte', -100, 100, 'derived', 'subnational');
    for (const [id, value] of [['laender.revenue', laender.revenueBn], ['laender.spending', laender.spendingBn], ['kommunen.revenue', kommunen.revenueBn], ['kommunen.spending', kommunen.spendingBn], ['kommunen.social', kommunen.socialBn]] as const) {
      exact(`reference.${id}`, `Ausgangswert: ${id}`, 'Mrd. €/Jahr', -1e5, 1e5, 'calibration');
      define(world, id, value);
      define(world, `reference.${id}`, value);
    }
    define(world, 'laender.balance', laender.revenueBn - laender.spendingBn);
    define(world, 'kommunen.balance', kommunen.revenueBn - kommunen.spendingBn);
    define(world, 'laender.stress', 0);
    // What their debt brake allows at the start (as the subnational mechanic computes it each month).
    const brake = world.institutions.debt_brake;
    const limit = brake?.effective.laenderLimitPct ?? brake?.parameterDefinitions.laenderLimitPct?.reference ?? 0.35;
    define(world, 'laender.allowed', brake ? limit / 100 * world.variables['macro.gdp'] - laender.revenueBn * model(world).subnational.cycle * setup.outputGapPct / 100 : 0);
    define(world, 'laender.cuts', 0);
    define(world, 'kommunen.stress', 0);
  }
  // Trade, the exchange rate and energy prices (L6; October 26): neutral at the start, moved by shocks, the ECB and the rest of the euro area.
  if (setup.trade) {
    exact('trade.usTariff', 'Durchschnittlicher US-Zoll auf EU-Waren', '%', 0, 100, 'state', 'trade');
    exact('trade.exportGap', 'Exporte gegenüber dem Trend', '%', -50, 50, 'state', 'trade');
    exact('trade.outputImpulse', 'Impuls von Handel und Energie auf die Produktionslücke', 'Punkte', -10, 10, 'derived', 'trade');
    exact('trade.inflationImpulse', 'Impuls von Wechselkurs und Energie auf die Inflation', 'Punkte', -20, 20, 'derived', 'trade');
    exact('fx.eurUsd', 'Wechselkurs Euro in US-Dollar', 'US$', 0.3, 3, 'state', 'trade');
    exact('energy.price', 'Energiepreise', 'Index (Start = 100)', 20, 500, 'state', 'trade');
    exact('energy.last', 'Energiepreise im Vormonat', 'Index (Start = 100)', 20, 500, 'state', 'trade');
    exact('reference.trade.usTariff', 'Ausgangswert: US-Zoll auf EU-Waren', '%', 0, 100, 'calibration');
    exact('reference.fx.eurUsd', 'Ausgangswert: Wechselkurs', 'US$', 0.3, 3, 'calibration');
    define(world, 'trade.usTariff', setup.trade.usTariffPct);
    define(world, 'reference.trade.usTariff', setup.trade.usTariffPct);
    define(world, 'trade.exportGap', 0);
    define(world, 'trade.outputImpulse', 0);
    define(world, 'trade.inflationImpulse', 0);
    define(world, 'fx.eurUsd', setup.trade.eurUsd);
    define(world, 'reference.fx.eurUsd', setup.trade.eurUsd);
    define(world, 'energy.price', 100);
    define(world, 'energy.last', 100);
  }

  const programmes = programmeBudget(world, institution => institution.effective, gdp, worldAssumptions(world));
  const input = { round: world.meta.round, gdp, outputGap: setup.outputGapPct, debt: setup.debtBn, effectiveRate: setup.interestBn / setup.debtBn * 100, programmes };
  const uncalibrated = evaluateBudget(world, get, input);
  world.variables['calibration.debtBrakeOther'] = Math.max(0, uncalibrated.borrowing - (uncalibrated.allowance.total - uncalibrated.allowance.other));
  const figures = evaluateBudget(world, get, input);
  for (const line of setup.lines) define(world, `line.${line.id}`, figures.lines[line.id] ?? 0);
  define(world, 'budget.spending', figures.spending);
  define(world, 'budget.revenue', figures.revenue);
  define(world, 'budget.balance', figures.balance);
  define(world, 'budget.borrowing', figures.borrowing);
  define(world, 'budget.allowed', figures.allowance.total);
  define(world, 'budget.gap', figures.gap);
  define(world, 'budget.room', figures.room);
  define(world, 'budget.plannedRoom', 0);
  define(world, 'budget.discretionary', figures.discretionary);
  define(world, 'budget.laenderRevenue', figures.laenderRevenue);
  const enactedFor = world.institutions.budget_law?.parameters.enactedForYear;
  define(world, 'budget.provisional', enactedFor !== undefined && calendarYear(world) > enactedFor ? 1 : 0);
  define(world, 'reference.budget.interestShare', (figures.lines.interest ?? 0) / Math.max(1, figures.revenue) * 100);
  for (const [component, value] of Object.entries(figures.allowance)) {
    if (component !== 'inForce' && component !== 'total') define(world, `debtBrake.${component}`, value as number);
  }
  const planned = projectBudget(world, monthsToNextBudgetYear(world));
  world.variables['budget.plannedRoom'] = planned?.allowance.inForce ? planned.room : 0;

  // The general government as the EU counts it (L3, October 28): Bund, Länder, municipalities and the pension insurance.
  if (setup.eu) {
    exact('gg.balance', 'Finanzierungssaldo des Staates (Bund, Länder, Kommunen, Sozialversicherungen)', 'Mrd. €/Jahr', -1e5, 1e5, 'derived', 'eu_fiscal');
    exact('gg.deficitPct', 'Defizit des Staates', '% des BIP', -100, 100, 'derived', 'eu_fiscal');
    exact('gg.otherDebt', 'Schulden der Länder und Kommunen', 'Mrd. €', 0, 1e6, 'state', 'eu_fiscal');
    exact('gg.debt', 'Schulden des Staates (Maastricht)', 'Mrd. €', 0, 1e6, 'derived', 'eu_fiscal');
    exact('gg.debtRatio', 'Schuldenquote des Staates (Maastricht)', '% des BIP', 0, 1000, 'derived', 'eu_fiscal');
    exact('eu.countedDeficit', 'Defizit, wie die EU es zählt (nach der Ausweichklausel)', '% des BIP', -100, 100, 'derived', 'eu_fiscal');
    exact('eu.excessiveDeficit', 'EU-Defizitverfahren läuft (1 = ja)', '0/1', 0, 1, 'state', 'eu_fiscal');
    exact('eu.yearToDate', 'Defizit des Staates im laufenden Jahr bisher (Monatsanteile)', '% des BIP', -100, 100, 'state', 'eu_fiscal');
    exact('eu.lastYearDeficit', 'Defizit des Staates im Vorjahr (gemeldet im April)', '% des BIP', -100, 100, 'state', 'eu_fiscal');
    exact('eu.defenceToDate', 'Verteidigungsausgaben über dem Start im laufenden Jahr bisher (Monatsanteile)', '% des BIP', -100, 100, 'state', 'eu_fiscal');
    exact('eu.lastYearDefence', 'Verteidigungsausgaben über dem Start im Vorjahr', '% des BIP', -100, 100, 'state', 'eu_fiscal');
    exact('reference.eu.defence', 'Ausgangswert: Verteidigungsausgaben', 'Mrd. €/Jahr', -1e5, 1e5, 'calibration');
    exact('reference.eu.reconciliation', 'Abgleich der Haushalte mit der Volkswirtschaftlichen Gesamtrechnung (Abflüsse, finanzielle Transaktionen)', 'Mrd. €/Jahr', -1e5, 1e5, 'calibration');
    const level = (id: string) => world.variables[id] ?? 0;
    const budgets = figures.balance + level('laender.balance') + level('kommunen.balance') + level('pension.balance') + level('health.balance') + level('care.balance');
    // What the budgets borrow and what the national accounts count differ by a constant fixed at the start (a stepping stone, G41).
    const reconciliation = -setup.eu.startDeficitPct / 100 * gdp - budgets;
    const balance = budgets + reconciliation;
    const other = Math.max(0, setup.eu.generalDebtBn - setup.debtBn);
    define(world, 'gg.balance', balance);
    define(world, 'gg.deficitPct', -balance / gdp * 100);
    define(world, 'gg.otherDebt', other);
    define(world, 'gg.debt', setup.debtBn + other);
    define(world, 'gg.debtRatio', (setup.debtBn + other) / gdp * 100);
    define(world, 'eu.countedDeficit', -balance / gdp * 100);
    define(world, 'eu.excessiveDeficit', 0);
    // The months of the start year so far at the start's deficit; the year before as the start's (2024 was about the same).
    define(world, 'eu.yearToDate', setup.eu.startDeficitPct * calendarMonth(world.meta.round) / 12);
    define(world, 'eu.lastYearDeficit', setup.eu.startDeficitPct);
    define(world, 'eu.defenceToDate', 0);
    define(world, 'eu.lastYearDefence', 0);
    define(world, 'reference.eu.defence', figures.lines.defence ?? 0);
    define(world, 'reference.eu.reconciliation', reconciliation);
  }

  // Distribution: income changes per household segment, measured from the start.
  exact('income.*', 'Veränderung des Haushaltseinkommens', '€ pro Monat', -1e5, 1e5, 'derived', 'distribution');
  exact('incomeShare.*', 'Veränderung des Haushaltseinkommens', '% des Nettoeinkommens', -100, 1000, 'derived', 'distribution');
  for (const segment of Object.values(world.actors)) {
    if (segment.kind !== 'voter_segment' || !segment.household) continue;
    define(world, `income.${segment.id}`, 0);
    define(world, `incomeShare.${segment.id}`, 0);
  }
}

// ------------------------------------------------------------------
// Acts
// ------------------------------------------------------------------

const INTERACTION_LABELS: Record<MemoryEntry['kind'], string> = {
  concession: 'Zugeständnis', cooperation: 'Zusammenarbeit', consultation: 'Einbindung',
  public_conflict: 'Öffentlicher Konflikt', unilateral: 'Alleingang', discipline: 'Disziplinierung',
};

const FRAME_LABELS: Record<Narrative['frame'], string> = {
  profile: 'Profilierung', promise: 'Versprechen', achievement: 'Erfolgsbilanz', conflict: 'Konflikt', unity: 'Geschlossenheit',
  accountability: 'Rechenschaft', listening: 'Zuhören', crisis: 'Krise', mobilisation: 'Mobilisierung',
};



function resolveIssues(world: World, actor: Party, issues: string[] | 'best_record'): string[] {
  if (issues !== 'best_record') return issues.filter(issue => world.issues[issue]);
  const platform = world.actors[actor].preferences.ideal;
  const salience = world.actors[actor].preferences.salience;
  let best = issueIds(world)[0];
  let bestScore = -Infinity;
  for (const issue of issueIds(world)) {
    const moved = world.variables[`policy.${issue}`] - world.variables[`reference.policy.${issue}`];
    const towards = Math.sign(platform[issue] - world.variables[`reference.policy.${issue}`]) * moved;
    const score = towards * (salience[issue] ?? 1);
    if (score > bestScore) { bestScore = score; best = issue; }
  }
  return [best];
}

function resolveStance(world: World, actor: Party, issue: string, stance: StanceSpec | undefined): number | null {
  if (stance === undefined) return null;
  if (stance === 'platform') return world.actors[actor].preferences.ideal[issue];
  if (stance === 'policy') return world.variables[`policy.${issue}`];
  return clamp(stance);
}

/**
 * An opposition party courting a governing party other than the chancellor's
 * (its junior partner) is no story of a united government: it offers the
 * partner a way out (December 2026, opposition as a full role).
 */
function courtsJunior(world: World, actor: string, target: string): boolean {
  const governing = world.meta.governingParties as string[];
  return !governing.includes(actor) && governing.includes(target) && !!world.meta.chancellorParty && target !== world.meta.chancellorParty;
}

export function makeNarrative(world: World, base: Omit<Narrative, 'tones'>): Narrative {
  const tones = Object.fromEntries(actorsOfKind(world, 'media_outlet').map(outlet => [outlet.id, coverageTone(world, outlet, base)]));
  return { ...base, tones };
}

export interface ApplyResult { world: World; facts: string[]; logId: string }

/**
 * Applies an actor's acts in the current round. Acts are facts: parameter
 * changes, messages, interactions. Nothing here touches a derived metric.
 */
export function applyActs(world: World, actor: Party, acts: ActorAct[], source: { id: string; title: string }): ApplyResult {
  // As in stepWorld: definitions are shared (code that adds one replaces the object), variables copied flat.
  const { variableDefinitions, variables, ...rest } = world;
  const next: World = { ...structuredClone(rest), variables: { ...variables }, variableDefinitions };
  const round = next.meta.round;
  const logId = `action:${source.id}:${round}:${next.log.length}`;
  const facts: string[] = [];
  for (const act of acts) {
    if (act.kind === 'propose') {
      facts.push(...introduceProposal(next, (act.author ?? actor) as Party, act.changes, act.title ?? source.title, logId, act.author ? [actor] : [], act.intent));
    } else if (act.kind === 'communicate') {
      const issues = resolveIssues(next, actor, act.issues);
      const weight = model(next).profileShift[act.intensity];
      const subject = act.subject === 'government' ? 'government' : actor;
      const narrativeIssues = issues.length ? issues : [null];
      // A message about a change on one issue starts from a course; the press reads its direction too (G55).
      const from = typeof act.from === 'number' && narrativeIssues.length === 1 ? act.from : undefined;
      // A party outside the government holding it to account demands a step from today's course to its own stance: how the
      // government comes off follows each outlet's view of that step (December 23, 2026, G55; before, its candour alone).
      const critic = subject === 'government' && act.frame === 'accountability' && !(next.meta.governingParties as string[]).includes(actor);
      for (const issue of narrativeIssues) {
        const stance = issue ? resolveStance(next, actor, issue, act.stance) : null;
        // The party's own image moves toward its programme when the story is a motion's (`profileStance`), else toward the story's stance.
        const image = issue && act.profileStance !== undefined ? resolveStance(next, actor, issue, act.profileStance) : stance;
        if (issue && stance !== null && image !== null && subject === actor) {
          const strengthId = `profileStrength.${actor}.${issue}`;
          const profileId = `profile.${actor}.${issue}`;
          const strength = next.variables[strengthId];
          next.variables[profileId] = (next.variables[profileId] * strength + image * weight) / (strength + weight);
          next.variables[strengthId] = Math.min(model(next).profileMaxStrength, strength + weight);
        }
        // News value falls when the same story is still running (saturation).
        const running = next.narratives
          .filter(narrative => narrative.subject === subject && narrative.issue === issue && narrative.frame === act.frame)
          .reduce((sum, narrative) => sum + narrative.intensity, 0);
        const challenged = critic && issue && stance !== null ? next.variables[`policy.${issue}`] : undefined;
        next.narratives.push(makeNarrative(next, {
          id: `${logId}:${issue ?? 'general'}`, round, title: source.title, issue, subject, frame: act.frame, stance,
          ...(from !== undefined && issue && stance !== null ? { from } : challenged !== undefined ? { from: challenged } : {}),
          ...(challenged !== undefined ? { toneRule: { base: model(next).criticTone, perAgreement: model(next).criticToneAgreement } } : {}),
          channel: act.channel, intensity: model(next).intensity[act.intensity] / Math.sqrt(narrativeIssues.length) / (1 + model(next).saturation * running),
          sourceLogId: logId,
        }));
      }
      const topic = issues.length ? issues.map(issue => next.issues[issue].label).join(', ') : 'Regierungsarbeit';
      facts.push(`Botschaft (${FRAME_LABELS[act.frame]}): ${topic}`);
    } else if (act.kind === 'interact') {
      const targets = act.target === 'wings' ? wingsOf(next, actor).map(wing => wing.id) : [act.target];
      for (const target of targets) {
        const recipient = next.actors[target];
        if (!recipient) continue;
        recipient.memory.push({ id: `${logId}:${target}:${recipient.memory.length}`, round, from: actor, kind: act.interaction, size: act.size, issue: act.issue, note: source.title });
      }
      const names = act.target === 'wings' ? 'Parteiflügel' : next.actors[act.target]?.displayName ?? act.target;
      facts.push(`${INTERACTION_LABELS[act.interaction]} gegenüber ${names}`);
      if (act.interaction === 'public_conflict' || act.interaction === 'unilateral') {
        next.narratives.push(makeNarrative(next, {
          id: `${logId}:conflict`, round, title: source.title, issue: act.issue ?? null, subject: 'government', frame: 'conflict',
          stance: null, channel: 'press', intensity: 0.2 * act.size, sourceLogId: logId,
        }));
      } else if (act.interaction === 'cooperation' && act.target !== 'wings' && !courtsJunior(next, actor, act.target)) {
        next.narratives.push(makeNarrative(next, {
          id: `${logId}:unity`, round, title: source.title, issue: act.issue ?? null, subject: 'government', frame: 'unity',
          stance: null, channel: 'press', intensity: 0.1 * act.size, sourceLogId: logId,
        }));
      }
    } else if (act.kind === 'line') {
      // The party's line on a pending bill where it decides next (M3, third slice); a softened yes scales the bill first.
      const index = (next.proposals ?? []).findIndex(proposal => proposal.id === act.proposal && proposal.status === 'pending');
      if (index >= 0) {
        const proposal = { ...next.proposals![index] };
        if (act.scale !== undefined && act.scale > 0 && act.scale < 1) {
          proposal.changes = scaleChanges(next, proposal.changes, act.scale);
          if (!proposal.title.endsWith('(Kompromiss)')) proposal.title = `${proposal.title} (Kompromiss)`;
        }
        proposal.lines = { ...(proposal.lines ?? {}), [actor]: act.vote };
        // A no with a price (the Bundesrat, December 14): what the party wants in return; any other line withdraws it.
        const others = Object.fromEntries(Object.entries(proposal.prices ?? {}).filter(([party]) => party !== actor));
        if (act.vote === 'no' && act.price?.length) proposal.prices = { ...others, [actor]: act.price };
        else if (Object.keys(others).length) proposal.prices = others;
        else delete proposal.prices;
        next.proposals = next.proposals!.map((entry, position) => (position === index ? proposal : entry));
        facts.push(`Linie ${withArticle(next.actors[actor]?.displayName ?? actor, 'genitive')} zu „${proposal.title}“: ${LINE_LABELS[act.vote]}${act.scale !== undefined && act.scale < 1 ? ` (auf ${Math.round(act.scale * 100)} % abgeschwächt)` : ''}${proposal.prices?.[actor] ? ` – Preis: ${priceWords(next, proposal.prices[actor]!)}` : ''}`);
      }
    } else if (act.kind === 'terms') {
      // Berlin backs terms in talks under way; Kyiv and Moscow answer them (T5.3, `abroad`).
      if (next.war?.table) {
        next.war = { ...next.war, table: { ...next.war.table, by: actor, terms: act.terms } };
        facts.push(`Berlin legt Bedingungen auf den Tisch: ${termsText(act.terms)}`);
      }
    } else if (act.kind === 'response') {
      if (next.attack && !next.attack.ended) {
        next.attack = { ...next.attack, course: act.course };
        facts.push(`Berlins Kurs im Baltikum: ${COURSE_LABELS[act.course]}`);
      }
    } else if (act.kind === 'mobilise') {
      const id = `mobilisation.${actor}`;
      next.variables[id] = Math.min(1, next.variables[id] + model(next).mobilisation[act.intensity]);
      facts.push('Mobilisierung der Parteibasis');
    }
  }
  next.log.push({ id: logId, round, kind: 'action', actor, sourceId: source.id, title: source.title, acts, facts });
  return { world: next, facts, logId };
}

/**
 * A proposal enters its procedure; nothing changes until it is enacted.
 * Worlds from before the legislative process (no procedures) enact directly.
 */
function introduceProposal(world: World, author: Party, changes: WorldChange[], title: string, logId: string, agreedBy: Party[], intent?: { id: string; text: string }): string[] {
  const impact = changeImpact(world, changes);
  const moving = impact.parameters.filter(change => Math.abs(change.to - change.from) > 1e-9);
  const describe = (change: ChangeImpact['parameters'][number]) => {
    const institution = world.institutions[change.institution];
    const definition = institution.parameterDefinitions[change.parameter];
    // The change in words, the numbers on tap (screen audit, December 16: „Regulierungsstärke 0,4 → 0,65 Index 0–1“).
    return `${institution.label}: ${parameterChangeWords(definition.label, definition.unit, change.from, change.to, definition.min, definition.max)}`;
  };
  if (!moving.length) return changes.flatMap(change => applyChange(world, change, logId));
  const procedure = procedureFor(world, changes);
  if (!procedure) return changes.flatMap(change => applyChange(world, change, logId));
  // A package that needs several procedures gets their combination, registered so that its stages can be looked up.
  if (!world.procedures![procedure.id]) world.procedures = { ...world.procedures, [procedure.id]: procedure };
  const round = world.meta.round;
  const proposals = world.proposals ?? [];
  world.proposals = [...proposals, {
    id: `proposal:${round}:${proposals.length}`, title, author, changes: structuredClone(changes), procedure: procedure.id,
    stage: firstStageFor(world, author, procedure), stageStartedRound: round, status: 'pending', createdRound: round, sourceLogId: logId,
    agreedBy: [...new Set([author, ...agreedBy])], record: [], ...(intent ? { intent: { ...intent } } : {}),
  }];
  return moving.map(change => `Vorschlag (${procedure.label}): ${describe(change)}`);
}

const LINE_LABELS = { yes: 'dafür', no: 'dagegen', free: 'Abstimmung freigegeben' } as const;

/**
 * Enacts changes without a procedure: for seeding a scenario with historical
 * facts and for testing mechanics in isolation. Play never uses it; there,
 * changes enter the world only through proposals that pass their procedure.
 */
export function enactChanges(world: World, changes: WorldChange[], source: { id: string; title: string }): { world: World; facts: string[] } {
  const next = structuredClone(world);
  const logId = `enacted:${source.id}:${next.meta.round}:${next.log.length}`;
  const facts = changes.flatMap(change => applyChange(next, change, logId));
  next.log.push({ id: logId, round: next.meta.round, kind: 'decision', actor: next.meta.player, title: source.title, description: facts.join('; '), tone: 'neutral' });
  return { world: next, facts };
}

/** Records an actor's decision that is not itself an act (e.g., leaving the coalition). */
export function logDecision(world: World, entry: Omit<Extract<LogEntry, { kind: 'decision' }>, 'id' | 'round' | 'kind'>): World {
  const next = structuredClone(world);
  next.log.push({ ...entry, id: `decision:${next.meta.round}:${next.log.length}`, round: next.meta.round, kind: 'decision' });
  return next;
}

/** The player changes a contested assumption; the change is logged so that replays reproduce it. */
export function setAssumption(world: World, id: string, option: string): World {
  const assumption = world.assumptions[id];
  if (!assumption || assumption.current === option || !assumption.options.some(candidate => candidate.id === option)) return world;
  const next = structuredClone(world);
  next.assumptions[id].current = option;
  next.log.push({ id: `assumption:${next.meta.round}:${next.log.length}`, round: next.meta.round, kind: 'assumption', assumption: id, option });
  return next;
}

// ------------------------------------------------------------------
// Monthly step
// ------------------------------------------------------------------

export class InvariantViolation extends Error {}

export function checkInvariants(world: World): void {
  for (const [id, value] of Object.entries(world.variables)) {
    const definition = definitionFor(world, id);
    if (!definition) throw new InvariantViolation(`variable without definition: ${id}`);
    if (!Number.isFinite(value)) throw new InvariantViolation(`non-finite value: ${id}`);
    if (value < definition.min - 1e-9 || value > definition.max + 1e-9) throw new InvariantViolation(`${id} out of bounds: ${value}`);
  }
  const pollSum = partyIds(world).reduce((sum, party) => sum + world.variables[`poll.${party}`], 0);
  if (Math.abs(pollSum - 100) > 0.01) throw new InvariantViolation(`polls sum to ${pollSum}`);
}

export interface StepOptions { recordHistory?: boolean }

/** Advances the world by one month: runs every mechanic in phase order. */
export function stepWorld(world: World, options: StepOptions = {}): World {
  // History, trace and log only grow; copy them shallowly instead of deep-cloning.
  // Variable definitions are immutable values: shared, so the definition cache
  // (keyed by the object) survives the step; code that adds one replaces the object.
  // Variables are a flat record of numbers: a spread copies them exactly, several times faster than a deep clone.
  const { history, trace: previousTrace, log, variableDefinitions, variables, ...rest } = world;
  const next: World = { ...structuredClone(rest), variables: { ...variables }, variableDefinitions, history, trace: previousTrace, log: [...log] };
  next.meta.round += 1;
  const trace: Record<string, MetricExplanation> = {};
  for (const mechanic of mechanicsOf(next)) runMechanic(next, mechanic, trace);
  checkInvariants(next);
  if (options.recordHistory !== false) {
    for (const id of headlineVariables(next)) next.history[id] = [...(next.history[id] ?? []), next.variables[id]];
    next.trace = [...next.trace, { round: next.meta.round, metrics: trace }].slice(-12);
  }
  return next;
}

/** A light copy for what-if runs: no log, trace or history to clone. */
export function forkForForecast(world: World): World {
  return { ...world, log: [], trace: [], history: {} };
}

export type ReplayEntry =
  | { kind: 'acts'; round: number; actor: Party; acts: ActorAct[]; source: { id: string; title: string } }
  | { kind: 'step' }
  | { kind: 'assumption'; id: string; option: string }
  | { kind: 'setting'; id: string; value: number };

/** Rebuilds a world from its start and an ordered list of inputs. */
export function replay(initial: World, entries: ReplayEntry[]): World {
  let world = initial;
  for (const entry of entries) {
    if (entry.kind === 'step') world = stepWorld(world);
    else if (entry.kind === 'assumption') world = setAssumption(world, entry.id, entry.option);
    else if (entry.kind === 'setting') world = setModelValue(world, entry.id, entry.value);
    else world = applyActs(world, entry.actor, entry.acts, entry.source).world;
  }
  return world;
}

export { MODEL };

/** "Mindestlohn: Mindestlohn 12,82 → 15 €/h" for a price named with a line. */
function priceWords(world: World, changes: WorldChange[]): string {
  return changes.map(change => {
    const institution = world.institutions[change.institution];
    const definition = institution?.parameterDefinitions[change.parameter];
    if (!institution || !definition) return change.institution;
    const from = institution.parameters[change.parameter];
    return `${institution.label}: ${parameterChangeText(definition.label, definition.unit, from, change.kind === 'set_parameter' ? change.value : from + change.by)}`;
  }).join(', ');
}
