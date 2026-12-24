/**
 * A bill that failed, tried again (L10, T4): what the deciders weighed when it
 * failed, what they would weigh today, and what makes the difference. Read
 * only; the second attempt goes through the ordinary procedure and starts with
 * no old campaigns, talks or concessions.
 *
 * The comparison says what weighs differently for a party, not why the world
 * moved: the run without one law in between is `without-law.ts`.
 */

import type { ActorId, ActorVote, Proposal, StageKind, StageRecord, Weighed, World } from '@/lib/types/world';
import type { Party } from '@/lib/types/enums';
import type { BillDraft } from '../bills';
import { draftChanges, pendingClash } from '../bills';
import {
  atStage, changeImpact, coalitionAssessment, dayForm, draftProposal, inComingMonth, landsInterest, lobbyPressure, oppositionAssessment, pressure,
  previewProcedure, previewEveryStage, refusesCooperation, withReactions,
} from './legislation';
import type { Getter } from './model';
import { partyIds } from './model';
import { groupDative, verbFor, withArticle } from './party-names';
import { talkPressure } from './people-core';
import { voicePressure } from './persons';

/**
 * What each party that judges the bill on its merits weighs at a stage.
 * Parties bound by a line, by coalition discipline or by a refusal to work
 * with the author weigh nothing and are left out; null where nobody weighs.
 */
export function weighAt(world: World, proposal: Proposal, kind: StageKind, get: Getter = id => world.variables[id], options: { onTheDay?: boolean } = {}): Record<ActorId, Weighed> | null {
  if (kind !== 'coalition' && kind !== 'bundestag' && kind !== 'bundesrat') return null;
  const impact = changeImpact(world, proposal.changes);
  const governing = world.meta.governingParties as string[];
  const weighed: Record<ActorId, Weighed> = {};
  for (const party of kind === 'coalition' ? world.meta.governingParties : partyIds(world)) {
    const line = proposal.lines?.[party];
    if (party === proposal.author || line === 'yes' || line === 'no' || refusesCooperation(world, party, proposal.author)) continue;
    const lobby = pressure(world, proposal, party);
    let margin: number;
    let parts: Record<string, number | undefined>;
    if (kind === 'coalition') {
      if (proposal.agreedBy.includes(party)) continue;
      const judged = coalitionAssessment(world, party, proposal.author, impact, get, lobby, proposal.judgements);
      // A red line it crosses never bends on the day (`onTheDay`).
      const form = options.onTheDay && !judged.crossed ? dayForm(world, party) : 0;
      margin = judged.score + form;
      parts = { ...judged.parts, form };
    } else {
      if (governing.includes(party) || (kind === 'bundestag' && get(`seats.${party}`) <= 0)) continue;
      const interest = kind === 'bundesrat' ? landsInterest(world, impact, get).landInterest : 0;
      ({ margin, parts } = oppositionAssessment(world, party as Party, impact, get, interest, lobby, proposal.judgements, proposal.author));
    }
    // Who pressed: the groups' campaigns, the player's talks, the party's own people.
    delete parts.lobby;
    Object.assign(parts, { campaigns: lobbyPressure(world, proposal, party).value, talks: talkPressure(world, proposal, party).value, voices: voicePressure(world, proposal, party).value });
    weighed[party] = { margin, parts: Object.fromEntries(Object.entries(parts).filter(([, value]) => value)) as Record<string, number> };
  }
  return Object.keys(weighed).length ? weighed : null;
}

/** The failed bill as a draft for the workshop, unchanged; null where it changes nothing any more or a bill on the same rule is on its way. */
export function retryDraft(world: World, proposal: Proposal): BillDraft | null {
  if (proposal.status !== 'failed' || proposal.author !== world.meta.player) return null;
  const changes = proposal.changes.flatMap(change => (change.kind === 'set_parameter' ? [{ institution: change.institution, parameter: change.parameter, value: change.value }] : []));
  if (changes.length !== proposal.changes.length) return null;
  const draft: BillDraft = { title: proposal.title, changes };
  if (!draftChanges(world, draft).length) return null;
  return changes.some(change => pendingClash(world, change.institution, change.parameter)) ? null : draft;
}

export interface ChangedPart { id: string; text: string; /** Towards a yes (positive) or a no, in the measure of the judgement. */ value: number }

