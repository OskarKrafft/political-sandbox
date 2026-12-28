/**
 * The bill workshop (vision maturity level 2: "players set real
 * instruments — rates, spending, rules — and the world model computes the
 * consequences").
 *
 * The player drafts a bill by setting any parameter of the rules in force
 * within its range. The draft becomes an ordinary `propose` act: it needs the
 * procedure its institutions require and faces the same actors as any card.
 * Everything shown before introducing it — procedure and today's verdict,
 * constitutional risk, cost, winners and losers, interest groups, the adviser
 * forecast — is computed by the world, never authored.
 *
 * What the player can push at once is limited by the government's capacity
 * (Gestaltungskraft, situation.ts): every bill of the player's party still in
 * its procedure binds part of it; when bills are decided, it is free again.
 * The annual budget law stays with the summer budget situation; a
 * supplementary budget with an emergency (Nachtragshaushalt) can be drafted
 * for the current year.
 */

import { climateImpact, type ClimateImpact } from './world/emissions';
import type { ActorAct, Institution, ParameterDefinition, Proposal, RedLineJudgement, World, WorldChange } from '../types/world';
import type { GameState } from '../types/game-state';
import { numbers } from '../text/model-numbers';
import { forming } from './Campaign';
import { changeImpact, courseMessage, expectedCampaigns, governmentOnlyReason, previewActs, procedureFor, procedureParts, stagePhrase, type ProcedurePreview } from './world/legislation';
import { fiscalImpact, type FiscalImpact } from './world/fiscal';
import type { CampaignStance } from './world/distribution';
import { clamp } from './world/math';
import { formatParameter } from './world/changes';
import { calendarYear, monthLabel } from './world/fiscal';
import { agendaCapacity, billCost, type Capacity } from './world/situation';
import { promisesAt } from './world/promises';
import { decisionFirst } from './decision-first';

/** The annual budget law belongs to the summer budget situation; it is not drafted by hand. */
const BUDGET_CYCLE = new Set(['budget_law']);
/** Parameters the workshop sets itself: an emergency credit is always for the current budget year. */
const AUTOMATIC: Record<string, Record<string, (world: World) => number>> = {
  emergency_borrowing: { validForYear: world => calendarYear(world) },
};

/** The parameters of a rule the player sets by hand. */
export const draftableParameters = (institution: Institution): string[] =>
  Object.keys(institution.parameterDefinitions).filter(parameter => !AUTOMATIC[institution.id]?.[parameter]);

export interface BillChange { institution: string; parameter: string; value: number }

export interface BillDraft {
  /** The player's title; empty for the generated one. */
  title?: string;
  changes: BillChange[];
}

/** The rules a bill can change, grouped by issue label, in a stable order. */
export function draftableInstitutions(world: World): Institution[] {
  return Object.values(world.institutions)
    .filter(institution => !BUDGET_CYCLE.has(institution.id) && !!institution.amendment && !!world.procedures?.[institution.amendment]
      && Object.keys(institution.parameterDefinitions).length > 0
      // Another party's statute is for its own conference.
      && (!institution.party || institution.party === world.meta.player))
    .sort((a, b) => (world.issues[a.issue]?.label ?? a.issue).localeCompare(world.issues[b.issue]?.label ?? b.issue, 'de') || a.label.localeCompare(b.label, 'de'));
}

/** A step that gives a slider about a hundred positions on a round grid. */
export function parameterStep(definition: ParameterDefinition): number {
  if (definition.unit === '0/1') return 1;
  const range = definition.max - definition.min;
  const raw = range / 100;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const nice = [1, 2, 5, 10].map(factor => factor * magnitude).find(step => step >= raw) ?? magnitude * 10;
  return nice;
}

/**
 * Whether players can see a change: the value as they read it moves (a yes/no rule across its middle). A draft from 2/3 to
 * 0.67 read „0,67 → 0,67“, and the story made a constitutional amendment of nothing law (persona quick check, December 23,
 * 2026: the model's reading of „das Wahlalter auf 14 senken“, a rule the world does not have).
 */
export function visibleChange(definition: ParameterDefinition, from: number, to: number): boolean {
  if (definition.unit === '0/1') return (from >= 0.5) !== (to >= 0.5);
  return formatParameter(from, definition.unit) !== formatParameter(to, definition.unit);
}

