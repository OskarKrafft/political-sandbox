/**
 * The idea mode (vision Section 10; owner, October 14: "Idea mode first",
 * "Autopilot, stops at forks", "Wry, but believable"): the player brings one
 * idea and plays it through the full world. Everything outside the idea runs
 * on its own; the game stops where the idea needs a decision (a fork): which
 * route to take, what to do before a decision that would fail, what to do
 * after a defeat, how the SPD votes on a motion about the same rule. Each fork
 * offers the moves the engine can compute (routes, the grand bargain, a talk,
 * an amendment, a line) and the player can answer in their own words through
 * the Game Master (the UI). A parallel world without the idea shows what the
 * idea changed. Pure functions over game states; the UI orchestrates the
 * months and the model calls.
 */

import { numbers, plainNumbers, withoutNumbers } from '@/lib/text/model-numbers';
import type { GameState } from '../types/game-state';
import type { ActorVote, AssignmentTask, GmReading, PartyLine, Proposal, RedLineJudgement, StageRecord, World, WorldChange } from '../types/world';
import { GameLoop, type BillFromGameMaster } from './GameLoop';
import { dilemmaFor } from '../game-data/campaign-events';
import { billBlockReason, billTitle, draftChanges, monthLabel, type BillDraft } from './bills';
import { findCard, getCardBlockReason } from './action-availability';
import { draftCrossings, resolveReading } from './game-master';
import { judgementKey, toJudgements } from './world/gm-records';
import { assignmentBlockReason } from './world/people';
import { teamBlockReason } from './GameLoop';
import { findBargains, describeBargain, type Bargain } from './bargains';
import { atStage, changeImpact, draftProposal, formatPreview, isCourtCase, judgeProposal, previewActs, previewProcedure, reviewViolations, scaleChanges, type ProcedurePreview } from './world/legislation';
import { describeChanges, talkPreview, talkPrice } from './world/people';
import { motionView, pendingMotions } from './motions';
import { suggestedTalk } from './team';
import { PARTY_COLORS, partyDisplayName } from '../types/enums';
import { describeBillWords } from './world/parties';
import { subjectName, verbFor, withArticle } from './world/party-names';
import { formatDistribution } from './world/distribution';
import { lawEffectLines, projectedEffects, weightiestLines, type LawEffectLine } from './law-effects';
import { narrationFact, type GmNarrateRequest, type NarrationOutlet } from '../modules/game-master';
import { landsView, type LandView } from './laender-view';
import { headlineTones } from './press-tone';
import { reasonWords, blockSentence } from './reason-words';

export { reasonWords } from './reason-words';

const loop = new GameLoop();

/** How many months the autopilot plays at most. */
export const IDEA_MONTHS = 12;

/** Situations outside the idea are settled the way a cautious party leadership would: agreements, unity, compromise. */
const AUTOPILOT_PREFERENCE = ['agreement', 'build', 'unity', 'record', 'competence', 'mediate', 'deliver', 'soften', 'agree'];

export interface IdeaRoute {
  id: string;
  /** "Wie gedacht", "Der halbe Schritt", "Tauschgeschäft" */
  kicker: string;
  title: string;
  draft: BillDraft;
  /** The changes in words. */
  change: string;
  /** What the route means in one line: the idea as it goes in and, for a bargain, who gets what in return. */
  headline: string;
  /** Every change of the bill, one per line (a detail behind the headline). */
  details?: string[];
  preview: ProcedurePreview;
  /** "trägt heute" or where it fails. */
  verdict: string;
  passes: boolean;
  /** The prices of a bargain, grouped by whom they buy. */
  prices?: { who: string; items: string[] }[];
  /** What it costs the SPD (a bargain) or who pays (the idea itself, when the effects do not say it). */
  why: string;
  /** What the bill would do once it works, the three weightiest lines (the budget, a household group, a problem). */
  effects?: LawEffectLine[];
}

/** A route's prices and cost as lines under its option. */
const routeDetails = (route: IdeaRoute): string[] =>
  [...(route.prices ?? []).map(group => `Der Preis ${group.who}: ${group.items.join('; ')}`), route.why].filter(Boolean);

/** "A, B und 2 weitere": a list in a headline, cut after two. */
function shortList(items: string[]): string {
  if (items.length <= 2) return items.join(' und ');
  return `${items.slice(0, 2).join(', ')} und ${items.length - 2} ${items.length - 2 === 1 ? 'weitere' : 'weitere'}`;
}

/**
 * The routes for an idea: as drafted, met halfway, and the best bargains the
 * engine finds. Each says in one line what it means for the idea and, for a
 * bargain, who gets what in return; the full list of changes is a detail
 * (owner's live run, October 15: "nicht ganz verständlich und user centric" —
 * headlines were change lists, two bargains read the same).
 */
export function ideaRoutes(world: World, changes: WorldChange[], readings: RedLineJudgement[] = []): IdeaRoute[] {
  const routes: IdeaRoute[] = [];
  const judgements = readings.length ? readings : undefined;
  const add = (id: string, kicker: string, routeChanges: WorldChange[], extra: Partial<IdeaRoute> = {}) => {
    const title = extra.title ?? billTitle(world, routeChanges);
    const preview = previewActs(world, world.meta.player, [{ kind: 'propose', changes: routeChanges, title }], judgements)[0];
    if (!preview) return;
    const draft: BillDraft = { changes: routeChanges.flatMap(change => (change.kind === 'set_parameter' ? [{ institution: change.institution, parameter: change.parameter, value: change.value }] : [])) };
    const change = describeChanges(world, routeChanges);
    const headline = extra.headline ?? change;
    if (routes.some(route => route.headline === headline)) return;
    // What it does once it works, before it is chosen (persona quick check, December 23, 2026: the first bargain cost
    // the Bund about 93 bn € a year and said so nowhere); the household line says who pays, the old line only without it.
    const projected = projectedEffects(world, routeChanges);
    const effects = projected ? weightiestLines(lawEffectLines(projected)) : [];
    routes.push({
      id, kicker, title, draft, change, headline, preview, passes: preview.passes,
      details: routeChanges.map(entry => describeChanges(world, [entry])),
      verdict: preview.passes ? `Trägt nach heutigem Stand · rund ${preview.months} Monate` : `Scheitert nach heutigem Stand ${preview.failsAtPhrase}`,
      why: effects.some(line => line.kind === 'households') ? '' : formatDistribution(preview.distribution) || '',
      ...(effects.length ? { effects } : {}), ...extra,
    });
  };
  add('drafted', 'Wie gedacht', changes);
  const half = scaleChanges(world, changes, 0.5);
  if (half.some((change, index) => JSON.stringify(change) !== JSON.stringify(changes[index]))) add('halfway', 'Der halbe Schritt', half);
  const search = findBargains(world, changes, { limit: 3, judgements });
  let bargains = 0;
  for (const bargain of [...search.bargains, ...(search.bargains.length ? [] : search.partial.slice(0, 1))]) {
    if (bargains >= 2) break;
    const text = describeBargain(world, bargain);
    const changesOf = draftChanges(world, bargain.draft);
    const priced = new Set(bargain.asks.map(ask => `${ask.change.institution}.${ask.change.parameter}`));
    const ideaPart = changesOf.filter(change => !priced.has(`${change.institution}.${change.parameter}`));
    // A price with nothing of the idea left that players could see is no route for it.
    if (!ideaPart.length) continue;
    // Who gets what, by the rules' names (the numbers are a detail): the headline names the price, so that two bargains read differently.
    const takers = [...new Set(bargain.asks.map(ask => ask.party))];
    // In words a newcomer reads (persona run Dec 15: "Preis der CDU/CSU: …" read as technical): whom you meet halfway, and where.
    const price = takers.map(party => `${withArticle(world.actors[party]?.displayName ?? party, 'dative')} bei ${shortList([...new Set(bargain.asks.filter(ask => ask.party === party).map(ask => world.institutions[ask.change.institution]?.label ?? ask.label))])}`);
    const headline = `${bargain.scale < 1 ? 'Deine Idee zur Hälfte' : 'Deine Idee ganz'}${price.length ? `, dafür kommst du ${price.join(' und ')} entgegen` : ', ohne Preis'}`;
    const before = routes.length;
    // A package is titled after the idea, as German omnibus laws are ("… und weiterer Gesetze").
    add(`bargain:${bargains}`, bargain.secure ? 'Tauschgeschäft' : 'Tauschgeschäft, unsicher', changesOf, {
      title: `${billTitle(world, ideaPart)} und weiterer Regeln`, headline, prices: text.groups, why: `${text.price}. ${text.conference}.`,
    });
    if (routes.length > before) bargains++;
  }
  return routes;
}

