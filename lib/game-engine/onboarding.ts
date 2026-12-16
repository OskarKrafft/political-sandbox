/**
 * The chief of staff on a situation few games reach (vision 9.1: "Introduce
 * concepts when they become relevant, in plain language"): a shock nobody
 * played, Länder and towns short of money, a fight over the rules, the EU's
 * long road. Each speaks once, when the world first makes it matter.
 *
 * Since December 16, 2026 there is no course of interface lessons any more
 * (owner: the design must explain itself, "es muss den Weg nicht aktiv
 * zeigen"): what a screen is for is said by the screen. What remains here
 * explains the world, not the buttons.
 *
 * Presentation only: which notes a player has seen is kept per browser,
 * never in the save; the world computes the same with or without them, and a
 * note never chooses for the player.
 */

import type { GameState } from '../types/game-state';

/** Where in the month a lesson stands: next to what it explains. */
export type LessonAnchor = 'briefing';

export interface Lesson {
  id: string;
  anchor: LessonAnchor;
  title: string;
  /** At most about 40 words, in the chief of staff's voice. */
  text: string;
}

interface Entry { lesson: Lesson; when: (state: GameState) => boolean }

/** The notes in order of importance; each waits until its situation arises. */
const LESSONS: Entry[] = [
  {
    lesson: { id: 'shock', anchor: 'briefing', title: 'Ein Schock, den niemand gespielt hat', text: 'Ein Handelsstreit oder ein Preisschock wirkt über Monate: auf Exporte, Preise, Arbeitsplätze, den Haushalt und die Umfragen. Unter „Haushalt“ siehst du, wie weit er schon abgeklungen ist.' },
    when: state => !!state.world && (state.world.variables['trade.usTariff'] - (state.world.variables['reference.trade.usTariff'] ?? 0) >= 3 || state.world.variables['energy.price'] >= 110),
  },
  {
    lesson: { id: 'laender-budgets', anchor: 'briefing', title: 'Wenn Ländern und Kommunen Geld fehlt', text: 'Knappe Kommunen investieren weniger, knappe Länder sparen an Schulen – und im Bundesrat werden die Landesregierungen empfindlich: Ein Entwurf, der ihnen Einnahmen nimmt, scheitert dann schneller.' },
    when: state => !!state.world && Math.max(state.world.variables['laender.stress'] ?? 0, state.world.variables['kommunen.stress'] ?? 0) >= 1,
  },
  {
    lesson: { id: 'power', anchor: 'briefing', title: 'Machtfragen', text: 'Wer die Regeln des Wettbewerbs zu den eigenen Gunsten ändern will – Wahlrecht, Richterwahl, Rundfunk –, bekommt Proteste und verliert Wählerinnen, die Normen hoch halten. Das gilt auch für deine Partei.' },
    when: state => !!state.world && Object.keys(state.world.variables).some(id => id.startsWith('norms.') && state.world!.variables[id] >= 0.3),
  },
  {
    lesson: { id: 'eu', anchor: 'briefing', title: 'Der Weg der EU', text: 'EU-Recht beschließen Kommission, Europäisches Parlament und Rat. Die Bundesregierung stößt an; im Rat zählt neben den Staaten ihre Bevölkerung. Das dauert länger als ein Bundesgesetz.' },
    when: state => (state.world?.proposals ?? []).some(proposal => proposal.status === 'pending' && (state.world!.procedures?.[proposal.procedure]?.stages ?? []).some(stage => stage.kind === 'commission')),
  },
];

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
  return LESSONS.find(entry => !seen.includes(entry.lesson.id) && entry.when(state))?.lesson ?? null;
}