/** The structural changes a draft would make: clamped to each parameter's range, without changes players cannot see. */
export function draftChanges(world: World, draft: BillDraft): WorldChange[] {
  const changes: WorldChange[] = [];
  for (const change of draft.changes) {
    const institution = world.institutions[change.institution];
    const definition = institution?.parameterDefinitions[change.parameter];
    if (!institution || !definition || BUDGET_CYCLE.has(institution.id) || AUTOMATIC[institution.id]?.[change.parameter] || !Number.isFinite(change.value)) continue;
    const value = clamp(change.value, definition.min, definition.max);
    if (!visibleChange(definition, institution.parameters[change.parameter], value)) continue;
    changes.push({ kind: 'set_parameter', institution: institution.id, parameter: change.parameter, value });
  }
  // Parameters that follow from the draft (the year of an emergency credit).
  for (const id of new Set(changes.map(change => change.institution))) {
    for (const [parameter, value] of Object.entries(AUTOMATIC[id] ?? {})) {
      if (Math.abs(value(world) - world.institutions[id].parameters[parameter]) > 1e-9) changes.push({ kind: 'set_parameter', institution: id, parameter, value: value(world) });
    }
  }
  return changes;
}

/** Which part of a package names the bill (the weightiest). */
const TITLE_ORDER = ['party_statute', 'executive', 'federal_law', 'budget_law', 'consent_law', 'emergency_budget', 'eu_council_decision', 'eu_legislation', 'constitutional_amendment', 'eu_treaty'];

const join = (labels: string[]): string => labels.length <= 1 ? labels.join('') : `${labels.slice(0, -1).join(', ')} und ${labels.at(-1)}`;

/** A title in the style of German legislation, from the procedure and the rules changed. */
export function billTitle(world: World, changes: WorldChange[]): string {
  const labels = [...new Set(changes.map(change => world.institutions[change.institution]?.label ?? change.institution))];
  if (!labels.length) return 'Gesetzentwurf';
  const parts = procedureParts(procedureFor(world, changes)?.id ?? '');
  // A package with a party statute names the statute change as its addition.
  const statute = parts.length > 1 && parts.includes('party_statute');
  const procedure = parts.filter(id => !statute || id !== 'party_statute').sort((a, b) => TITLE_ORDER.indexOf(b) - TITLE_ORDER.indexOf(a))[0];
  const subject = join(labels);
  const withStatute = statute ? ' mit Satzungsänderung' : '';
  if (procedure === 'emergency_budget') return `Nachtragshaushalt ${calendarYear(world)} mit Notlagenbeschluss${withStatute}`;
  if (procedure === 'constitutional_amendment') return `Gesetz zur Änderung des Grundgesetzes (${subject})${withStatute}`;
  if (procedure === 'eu_treaty') return `Initiative zur Änderung der EU-Verträge (${subject})${withStatute}`;
  if (procedure === 'eu_legislation') return `Initiative für eine EU-Verordnung (${subject})${withStatute}`;
  if (procedure === 'eu_council_decision') return `Antrag an den Rat der EU (${subject})${withStatute}`;
  if (procedure === 'executive') return `Verordnung zur Änderung: ${subject}${withStatute}`;
  if (procedure === 'party_statute') return `Antrag auf Satzungsänderung: ${subject}`;
  return `Gesetz zur Änderung: ${subject}${withStatute}`;
}

/** The government's capacity with what the player's pending bills bind (Gestaltungskraft). */
export function capacity(world: World): Capacity {
  return agendaCapacity(world, changes => ({ procedure: procedureFor(world, changes)?.id ?? null, course: changeImpact(world, changes).course }));
}

/** What a draft would bind of the capacity while it is in its procedure. */
export function draftCost(world: World, changes: WorldChange[]): number {
  return billCost(world, procedureFor(world, changes)?.id ?? null, changeImpact(world, changes).course);
}

export { monthLabel } from './world/fiscal';

/** When a draft would be decided and in force if every stage passed: months of its procedure plus the rules' implementation. */
export interface BillTiming {
  /** Months until the last stage is decided. */
  months: number;
  decidedRound: number;
  /** When the slowest rule is fully in force. */
  effectiveRound: number;
  /** For an emergency credit: the year it is authorised for, and whether it would come too late for it. */
  validForYear?: number;
  tooLate: boolean;
}

