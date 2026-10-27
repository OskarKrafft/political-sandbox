/**
 * Learning by playing (vision 9.1: "Introduce concepts when they become
 * relevant, in plain language, with optional deeper explanations"; 11.5,
 * criterion 1: a newcomer makes a deliberate choice using the game's
 * guidance). The chief of staff explains one thing at a time, when the
 * situation first makes it matter, at most one new thing a month.
 *
 * Presentation only: which lessons a player has seen is kept per browser,
 * never in the save; the world computes the same with or without them, and a
 * lesson never chooses for the player.
 */

import type { GameState } from '../types/game-state';
import { pendingMotions, motionView } from './motions';
import { freeAssignments } from './team';

/** Where in the month a lesson stands: next to what it explains. */
export type LessonAnchor = 'lead' | 'move' | 'team' | 'gm' | 'workshop' | 'briefing' | 'end';

export interface Lesson {
  id: string;
  anchor: LessonAnchor;
  title: string;
  /** At most about 40 words, in the chief of staff's voice. */
  text: string;
  /** Explains a situation few games reach (a shock, a power question), not a step of the course. */
  situational?: boolean;
}

interface Entry { lesson: Lesson; when: (state: GameState, played: number) => boolean }

/** The lessons in order of importance; each waits until its situation arises. */
const LESSONS: Entry[] = [
  {
    lesson: { id: 'move', anchor: 'move', title: 'Ein Monat, ein Zug', text: 'Jeden Monat spielen Sie eine Karte. Vorschläge stehen hier im Zug, alle Aktionen darunter. Dann „Monat beenden“: Die Welt rechnet weiter, und ich berichte, was daraus geworden ist.' },
    when: (state, played) => played === 0 && !state.actionPlayed && !state.campaign.pendingDilemma,
  },
  {
    lesson: { id: 'decision', anchor: 'lead', title: 'Eine Entscheidung hält den Monat an', text: 'Oben wartet eine Entscheidung, die niemand für Sie trifft. Jede Möglichkeit sagt vorher, was sie kostet und wer sie Ihnen übelnimmt. Erst danach geht der Monat weiter.' },
    when: state => !!state.campaign.pendingDilemma,
  },
  {
    lesson: { id: 'motions', anchor: 'lead', title: 'Anträge der Opposition', text: 'Die Opposition stellt Anträge. Tun Sie nichts, stimmt Ihre Partei mit der Koalition. Stimmen Sie anders, freut das einen Flügel – und der Partner merkt es sich.' },
    when: state => !!state.world && pendingMotions(state.world).some(proposal => !motionView(state.world!, proposal).firewall),
  },
  {
    lesson: { id: 'report', anchor: 'briefing', title: 'Was der Monat gebracht hat', text: 'Die Monatsbilanz zeigt, was Ihre Züge bewirkt haben und warum. Hier oben öffnen Sie sie wieder; unter „Warum?“ steht zu jeder Zahl, woher sie kommt.' },
    when: (_state, played) => played >= 1,
  },
  {
    lesson: { id: 'team', anchor: 'team', title: 'Ihr Team ist Ihr Budget', text: 'Jede Person im Amt hat ein, zwei Aufträge im Monat: ein Gespräch mit denen, die über Ihren Entwurf entscheiden, ein Auftritt, Basisarbeit. Das kostet keinen Monat – aber Zeit, die sonst niemand hat.' },
    when: (state, played) => played >= 1 && !!state.world?.people && freeAssignments(state.world) > 0,
  },
  {
    lesson: { id: 'gm', anchor: 'gm', title: 'Sagen Sie mir, was Sie wollen', text: 'Sie müssen nicht aus der Liste wählen. Schreiben Sie „Ich möchte …“, und ich mache daraus Züge, die diese Welt kennt. Ob es durchkommt, entscheiden die anderen.' },
    when: (_state, played) => played >= 2,
  },
  // Situational: only when the world makes them matter (October 26).
  {
    lesson: { id: 'shock', anchor: 'briefing', situational: true, title: 'Ein Schock, den niemand gespielt hat', text: 'Ein Handelsstreit oder ein Preisschock wirkt über Monate: auf Exporte, Preise, Arbeitsplätze, den Haushalt und die Umfragen. Unter „Haushalt“ sehen Sie, wie weit er schon abgeklungen ist.' },
    when: state => !!state.world && (state.world.variables['trade.usTariff'] - (state.world.variables['reference.trade.usTariff'] ?? 0) >= 3 || state.world.variables['energy.price'] >= 110),
  },
  {
    lesson: { id: 'laender-budgets', anchor: 'briefing', situational: true, title: 'Wenn Ländern und Kommunen Geld fehlt', text: 'Knappe Kommunen investieren weniger, knappe Länder sparen an Schulen – und im Bundesrat werden die Landesregierungen empfindlich: Ein Entwurf, der ihnen Einnahmen nimmt, scheitert dann schneller.' },
    when: state => !!state.world && Math.max(state.world.variables['laender.stress'] ?? 0, state.world.variables['kommunen.stress'] ?? 0) >= 1,
  },
  {
    lesson: { id: 'power', anchor: 'briefing', situational: true, title: 'Machtfragen', text: 'Wer die Regeln des Wettbewerbs zu den eigenen Gunsten ändern will – Wahlrecht, Richterwahl, Rundfunk –, bekommt Proteste und verliert Wählerinnen, die Normen hoch halten. Das gilt auch für Ihre Partei.' },
    when: state => !!state.world && Object.keys(state.world.variables).some(id => id.startsWith('norms.') && state.world!.variables[id] >= 0.3),
  },
  {
    lesson: { id: 'eu', anchor: 'briefing', situational: true, title: 'Der Weg der EU', text: 'EU-Recht beschließen Kommission, Europäisches Parlament und Rat. Die Bundesregierung stößt an; im Rat zählt neben den Staaten ihre Bevölkerung. Das dauert länger als ein Bundesgesetz.' },
    when: state => (state.world?.proposals ?? []).some(proposal => proposal.status === 'pending' && (state.world!.procedures?.[proposal.procedure]?.stages ?? []).some(stage => stage.kind === 'commission')),
  },
  {
    lesson: { id: 'workshop', anchor: 'workshop', title: 'Eigene Gesetze', text: 'In der Werkstatt schreiben Sie selbst: jeden Satz, jeden Betrag einer geltenden Regel. Bevor Sie einbringen, sehen Sie, wer zustimmt, was es kostet und wer gewinnt. Es kostet keinen Monat, aber Gestaltungskraft.' },
    when: (state, played) => played >= 3 && !!state.world?.procedures,
  },
  {
    lesson: { id: 'delegate', anchor: 'end', title: 'Routine abgeben', text: 'Steht Ihre Linie, spielen die Berater ein paar Monate für Sie: die Karte, die sie empfehlen, Gespräche für Ihre Entwürfe. Sobald Sie gebraucht werden, geben sie zurück – mit einer Zusammenfassung.' },
    when: (state, played) => played >= 3 && !state.campaign.pendingDilemma,
  },
  {
    lesson: { id: 'goals', anchor: 'briefing', title: 'Woran Sie sich messen', text: 'Ihre Ziele stehen im Lagevortrag, mit dem heutigen Stand. Am Ende der Legislatur zählt, was davon erreicht ist – nicht, wie oft Sie recht hatten.' },
    when: (state, played) => played >= 4 && !!state.world?.goals?.length,
  },
  {
    lesson: { id: 'detail', anchor: 'move', title: 'Mehr sehen, wenn Sie wollen', text: 'Wer abstimmt und warum, welche Annahmen hinter einer Zahl stehen: Das zeigt die Detailstufe „Fortgeschritten“. Die Welt rechnet in jeder Stufe gleich.' },
    when: (_state, played) => played >= 5,
  },
];

