import type { ActionCard, ActionOutcome, GameEvent, GameState } from '../types/game-state';
import type { Party, SPDFaction } from '../types/enums';
import { CAMPAIGN_END_ROUND, concludeCampaign, nextDilemma } from './Campaign';
import { dilemmaFor } from '../game-data/campaign-events';
import { findCard, getCardBlockReason } from './action-availability';
import { billActs, billBlockReason, previewBill, type BillDraft } from './bills';
import { asSentence, formatPreview } from './world/legislation';
import { applyActs, stepWorld } from './world/engine';
import { round1 } from './world/math';
import { partyIds, wingsOf } from './world/model';
import { amend, amendmentBlockReason, appoint, appointmentBlockReason, assign, assignmentBlockReason, backContest, backingBlockReason, describeChanges } from './world/people';
import { officeTitle } from './world/people-core';
import { assignmentTitle } from './team';
import type { AssignmentTask, GmProvenance, GmReading, IssueId, PartyChoice, PartyLine, PersonChoice, PersonId, RuleDraft } from '../types/world';
import { lineBlockReason } from './motions';
import { recordIntent, recordJudgements, recordPersons, type JudgedLine } from './world/gm-records';
import { extendWorld } from './world/extensions';

/** What the Game Master adds to a bill: the player's idea and its judgements of red lines on the draft. */
export interface BillFromGameMaster {
  intent?: { id: string; text: string };
  judgements?: { lines: JudgedLine[]; ruleFirmness: Record<string, number>; provenance: GmProvenance };
}

/** Why the team cannot act now at all, or null. */
export function teamBlockReason(state: GameState): string | null {
  if (!state.world?.people) return 'In diesem älteren Spielstand nicht verfügbar.';
  if (state.campaign.result || state.round.number >= CAMPAIGN_END_ROUND) return 'Die Kampagne ist beendet.';
  if (state.campaign.pendingDilemma) return 'Zuerst die politische Entscheidung treffen.';
  return null;
}

/**
 * Copies the world's derived metrics into the game state the UI reads.
 * This is the only place these fields are written once a world exists.
 */
export function syncProjections(state: GameState): GameState {
  const world = state.world;
  if (!world) return state;
  const v = world.variables;
  const player = world.meta.player;
  const partner = world.meta.partner;
  const polls = { ...state.polls };
  // Every party and wing the world knows, including those that appear during play.
  for (const party of partyIds(world)) {
    if (v[`poll.${party}`] !== undefined) polls[party] = round1(v[`poll.${party}`]);
  }
  const factionApproval = { ...state.factionApproval };
  for (const wing of wingsOf(world, player)) {
    if (v[`wing.${wing.id}`] !== undefined) factionApproval[wing.id as SPDFaction] = Math.round(v[`wing.${wing.id}`]);
  }
  return {
    ...state,
    publicApproval: Math.round(v['gov.approval']),
    polls,
    factionApproval,
    memberApproval: Math.round(v[`members.${player}`] ?? state.memberApproval),
    coalition: state.coalition && v['coalition.stability'] !== undefined
      ? { ...state.coalition, stability: Math.round(v['coalition.stability']) }
      : state.coalition,
    partyRelationships: partner && v[`trust.${partner}`] !== undefined
      ? { ...state.partyRelationships, [partner]: Math.round(v[`trust.${partner}`]) }
      : state.partyRelationships,
  };
}