export function billTiming(world: World, changes: WorldChange[]): BillTiming | null {
  const procedure = procedureFor(world, changes);
  if (!procedure) return null;
  const months = procedure.stages.reduce((sum, stage) => sum + stage.months, 0);
  const decidedRound = world.meta.round + months;
  const lag = Math.max(0, ...changes.map(change => world.institutions[change.institution]?.implementationLag ?? 0));
  const effectiveRound = decidedRound + lag;
  const year = changes.find(change => change.institution === 'emergency_borrowing' && change.kind === 'set_parameter' && change.parameter === 'validForYear');
  const validForYear = year && year.kind === 'set_parameter' ? year.value
    : changes.some(change => change.institution === 'emergency_borrowing') ? world.institutions.emergency_borrowing?.parameters.validForYear : undefined;
  return { months, decidedRound, effectiveRound, validForYear, tooLate: validForYear !== undefined && calendarYear(world, effectiveRound) > validForYear };
}

const whole = (value: number) => Math.round(value).toLocaleString('de-DE');

/** "1 laufendes Verfahren bindet" / "2 laufende Verfahren binden" */
export const pendingPhrase = (count: number): string =>
  count === 1 ? '1 laufendes Verfahren bindet' : `${count} laufende Verfahren binden`;

/** What the cheapest draft binds (a Verordnung without size): below this nothing fits. */
export const cheapestDraft = (world: World): number => billCost(world, 'executive', {});

/** When the Gestaltungskraft comes back: each pending bill of the player's, its next decision and what it binds. */
export interface CapacityRelief { id: string; title: string; cost: number; stage: string; months: number }

/**
 * The player's pending bills by their next decision (persona run Dec 15: with
 * nothing free the workshop was a dead end). A bill frees what it binds once it
 * is decided for good: passed at its last stage or stopped at any.
 */
export function capacityRelief(world: World): CapacityRelief[] {
  const cap = capacity(world);
  return cap.pending.map(entry => {
    const proposal = world.proposals?.find(candidate => candidate.id === entry.id);
    const stage = proposal ? world.procedures?.[proposal.procedure]?.stages[proposal.stage] : undefined;
    const months = proposal && stage ? Math.max(0, proposal.stageStartedRound + stage.months - 1 - world.meta.round) : 0;
    return { id: entry.id, title: entry.title, cost: entry.cost, stage: stage?.label ?? '', months };
  }).sort((a, b) => a.months - b.months);
}

/** Why the player cannot introduce any bill now (whatever it says), or null. */
export function workshopBlockReason(state: GameState): string | null {
  if (!state.world?.procedures) return 'In diesem älteren Spielstand nicht verfügbar.';
  if (state.campaign.result) return 'Die Kampagne ist beendet.';
  if (forming(state)) return 'Erst wird eine Regierung gebildet.';
  if (state.campaign.pendingDilemma) return decisionFirst(state);
  return null;
}

/**
 * A bill in the procedure that already changes this rule (one parameter, or any
 * of the institution's): only the player's own and the coalition's bills
 * clash; an opposition motion on the same rule does not stop the government's bill.
 */
export function pendingClash(world: World, institution: string, parameter?: string): Proposal | null {
  return (world.proposals ?? []).find(proposal => proposal.status === 'pending'
    && (proposal.author === world.meta.player || (world.meta.governingParties as string[]).includes(proposal.author))
    && proposal.changes.some(other => other.institution === institution && (parameter === undefined || other.parameter === parameter))) ?? null;
}

/**
 * Why a clashing rule blocks the draft, with the way out (quick check 13: the
 * player had just tabled a wedge motion on the rule and did not see that it
 * was her own motion that blocked the draft).
 */
export function clashText(world: World, clash: Proposal): string {
  const own = clash.author === world.meta.player;
  const governing = (world.meta.governingParties as string[]).includes(world.meta.player);
  return `${own ? (governing ? 'Dein Gesetzentwurf' : 'Dein Antrag') : 'Der Entwurf'} „${clash.title}“ ändert diese Regel schon und ist im Verfahren; die nächste Entscheidung fällt ${stagePhrase(world, clash)}. Bis dahin geht kein zweiter Entwurf auf dieselbe Regel: Nimm sie aus dem Entwurf oder wähl eine andere.`;
}

/** The reason a draft that changes no rule cannot be introduced (the workshop says there what to do about it). */
export const NO_CHANGE = 'Der Entwurf ändert noch nichts an den geltenden Regeln.';