/** The course: the lessons every player meets; the situational ones come only when the world calls for them. */
const COURSE = LESSONS.filter(entry => !entry.lesson.situational);
export const LESSON_COUNT = COURSE.length;

/**
 * Months the player has played (0 in the first month they can act). The world
 * of a full game starts at the formation, a month before the first move; the
 * player's goals are set in the first month they can act.
 */
export function monthsPlayed(state: GameState): number {
  const world = state.world;
  if (!world) return 0;
  const goals = world.goals ?? [];
  const first = Math.max(world.meta.startRound, goals.length ? Math.min(...goals.map(goal => goal.createdRound)) : world.meta.startRound);
  return Math.max(0, world.meta.round - first);
}

/** A month of one game, to give at most one new lesson a month. */
export const lessonMonth = (state: GameState): string => (state.world ? `${state.world.meta.start?.seed ?? ''}:${state.world.meta.round}` : '');

/**
 * The lesson to show now: the first one not seen whose situation holds, or
 * the one already dismissed this month (none then), or null. `lastMonth` is
 * the month in which the player last dismissed a lesson.
 */
export function nextLesson(state: GameState, seen: readonly string[], lastMonth: string | null): Lesson | null {
  if (!state.world || state.campaign.result) return null;
  if (lastMonth && lastMonth === lessonMonth(state)) return null;
  const played = monthsPlayed(state);
  return LESSONS.find(entry => !seen.includes(entry.lesson.id) && entry.when(state, played))?.lesson ?? null;
}

/** The position of a lesson in the course, for "Hinweis 2 von 9". */
export const lessonNumber = (id: string): number => COURSE.findIndex(entry => entry.lesson.id === id) + 1;
