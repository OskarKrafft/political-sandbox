/**
 * The month's moments (review of December 29, 2026): what the player worked towards and got, or lost, in the month just
 * past. The report's headline read the five key numbers alone, so the month in which the player's first law cleared the
 * Bundesrat was announced as „Ein ruhiger Monat.“, with the law on the third screen. A moment leads the report instead:
 * an own bill that became law or fell, and an own goal reached. Facts of the world only (vision 9.1: feedback
 * proportionate to what happened); nothing here is a score.
 */

import type { GameState } from '../types/game-state';
import type { Proposal, World } from '../types/world';
import { goalLines } from './briefing';
import { lawEffects, lawTiming } from './law-effects';
import { monthLabel } from './world/fiscal';
import { parameterChangeWords } from './world/changes';
import { atStage } from './world/legislation';

export interface LawMoment {
  kind: 'law' | 'lost';
  proposal: Proposal;
  title: string;
  /** What it changes, one line a rule. */
  content: string[];
  /** When a law starts to work („Wirkt ab nächstem Monat, voll ab April 2026“). */
  timing: string | null;
  /** The stations it took, in order, with the month each fell. */
  stations: { label: string; month: string; passed: boolean }[];
  /** The Bundestag's vote, where there was one. */
  vote: { yes: number; no: number } | null;
  /** How long the way was, or where it ended. */
  way: string;
}

export interface GoalMoment { kind: 'goal'; text: string }

export type MonthMoment = LawMoment | GoalMoment;

/** A law's rules against what they replaced, and when it works; a lost bill changes nothing. */
function contentOf(world: World, proposal: Proposal): Pick<LawMoment, 'content' | 'timing'> {
  const effects = lawEffects(world, proposal);
  if (!effects) return { content: [], timing: null };
  const content = effects.rules.flatMap(rule => {
    const institution = world.institutions[rule.institution];
    const definition = institution?.parameterDefinitions[rule.parameter];
    return definition ? [`${institution.label}: ${parameterChangeWords(definition.label, definition.unit, rule.from, rule.to, definition.min, definition.max)}`] : [];
  });
  return { content, timing: lawTiming(world, effects, Number.POSITIVE_INFINITY).text };
}

/** The moments of the month before the current one, the best first. */
export function monthMoments(state: GameState): MonthMoment[] {
  const world = state.world;
  if (!world) return [];
  // A month's decisions are recorded as the next one opens, as the month report reads them.
  const round = world.meta.round;
  const governs = (world.meta.governingParties as string[]).includes(world.meta.player);
  const laws: LawMoment[] = [];
  for (const proposal of world.proposals ?? []) {
    const last = proposal.record.at(-1);
    const procedure = world.procedures?.[proposal.procedure];
    if (proposal.author !== world.meta.player || proposal.status === 'pending' || last?.round !== round || !procedure) continue;
    // Karlsruhe's ruling on a law is no bill of the player's; an opposition's motion that falls is the rule, not a loss.
    if (procedure.stages.some(stage => stage.kind === 'court') || (proposal.status === 'failed' && !governs)) continue;
    const law = proposal.status === 'enacted';
    const months = round - 1 - proposal.createdRound;
    const bundestag = [...proposal.record].reverse().find(record => record.kind === 'bundestag' && record.votes)?.votes;
    laws.push({
      kind: law ? 'law' : 'lost', proposal, title: proposal.title, ...contentOf(world, proposal),
      stations: proposal.record.map(record => ({ label: procedure.stages[record.stage]?.label ?? '', month: monthLabel(world, record.round - 1), passed: record.passed })),
      vote: bundestag ? { yes: bundestag.yes, no: bundestag.no } : null,
      way: law
        ? months > 0 ? `Eingebracht im ${monthLabel(world, proposal.createdRound)}, nach ${months} ${months === 1 ? 'Monat' : 'Monaten'} am Ziel.` : 'Im selben Monat eingebracht und beschlossen.'
        : `Gescheitert ${atStage(procedure.stages[last.stage])}.`,
    });
  }
  const goals = goalLines(state).filter(line => line.pivotal && line.tone === 'positive').map((line): GoalMoment => ({ kind: 'goal', text: line.text.replace(/^Ziel jetzt erfüllt: /, '') }));
  return [...laws.filter(entry => entry.kind === 'law'), ...goals, ...laws.filter(entry => entry.kind === 'lost')];
}

/** The report's headline where a moment says more than the key numbers do. */
export function momentHeadline(moments: MonthMoment[]): { tone: 'good' | 'bad'; text: string } | null {
  const laws = moments.filter(entry => entry.kind === 'law').length;
  if (laws) return { tone: 'good', text: laws === 1 ? 'Dein Gesetz ist beschlossen.' : `${laws} deiner Gesetze sind beschlossen.` };
  if (moments.some(entry => entry.kind === 'goal')) return { tone: 'good', text: 'Du hast ein Ziel erreicht.' };
  const lost = moments.filter(entry => entry.kind === 'lost').length;
  if (lost) return { tone: 'bad', text: lost === 1 ? 'Dein Gesetz ist gescheitert.' : `${lost} deiner Gesetze sind gescheitert.` };
  return null;
}