export class GameLoop {
  /**
   * Plays one card: its acts become facts in the world (parameter changes,
   * messages, interactions). Consequences appear when the month is over.
   */
  resolveAction(state: GameState, action: ActionCard, moduleOutcome?: ActionOutcome): GameState {
    // From the hand (older saves) or straight from the action menu.
    const heldAction = state.hand.find(card => card.id === action.id) ?? findCard(action.id);
    if (state.actionPlayed || !heldAction || getCardBlockReason(state, heldAction) || !state.world) return state;
    const outcome = heldAction.execution.kind === 'immediate' ? heldAction.execution.outcome : moduleOutcome;
    if (!outcome) return state;

    const applied = applyActs(state.world, state.world.meta.player, outcome.acts, { id: heldAction.id, title: outcome.event.title });
    const eventId = `${heldAction.id}-round-${state.round.number}`;
    const narrative = moduleOutcome?.mediaNarrative
      ? { ...moduleOutcome.mediaNarrative, id: `media-${eventId}`, round: state.round.number }
      : null;

    return concludeCampaign({
      ...state,
      world: applied.world,
      actionPlayed: true,
      hand: state.hand.filter(card => card.id !== heldAction.id),
      discardedActionIds: [...new Set([...state.discardedActionIds, heldAction.id])],
      events: [...state.events, { ...outcome.event, id: eventId, round: state.round.number, sourceActionId: heldAction.id, facts: applied.facts }],
      mediaNarratives: narrative ? [...state.mediaNarratives, narrative] : state.mediaNarratives,
    });
  }

  /**
   * Introduces a bill the player drafted in the workshop: any parameter of the
   * rules in force, within its range. It binds part of the government's
   * capacity while it is in its procedure (it does not end the month); like
   * any bill it must pass the procedure its institutions require.
   */
  introduceBill(state: GameState, draft: BillDraft, gm: BillFromGameMaster = {}): GameState {
    if (billBlockReason(state, draft) || !state.world) return state;
    const preview = previewBill(state.world, draft);
    const acts = billActs(state.world, draft, gm.intent);
    if (!acts.length) return state;
    const sourceId = `${gm.intent ? 'gm' : 'bill'}:${state.round.number}:${(state.world.proposals ?? []).length}`;
    const applied = applyActs(state.world, state.world.meta.player, acts, { id: sourceId, title: preview.title });
    let world = applied.world;
    // Judgements the Game Master made on the draft hold for the bill (logged, so a replay needs no model).
    const proposal = world.proposals?.find(entry => entry.sourceLogId === applied.logId);
    if (proposal && gm.judgements?.lines.length) world = recordJudgements(world, proposal.id, gm.judgements.lines, gm.judgements.ruleFirmness, gm.judgements.provenance);
    return concludeCampaign({
      ...state,
      world,
      events: [...state.events, {
        id: `${sourceId}:${applied.world.log.length}`, round: state.round.number, title: `Gesetzentwurf eingebracht: ${preview.title}`,
        description: preview.procedure ? asSentence(formatPreview(preview.procedure)) : 'Ein eigener Gesetzentwurf der SPD.',
        type: 'neutral', facts: applied.facts,
      }],
    });
  }

  /** Logs the Game Master's reading of the player's intent (it changes nothing else). */
  recordIntent(state: GameState, text: string, reading: GmReading, provenance: GmProvenance): GameState {
    if (!state.world || state.campaign.result) return state;
    return { ...state, world: recordIntent(state.world, text, reading, provenance) };
  }

  /**
   * Adds a rule the Game Master's rule smith drafted for an idea (M4, first
   * slice): an input, logged with its provenance; the world is unchanged when
   * the draft does not hold against it.
   */
  extendWorld(state: GameState, draft: RuleDraft, intent: string, provenance: GmProvenance): GameState {
    if (!state.world || state.campaign.result) return state;
    const world = extendWorld(state.world, draft, intent, provenance);
    return world === state.world ? state : { ...state, world };
  }

  /** Logs the Game Master's judgements of red lines on a pending bill; its next decisions use them. */
  recordJudgements(state: GameState, proposalId: string, lines: JudgedLine[], ruleFirmness: Record<string, number>, provenance: GmProvenance): GameState {
    if (!state.world || state.campaign.result) return state;
    const world = recordJudgements(state.world, proposalId, lines, ruleFirmness, provenance);
    return world === state.world ? state : { ...state, world };
  }