export type IdeaFeedItem =
  | { kind: 'month'; round: number; label: string }
  | { kind: 'step'; round: number; text: string; tone: 'positive' | 'negative' | 'neutral' }
  | { kind: 'vote'; round: number; body: string; passed: boolean; result: string; cards: { label: string; vote: ActorVote['vote']; weight: number; color: string }[]; reasons: string[]; lands?: LandView[] }
  | { kind: 'person'; round: number; id?: string; partyId?: string; real?: boolean; name: string; party: string; color: string; text: string; note?: string }
  | { kind: 'group'; round: number; name: string; text: string }
  /** The chief of staff's line; `by` names the model when the Game Master wrote it (else the game's own line). */
  | { kind: 'aside'; round: number; text: string; by?: string }
  /** A paper's headline, written by the Game Master (fiction, text only). */
  | { kind: 'press'; round: number; outlet: NarrationOutlet; text: string; by: string };

export interface IdeaOption {
  id: string;
  label: string;
  /** What the world computes for it, before choosing. */
  preview: string;
  /** Further lines: a bargain's prices by whom they buy, what it costs the SPD. */
  details?: string[];
  /** A bill's effects once it works, in the words of the debrief (absent on options saved before December 23, 2026). */
  effects?: LawEffectLine[];
  action:
    | { kind: 'introduce'; draft: BillDraft; title?: string }
    | { kind: 'talk'; proposal: string; actor: string; person: string }
    | { kind: 'amend'; proposal: string; actor: string; person: string; scale: number }
    | { kind: 'proceed' }
    | { kind: 'line'; proposal: string; vote: PartyLine }
    | { kind: 'card'; card: string }
    | { kind: 'assign'; person: string; task: AssignmentTask }
    /** Back to the majority builder in the world as it stands, after a defeat. */
    | { kind: 'rebuild' }
    | { kind: 'stop' };
  /** Why it cannot be taken now. */
  block?: string;
}

export interface IdeaFork {
  id: string;
  kind: 'route' | 'before' | 'failed' | 'motion';
  round: number;
  title: string;
  body: string;
  options: IdeaOption[];
  /**
   * The routes behind a route or defeat fork (computed once: the grand bargain search takes a moment). A route fork offers
   * each; a defeat fork keeps all of them, the idea as drafted included, for the builder its "Selbst ein Paket schnüren" opens.
   */
  routes?: IdeaRoute[];
  /** The Game Master's reading of the player's own words at this fork. */
  words?: { summary: string; gaps: string[] };
}

export interface IdeaPoint { round: number; spd: number; spdBase: number; partner: number; partnerBase: number; stability: number; stabilityBase: number }

export interface IdeaRun {
  version: 1;
  /** The player's words and the idea as the world reads it. */
  text: string;
  changes: WorldChange[];
  /** The logged reading of the player's words (the bills carry it), if the Game Master read them. */
  intent?: { id: string; text: string };
  state: GameState;
  /** The same world without the idea (autopilot only, rules), stepped in lockstep. */
  baseline: GameState;
  startRound: number;
  /** The idea's bills, oldest first. */
  proposals: string[];
  feed: IdeaFeedItem[];
  fork: IdeaFork | null;
  /** Forks already answered (so the autopilot does not ask twice in a month). */
  answered: string[];
  outcome: 'running' | 'enacted' | 'stopped' | 'timeout';
  history: IdeaPoint[];
  /** What the player decided, for the debrief. */
  decisions: { round: number; fork: string; label: string }[];
  /**
   * Karlsruhe after the vote (December 14, 2026): a law that breaks a review
   * rule is watched on until the court has ruled — the case once it is filed
   * and whether the court voided the law. Absent when the law was clean.
   */
  court?: { since: number; case?: string; voided?: boolean; basis?: string };
  /**
   * The Game Master's reading of red lines, asked before a package went in
   * (December 22, 2026): held until the next bill takes it (logged then, with
   * its provenance). Absent when none was asked or the bill took it.
   */
  judgedAhead?: NonNullable<BillFromGameMaster['judgements']>;
}

const partnerOf = (state: GameState) => state.world?.meta.partner ?? 'CDU';

function point(run: Pick<IdeaRun, 'state' | 'baseline'>): IdeaPoint {
  const partner = partnerOf(run.state);
  const v = (state: GameState, id: string) => state.world?.variables[id] ?? 0;
  return {
    round: run.state.round.number,
    spd: v(run.state, 'poll.SPD'), spdBase: v(run.baseline, 'poll.SPD'),
    partner: v(run.state, `satisfaction.${partner}`), partnerBase: v(run.baseline, `satisfaction.${partner}`),
    stability: run.state.coalition?.stability ?? 0, stabilityBase: run.baseline.coalition?.stability ?? 0,
  };
}

/** Starts a run in a governing state: the first fork is the choice of route. */
export function startIdea(state: GameState, text: string, changes: WorldChange[], intent?: { id: string; text: string }): IdeaRun {
  const run: IdeaRun = {
    version: 1, text, changes, ...(intent ? { intent } : {}), state, baseline: structuredClone(state), startRound: state.round.number, proposals: [], feed: [], fork: null, answered: [],
    outcome: 'running', history: [], decisions: [],
  };
  run.history.push(point(run));
  run.feed.push({ kind: 'month', round: state.round.number, label: monthLabel(state.world!, state.world!.meta.round) });
  run.fork = routeFork(run);
  return run;
}

function routeFork(run: IdeaRun, routes: IdeaRoute[] = ideaRoutes(run.state.world!, run.changes)): IdeaFork {
  return {
    id: `route:${run.state.round.number}`, kind: 'route', round: run.state.round.number,
    title: 'Welchen Weg nimmst du?',
    body: 'Jeder Weg ist ein Gesetzentwurf, den die Welt vorher durchrechnet. Beim Tauschgeschäft bekommen andere etwas, das sie wollen.',
    routes,
    options: routes.map(route => ({
      id: route.id, label: `${route.kicker}: ${route.headline}`, preview: route.verdict, details: routeDetails(route),
      ...(route.effects ? { effects: route.effects } : {}),
      action: { kind: 'introduce' as const, draft: route.draft, title: route.title },
    })),
  };
}

const latest = (run: IdeaRun): Proposal | undefined => {
  const id = run.proposals.at(-1);
  return id ? run.state.world?.proposals?.find(proposal => proposal.id === id) : undefined;
};

/** The idea's rules: a motion on the same rule is part of the idea's story. */
const touches = (changes: WorldChange[], proposal: Proposal) =>
  proposal.changes.some(change => changes.some(own => own.institution === change.institution && own.parameter === change.parameter));

export interface PathStation { label: string; state: 'passed' | 'failed' | 'current' | 'open' }

/** Where the idea's bill stands on its way: its stations and one line on what comes next. */
export interface BillPath { stations: PathStation[]; line: string; tone: 'neutral' | 'positive' | 'negative' }

/**
 * The idea's bill on its way, for the story's head (December 23, 2026): the
 * goal is the end of the line, the stations show how far it is, the line says
 * what comes next and when. Persona quick check on PR 105 (Murat, 6/10): on a
 * phone the path stood above the story, out of sight, and after a few minutes
 * he still did not see what counts and how far he was from it.
 */
export function billPath(run: IdeaRun): BillPath | null {
  const world = run.state.world;
  const bill = latest(run);
  const procedure = bill && world?.procedures?.[bill.procedure];
  if (!world || !bill || !procedure) return null;
  const stations = procedure.stages.flatMap((stage, index): PathStation[] => {
    const record = bill.record.find(entry => entry.stage === index);
    const state = record ? (record.passed ? 'passed' : 'failed') : bill.status !== 'pending' ? null : index === bill.stage ? 'current' : index > bill.stage ? 'open' : null;
    return state ? [{ label: stage.label, state }] : [];
  });
  if (bill.status === 'failed') {
    const failed = bill.record.find(entry => !entry.passed);
    return { stations, line: `Gescheitert ${atStage(failed ? procedure.stages[failed.stage] : undefined)}`.trim(), tone: 'negative' };
  }
  if (bill.status === 'enacted') {
    const court = run.court;
    if (court?.voided) return { stations, line: 'Beschlossen, dann von Karlsruhe gekippt', tone: 'negative' };
    if (court?.case && court.voided === undefined) return { stations, line: 'Beschlossen – Karlsruhe prüft das Gesetz', tone: 'neutral' };
    return { stations, line: 'Beschlossen: Deine Idee ist Gesetz', tone: 'positive' };
  }
  const stage = procedure.stages[bill.stage];
  const at = stations.findIndex(station => station.state === 'current');
  const decides = bill.stageStartedRound + (stage?.months ?? 0);
  // One line on a phone: the year only when it is not this one ("im April", "im Januar 2026").
  const [month, year] = monthLabel(world, decides).split(' ');
  const when = decides <= world.meta.round ? ', als Nächstes' : ` im ${month}${year === monthLabel(world, world.meta.round).split(' ')[1] ? '' : ` ${year}`}`;
  return { stations, line: `Station ${at + 1} von ${stations.length}: ${stage?.label ?? ''}${when}`, tone: 'neutral' };
}

