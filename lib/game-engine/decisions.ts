/**
 * The month as decisions (vision 9.1 and pillar 10; owner, October 27: "the
 * month as decisions"). What the player decides this month, in the order the
 * screen puts it — a course on a political dilemma, the party's line on
 * motions, backing in a challenge for the chair, the month's move — each with
 * its state and what happens without a decision; and, for the month report,
 * what the player decided last month. A projection of the game state: it
 * decides nothing and holds no rule.
 */

import type { GameState } from '../types/game-state';
import type { PartyLine } from '../types/world';
import type { ReportLine } from './briefing';
import { dilemmaFor } from '../game-data/campaign-events';
import { motionView, pendingMotions } from './motions';
import { monthLabel } from './bills';
import { playerGoverns } from './Campaign';

export type DecisionKind = 'dilemma' | 'motions' | 'contest' | 'conference' | 'move';

export interface MonthDecision {
  kind: DecisionKind;
  /** Where the decision sits on the month's screen (an element id); empty when it has left the screen. */
  anchor: string;
  title: string;
  /** `open`: waiting; `decided`: the player chose; `default`: undecided, but the month knows what happens without a choice. */
  status: 'open' | 'decided' | 'default';
  /** What was decided, or what happens without a decision. */
  note: string;
  /** The month cannot end before it is decided. */
  blocking: boolean;
}

const LINE_TEXT: Record<PartyLine, string> = { no: 'ablehnen', yes: 'zustimmen', free: 'freigeben' };

/** This month's decisions, in the screen's order. */
export function monthDecisions(state: GameState): MonthDecision[] {
  const world = state.world;
  const decisions: MonthDecision[] = [];
  const pending = state.campaign.pendingDilemma;
  if (pending && world) {
    const dilemma = dilemmaFor(pending, world);
    decisions.push({ kind: 'dilemma', anchor: 'decision-dilemma', title: dilemma?.title ?? 'Politische Entscheidung', status: 'open', note: 'Der Monat geht erst weiter, wenn du einen Kurs gewählt hast.', blocking: true });
  } else {
    const taken = state.campaign.decisions.filter(decision => decision.round === state.round.number).at(-1);
    // Decided: the dilemma's panel has gone, so the line links nowhere.
    if (taken) decisions.push({ kind: 'dilemma', anchor: '', title: taken.title, status: 'decided', note: `Dein Kurs: ${taken.choiceTitle}`, blocking: false });
  }

  if (world?.procedures) {
    // Only motions that offer a choice (a firewall leaves none).
    const views = pendingMotions(world).map(proposal => motionView(world, proposal)).filter(view => !view.firewall);
    if (views.length) {
      const set = views.filter(view => view.line !== undefined);
      const governs = playerGoverns(world);
      const title = views.length === 1 ? views[0].proposal.title : `${views.length} Abstimmungen`;
      decisions.push(set.length === views.length
        ? { kind: 'motions', anchor: 'decision-motions', title, status: 'decided', note: set.map(view => `${view.proposal.title}: ${LINE_TEXT[view.line!]}`).join(' · '), blocking: false }
        : { kind: 'motions', anchor: 'decision-motions', title, status: 'default', note: governs ? 'Ohne Entscheidung lehnt deine Partei mit der Koalition ab.' : 'Ohne Entscheidung stimmt deine Partei nach eigener Linie.', blocking: false });
    }
  }

  const contest = world?.people?.contest;
  if (contest && world?.people) {
    const name = (id: string) => world.people!.persons[id]?.name ?? id;
    const decides = monthLabel(world, contest.decides);
    decisions.push(contest.backing !== undefined
      ? { kind: 'contest', anchor: 'decision-contest', title: `Kampfkandidatur: ${name(contest.challenger)} gegen ${name(contest.holder)}`, status: 'decided', note: contest.backing ? `Du stehst hinter ${name(contest.backing)}; der Parteitag entscheidet im ${decides}.` : `Du bleibst neutral; der Parteitag entscheidet im ${decides}.`, blocking: false }
      : { kind: 'contest', anchor: 'decision-contest', title: `Kampfkandidatur: ${name(contest.challenger)} gegen ${name(contest.holder)}`, status: 'default', note: `Ohne Entscheidung bleibst du neutral; der Parteitag entscheidet im ${decides}.`, blocking: false });
  }

  // A wing's motion to the party conference (December 2026): the delegates vote when the month ends.
  const motion = world?.people?.motion;
  if (motion && world?.people) {
    decisions.push(motion.response
      ? { kind: 'conference', anchor: 'decision-motion', title: motion.title, status: 'decided', note: 'Deine Antwort steht; der Parteitag stimmt ab, wenn der Monat endet.', blocking: false }
      : { kind: 'conference', anchor: 'decision-motion', title: motion.title, status: 'default', note: 'Ohne Antwort stimmen die Delegierten so ab, wie sie heute stehen.', blocking: false });
  }

  const played = state.actionPlayed ? [...state.events].reverse().find(event => event.round === state.round.number && event.sourceActionId) : undefined;
  decisions.push(state.actionPlayed
    ? { kind: 'move', anchor: 'decision-move', title: 'Dein Zug', status: 'decided', note: played ? `Gespielt: ${played.title}` : 'Deine Karte für diesen Monat ist gespielt.', blocking: false }
    : { kind: 'move', anchor: 'decision-move', title: 'Dein Zug', status: 'open', note: pending ? 'Nach der politischen Entscheidung: eine Karte, ein Gesetzentwurf oder dein eigener Vorschlag.' : 'Eine Karte, ein Gesetzentwurf oder dein eigener Vorschlag; ohne Karte vergeht der Monat trotzdem.', blocking: false });
  return decisions;
}