export interface ChangedDecider {
  id: ActorId;
  name: string;
  then: ActorVote;
  /** Today's vote at the same kind of stage; null where today's procedure has none. */
  now: ActorVote | null;
  /** The margins behind both (at or above 0: yes); null where they were not kept or nothing is weighed. */
  before: number | null;
  after: number | null;
  total: number;
  /** What weighs differently, weightiest first. */
  parts: ChangedPart[];
}

export interface AttemptChange {
  /** The stage and month it failed at. */
  failed: StageRecord;
  /** The stage it would fail at today, or null: it would pass. */
  blocked: StageRecord | null;
  /** The procedure it needs today is another one than then. */
  otherProcedure: boolean;
  /** Votes for the bill then and today at the stage it failed at, where votes are counted. */
  votes: { before: number; after: number; requiredBefore: number; required: number } | null;
  /** The party whose judgement decided it: the one that blocked it, or the no closest to a yes. */
  decider: ChangedDecider | null;
}

/** Differences smaller than this are not worth a line. */
const NOTABLE = 0.005;

/** What has changed for a failed bill since it failed, if it were brought in again as it was; null for any other bill. */
export function whatChanged(world: World, proposal: Proposal): AttemptChange | null {
  const failed = proposal.record.at(-1);
  if (proposal.status !== 'failed' || !failed || failed.passed) return null;
  const again = draftProposal(world, proposal.author, proposal.changes, proposal.title);
  const procedure = again && world.procedures?.[again.procedure];
  if (!again || !procedure) return null;
  const blocked = previewProcedure(world, again).find(record => !record.passed) ?? null;
  const today = previewEveryStage(world, again).find(record => record.kind === failed.kind) ?? null;
  const weighed = today ? weighAt(inComingMonth(world), { ...withReactions(world, again), stage: today.stage }, failed.kind) : null;
  const counted = failed.kind !== 'coalition' && failed.votes && today?.votes;
  return {
    failed, blocked,
    otherProcedure: again.procedure !== proposal.procedure,
    votes: counted ? { before: failed.votes!.yes, after: today.votes!.yes, requiredBefore: failed.votes!.required, required: today.votes!.required } : null,
    decider: deciderOf(world, proposal, withReactions(world, again), failed, today, weighed),
  };
}

/** The comparison in two short sentences: how it would end today, and whether the one who decided it has come closer. */
export function attemptVerdict(world: World, proposal: Proposal, change: AttemptChange): { passes: boolean; text: string } {
  const { decider, blocked, failed } = change;
  const closer = !decider || decider.before === null || decider.after === null || Math.abs(decider.total) < 0.01 ? ''
    : ` ${upperFirst(withArticle(decider.name, 'nominative'))} ${verbFor(decider.name, 'ist', 'sind')} ${decider.total > 0 ? 'näher an einem Ja' : 'weiter von einem Ja entfernt'} als damals.`;
  if (!blocked) return { passes: true, text: `Nach heutigem Stand käme der Entwurf durch.${closer}` };
  const procedure = world.procedures?.[draftProposal(world, proposal.author, proposal.changes, proposal.title)?.procedure ?? proposal.procedure];
  const stage = atStage(procedure?.stages[blocked.stage]);
  return { passes: false, text: `Nach heutigem Stand scheitert der Entwurf ${blocked.kind === failed.kind ? 'wieder ' : ''}${stage}.${closer}` };
}

const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function deciderOf(world: World, then: Proposal, now: Proposal, failed: StageRecord, today: StageRecord | null, weighed: Record<ActorId, Weighed> | null): ChangedDecider | null {
  const votes = failed.votes?.byActor ?? {};
  // Länder vote as wholes; the comparison is about parties and states that weighed or gave a reason.
  const against = Object.keys(votes).filter(id => votes[id].vote !== 'yes' && world.actors[id]);
  const closeness = (id: ActorId) => failed.weighed?.[id]?.margin ?? weighed?.[id]?.margin ?? -Infinity;
  const id = [...against].sort((a, b) => closeness(b) - closeness(a))[0];
  if (!id) return null;
  const before = failed.weighed?.[id] ?? null;
  const after = weighed?.[id] ?? null;
  const parts = before && after
    ? [...new Set([...Object.keys(before.parts), ...Object.keys(after.parts)])]
      .map(part => ({ id: part, value: (after.parts[part] ?? 0) - (before.parts[part] ?? 0) }))
      .filter(part => Math.abs(part.value) >= NOTABLE)
      .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
      .map(part => ({ ...part, text: partText(world, part.id, part.value > 0, then, now, id) }))
    : [];
  return {
    id, name: world.actors[id].displayName, then: votes[id], now: today?.votes?.byActor[id] ?? null,
    before: before?.margin ?? null, after: after?.margin ?? null, total: before && after ? after.margin - before.margin : 0, parts,
  };
}

