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

import type { ActorAct, Institution, ParameterDefinition, World, WorldChange } from '../types/world';
import type { GameState } from '../types/game-state';
import { CAMPAIGN_END_ROUND } from './Campaign';
import { changeImpact, previewActs, procedureFor, type ProcedurePreview } from './world/legislation';
import { fiscalImpact, type FiscalImpact } from './world/fiscal';
import { campaignStances, type CampaignStance } from './world/distribution';
import { clamp } from './world/math';
import { calendarYear } from './world/fiscal';
import { agendaCapacity, billCost, type Capacity } from './world/situation';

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
      && Object.keys(institution.parameterDefinitions).length > 0)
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

/** The structural changes a draft would make: clamped to each parameter's range, without no-ops. */
export function draftChanges(world: World, draft: BillDraft): WorldChange[] {
  const changes: WorldChange[] = [];
  for (const change of draft.changes) {
    const institution = world.institutions[change.institution];
    const definition = institution?.parameterDefinitions[change.parameter];
    if (!institution || !definition || BUDGET_CYCLE.has(institution.id) || AUTOMATIC[institution.id]?.[change.parameter] || !Number.isFinite(change.value)) continue;
    const value = clamp(change.value, definition.min, definition.max);
    if (Math.abs(value - institution.parameters[change.parameter]) < 1e-9) continue;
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

const join = (labels: string[]): string => labels.length <= 1 ? labels.join('') : `${labels.slice(0, -1).join(', ')} und ${labels.at(-1)}`;

/** A title in the style of German legislation, from the procedure and the rules changed. */
export function billTitle(world: World, changes: WorldChange[]): string {
  const labels = [...new Set(changes.map(change => world.institutions[change.institution]?.label ?? change.institution))];
  if (!labels.length) return 'Gesetzentwurf';
  const procedure = procedureFor(world, changes)?.id;
  const subject = join(labels);
  if (procedure === 'emergency_budget') return `Nachtragshaushalt ${calendarYear(world)} mit Notlagenbeschluss`;
  if (procedure === 'constitutional_amendment') return `Gesetz zur Änderung des Grundgesetzes (${subject})`;
  if (procedure === 'eu_treaty') return `Initiative zur Änderung der EU-Verträge (${subject})`;
  if (procedure === 'executive') return `Verordnung zur Änderung: ${subject}`;
  if (procedure === 'party_statute') return `Antrag auf Satzungsänderung: ${subject}`;
  return `Gesetz zur Änderung: ${subject}`;
}

/** The government's capacity with what the player's pending bills bind (Gestaltungskraft). */
export function capacity(world: World): Capacity {
  return agendaCapacity(world, changes => ({ procedure: procedureFor(world, changes)?.id ?? null, course: changeImpact(world, changes).course }));
}

/** What a draft would bind of the capacity while it is in its procedure. */
export function draftCost(world: World, changes: WorldChange[]): number {
  return billCost(world, procedureFor(world, changes)?.id ?? null, changeImpact(world, changes).course);
}

const whole = (value: number) => Math.round(value).toLocaleString('de-DE');

/** "1 laufendes Verfahren bindet" / "2 laufende Verfahren binden" */
export const pendingPhrase = (count: number): string =>
  count === 1 ? '1 laufendes Verfahren bindet' : `${count} laufende Verfahren binden`;

/** Why the player cannot introduce any bill now (whatever it says), or null. */
export function workshopBlockReason(state: GameState): string | null {
  if (!state.world?.procedures) return 'In diesem älteren Spielstand nicht verfügbar.';
  if (state.campaign.result || state.round.number >= CAMPAIGN_END_ROUND) return 'Die Kampagne ist beendet.';
  if (state.campaign.pendingDilemma) return 'Zuerst die politische Entscheidung treffen.';
  return null;
}

/** Why the player cannot introduce this draft now, or null. */
export function billBlockReason(state: GameState, draft: BillDraft): string | null {
  const general = workshopBlockReason(state);
  if (general) return general;
  const world = state.world!;
  const changes = draftChanges(world, draft);
  if (!changes.length) return 'Der Entwurf ändert noch nichts an den geltenden Regeln.';
  const pending = (world.proposals ?? []).filter(proposal => proposal.status === 'pending');
  for (const change of changes) {
    const clash = pending.find(proposal => proposal.changes.some(other => other.institution === change.institution && other.parameter === change.parameter));
    if (clash) return `„${clash.title}“ ändert diese Regel bereits und ist noch im Verfahren.`;
  }
  const available = capacity(world);
  const cost = draftCost(world, changes);
  if (cost > available.free + 1e-9) {
    return `Zu wenig Gestaltungskraft: Der Entwurf bindet ${whole(cost)}, frei sind ${whole(available.free)} von ${whole(available.total.value)} – ${pendingPhrase(available.pending.length)} den Rest.`;
  }
  return null;
}

/** The acts a draft stands for: the proposal and the announcement of the course it would set. */
export function billActs(world: World, draft: BillDraft): ActorAct[] {
  const changes = draftChanges(world, draft);
  if (!changes.length) return [];
  const title = draft.title?.trim() || billTitle(world, changes);
  const acts: ActorAct[] = [{ kind: 'propose', title, changes }];
  const course = changeImpact(world, changes).course;
  const issue = Object.entries(course).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
  if (issue && Math.abs(issue[1]) > 1e-6 && world.variables[`policy.${issue[0]}`] !== undefined) {
    acts.push({ kind: 'communicate', issues: [issue[0]], stance: clamp(world.variables[`policy.${issue[0]}`] + issue[1]), frame: 'promise', intensity: 'medium', channel: 'press' });
  }
  return acts;
}

export interface BillPreview {
  title: string;
  changes: WorldChange[];
  /** What the draft would bind of the government's capacity, and the capacity now. */
  cost: number;
  capacity: Capacity;
  procedure: ProcedurePreview | null;
  fiscal: FiscalImpact | null;
  campaigns: CampaignStance[];
}

/** Everything the world can say about a draft before it is introduced. */
export function previewBill(world: World, draft: BillDraft): BillPreview {
  const changes = draftChanges(world, draft);
  const title = draft.title?.trim() || billTitle(world, changes);
  const available = capacity(world);
  if (!changes.length) return { title, changes, cost: 0, capacity: available, procedure: null, fiscal: null, campaigns: [] };
  const impact = changeImpact(world, changes);
  return {
    title, changes, cost: draftCost(world, changes), capacity: available,
    procedure: previewActs(world, world.meta.player, [{ kind: 'propose', changes, title }])[0] ?? null,
    fiscal: fiscalImpact(world, impact.parameters),
    campaigns: campaignStances(world, impact.parameters),
  };
}