  /** Logs what persons chose to do on their own (G29): the next step applies it; a replay reads it from the log. */
  recordPersons(state: GameState, choices: PersonChoice[], convictions: Record<PersonId, Partial<Record<IssueId, number>>> | undefined, provenance: GmProvenance, parties?: PartyChoice[]): GameState {
    if (!state.world || state.campaign.result) return state;
    return { ...state, world: recordPersons(state.world, choices, convictions, provenance, parties) };
  }

  /**
   * A person in office carries out an assignment (data model 2.10): it does
   * not end the month; each office holder has a few per month.
   */
  assignTask(state: GameState, personId: string, task: AssignmentTask): GameState {
    if (!state.world || teamBlockReason(state) || assignmentBlockReason(state.world, personId, task)) return state;
    const world = assign(state.world, personId, task);
    const done = world.people!.assignments.at(-1)!;
    return {
      ...state, world,
      events: [...state.events, { id: done.id, round: state.round.number, title: assignmentTitle(world, done.person, task), description: done.outcome, type: done.tone === 'negative' ? 'crisis' : done.tone === 'positive' ? 'opportunity' : 'neutral' }],
    };
  }

  /** Puts a person into an office (a reshuffle); the consequences follow from the people involved. */
  /** The manager backs a side in the challenge for the chair, or stays neutral (null); the delegates decide next month. */
  backContest(state: GameState, personId: string | null): GameState {
    if (!state.world || state.campaign.result || backingBlockReason(state.world, personId)) return state;
    const world = backContest(state.world, personId);
    const name = personId ? world.people!.persons[personId]?.name ?? personId : null;
    return {
      ...state, world,
      events: [...state.events, {
        id: `backing:${state.round.number}:${world.log.length}`, round: state.round.number,
        title: name ? `Die Parteiführung stellt sich hinter ${name}` : 'Die Parteiführung bleibt in der Kampfkandidatur neutral',
        description: 'Über den Vorsitz entscheidet der Parteitag im nächsten Monat.', type: 'neutral',
      }],
    };
  }

  /**
   * The SPD's line on an opposition motion in the Bundestag (M3, third slice;
   * owner: "Sie, als Entscheidung"): a logged act, it does not end the month;
   * it can be changed until the vote.
   */
  setLine(state: GameState, proposalId: string, vote: PartyLine): GameState {
    if (!state.world || state.campaign.result || state.campaign.pendingDilemma || lineBlockReason(state.world, proposalId, vote)) return state;
    const proposal = state.world.proposals!.find(entry => entry.id === proposalId)!;
    const { world } = applyActs(state.world, state.world.meta.player as Party, [{ kind: 'line', proposal: proposalId, vote }], { id: `line:${proposalId}`, title: `Abstimmung: ${proposal.title}` });
    const titles: Record<PartyLine, string> = { no: 'Die SPD lehnt mit der Koalition ab', yes: 'Die SPD stimmt mit der Opposition', free: 'Die SPD gibt die Abstimmung frei' };
    return {
      ...state, world,
      events: [...state.events, {
        id: `line:${proposalId}:${state.round.number}:${world.log.length}`, round: state.round.number,
        title: `${titles[vote]}: ${proposal.title}`, description: 'Entscheidung der Parteiführung; der Bundestag stimmt ab, wenn der Antrag an der Reihe ist.', type: 'neutral',
      }],
    };
  }

  appoint(state: GameState, officeId: string, personId: string): GameState {
    if (!state.world || teamBlockReason(state) || appointmentBlockReason(state.world, officeId, personId)) return state;
    const world = appoint(state.world, officeId, personId);
    const office = world.people!.offices[officeId];
    const person = world.people!.persons[personId];
    return {
      ...state, world,
      events: [...state.events, { id: `appointment:${state.round.number}:${world.log.length}`, round: state.round.number, title: `${person.name}: ${officeTitle(office)}`, description: 'Personalentscheidung der Parteiführung.', type: 'neutral' }],
    };
  }