/**
 * The story's line for a bill going in (December 23, 2026): the idea's own
 * rules in full, the concessions of a package by name, their details on tap
 * (Murat, PR 105: one line listed six rules with every number).
 */
export function introductionLine(world: World, ideaChanges: WorldChange[], bill: Proposal): string {
  const isIdea = (change: WorldChange) => ideaChanges.some(own => own.institution === change.institution && own.parameter === change.parameter);
  const own = bill.changes.filter(isIdea);
  const extra = bill.changes.filter(change => !isIdea(change));
  if (!own.length || !extra.length) return `Die SPD bringt „${bill.title}“ ein: ${describeChanges(world, bill.changes)}.`;
  const names = [...new Set(extra.map(change => world.institutions[change.institution]?.label ?? change.institution))];
  // The title often names them already („… Vermögensteuer, Asyl- und Grenzpolitik und …“); then the count says enough.
  const listed = names.every(name => bill.title.includes(name)) ? '' : `: ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} und ${names.at(-1)}`}`;
  const count = extra.length === 1 ? 'ein Zugeständnis' : `${extra.length} Zugeständnisse`;
  return `Die SPD bringt „${bill.title}“ ein: ${describeChanges(world, own)}; dazu ${count}${listed} ${numbers(plainNumbers(describeChanges(world, extra)))}.`;
}

/**
 * Whether the idea needs the player before the month ends: a motion on the
 * same rule waiting for the SPD's line, or the idea's bill facing a decision
 * this month that it would lose today.
 */
export function nextFork(run: IdeaRun): IdeaFork | null {
  const world = run.state.world;
  if (!world || run.outcome !== 'running') return null;
  const round = run.state.round.number;
  for (const motion of pendingMotions(world).filter(proposal => touches(run.changes, proposal))) {
    const id = `motion:${motion.id}`;
    if (run.answered.includes(id)) continue;
    const view = motionView(world, motion);
    return {
      id, kind: 'motion', round,
      title: `Die ${view.author} stellt deine Idee zur Abstimmung`,
      body: `${motion.title}: ${view.changes}. Abstimmung ${view.decides}. Ohne deine Entscheidung lehnt die SPD mit der Koalition ab.`,
      options: view.options.map(option => ({ id: option.vote, label: option.label, preview: `Heute: ${option.outcome}. ${option.consequence}`, action: { kind: 'line' as const, proposal: motion.id, vote: option.vote } })),
    };
  }
  const bill = latest(run);
  if (!bill || bill.status !== 'pending') return null;
  const procedure = world.procedures?.[bill.procedure];
  const stage = procedure?.stages[bill.stage];
  if (!procedure || !stage || world.meta.round + 1 - bill.stageStartedRound < stage.months) return null;
  const record = previewProcedure(world, bill)[0];
  if (!record || record.passed) return null;
  const id = `before:${bill.id}:${bill.stage}:${round}`;
  if (run.answered.includes(id)) return null;
  const options: IdeaOption[] = [];
  const talk = suggestedTalk(world);
  if (talk && talk.proposal.id === bill.id) {
    const preview = talkPreview(world, bill, talk.actor, talk.person);
    // A talk that changes nothing at this decision is no option (persona run, December 22, 2026: "Auch nach dem Gespräch ist
    // kein Kompromiss in Sicht" stood on the card as the first choice).
    const after = preview.after?.vote;
    if (after === 'yes' || preview.price !== null || (after && after !== preview.before?.vote)) {
      options.push({
        id: 'talk', label: `${talk.person.name} spricht mit ${withArticle(talk.actorName, 'dative')}`,
        // A talk only adds weight: from a no, what moves without a price is an abstention.
        preview: after === 'yes' ? `Danach: ${subjectName(talk.actorName)} ${verbFor(talk.actorName, 'stimmt', 'stimmen')} zu.`
          : preview.price !== null ? `Danach ${verbFor(talk.actorName, 'ginge', 'gingen')} ${withArticle(talk.actorName, 'nominative')} mit, wenn du auf ${Math.round(preview.price * 100)} % abschwächst.`
          : `Danach ${verbFor(talk.actorName, 'enthält', 'enthalten')} sich ${withArticle(talk.actorName, 'nominative')}.`,
        action: { kind: 'talk', proposal: bill.id, actor: talk.actor, person: talk.person.id },
      });
    }
  }
  // After a talk this month the decider has named a price: the bill can meet it.
  const held = bill.talks?.filter(entry => entry.round === world.meta.round).at(-1);
  const price = held ? talkPrice(world, bill, held.actor) : null;
  if (held && price !== null && price < 1) {
    options.push({
      id: 'amend', label: `Auf ${Math.round(price * 100)} % abschwächen`,
      preview: `${world.actors[held.actor]?.displayName ?? held.actor} nennt diesen Preis: ${describeChanges(world, scaleChanges(world, bill.changes, price))}.`,
      action: { kind: 'amend', proposal: bill.id, actor: held.actor, person: held.person, scale: price },
    });
  }
  // With nothing to weigh against the vote there is nothing to decide: the stage decides this month and the defeat's card
  // follows with the ways on (persona run, December 22, 2026: the player let it vote "out of duty", knowing it would fail).
  if (!options.length) return null;
  // Plain words, not the engine's reason list (persona run Dec 15: "say at once why").
  const why = stageBlock(world, record);
  // The card's text already says why it would fail; the option says what follows, as the talk's does ("Danach: …"). Murat's
  // quick check on PR 105: the reason stood twice on one card.
  options.push({ id: 'proceed', label: 'Abstimmen lassen', preview: `Danach: abgelehnt ${atStage(stage)}, dann ein neuer Anlauf.`, action: { kind: 'proceed' } });
  return {
    id, kind: 'before', round,
    title: `${stage.label}: dein Entwurf würde heute scheitern`,
    body: `„${bill.title}“ wird diesen Monat ${atStage(stage)} entschieden. ${why} Ein Paket mit anderen Regeln kannst du erst einbringen, wenn dieser Entwurf entschieden ist.`,
    options,
  };
}

/** Who says no at a stage today and why, in one plain sentence (the engine's note when no vote explains it). */
function stageBlock(world: World, record: StageRecord): string {
  const [actor, vote] = Object.entries(record.votes?.byActor ?? {}).filter(([, entry]) => entry.vote !== 'yes').sort((a, b) => b[1].weight - a[1].weight)[0] ?? [];
  if (!actor || !vote?.reason) return record.note ?? '';
  return blockSentence(world.actors[actor]?.displayName ?? actor, vote.reason);
}

/**
 * Why a bill failed, in one sentence a newcomer reads at once (persona run 3,
 * Dec 4: "state the reason for failure in one sentence"): where it stopped, who
 * said no and the one thing that made them. The full votes stay in the record.
 */
export function failureSentence(world: World, bill: Proposal): string {
  const failed = bill.record.find(record => !record.passed);
  if (!failed) return '';
  const stage = world.procedures?.[bill.procedure]?.stages[failed.stage];
  const blockers = Object.entries(failed.votes?.byActor ?? {}).filter(([, vote]) => vote.vote !== 'yes').sort((a, b) => b[1].weight - a[1].weight);
  const [actor, vote] = blockers[0] ?? [];
  if (!actor || !vote) return `Gescheitert ${atStage(stage)}: Es fehlte die Mehrheit.`;
  const name = world.actors[actor]?.displayName ?? actor;
  const others = blockers.length > 1 ? ` (und ${blockers.length - 1} ${blockers.length - 1 === 1 ? 'weitere' : 'weitere'})` : '';
  const reason = withoutNumbers(vote.reason ?? '');
  const line = reason.match(/^Rote Linie: (.+?)(?: ·.*)?$/)?.[1];
  if (line) return `Gescheitert ${atStage(stage)}: ${name}${others} sagt Nein, denn „${line.replace(/\s*\(.*\)$/, '')}“ ist für sie eine rote Linie.`;
  const why = reasonWords(reason);
  return `Gescheitert ${atStage(stage)}: ${name}${others} sagt Nein${why ? ` – ${why}` : ''}.`;
}

/**
 * After a defeat: a ready route that carries today, the player's own package in
 * the majority builder, a route that would fail today too, or stop and look at
 * what happened (persona run, December 22, 2026: after two defeats the ready
 * routes "felt like the same step"; the builder shows what each lever does).
 */
function failedFork(run: IdeaRun, bill: Proposal): IdeaFork {
  const world = run.state.world!;
  const stage = world.procedures?.[bill.procedure]?.stages[bill.record.at(-1)?.stage ?? bill.stage];
  // All routes are kept on the fork for the builder (its presets, who pays); the idea as drafted is no option again.
  // They weigh the red lines as the Game Master read them on the bills so far, as the next bill's decision will.
  const all = ideaRoutes(world, run.changes, knownReadings(run));
  const routes = all.filter(route => route.id !== 'drafted' || run.proposals.length === 0);
  const option = (route: IdeaRoute): IdeaOption => ({
    id: route.id, label: `Neu ansetzen: ${route.kicker}`, preview: `${route.headline}. ${route.verdict}`, details: routeDetails(route),
    ...(route.effects ? { effects: route.effects } : {}),
    action: { kind: 'introduce' as const, draft: route.draft, title: route.title },
  });
  // Only routes that carry today stand on the card. One that would fail today too was a trap (persona quick check,
  // December 23, 2026: two players took „Der halbe Schritt“ and an unsure bargain over the Union's red line and lost
  // again); it stays a preset in the builder, where its gates show and the office names what carries it.
  const options: IdeaOption[] = [
    ...routes.filter(route => route.passes).map(option),
    { id: 'rebuild', label: 'Selbst ein Paket schnüren', preview: 'Wie viel deiner Idee, welche Zugeständnisse an wen: Jede Station rechnet sofort neu, nach heutigem Stand.', action: { kind: 'rebuild' } },
    { id: 'stop', label: 'Aufhören und auswerten', preview: 'Die Auswertung zeigt, woran es lag und was es gebraucht hätte.', action: { kind: 'stop' } },
  ];
  return {
    id: `failed:${bill.id}`, kind: 'failed', round: run.state.round.number,
    title: `Gescheitert ${atStage(stage)}`,
    body: `${failureSentence(world, bill) || (bill.record.at(-1)?.note ?? '')} Ein neuer Entwurf zur selben Regel ist jetzt möglich.`,
    routes: all,
    options,
  };
}

/** Why an option cannot be taken now (the same rules as everywhere in the game). */
export function optionBlock(run: IdeaRun, option: IdeaOption): string | null {
  const state = run.state;
  const action = option.action;
  if (action.kind === 'introduce') return billBlockReason(state, action.draft);
  if (action.kind === 'card') {
    const card = findCard(action.card, state.world);
    return !card ? 'Diese Aktion gibt es nicht.' : state.actionPlayed ? 'Die Aktion dieses Monats ist schon gespielt.' : getCardBlockReason(state, card);
  }
  if (action.kind === 'assign' || action.kind === 'talk' || action.kind === 'amend') {
    const team = teamBlockReason(state);
    if (team) return team;
    if (action.kind === 'assign') return assignmentBlockReason(state.world!, action.person, action.task);
  }
  return null;
}

/**
 * The Game Master's moves for the player's own words at a fork (owner: "always
 * able to react"): bills, actions and assignments, each checked by the rules
 * a hand-made move faces. Reshuffles are left to the full game.
 */
export function wordsOptions(run: IdeaRun, reading: GmReading): IdeaOption[] {
  return resolveReading(run.state, reading).flatMap((resolved, index): IdeaOption[] => {
    const move = resolved.move;
    const base = { id: `gm:${index}`, label: `${resolved.kindLabel}: ${resolved.title}`, preview: move.rationale };
    if (move.kind === 'bill' && resolved.draft) return [{ ...base, action: { kind: 'introduce', draft: resolved.draft, title: move.title }, ...(resolved.block ? { block: resolved.block } : {}) }];
    if (move.kind === 'card') return [{ ...base, action: { kind: 'card', card: move.card }, ...(resolved.block ? { block: resolved.block } : {}) }];
    if (move.kind === 'assignment') return [{ ...base, action: { kind: 'assign', person: move.person, task: move.task }, ...(resolved.block ? { block: resolved.block } : {}) }];
    return [];
  });
}

/** Adds the Game Master's moves to the current fork. */
export function withWords(run: IdeaRun, reading: GmReading): IdeaRun {
  if (!run.fork) return run;
  const options = wordsOptions(run, reading);
  return { ...run, fork: { ...run.fork, options: [...run.fork.options.filter(option => !option.id.startsWith('gm:')), ...options], words: { summary: reading.summary, gaps: reading.gaps ?? [] } } };
}

/** Takes the player's answer at the current fork. */
export function choose(run: IdeaRun, optionId: string): IdeaRun {
  const fork = run.fork;
  const option = fork?.options.find(entry => entry.id === optionId);
  if (!fork || !option || optionBlock(run, option)) return run;
  const next: IdeaRun = { ...run, fork: null, answered: [...run.answered, fork.id], decisions: [...run.decisions, { round: run.state.round.number, fork: fork.title, label: option.label }] };
  const round = run.state.round.number;
  const action = option.action;
  if (action.kind === 'introduce') {
    const before = new Set((run.state.world?.proposals ?? []).map(proposal => proposal.id));
    next.state = loop.introduceBill(run.state, { ...action.draft, title: action.title }, run.intent ? { intent: run.intent } : {});
    const bill = (next.state.world?.proposals ?? []).find(proposal => !before.has(proposal.id));
    if (bill) {
      next.state = withReadings(next.state, run, bill);
      delete next.judgedAhead;
      next.proposals = [...run.proposals, bill.id];
      next.feed = [...run.feed, { kind: 'step', round, text: introductionLine(next.state.world!, run.changes, bill), tone: 'neutral' }, aside(round, 'introduced', next.proposals.length)];
    }
  } else if (action.kind === 'talk') {
    next.state = loop.assignTask(run.state, action.person, { kind: 'talk', proposal: action.proposal, actor: action.actor });
    const done = next.state.world?.people?.assignments.at(-1);
    next.feed = [...run.feed, { kind: 'step', round, text: done ? `${option.label}: ${done.outcome}` : option.label, tone: 'neutral' }];
    // The talk may name a price: ask again before the decision.
    next.answered = next.answered.filter(id => id !== fork.id);
  } else if (action.kind === 'amend') {
    next.state = loop.amendBill(run.state, action.proposal, action.actor, action.person, action.scale);
    next.feed = [...run.feed, { kind: 'step', round, text: `Der Entwurf wird geändert: ${option.preview}`, tone: 'neutral' }];
    next.answered = next.answered.filter(id => id !== fork.id);
  } else if (action.kind === 'line') {
    next.state = loop.setLine(run.state, action.proposal, action.vote);
    next.feed = [...run.feed, { kind: 'step', round, text: `Die SPD-Linie: ${option.label}.`, tone: 'neutral' }];
  } else if (action.kind === 'card') {
    const card = findCard(action.card, run.state.world);
    if (card) next.state = loop.resolveAction(run.state, card);
    const event = next.state.events.at(-1);
    next.feed = [...run.feed, { kind: 'step', round, text: event && event !== run.state.events.at(-1) ? `${event.title}: ${event.description}` : option.label, tone: 'neutral' }];
    // An action does not decide the bill: the fork stays open for what to do about it.
    next.answered = next.answered.filter(id => id !== fork.id);
  } else if (action.kind === 'assign') {
    next.state = loop.assignTask(run.state, action.person, action.task);
    const done = next.state.world?.people?.assignments.at(-1);
    next.feed = [...run.feed, { kind: 'step', round, text: done ? `${option.label}: ${done.outcome}` : option.label, tone: 'neutral' }];
    next.answered = next.answered.filter(id => id !== fork.id);
  } else if (action.kind === 'rebuild') {
    // The builder opens on the world as it stands after the defeat; its package goes in as the route (`introducePackage`).
    // The defeat's routes were computed on this same world (the bargain search takes a moment): the builder reuses them.
    next.fork = routeFork(run, fork.routes);
  } else if (action.kind === 'stop') {
    next.outcome = 'stopped';
  }
  return next;
}

/**
 * The Game Master's latest reading of each red line on the idea's bills
 * (December 22, 2026). The builder, the routes after a defeat and the next bill
 * weigh a line as the last bill was judged, so that the preview and the
 * decision agree and no model is asked twice about the same line. Persona run,
 * December 22: a package the builder called "Trägt heute, mit Puffer" failed
 * in the coalition committee when the reading came only before the vote.
 */
export function knownReadings(run: IdeaRun): RedLineJudgement[] {
  const world = run.state.world;
  const latest = new Map<string, RedLineJudgement>();
  for (const id of run.proposals) {
    for (const judgement of world?.proposals?.find(proposal => proposal.id === id)?.judgements ?? []) latest.set(judgementKey(judgement.actor, judgement.line), judgement);
  }
  const ahead = run.judgedAhead;
  if (ahead && world) for (const judgement of toJudgements(world, ahead.lines, ahead.ruleFirmness, ahead.provenance.model)) latest.set(judgementKey(judgement.actor, judgement.line), judgement);
  return [...latest.values()];
}

/** Holds a reading the Game Master gave before a package went in (merged by party and line with one held before). */
export function withJudgedAhead(run: IdeaRun, judged: NonNullable<BillFromGameMaster['judgements']>): IdeaRun {
  const held = run.judgedAhead;
  if (!held) return { ...run, judgedAhead: judged };
  const fresh = new Set(judged.lines.map(line => judgementKey(line.actor, line.line)));
  return {
    ...run,
    judgedAhead: {
      lines: [...held.lines.filter(line => !fresh.has(judgementKey(line.actor, line.line))), ...judged.lines],
      ruleFirmness: { ...held.ruleFirmness, ...judged.ruleFirmness },
      provenance: judged.provenance,
    },
  };
}

/**
 * The readings a new bill takes, for the lines it crosses: the one asked
 * before it went in (logged with its provenance), then the latest of the
 * idea's earlier bills (carried, no model call). The month's judge asks again
 * only once the situation has moved.
 */
function withReadings(state: GameState, run: IdeaRun, bill: Proposal): GameState {
  if (!state.world || (!run.judgedAhead && !run.proposals.length)) return state;
  const crossed = new Set(draftCrossings(state.world, bill).map(crossing => judgementKey(crossing.actor, crossing.line)));
  let next = state;
  const ahead = run.judgedAhead;
  const fresh = (ahead?.lines ?? []).filter(line => crossed.has(judgementKey(line.actor, line.line)));
  if (ahead && fresh.length) next = loop.recordJudgements(next, bill.id, fresh, ahead.ruleFirmness, ahead.provenance);
  const taken = new Set(fresh.map(line => judgementKey(line.actor, line.line)));
  const earlier = knownReadings({ ...run, judgedAhead: undefined }).filter(reading => crossed.has(judgementKey(reading.actor, reading.line)) && !taken.has(judgementKey(reading.actor, reading.line)));
  return earlier.length ? loop.carryJudgements(next, bill.id, earlier, run.proposals) : next;
}

/**
 * Takes a package the player assembled in the majority builder as the route:
 * an ordinary bill (the idea at its share and the chosen concessions), checked
 * by the same rules as any route (`optionBlock`), recorded as the player's
 * decision. Returns the run unchanged when the bill is blocked.
 */
export function introducePackage(run: IdeaRun, changes: WorldChange[], title: string, label: string, talks: { actor: string; person: string; label: string }[] = []): IdeaRun {
  if (run.fork?.kind !== 'route') return run;
  const draft: BillDraft = { changes: changes.flatMap(change => (change.kind === 'set_parameter' ? [{ institution: change.institution, parameter: change.parameter, value: change.value }] : [])) };
  const option: IdeaOption = { id: 'package', label, preview: '', action: { kind: 'introduce', draft, title } };
  let next = choose({ ...run, fork: { ...run.fork, options: [...run.fork.options.filter(entry => entry.id !== 'package'), option] } }, 'package');
  const bill = next.proposals.length > run.proposals.length ? next.proposals.at(-1) : undefined;
  // The planned talks are held at once, on the bill just introduced: each is the same assignment the fork's talk is, and the bill's next decision weighs it.
  for (const talk of bill ? talks : []) {
    const before = next.state.world?.people?.assignments.length ?? 0;
    const state = loop.assignTask(next.state, talk.person, { kind: 'talk', proposal: bill!, actor: talk.actor });
    const done = state.world?.people?.assignments;
    if (!done || done.length === before) continue;
    const round = next.state.round.number;
    next = { ...next, state, decisions: [...next.decisions, { round, fork: 'Gespräch', label: talk.label }], feed: [...next.feed, { kind: 'step', round, text: `${talk.label}: ${done.at(-1)!.outcome}`, tone: 'neutral' }] };
  }
  return next;
}

/** Settles situations outside the idea (budgets, the partner's initiatives) by the autopilot's preference. */
export function settleSituations(state: GameState): GameState {
  let current = state;
  for (let guard = 0; guard < 4 && current.campaign.pendingDilemma; guard++) {
    const pending = current.campaign.pendingDilemma;
    const dilemma = dilemmaFor(pending, current.world);
    if (!dilemma) break;
    const ids = dilemma.choices.map(choice => choice.id);
    current = loop.resolveDilemma(current, pending.instanceId, AUTOPILOT_PREFERENCE.find(id => ids.includes(id)) ?? ids[0]);
  }
  return current;
}

const ASIDES: Record<string, string[]> = {
  introduced: [
    'Der Entwurf ist draußen. Ab jetzt reden andere mit.',
    'Zweiter Anlauf. Das Haus kennt die Akte schon.',
  ],
  coalition_no: [
    'Die Union sagt nicht Nein. Sie sagt: so nicht.',
    'Im Koalitionsausschuss hat man sich höflich vertagt. Auf unbestimmt.',
  ],
  bundestag_no: ['Im Plenum zählen am Ende nur Sitze. Es waren zu wenige.'],
  bundesrat_no: ['Sechzehn Länder, sechzehn Kassenwarte. Zu viele davon haben nachgerechnet.'],
  enacted: ['Beschlossen. Jetzt beginnt der Teil, über den keiner Talkshows macht: die Umsetzung.'],
  quiet: [
    'Ruhiger Monat. In Berlin heißt das: Es wird verhandelt.',
    'Nichts entschieden, aber alle haben eine Meinung.',
  ],
};

function aside(round: number, kind: keyof typeof ASIDES | string, salt = 0): IdeaFeedItem {
  const lines = ASIDES[kind] ?? ASIDES.quiet;
  return { kind: 'aside', round, text: lines[(round + salt) % lines.length] };
}

const VOTE_BODY: Record<StageRecord['kind'], string> = {
  coalition: 'Koalitionsausschuss', cabinet: 'Kabinett', bundestag: 'Bundestag', bundesrat: 'Bundesrat', party_conference: 'Parteitag', court: 'Bundesverfassungsgericht', member_states: 'Mitgliedstaaten', body: 'Gremium', commission: 'Europäische Kommission', european_parliament: 'Europäisches Parlament', council: 'Rat der EU',
};

/** A decided stage as Stimmkarten: one card per voter (parties by seats, Länder by votes), with the main reasons. */
function voteItem(world: World, proposal: Proposal, record: StageRecord): IdeaFeedItem | null {
  if (record.kind === 'cabinet') return null;
  const byActor = record.votes?.byActor ?? {};
  const label = (actor: string) => {
    const [kind, party, side] = actor.split(':');
    if (kind === 'free') return `${partyDisplayName(party)} (frei, ${side === 'yes' ? 'dafür' : 'dagegen'})`;
    if (kind === 'dissent') return `Abweichler (${world.people?.persons[party]?.name ?? world.people?.figures?.[party]?.name ?? party})`;
    return world.actors[actor]?.displayName ?? actor;
  };
  const colour = (actor: string) => {
    const party = actor.startsWith('free:') ? actor.split(':')[1] : world.actors[actor]?.kind === 'party' ? actor : world.actors[actor]?.party;
    return (party && PARTY_COLORS[party]) || 'var(--color-muted-foreground)';
  };
  const cards = Object.entries(byActor).map(([actor, vote]) => ({ label: label(actor), vote: vote.vote, weight: vote.weight || 1, color: colour(actor) }));
  // Those who did not vote yes first: they are the story of a vote (the map tells the rest of the Länder).
  const reasons = Object.entries(byActor)
    .filter(([, vote]) => vote.reason && (record.kind === 'coalition' || vote.vote !== 'yes' || record.passed))
    .sort(([, a], [, b]) => Number(a.vote === 'yes') - Number(b.vote === 'yes'))
    .slice(0, 4)
    .map(([actor, vote]) => `${label(actor)}: ${vote.reason}`);
  return {
    kind: 'vote', round: record.round, body: `${VOTE_BODY[record.kind] ?? record.kind}: ${proposal.title}`, passed: record.passed, result: record.note ?? '', cards, reasons,
    ...(record.kind === 'bundesrat' ? { lands: landsView(world, record) } : {}),
  };
}

/** What the month did to the idea: decisions, voices, campaigns, from the world's log and the bills' records. */
export function monthFeed(before: World, after: World, proposalIds: string[]): IdeaFeedItem[] {
  const items: IdeaFeedItem[] = [];
  const round = after.meta.round;
  const bills = (after.proposals ?? []).filter(proposal => proposalIds.includes(proposal.id));
  const titles = bills.map(bill => bill.title);
  for (const entry of after.log.slice(before.log.length)) {
    if (entry.kind !== 'decision') continue;
    const mentions = titles.some(title => entry.title.includes(title)) || bills.some(bill => entry.id.includes(bill.id));
    if (!mentions) continue;
    if (entry.id.startsWith('person:')) {
      const id = entry.id.split(':')[2];
      const person = after.people?.persons[id] ?? after.people?.figures?.[id];
      if (!person) continue;
      const note = entry.description.match(/„([^“]+)“\s*$/)?.[1];
      items.push({ kind: 'person', round, id: person.id, partyId: person.party, real: person.real, name: person.name, party: partyDisplayName(person.party), color: PARTY_COLORS[person.party] ?? 'var(--color-muted-foreground)', text: entry.title.replace(person.name, '').trim(), ...(note ? { note } : {}) });
    } else if (entry.id.startsWith('campaign:')) {
      const group = after.actors[entry.actor ?? ''];
      items.push({ kind: 'group', round, name: group?.displayName ?? entry.actor ?? '', text: entry.title.replace(`${group?.displayName ?? ''}: `, '') });
    }
  }
  for (const bill of bills) {
    const old = before.proposals?.find(proposal => proposal.id === bill.id);
    for (const record of bill.record.slice(old?.record.length ?? 0)) {
      const vote = voteItem(after, bill, record);
      if (vote) items.push(vote);
    }
    if (old?.status === 'pending' && bill.status !== 'pending') {
      const failedAt = bill.record.at(-1);
      items.push(bill.status === 'enacted'
        ? { kind: 'step', round, text: `Beschlossen: „${bill.title}“.`, tone: 'positive' }
        : { kind: 'step', round, text: `Gescheitert ${atStage(after.procedures?.[bill.procedure]?.stages[failedAt?.stage ?? 0])}: „${bill.title}“.`, tone: 'negative' });
      items.push(aside(round, bill.status === 'enacted' ? 'enacted' : `${failedAt?.kind ?? 'coalition'}_no`));
    }
  }
  if (!items.length) items.push(aside(round, 'quiet'));
  return items;
}

/**
 * One month on autopilot: situations outside the idea are settled, both worlds
 * step (the store records the Game Master's decisions into `state` first, when
 * a model answers), the month's story is collected, and the run ends when the
 * idea is decided or the months are used up.
 */
export function stepMonth(run: IdeaRun): IdeaRun {
  if (run.outcome !== 'running' || run.fork) return run;
  const beforeWorld = run.state.world!;
  const state = loop.advanceRound(settleSituations(run.state));
  const baseline = loop.advanceRound(settleSituations(run.baseline));
  const next: IdeaRun = { ...run, state: settleSituations(state), baseline: settleSituations(baseline) };
  const world = next.state.world!;
  next.feed = [...run.feed, { kind: 'month', round: next.state.round.number, label: monthLabel(world, world.meta.round) }, ...monthFeed(beforeWorld, world, run.proposals)];
  next.history = [...run.history, point(next)];
  const bill = latest(next);
  if (bill?.status === 'enacted') {
    next.outcome = afterEnactment(next, bill);
    next.feed = [...next.feed, ...courtFeed(run, next)];
  } else if (bill?.status === 'failed') next.fork = failedFork(next, bill);
  // A case in Karlsruhe takes its months (9 for an abstract review, 18 for a referral): the window waits for the ruling.
  const window = IDEA_MONTHS + (next.court ? COURT_MONTHS : 0);
  if (next.outcome === 'running' && next.state.round.number - next.startRound >= window) next.outcome = 'timeout';
  if (next.state.campaign.result) next.outcome = 'timeout';
  // An election (after a broken coalition) ends the idea's window: a new government is the full game's business.
  if (next.state.world?.meta.formationPending || next.baseline.world?.meta.formationPending) next.outcome = 'timeout';
  return next;
}

/** Months the idea's window grows while Karlsruhe decides on its law (the longest review is 18 months). */
export const COURT_MONTHS = 20;

const ruleKeys = (changes: WorldChange[]) => new Set(changes.map(change => `${change.institution}.${change.parameter}`));

/** The review rules the enacted law breaks now (the court can void the rules it changed). */
function brokenRules(world: World, bill: Proposal) {
  const keys = ruleKeys(bill.changes);
  return [...new Set(bill.changes.map(change => change.institution))].flatMap(id => {
    const institution = world.institutions[id];
    return institution ? reviewViolations(institution, institution.parameters, world).filter(rule => rule.voids.some(parameter => keys.has(`${id}.${parameter}`))) : [];
  });
}

/** The court case on the idea's law, filed after it was enacted. */
function caseOn(world: World, bill: Proposal): Proposal | undefined {
  const keys = ruleKeys(bill.changes);
  const enacted = bill.record.at(-1)?.round ?? bill.createdRound;
  return (world.proposals ?? []).find(proposal => isCourtCase(world, proposal) && proposal.createdRound >= enacted && proposal.changes.some(change => keys.has(`${change.institution}.${change.parameter}`)));
}

/**
 * Whether the idea is decided once its law is enacted: at once when the law
 * breaks no review rule; otherwise the run waits a month for an applicant
 * (the world files cases at the start of a month) and, if one comes, for the
 * ruling. The world decides; the builder only forecast it.
 */
function afterEnactment(run: IdeaRun, bill: Proposal): IdeaRun['outcome'] {
  const world = run.state.world!;
  if (!run.court) {
    const broken = brokenRules(world, bill);
    if (!broken.length) return 'enacted';
    run.court = { since: run.state.round.number, basis: broken[0].basis };
    return 'running';
  }
  const filed = run.court.case ? world.proposals?.find(proposal => proposal.id === run.court!.case) : caseOn(world, bill);
  if (!filed) return run.state.round.number - run.court.since >= 1 ? 'enacted' : 'running';
  run.court = { ...run.court, case: filed.id };
  if (filed.status === 'pending') return 'running';
  run.court = { ...run.court, voided: filed.status === 'enacted' };
  return 'enacted';
}

/** What Karlsruhe did this month to the idea's law: a case filed, a ruling. */
function courtFeed(before: IdeaRun, after: IdeaRun): IdeaFeedItem[] {
  const world = after.state.world!;
  const round = after.state.round.number;
  const items: IdeaFeedItem[] = [];
  if (after.court?.case && after.court.case !== before.court?.case) {
    const filed = world.proposals?.find(proposal => proposal.id === after.court!.case);
    const procedure = filed ? world.procedures?.[filed.procedure] : undefined;
    const applicant = filed && filed.author !== 'bverfg' ? world.actors[filed.author]?.displayName ?? filed.author : null;
    items.push({ kind: 'step', round, tone: 'negative', text: `Karlsruhe prüft dein Gesetz: ${procedure?.label ?? 'Normenkontrolle'}${applicant ? ` auf Antrag von ${applicant}` : ', ein Gericht hat es vorgelegt'}. Das Urteil kommt in rund ${procedure?.stages[0]?.months ?? 9} Monaten.` });
  } else if (after.court && !before.court) {
    items.push({ kind: 'step', round, tone: 'neutral', text: `Dein Gesetz ist verfassungsrechtlich angreifbar: ${after.court.basis}. Wer klagt?` });
  }
  if (after.court?.voided !== undefined && before.court?.voided === undefined) {
    items.push(after.court.voided
      ? { kind: 'step', round, tone: 'negative', text: `Karlsruhe kippt dein Gesetz: verfassungswidrig und nichtig, ein Verstoß gegen ${after.court.basis}. Die alte Regel gilt wieder.` }
      : { kind: 'step', round, tone: 'positive', text: 'Karlsruhe lässt dein Gesetz stehen.' });
  }
  if (after.court && !after.court.case && after.outcome === 'enacted') items.push({ kind: 'step', round, tone: 'positive', text: 'Niemand zieht nach Karlsruhe: Dein Gesetz bleibt.' });
  return items;
}

export interface IdeaDebrief {
  title: string;
  lead: string;
  /** What the law changed, rule by rule (from the rules before it). */
  changes: string[];
  /** The way through the procedure, stage by stage. */
  path: { label: string; state: 'passed' | 'failed' | 'open' | 'skipped'; note: string }[];
  /** What the idea did, against the world without it. */
  effects: { label: string; with: string; without: string; delta: number }[];
  /** Why it went as it went, from the votes and red lines. */
  lessons: string[];
  /** What it would have taken (or would take now), from the grand bargain search. */
  conditions: string[];
  decisions: IdeaRun['decisions'];
  months: number;
}

const pct = (value: number) => value.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** The debrief: what happened to the idea, what it changed, why, and what it would take. */
export function debrief(run: IdeaRun): IdeaDebrief {
  const world = run.state.world!;
  const bill = latest(run);
  const months = run.state.round.number - run.startRound;
  const procedure = bill ? world.procedures?.[bill.procedure] : undefined;
  const path: IdeaDebrief['path'] = procedure && bill ? procedure.stages.map((stage, index) => {
    const record = bill.record.find(entry => entry.stage === index);
    const state: IdeaDebrief['path'][number]['state'] = record ? (record.passed ? 'passed' : 'failed') : bill.status === 'pending' && index >= bill.stage ? 'open' : 'skipped';
    return {
      label: stage.label,
      state,
      note: record?.note ?? (bill.status === 'pending' && index === bill.stage ? 'in Beratung' : ''),
    };
  }).filter(entry => entry.state !== 'skipped' || entry.note) : [];
  const last = run.history.at(-1)!;
  const partnerName = world.actors[partnerOf(run.state)]?.displayName ?? 'Union';
  const effects: IdeaDebrief['effects'] = [
    { label: 'SPD in den Umfragen', with: `${pct(last.spd)} %`, without: `${pct(last.spdBase)} %`, delta: last.spd - last.spdBase },
    { label: `Zufriedenheit der ${partnerName}`, with: `${Math.round(last.partner)}`, without: `${Math.round(last.partnerBase)}`, delta: last.partner - last.partnerBase },
    { label: 'Stabilität der Koalition', with: `${Math.round(last.stability)}`, without: `${Math.round(last.stabilityBase)}`, delta: last.stability - last.stabilityBase },
  ];
  const lessons: string[] = [];
  for (const id of run.proposals) {
    const proposal = world.proposals?.find(entry => entry.id === id);
    const failed = proposal?.record.find(record => !record.passed);
    if (!proposal || !failed) continue;
    const stage = world.procedures?.[proposal.procedure]?.stages[failed.stage];
    const blockers = Object.entries(failed.votes?.byActor ?? {}).filter(([, vote]) => vote.vote !== 'yes').sort((a, b) => b[1].weight - a[1].weight).slice(0, 2);
    lessons.push(`„${proposal.title}“ scheiterte ${atStage(stage)}${blockers.length ? `: ${blockers.map(([actor, vote]) => `${world.actors[actor]?.displayName ?? actor} – ${vote.reason}`).join('; ')}` : ''}.`);
  }
  if (bill?.status === 'enacted') {
    const passed = bill.record.filter(record => record.kind === 'bundestag' || record.kind === 'bundesrat');
    for (const record of passed) lessons.push(`${VOTE_BODY[record.kind]}: ${record.note}`);
  }
  const conditions: string[] = [];
  if (bill?.status !== 'enacted' && world.procedures) {
    const search = findBargains(world, run.changes, { limit: 2 });
    if (search.secure) conditions.push('Heute trüge die Idee mit Puffer – die Lage hat sich gedreht.');
    for (const bargain of search.bargains) conditions.push(conditionText(world, bargain));
    if (!search.bargains.length && search.partial[0]) conditions.push(`Kein Paket trägt heute. Am weitesten käme: ${conditionText(world, search.partial[0])}`);
    if (!search.secure && !search.bargains.length && !search.partial.length) conditions.push('Wer blockiert, will nichts, was diese Welt im Tausch anbieten kann: Es bräuchte andere Mehrheiten.');
  }
  const voided = bill?.status === 'enacted' && run.court?.voided === true;
  if (bill && run.court?.case) {
    const ruling = world.proposals?.find(proposal => proposal.id === run.court!.case)?.record.find(record => record.kind === 'court');
    path.push({ label: 'Bundesverfassungsgericht', state: ruling ? (ruling.passed ? 'failed' : 'passed') : 'open', note: ruling?.note ?? 'in Prüfung' });
  }
  const title = voided ? 'In Karlsruhe gekippt'
    : bill?.status === 'enacted' ? `Beschlossen nach ${months} ${months === 1 ? 'Monat' : 'Monaten'}`
    : run.outcome === 'stopped' ? 'Abgebrochen'
    : bill?.status === 'failed' ? 'Gescheitert'
    : 'Noch nicht entschieden';
  // The changes as they were before the idea (the world without it still has the old rules).
  const today = bill ? previewActs(world, world.meta.player, [{ kind: 'propose', changes: bill.changes, title: bill.title }])[0] : undefined;
  const lead = voided
    ? `„${bill!.title}“ wurde Gesetz – bis das Bundesverfassungsgericht es für nichtig erklärte, als Verstoß gegen ${run.court!.basis}. Die alte Regel gilt wieder.`
    : bill?.status === 'enacted'
    ? `„${bill.title}“ ist Gesetz${bill.changes.length > 1 ? ` – ${bill.changes.length} Regeln ändern sich` : ''}.`
    : bill?.status === 'failed' && failureSentence(world, bill) ? failureSentence(world, bill)
    : bill && today ? `„${bill.title}“: ${formatPreview(today, true)}.`
    : bill ? `„${bill.title}“ ist nicht durchgekommen.`
    : 'Die Idee wurde nicht eingebracht.';
  const before = run.baseline.world ?? world;
  // The idea itself with its numbers (they are the player's policy); a bargain's prices in words, the numbers on tap (owner's ballot, Dec 3 2026).
  const own = new Set(run.changes.map(change => `${change.institution}.${change.parameter}`));
  const changes = bill?.status === 'enacted' && !voided ? bill.changes.map(change => (change.kind === 'set_parameter' && !own.has(`${change.institution}.${change.parameter}`) ? describeBillWords(before, { kind: 'bill', institution: change.institution, parameter: change.parameter, value: change.value }) : describeChanges(before, [change]))) : [];
  return { title, lead, changes, path, effects, lessons, conditions, decisions: run.decisions, months };
}

function conditionText(world: World, bargain: Bargain): string {
  const text = describeBargain(world, bargain);
  return `${text.idea}, dafür ${text.groups.map(group => `${group.who}: ${group.items.join('; ')}`).join(' – ')}. ${text.price}.`;
}

/** The decider's verdict on the idea's bill today (for the fork's context). */
export function verdictOn(world: World, proposal: Proposal, actor: string): ActorVote | null {
  return judgeProposal(world, proposal, actor);
}

/** The idea's course effect on its main issue, in words for the reading ("mehr Umverteilung"). */
export function ideaIssue(world: World, changes: WorldChange[]): string | null {
  const course = changeImpact(world, changes).course;
  const issue = Object.entries(course).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]?.[0];
  return issue ? world.issues[issue]?.label ?? issue : null;
}

/** Who is for and who is against the idea today: each party with a say, by its own judgement. */
export function ideaStances(world: World, changes: WorldChange[]): { pro: { party: string; name: string; color: string }[]; contra: { party: string; name: string; color: string }[] } {
  const proposal = draftProposal(world, world.meta.player, changes, billTitle(world, changes));
  const pro: { party: string; name: string; color: string }[] = [];
  const contra: { party: string; name: string; color: string }[] = [];
  if (!proposal) return { pro, contra };
  for (const party of Object.values(world.actors).filter(actor => actor.kind === 'party' && (world.variables[`seats.${actor.id}`] ?? 0) > 0)) {
    const entry = { party: party.id, name: party.displayName, color: PARTY_COLORS[party.id] ?? 'var(--color-muted-foreground)' };
    if (party.id === world.meta.player) { pro.push(entry); continue; }
    const vote = judgeProposal(world, proposal, party.id);
    if (vote?.vote === 'yes') pro.push(entry); else if (vote?.vote === 'no') contra.push(entry);
  }
  return { pro, contra };
}

// ------------------------------------------------------------------
// The narrator (owner: "Yes" to an AI narrator): text only, never read by the world
// ------------------------------------------------------------------

export type NarrationAsk = Pick<GmNarrateRequest, 'occasion' | 'month' | 'idea' | 'facts' | 'standing' | 'previous' | 'headlines' | 'tones'>;
export interface NarrationAnswer { aside: string | null; headlines: { outlet: NarrationOutlet; text: string }[]; provenance: { model: string } }

/** The month marker's index and the end of its segment (the next marker or the end of the feed). */
function segmentOf(feed: IdeaFeedItem[], at: number): [number, number] {
  let start = -1;
  feed.forEach((item, index) => { if (item.kind === 'month' && item.round === at) start = index; });
  if (start < 0) return [-1, -1];
  const next = feed.findIndex((item, index) => index > start && item.kind === 'month');
  return [start, next < 0 ? feed.length : next];
}

/** One feed item as a fact for the narrator, in the world's own words. */
function factOf(item: IdeaFeedItem): string | null {
  if (item.kind === 'step') return item.text;
  if (item.kind === 'vote') return `${item.body}: ${item.passed ? 'angenommen' : 'abgelehnt'}${item.result ? ` (${item.result})` : ''}${item.reasons.length ? `. Gründe: ${item.reasons.slice(0, 2).join('; ')}` : ''}`;
  if (item.kind === 'person') return `${item.name} (${item.party}) ${item.text}${item.note ? ` – „${item.note}“` : ''}`;
  if (item.kind === 'group') return `${item.name}: ${item.text}`;
  return null;
}

function standingOf(run: IdeaRun): string {
  const last = run.history.at(-1);
  if (!last) return '';
  const partner = run.state.world?.actors[partnerOf(run.state)]?.displayName ?? 'Union';
  return [
    `SPD in den Umfragen: ${pct(last.spd)} % (ohne die Idee: ${pct(last.spdBase)} %)`,
    `Zufriedenheit der ${partner}: ${Math.round(last.partner)} von 100 (ohne die Idee: ${Math.round(last.partnerBase)})`,
    `Stabilität der Koalition: ${Math.round(last.stability)} von 100 (ohne die Idee: ${Math.round(last.stabilityBase)})`,
  ].join('\n');
}

const previousAsides = (run: IdeaRun) => run.feed.filter((item): item is Extract<IdeaFeedItem, { kind: 'aside' }> => item.kind === 'aside').slice(-3).map(item => item.text);

/**
 * What the narrator is asked about the latest month: the month's facts from
 * the feed (decisions, votes, voices, campaigns) and where the idea's bill
 * stands. Null before the first bill. Pass the narrated feed so that her
 * earlier lines are known.
 */
export function monthNarration(run: IdeaRun): { at: number; ask: NarrationAsk } | null {
  const marker = [...run.feed].reverse().find(item => item.kind === 'month');
  const bill = latest(run);
  if (!marker || marker.kind !== 'month' || !bill) return null;
  const [start, end] = segmentOf(run.feed, marker.round);
  const items = run.feed.slice(start + 1, end);
  if (items.some(item => item.kind === 'press' || (item.kind === 'aside' && item.by))) return null;
  // Months that only wait for Karlsruhe's ruling need no narrator (cost rules); the filing and the ruling do.
  if (run.court && !items.some(item => item.kind === 'step')) return null;
  const world = run.state.world!;
  const facts = items.map(factOf).filter((fact): fact is string => !!fact);
  if (bill.status === 'pending') facts.push(`„${bill.title}“ liegt jetzt ${atStage(world.procedures?.[bill.procedure]?.stages[bill.stage])}.`);
  if (run.fork) facts.push(`Die Spielerin muss jetzt entscheiden: ${run.fork.title}`);
  return {
    at: marker.round,
    ask: { occasion: 'month', month: marker.label, idea: run.text.slice(0, 600), facts: facts.slice(0, 30).map(narrationFact), standing: standingOf(run), previous: previousAsides(run), headlines: facts.length > 1, tones: headlineTones(world) },
  };
}

/**
 * The narrator's answer in the month's story: her line replaces the game's own
 * (or joins a month that had none), the headlines come before it. A month is
 * narrated once; an empty answer changes nothing.
 */
export function withNarration(run: IdeaRun, at: number, answer: NarrationAnswer): IdeaRun {
  const [start, end] = segmentOf(run.feed, at);
  if (start < 0 || (!answer.aside && !answer.headlines.length)) return run;
  const items = run.feed.slice(start + 1, end);
  if (items.some(item => item.kind === 'press' || (item.kind === 'aside' && item.by))) return run;
  const round = items.find(item => item.kind !== 'month')?.round ?? at;
  const by = answer.provenance.model;
  const rest = items.filter(item => item.kind !== 'aside');
  const own = items.filter(item => item.kind === 'aside');
  const segment: IdeaFeedItem[] = [
    ...rest,
    ...answer.headlines.map(headline => ({ kind: 'press' as const, round, outlet: headline.outlet, text: headline.text, by })),
    ...(answer.aside ? [{ kind: 'aside' as const, round, text: answer.aside, by }] : own),
  ];
  return { ...run, feed: [...run.feed.slice(0, start + 1), ...segment, ...run.feed.slice(end)] };
}

/** The run's story with the narrator's answers, month by month (the store keeps them beside the run). */
export function narratedFeed(run: IdeaRun, narrations: Record<string, NarrationAnswer>): IdeaFeedItem[] {
  return Object.entries(narrations).reduce((current, [at, answer]) => withNarration(current, Number(at), answer), run).feed;
}

const EPILOGUES: Record<IdeaRun['outcome'], string> = {
  enacted: 'Gesetz ist Gesetz. Ab morgen fragt niemand mehr, wie es zustande kam – nur noch, ob es wirkt.',
  stopped: 'Abgebrochen ist nicht gescheitert. Aber erklär das mal der Fraktion.',
  timeout: 'Ein Jahr, viele Gespräche, kein Beschluss. Willkommen in der Koalition.',
  running: 'Noch ist nichts entschieden. Das ist in Berlin der Normalzustand.',
};

/** The chief of staff's last word: the Game Master's, or the game's own line for the outcome. */
export function epilogueOf(run: IdeaRun, written?: { text: string; by: string } | null): { text: string; by?: string } {
  if (written) return written;
  const bill = latest(run);
  if (run.outcome === 'running' && bill?.status === 'failed') return { text: 'Gescheitert ist eine Idee erst, wenn niemand mehr über sie redet. Über diese wird noch geredet.' };
  if (run.court?.voided) return { text: 'Mehrheit ist nicht alles. Karlsruhe hat das letzte Wort – und hat es gesprochen.' };
  return { text: EPILOGUES[run.outcome] };
}

/** What the narrator is asked at the end of a run: the debrief's facts. */
export function debriefNarration(run: IdeaRun): NarrationAsk | null {
  if (!latest(run)) return null;
  const result = debrief(run);
  const facts = [
    `${result.title}. ${result.lead}`,
    ...result.changes.map(change => `Neue Regel: ${change}`),
    ...result.path.map(step => `${step.label}: ${step.state === 'passed' ? 'angenommen' : step.state === 'failed' ? 'abgelehnt' : 'offen'}${step.note ? ` (${step.note})` : ''}`),
    ...result.lessons,
    ...result.decisions.map(decision => `Entscheidung der Spielerin (${decision.fork}): ${decision.label}`),
  ];
  const world = run.state.world!;
  return { occasion: 'debrief', month: monthLabel(world, world.meta.round), idea: run.text.slice(0, 600), facts: facts.slice(0, 30).map(narrationFact), standing: standingOf(run), previous: previousAsides(run), headlines: false };
}
