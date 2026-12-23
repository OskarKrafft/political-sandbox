import type { ActionCard, ActionOutcome, CabinetAssignment, CoalitionAgreement, CoalitionState, GameEvent, GameState } from '../types/game-state';
import { subjectName, verbFor, withArticle } from './world/party-names';
import type { TermRecord } from '../types/campaign';
import type { Party, SPDFaction } from '../types/enums';
import { LEGACY_ELECTION_ROUND, concludeCampaign, forming, governmentBudget, nextDilemma, playerGoverns, withResult } from './Campaign';
import { governmentBudgetActs } from '../game-data/budget-events';
import { evaluateGoal } from './goals';
import { formationEntry, formWithoutPlayer } from './formation';
import { applyFormation } from './world/formation';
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
import type { AssignmentTask, GmProvenance, GmReading, IssueId, PartyChoice, PartyLine, PersonChoice, PersonId, RedLineJudgement, RuleDraft } from '../types/world';
import { lineBlockReason } from './motions';
import { carryJudgements, recordIntent, recordJudgements, recordPersons, type JudgedLine } from './world/gm-records';
import { extendWorld } from './world/extensions';
import { decisionFirst } from './decision-first';
import { wedgeMenu } from './wedge';
import { MAX_TALKS } from './majority';
import { pressedCoalition } from './opposition';
import { debateTopics, motionCard } from '../game-data/opposition-cards';

/** What the Game Master adds to a bill: the player's idea and its judgements of red lines on the draft. */
export interface BillFromGameMaster {
  intent?: { id: string; text: string };
  judgements?: { lines: JudgedLine[]; ruleFirmness: Record<string, number>; provenance: GmProvenance };
}

/** Why the team cannot act now at all, or null. */
export function teamBlockReason(state: GameState): string | null {
  if (!state.world?.people) return 'In diesem älteren Spielstand nicht verfügbar.';
  if (state.campaign.result) return 'Die Kampagne ist beendet.';
  if (forming(state)) return 'Erst wird eine Regierung gebildet.';
  if (state.campaign.pendingDilemma) return decisionFirst(state);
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
    // The stability of the player's own coalition (in opposition the government's is not the player's to watch).
    coalition: state.coalition && v['coalition.stability'] !== undefined && partner && world.meta.governingParties.includes(player)
      ? { ...state.coalition, stability: Math.round(v['coalition.stability']) }
      : state.coalition,
    partyRelationships: partner && v[`trust.${partner}`] !== undefined
      ? { ...state.partyRelationships, [partner]: Math.round(v[`trust.${partner}`]) }
      : state.partyRelationships,
  };
}

/** The term the election just ended, with the player's goals measured on election day. */
function recordTerm(before: GameState, after: GameState): GameState {
  const was = before.world!;
  const world = after.world!;
  const election = world.meta.elections!.at(-1)!;
  const terms = after.campaign.terms ?? [];
  const record: TermRecord = {
    number: terms.length + 1,
    from: terms.at(-1)?.election.round ?? was.meta.startRound,
    election,
    government: [...was.meta.governingParties],
    chancellor: was.meta.chancellorParty,
    governing: playerGoverns(was),
    goals: (world.goals ?? []).map(goal => evaluateGoal(after, goal)),
  };
  return { ...after, campaign: { ...after.campaign, terms: [...terms, record] } };
}

/**
 * A government without the SPD drafts its budget when it is due (several
 * terms): the finance ministry's party decides by its own line; its act is
 * logged like any actor's, and the procedure decides the bill.
 */
function governmentBudgetStep(state: GameState): GameState {
  const world = state.world;
  if (!world) return state;
  const due = governmentBudget(world);
  if (!due) return state;
  const acts = governmentBudgetActs(world, due.params, due.author);
  const applied = applyActs(world, due.author as Party, acts, { id: `budget:${world.meta.round}:${due.author}`, title: `Haushaltsentwurf ${due.params.year}` });
  const name = world.actors[due.author]?.displayName ?? due.author;
  return {
    ...state, world: applied.world,
    events: [...state.events, {
      id: `budget:${world.meta.round}:${due.author}`, round: state.round.number, title: `Die Regierung legt den Haushalt ${due.params.year} vor`,
      description: `Das Finanzministerium führt ${name}. ${applied.facts.join(' ')}`.trim(), type: 'neutral', facts: applied.facts,
    }],
  };
}