  /** Accepts a decider's price for a pending bill: the bill is amended before its next decision. */
  amendBill(state: GameState, proposalId: string, actor: string, personId: string, scale: number): GameState {
    if (!state.world || teamBlockReason(state) || amendmentBlockReason(state.world, proposalId, scale)) return state;
    const world = amend(state.world, proposalId, actor, personId, scale);
    const proposal = world.proposals!.find(entry => entry.id === proposalId)!;
    return {
      ...state, world,
      events: [...state.events, { id: `amendment:${state.round.number}:${world.log.length}`, round: state.round.number, title: `Entwurf geändert: ${proposal.title}`, description: describeChanges(world, proposal.changes), type: 'neutral' }],
    };
  }

  resolveDilemma(state: GameState, instanceId: string, choiceId: string): GameState {
    const pending = state.campaign.pendingDilemma;
    if (state.campaign.result || !pending || pending.instanceId !== instanceId || !state.world) return state;
    const dilemma = dilemmaFor(pending, state.world);
    const choice = dilemma?.choices.find(option => option.id === choiceId);
    if (!dilemma || !choice || state.campaign.decisions.some(decision => decision.instanceId === instanceId)) return state;
    const applied = applyActs(state.world, state.world.meta.player, choice.acts, { id: `${dilemma.id}:${choice.id}`, title: choice.title });
    return concludeCampaign({
      ...state,
      world: applied.world,
      campaign: {
        ...state.campaign,
        pendingDilemma: null,
        decisions: [...state.campaign.decisions, { instanceId, dilemmaId: dilemma.id, choiceId, round: state.round.number, title: dilemma.title, choiceTitle: choice.title }],
      },
      events: [...state.events, { id: `decision:${instanceId}`, round: state.round.number, title: choice.title, description: `${dilemma.title} — ${choice.description}`, type: 'neutral', facts: applied.facts }],
    });
  }

  /**
   * Advances the game by one month. The world runs its mechanics; the game
   * state receives the resulting projections, shocks and actor decisions.
   */
  advanceRound(state: GameState): GameState {
    if (state.campaign.result || state.campaign.pendingDilemma) return state;
    const checked = concludeCampaign(state);
    if (checked.campaign.result) return checked;
    if (state.round.number >= CAMPAIGN_END_ROUND) return state;
    const nextMonth = state.round.month === 12 ? 1 : state.round.month + 1;
    const nextYear = state.round.month === 12 ? state.round.year + 1 : state.round.year;
    const nextRound = { number: state.round.number + 1, month: nextMonth, year: nextYear };

    let next: GameState = { ...state, round: nextRound, actionPlayed: false };
    if (state.world) {
      const world = stepWorld(state.world);
      const worldEvents: GameEvent[] = world.log
        .filter((entry): entry is Extract<typeof entry, { kind: 'shock' | 'decision' }> => entry.round === nextRound.number && (entry.kind === 'shock' || entry.kind === 'decision'))
        .map(entry => ({
          id: entry.id, round: nextRound.number, title: entry.title, description: entry.description,
          type: entry.kind === 'decision' && entry.tone === 'positive' ? 'opportunity' as const : entry.kind === 'decision' && entry.tone === 'neutral' ? 'neutral' as const : 'crisis' as const,
        }));
      next = syncProjections({ ...next, world, events: [...next.events, ...worldEvents] });
    }
    next = {
      ...next,
      pollHistory: [...next.pollHistory, { round: nextRound.number, date: `${nextYear}-${String(nextMonth).padStart(2, '0')}`, results: { ...next.polls } }],
    };
    next = concludeCampaign(next);
    return { ...next, campaign: { ...next.campaign, pendingDilemma: nextDilemma(next) } };
  }
}