/** Event ids of the player's own decisions (the game loop records each as an event). */
const DECISION_EVENT = /^(decision|line|backing|appointment|amendment):/;
/**
 * The month turn's own outcomes, which share the prefix: a stage decided (`decision:<round>:<n>`) and a partner leaving
 * (`decision:exit:<round>`). The turn stamps them with the month it opens, so they would reach the next month's report as
 * the player's decisions; they are reported in their own month, with the laws and the events (month walk, December 23,
 * 2026: the Left's and the AfD's failed motions came a month late as „Deine Entscheidungen“, in red, and the chief of
 * staff told an SPD that had voted them down „Einen Abend ärgern“).
 */
const TURN_OUTCOME = /^decision:(\d+|exit):/;

/**
 * What the player decided in a month, for its report: the course on a
 * dilemma, the card played, the party's lines, backing, appointments and
 * amendments, and the bills introduced — each with what the world recorded.
 * The team's assignments have their own section.
 */
export function decisionsIn(state: GameState, round: number): ReportLine[] {
  const events = state.events.filter(event => event.round === round && (event.sourceActionId || (DECISION_EVENT.test(event.id) && !TURN_OUTCOME.test(event.id))));
  const lines: ReportLine[] = events
    .map(event => ({ tone: 'neutral' as const, text: event.title, detail: event.facts?.length ? event.facts.slice(0, 3).join(' · ') : event.description }));
  const world = state.world;
  if (world) {
    // The game's months and the world's rounds are counted apart: the world's round of that month.
    const worldRound = world.meta.round - (state.round.number - round);
    for (const proposal of world.proposals ?? []) {
      if (proposal.author !== world.meta.player || proposal.createdRound !== worldRound) continue;
      // A card or an idea that introduced it already says so, in its title or in its detail.
      if (lines.some(line => line.text.includes(proposal.title) || line.detail?.includes(proposal.title))) continue;
      // A card that introduced it under another name names the bill in its own line (screen audit 2: one act, two lines).
      const source = world.log.find(entry => entry.id === proposal.sourceLogId);
      const card = source?.kind === 'action' ? events.findIndex(event => event.sourceActionId === source.sourceId) : -1;
      if (card >= 0) {
        lines[card] = { ...lines[card], detail: [`Eingebracht als „${proposal.title}“`, lines[card].detail].filter(Boolean).join(' · ') };
        continue;
      }
      lines.push({ tone: 'neutral', text: `Eingebracht: ${proposal.title}`, detail: proposal.status === 'pending' ? 'Das Verfahren läuft; wo es steht, zeigt die Gesetzgebung.' : undefined });
    }
  }
  return lines;
}