/** The game state around a world whose government was just formed: who governs, the player's role, the agreement and cabinet. */
function afterFormation(state: GameState, world: NonNullable<GameState['world']>, agreement: CoalitionAgreement | null, cabinet: CabinetAssignment[]): GameState {
  const player = world.meta.player;
  const governs = world.meta.governingParties.includes(player);
  const coalition: CoalitionState = {
    isActive: true, partners: [...world.meta.governingParties], leadingParty: world.meta.chancellorParty,
    playerRole: !governs ? 'opposition' : world.meta.chancellorParty === player ? 'chancellor' : 'vice-chancellor',
    ministryAllocation: { ...world.meta.ministries }, stability: Math.round(world.variables['coalition.stability'] ?? 50),
  };
  const news = world.log.at(-1);
  const next = syncProjections({
    ...state, world, coalition, agreement: governs ? agreement : null, cabinet: governs ? cabinet : [],
    events: news && news.kind === 'decision' ? [...state.events, { id: news.id, round: state.round.number, title: news.title, description: news.description, type: governs ? 'opportunity' : 'neutral' }] : state.events,
  });
  return { ...next, campaign: { ...next.campaign, pendingDilemma: nextDilemma(next) } };
}

export class GameLoop {
  /**
   * Plays one card: its acts become facts in the world (parameter changes,
   * messages, interactions). Consequences appear when the month is over.
   */
  resolveAction(state: GameState, action: ActionCard, moduleOutcome?: ActionOutcome): GameState {
    // From the hand (older saves) or straight from the action menu.
    const heldAction = state.hand.find(card => card.id === action.id) ?? findCard(action.id, state.world);
    if (state.actionPlayed || !heldAction || getCardBlockReason(state, heldAction) || !state.world) return state;
    const outcome = heldAction.execution.kind === 'immediate' ? heldAction.execution.outcome : moduleOutcome;
    if (!outcome) return state;
    return this.playCard(state, heldAction, outcome, moduleOutcome);
  }

  /**
   * The wedge card with the motion the player built (the wedge builder,
   * December 14, 2026): any rule and value the builder offers today
   * (`wedgeMenu`), tabled as the card's own motion, then the talks with the
   * junior partner's group held on it as ordinary assignments. It is the
   * month's card like any other (cooldown, one card a month).
   */
  tableWedge(state: GameState, motion: { institution: string; parameter: string; value: number }, talkPersons: string[] = []): GameState {
    const world = state.world;
    const base = findCard('opposition-wedge', world);
    if (!world || state.actionPlayed || !base || getCardBlockReason(state, base)) return state;
    const rule = wedgeMenu(world).find(entry => entry.institution === motion.institution && entry.parameter === motion.parameter);
    if (!rule || !rule.values.some(value => Math.abs(value - motion.value) < 1e-9)) return state;
    const card = motionCard(world, motion);
    if (!card || card.execution.kind !== 'immediate') return state;
    const before = world.proposals?.length ?? 0;
    let next = this.playCard(state, card, card.execution.outcome);
    const bill = (next.world?.proposals?.length ?? 0) > before ? next.world!.proposals!.at(-1)! : null;
    const junior = pressedCoalition(world)?.junior;
    for (const person of bill && junior ? talkPersons.slice(0, MAX_TALKS) : []) {
      next = this.assignTask(next, person, { kind: 'talk', proposal: bill!.id, actor: junior! });
    }
    return next;
  }

  /**
   * The Aktuelle Stunde on the topic the player picked among today's
   * (`debateTopics`, December 23, 2026): the month's card like any other (its
   * cooldown, one card a month), with the debate's acts on that issue.
   */
  holdDebate(state: GameState, issue: string): GameState {
    const world = state.world;
    const base = findCard('opposition-debate', world);
    if (!world || state.actionPlayed || !base || getCardBlockReason(state, base)) return state;
    const card = debateTopics(world).find(topic => topic.issue === issue)?.card;
    if (!card || card.execution.kind !== 'immediate') return state;
    return this.playCard(state, card, card.execution.outcome);
  }