/** Why the player cannot introduce this draft now, or null. */
export function billBlockReason(state: GameState, draft: BillDraft): string | null {
  const general = workshopBlockReason(state);
  if (general) return general;
  const world = state.world!;
  const changes = draftChanges(world, draft);
  if (!changes.length) return NO_CHANGE;
  // A party's statute is changed only by its own conference (owner, October 15).
  const foreign = changes.map(change => world.institutions[change.institution]).find(institution => institution?.party && institution.party !== world.meta.player);
  if (foreign) return `„${foreign.label}“ ist die Satzung einer anderen Partei: Ändern kann sie nur deren eigener Parteitag.`;
  // In opposition the SPD tables motions; regulations, budgets and treaty initiatives are the government's.
  const governmentOnly = governmentOnlyReason(world, world.meta.player, procedureFor(world, changes)?.id);
  if (governmentOnly) return governmentOnly;
  for (const change of changes) {
    const clash = pendingClash(world, change.institution, change.parameter);
    if (clash) return clashText(world, clash);
  }
  // An emergency credit only counts for its year: a supplementary budget that could not pass in time would achieve nothing (review R2).
  const timing = billTiming(world, changes);
  if (timing?.tooLate) {
    return `Käme zu spät: Der Nachtragshaushalt wäre frühestens ab ${monthLabel(world, timing.decidedRound)} in Kraft, die Notlagenkredite gelten nur für ${timing.validForYear}. Eine Notlage für das nächste Jahr gehört in dessen Haushalt.`;
  }
  const available = capacity(world);
  const cost = draftCost(world, changes);
  if (cost > available.free + 1e-9) {
    // The reason in words, the figures behind „wie viel?“ (words before numbers, December 28, 2026).
    const why = available.pending.length ? `${pendingPhrase(available.pending.length)} sie, bis darüber entschieden ist` : 'So viel auf einmal schaffen deine Leute derzeit nicht';
    return `Dafür reicht die Gestaltungskraft gerade nicht ${numbers(`der Entwurf bindet ${whole(cost)}, frei sind ${whole(available.free)} von ${whole(available.total.value)}`)}: ${why}.`;
  }
  return null;
}

/** The acts a draft stands for: the proposal and the announcement of the course it would set. A bill the Game Master drafted carries the player's idea. */
export function billActs(world: World, draft: BillDraft, intent?: { id: string; text: string }): ActorAct[] {
  const changes = draftChanges(world, draft);
  if (!changes.length) return [];
  const title = draft.title?.trim() || billTitle(world, changes);
  const acts: ActorAct[] = [{ kind: 'propose', title, changes, ...(intent ? { intent } : {}) }];
  // The announcement is news about a change: the papers read where the course would end and which way it moves (G55).
  const told = courseMessage(world, changes);
  if (told) acts.push({ kind: 'communicate', issues: [told.issue], stance: told.stance, from: told.from, frame: 'promise', intensity: 'medium', channel: 'press' });
  return acts;
}

export interface BillPreview {
  title: string;
  changes: WorldChange[];
  /** What the draft would bind of the government's capacity, and the capacity now. */
  cost: number;
  capacity: Capacity;
  timing: BillTiming | null;
  procedure: ProcedurePreview | null;
  fiscal: FiscalImpact | null;
  campaigns: CampaignStance[];
  /** The player's own promises (red lines) the draft would break if enacted (October 27). */
  promises: string[];
  /** What the draft does to the emissions projected for the next target year (October 28). */
  climate: ClimateImpact | null;
}

/** Everything the world can say about a draft before it is introduced (with the Game Master's judgements of red lines, if it judged the draft). */
export function previewBill(world: World, draft: BillDraft, judgements?: RedLineJudgement[]): BillPreview {
  const changes = draftChanges(world, draft);
  const title = draft.title?.trim() || billTitle(world, changes);
  const available = capacity(world);
  if (!changes.length) return { title, changes, cost: 0, capacity: available, timing: null, procedure: null, fiscal: null, campaigns: [], promises: [], climate: null };
  const impact = changeImpact(world, changes);
  return {
    title, changes, cost: draftCost(world, changes), capacity: available, timing: billTiming(world, changes),
    procedure: previewActs(world, world.meta.player, [{ kind: 'propose', changes, title }], judgements)[0] ?? null,
    fiscal: fiscalImpact(world, impact.parameters),
    campaigns: expectedCampaigns(world, changes, world.meta.player),
    promises: promisesAt(world, world.meta.player, changes),
    climate: climateImpact(world, impact.parameters),
  };
}