/** One difference in words. */
function partText(world: World, part: string, up: boolean, then: Proposal, now: Proposal, party: ActorId): string {
  if (part === 'campaigns') return campaignText(world, then, now, party) ?? (up ? 'Der Druck der Verbände spricht weniger dagegen.' : 'Der Druck der Verbände spricht stärker dagegen.');
  const words: Record<string, [string, string]> = {
    base: ['Eine Hürde ist niedriger als damals.', 'Eine Hürde ist höher als damals.'],
    policy: ['Der Entwurf liegt heute näher an dem, was die Partei will.', 'Der Entwurf liegt heute weiter von dem weg, was die Partei will.'],
    voters: ['Die eigenen Wähler wollen es heute eher als damals.', 'Die eigenen Wähler wollen es heute seltener als damals.'],
    organising: ['Der erwartete Einfluss der Verbände spricht heute stärker für den Entwurf.', 'Der erwartete Einfluss der Verbände spricht heute stärker gegen den Entwurf.'],
    power: ['Für die eigene Macht ist er heute günstiger.', 'Für die eigene Macht ist er heute ungünstiger.'],
    contract: ['Der Koalitionsvertrag deckt ihn heute.', 'Der Koalitionsvertrag deckt ihn heute nicht mehr.'],
    goodwill: ['Das Klima in der Koalition ist besser.', 'Das Klima in der Koalition ist schlechter.'],
    memory: ['Alte Rechnungen wiegen weniger als Zugeständnisse.', 'Offene Rechnungen sind dazugekommen.'],
    fiscal: ['Geld ist ein kleineres Hindernis.', 'Geld ist ein größeres Hindernis.'],
    laender: ['Die Länder verlieren weniger oder gewinnen mehr.', 'Die Länder verlieren mehr oder gewinnen weniger.'],
    lines: ['Eine rote Linie wiegt weniger oder ist nicht mehr berührt.', 'Eine rote Linie wiegt schwerer.'],
    talks: ['Ein Gespräch hilft.', 'Dein Gespräch von damals zählt für einen neuen Entwurf nicht.'],
    voices: ['Aus den eigenen Reihen kommt weniger Widerspruch.', 'Aus den eigenen Reihen kommt mehr Widerspruch.'],
    form: ['Am Tag der Entscheidung war die Stimmung damals etwas schlechter.', 'Am Tag der Entscheidung war die Stimmung damals etwas besser.'],
  };
  const [better, worse] = words[part] ?? ['Etwas spricht heute mehr dafür.', 'Etwas spricht heute mehr dagegen.'];
  return up ? better : worse;
}

/** The campaign that changed most for this party: new, gone, stronger or weaker. */
function campaignText(world: World, then: Proposal, now: Proposal, party: ActorId): string | null {
  const signed = (bill: Proposal, group: ActorId) => (bill.campaigns ?? []).filter(entry => entry.actor === group).reduce((sum, entry) => sum + (entry.stance === 'for' ? 1 : -1) * entry.strength, 0);
  const groups = [...new Set([...(then.campaigns ?? []), ...(now.campaigns ?? [])].map(entry => entry.actor))]
    .map(group => ({ group, before: signed(then, group), after: signed(now, group), tie: Math.max(0, world.actors[group]?.affinity?.[party] ?? 0) }))
    .filter(entry => entry.tie > 0 && Math.abs(entry.after - entry.before) > 1e-6)
    .sort((a, b) => b.tie * Math.abs(b.after - b.before) - a.tie * Math.abs(a.after - a.before));
  const top = groups[0];
  if (!top) return null;
  const name = groupDative(world.actors[top.group]?.displayName ?? top.group);
  const side = (value: number) => (value > 0 ? 'dafür' : 'dagegen');
  if (!top.before) return `Neu ist eine Kampagne ${side(top.after)} von ${name}.`;
  if (!top.after) return `Eine Kampagne ${side(top.before)} von ${name} fällt weg.`;
  if (Math.sign(top.before) !== Math.sign(top.after)) return `Die Kampagne von ${name} ist jetzt ${side(top.after)}.`;
  return `Die Kampagne ${side(top.after)} von ${name} ist ${Math.abs(top.after) > Math.abs(top.before) ? 'stärker' : 'schwächer'} als damals.`;
}