  private playCard(state: GameState, heldAction: ActionCard, outcome: ActionOutcome, moduleOutcome?: ActionOutcome): GameState {
    if (!state.world) return state;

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
        description: preview.procedure ? asSentence(formatPreview(preview.procedure)) : `Ein eigener Gesetzentwurf ${withArticle(world.actors[world.meta.player]?.displayName ?? world.meta.player, 'genitive')}.`,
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

  /** Carries the Game Master's readings of red lines from earlier bills onto a new one (logged, no model call). */
  carryJudgements(state: GameState, proposalId: string, readings: RedLineJudgement[], from: string[]): GameState {
    if (!state.world || state.campaign.result) return state;
    const world = carryJudgements(state.world, proposalId, readings, from);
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
   * The player's party's line on an opposition motion in the Bundestag (M3, third slice;
   * owner: "Sie, als Entscheidung"): a logged act, it does not end the month;
   * it can be changed until the vote.
   */
  setLine(state: GameState, proposalId: string, vote: PartyLine): GameState {
    if (!state.world || state.campaign.result || state.campaign.pendingDilemma || lineBlockReason(state.world, proposalId, vote)) return state;
    const proposal = state.world.proposals!.find(entry => entry.id === proposalId)!;
    const { world } = applyActs(state.world, state.world.meta.player as Party, [{ kind: 'line', proposal: proposalId, vote }], { id: `line:${proposalId}`, title: `Abstimmung: ${proposal.title}` });
    const own = state.world.actors[state.world.meta.player]?.displayName ?? state.world.meta.player;
    const subject = subjectName(own);
    const verb = (singular: string, plural: string) => verbFor(own, singular, plural);
    const titles: Record<PartyLine, string> = playerGoverns(state.world)
      ? { no: `${subject} ${verb('lehnt', 'lehnen')} mit der Koalition ab`, yes: `${subject} ${verb('stimmt', 'stimmen')} mit der Opposition`, free: `${subject} ${verb('gibt', 'geben')} die Abstimmung frei` }
      : { no: `${subject} ${verb('lehnt', 'lehnen')} ab`, yes: `${subject} ${verb('stimmt', 'stimmen')} zu`, free: `${subject} ${verb('gibt', 'geben')} die Abstimmung frei` };
    return {
      ...state, world,
      events: [...state.events, {
        id: `line:${proposalId}:${state.round.number}:${world.log.length}`, round: state.round.number,
        title: `${titles[vote]}: ${proposal.title}`, description: state.world.procedures?.[proposal.procedure]?.stages[proposal.stage]?.kind === 'bundesrat'
          ? `Entscheidung der Parteiführung: Sie bindet ${withArticle(own, 'accusative')} in den Landesregierungen; der Bundesrat stimmt ab, wenn der Entwurf an der Reihe ist.`
          : 'Entscheidung der Parteiführung; der Bundestag stimmt ab, wenn der Antrag an der Reihe ist.', type: 'neutral',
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

  /**
   * After an election the SPD stays out of the government (several terms;
   * vision 4.2: opposition is a full role): the others form what they can
   * without it, and the SPD's ministers leave office.
   */
  formOpposition(state: GameState): GameState {
    const world = state.world;
    if (!world?.meta.formationPending || state.campaign.result) return state;
    return afterFormation(state, formWithoutPlayer(world), null, []);
  }

  /**
   * After an election the SPD governs: the coalition its talks agreed, the
   * agreement's priorities and how it starts the coalition, and the team the
   * player chose (ministers and party offices; the rest by the best fit).
   */
  formGovernmentAfterElection(state: GameState, coalition: CoalitionState, agreement: CoalitionAgreement, cabinet: CabinetAssignment[], partyOffices: Record<string, string> = {}): GameState {
    const world = state.world;
    if (!world?.meta.formationPending || state.campaign.result || !coalition.partners.includes(world.meta.player)) return state;
    const team = { ...Object.fromEntries(cabinet.map(member => [`minister:${member.ministry}`, member.politicianId])), ...partyOffices };
    const entry = formationEntry(world, { partners: coalition.partners, leadingParty: coalition.leadingParty, ministryAllocation: coalition.ministryAllocation }, { policyPriorities: agreement.policyPriorities },
      { partnerSatisfaction: agreement.assessment?.partnerSatisfaction, stability: agreement.stabilityAtSigning }, team);
    return afterFormation(state, applyFormation(world, entry), agreement, cabinet);
  }

  /** The player ends the game at an election: the final balance of the term just ended. */
  endGame(state: GameState): GameState {
    if (state.campaign.result || !forming(state)) return state;
    return withResult(state, 'election');
  }

  /**
   * The player steps down in the middle of a term and draws the era's balance
   * (December 14, 2026). Not while a new government is being formed: there
   * the player ends at the election (`endGame`).
   */
  resign(state: GameState): GameState {
    if (state.campaign.result || !state.world || forming(state)) return state;
    return withResult(state, 'resignation');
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
    // After an election the month waits for a new government (several terms).
    if (state.campaign.result || state.campaign.pendingDilemma || forming(state)) return state;
    const checked = concludeCampaign(state);
    if (checked.campaign.result) return checked;
    // Worlds from before several terms end with their election.
    if (!state.world?.meta.electionRound && state.round.number >= LEGACY_ELECTION_ROUND) return state;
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
      // An election was held: the term behind the player goes into the record; the month waits for a new government.
      if (world.meta.formationPending && !state.world.meta.formationPending) next = recordTerm(state, next);
      next = governmentBudgetStep(next);
    }
    next = {
      ...next,
      pollHistory: [...next.pollHistory, { round: nextRound.number, date: `${nextYear}-${String(nextMonth).padStart(2, '0')}`, results: { ...next.polls } }],
    };
    next = concludeCampaign(next);
    return { ...next, campaign: { ...next.campaign, pendingDilemma: nextDilemma(next) } };
  }
}
