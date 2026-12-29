/**
 * The situation assessment ("Lagebeurteilung"; owner, October 28: "if I look
 * at screens, I should know what I can do … the analysis is actually pointing
 * you towards a certain political action"). Each insight reads the world as
 * an analyst would — where the player stands against their goals and the lines
 * at which the world acts, which of their bills fail today and why, what the
 * budget leaves, where voters' concerns meet the party's strengths, what the
 * Länder decide — and ends in moves the game offers: a card, a talk, a draft,
 * a dossier. Read-only: nothing here changes the world, and nothing in the
 * world reads it.
 */

import type { GameState } from '../types/game-state';
import type { ActorAct, AssignmentTask, GoalCondition, IssueId, Proposal, World } from '../types/world';
import type { ActionDeckId } from '../game-data/action-cards';
import type { ActionCard } from '../types/game-state';
import { getCardBlockReason, menuDecks } from './action-availability';
import { describeCondition, describeTarget, evaluateGoal, goalVocabulary, isYesNo, measureRef, measureValue, formatMeasureValue, measureWords } from './goals';
import { numbers } from '../text/model-numbers';
import { monthsUntilElection, playerGoverns } from './Campaign';
import { atStage, previewProcedure } from './world/legislation';
import { forecastAgainst, forecastBaseline, type ForecastBaseline, type ForecastItem } from './world/forecast';
import { latestExplanation } from './world/explain';
import { monthLabel } from './world/fiscal';
import { suggestedTalk, teamOffices } from './team';
import { bundesratBlocs, landsView } from './laender-view';
import { upcomingLandElections } from './world/laender';
import { cockpitKpis } from './cockpit';
import { verbFor, withArticle } from './world/party-names';
import { budgetLean } from '../game-data/budget-events';

export type InsightArea = 'month' | 'legislation' | 'budget' | 'laender' | 'situation' | 'team';
export type InsightTone = 'danger' | 'warning' | 'opportunity' | 'notice' | 'progress';

export type InsightAction =
  | { kind: 'card'; card: ActionCard; deck: ActionDeckId; label: string; expected?: string }
  | { kind: 'talk'; person: string; proposal: string; actor: string; label: string }
  | { kind: 'assignment'; person?: string; task?: AssignmentTask; label: string }
  | { kind: 'workshop'; label: string }
  | { kind: 'intent'; text: string; label: string }
  | { kind: 'area'; view: InsightArea | 'why'; label: string };

export type InsightVisual =
  /** Where a number stands between where it began and where the player wants it, with the pace needed and the pace so far. */
  | { kind: 'track'; start: number; value: number; target: number; unit: string; digits: number; needed: number | null; recent: number | null }
  /** A number and the line at which the world acts. */
  | { kind: 'line'; value: number; line: number; min: number; max: number; perMonth: number | null; dangerAbove?: boolean; unit?: string; valueLabel?: string; lineLabel?: string }
  /** Votes for a bill at the stage where it fails, against the votes it needs. */
  | { kind: 'votes'; yes: number; required: number; total: number; body: string };

export interface Insight {
  id: string;
  area: InsightArea;
  tone: InsightTone;
  /** Lower is more urgent; insights are shown in this order. */
  rank: number;
  /** What the numbers say, in one sentence. */
  title: string;
  /** What follows from it, and what would change it. */
  detail: string;
  visual?: InsightVisual;
  actions: InsightAction[];
  /** The key number it concerns (for the gauge's explanation in the header). */
  metric?: string;
}

const de = (value: number, digits = 1) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const signed = (value: number, digits = 1) => `${value >= 0 ? '+' : '−'}${de(Math.abs(value), digits)}`;
const bn = (value: number) => `${de(value)} Mrd. €`;

/** The average change per month over the last `months` months of a variable (null without history). */
function recentPace(world: World, id: string, months = 3): number | null {
  const history = world.history[id];
  if (!history || history.length < 2) return null;
  const span = Math.min(months, history.length - 1);
  return (history.at(-1)! - history.at(-1 - span)!) / span;
}

/** The cards the player could play this month, with their acts. */
function playableCards(state: GameState): { card: ActionCard; deck: ActionDeckId; acts: ActorAct[] }[] {
  if (state.actionPlayed || state.campaign.pendingDilemma || state.campaign.result) return [];
  return (Object.entries(menuDecks(state.world)) as [ActionDeckId, ActionCard[]][]).flatMap(([deck, cards]) => cards
    .filter(card => card.execution.kind === 'immediate' && !getCardBlockReason(state, card))
    .map(card => ({ card, deck, acts: card.execution.kind === 'immediate' ? card.execution.outcome.acts : [] })));
}

/** Cards whose acts plausibly move a metric: a cheap filter before the forecast decides. */
function relevantTo(world: World, metric: string, acts: ActorAct[]): boolean {
  const partner = world.meta.partner;
  if (metric === 'coalition.stability' || metric.startsWith('satisfaction.')) {
    return acts.some(act => act.kind === 'interact' && act.target === partner && ['cooperation', 'consultation', 'concession'].includes(act.interaction));
  }
  if (metric.startsWith('members.')) return acts.some(act => act.kind === 'mobilise' || (act.kind === 'interact' && (act.target === 'wings' || world.actors[act.target]?.kind === 'wing')));
  return acts.some(act => act.kind === 'communicate' || act.kind === 'propose');
}

/**
 * Forecasts are the expensive part (each plays the world half a year ahead),
 * so they are kept per world: the baseline once, each card once, shared by
 * every number and by the levers. A world is never changed in place by the
 * game, so a world object's forecasts stay true. When `compute` is off, a
 * missing forecast is not made but noted as the next step (`assess`), so a
 * screen can make them one per tick and stay responsive.
 */
interface Forecasts { baseline?: ForecastBaseline; cards: Map<string, ForecastItem[]> }
const memo = new WeakMap<World, Forecasts>();
interface Budget { forecasts: number; compute: boolean; next: (() => void) | null }

function forecastsOf(world: World): Forecasts {
  let found = memo.get(world);
  if (!found) { found = { cards: new Map() }; memo.set(world, found); }
  return found;
}

/** The forecasts of these cards, or null when one is missing and may not be made now (the first missing one becomes the next step). */
function cardForecasts(world: World, entries: { card: ActionCard; deck: ActionDeckId; acts: ActorAct[] }[], budget: Budget): ForecastItem[][] | null {
  const known = forecastsOf(world);
  const baseline = () => known.baseline ?? (known.baseline = forecastBaseline(world));
  const one = (entry: (typeof entries)[number]) => {
    const key = `${entry.deck}:${entry.card.id}`;
    let items = known.cards.get(key);
    if (!items) { items = forecastAgainst(world, world.meta.player, entry.acts, baseline()); known.cards.set(key, items); }
    return items;
  };
  if (budget.compute) return entries.map(one);
  // Cards forecast already (here, or in the engine worker and handed over) need no baseline.
  const missing = entries.find(entry => !known.cards.has(`${entry.deck}:${entry.card.id}`));
  if (missing) {
    budget.next ??= known.baseline ? () => { one(missing); } : () => { baseline(); };
    return null;
  }
  return entries.map(one);
}

/**
 * The cards' forecasts made for this world so far, by `deck:card` (the
 * engine worker hands them to the screen with the assessment, December 23,
 * 2026).
 */
export function knownCardForecasts(world: World): [string, ForecastItem[]][] {
  return [...forecastsOf(world).cards];
}

/**
 * Takes the cards' forecasts the engine worker made for a copy of this world
 * (the same world: the same forecasts), so that the assessment and a lever
 * asked here make none of them again. A cache, not game state.
 */
export function adoptCardForecasts(world: World, forecasts: [string, ForecastItem[]][]): void {
  const known = forecastsOf(world);
  for (const [key, items] of forecasts) if (!known.cards.has(key)) known.cards.set(key, items);
}

/**
 * The best card for a metric this month, by the advisers' six-month forecast
 * against doing nothing (at most three candidates are forecast). Null when no
 * card moves it the right way, or while its forecasts are still to be made.
 */
function bestCardFor(state: GameState, metric: string, direction: 1 | -1, cards: ReturnType<typeof playableCards>, budget: Budget = { forecasts: 1, compute: true, next: null }): { card: ActionCard; deck: ActionDeckId; delta: number } | null {
  const world = state.world!;
  const candidates = cards.filter(entry => relevantTo(world, metric, entry.acts)).slice(0, 3);
  if (!candidates.length) return null;
  const forecasts = cardForecasts(world, candidates, budget);
  if (!forecasts) return null;
  const scored = candidates.map((entry, index) => ({ ...entry, delta: forecasts[index].find(item => item.metric === metric)?.delta ?? 0 }))
    .filter(entry => entry.delta * direction > 0.15)
    .sort((a, b) => b.delta * direction - a.delta * direction);
  return scored[0] ? { card: scored[0].card, deck: scored[0].deck, delta: scored[0].delta } : null;
}

/** The strongest pull on a metric last month, from the world's own trace. */
function strongestPull(world: World, metric: string, direction: 1 | -1): string | null {
  const explanation = latestExplanation(world, metric);
  const driver = explanation?.drivers.filter(entry => entry.value * direction > 0.05).sort((a, b) => Math.abs(b.value) - Math.abs(a.value))[0];
  return driver ? `${driver.label} ${numbers(signed(driver.value))}` : null;
}

// ------------------------------------------------------------------
// The player's goals: on course or not, and the pace it takes
// ------------------------------------------------------------------

function goalInsights(state: GameState, cards: ReturnType<typeof playableCards>, budget: Budget): Insight[] {
  const world = state.world!;
  const months = monthsUntilElection(state);
  const vocabulary = new Map(goalVocabulary(world).map(option => [option.ref, option]));
  const insights: Insight[] = [];
  for (const goal of world.goals ?? []) {
    if (evaluateGoal(state, goal).met) continue;
    const condition = goal.conditions.find(entry => entry.measure.kind !== 'term_completed' && !(() => { const value = measureValue(state, entry.measure); return value !== null && (entry.op === '>=' ? value >= entry.target : value <= entry.target); })());
    if (!condition) continue;
    const value = measureValue(state, condition.measure);
    const option = vocabulary.get(measureRef(condition.measure));
    if (value === null || !option) continue;
    const direction: 1 | -1 = condition.op === '>=' ? 1 : -1;
    const digits = option.unit === '%' ? 1 : /0–1$/.test(option.unit) ? 2 : 0;
    const gap = Math.abs(condition.target - value);
    const name = goal.text.replace(/[.!]+$/, '');
    if (condition.measure.kind === 'parameter') {
      // A rule the player wants changed: only a law gets there.
      insights.push({
        id: `goal:${goal.id}`, area: 'month', tone: 'warning', rank: 30, metric: undefined,
        title: `„${name}“: ${option.label.replace(/^[^:]*: /, '')} heute ${measureWords(world, option, value)}, Ziel ${describeTarget(world, condition)}.`,
        detail: 'Das ändert nur ein Gesetz. In der Gesetzeswerkstatt siehst du vor dem Einbringen, wer zustimmt und was es kostet.',
        actions: [{ kind: 'workshop', label: 'Gesetzentwurf schreiben' }],
      });
      continue;
    }
    if (condition.measure.kind !== 'variable') continue;
    const id = condition.measure.variable;
    if (isYesNo(option.unit)) {
      // Either the case or not: no pace to measure.
      insights.push({
        id: `goal:${goal.id}`, area: 'month', tone: 'warning', rank: 30, metric: id,
        title: `„${name}“ ist noch nicht erreicht.`, detail: `Ziel: ${describeCondition(world, condition)}.`,
        actions: [{ kind: 'area', view: 'why', label: 'Warum bewegt es sich?' }],
      });
      continue;
    }
    const start = world.history[id]?.[0] ?? value;
    const needed = months > 0 ? (condition.target - value) / months : null;
    const recent = recentPace(world, id);
    const onCourse = needed !== null && recent !== null && recent * direction >= needed * direction * 0.9;
    const actions: InsightAction[] = [];
    if (budget.forecasts > 0 && ['gov.approval', `poll.${world.meta.player}`, `members.${world.meta.player}`, 'coalition.stability'].includes(id)) {
      budget.forecasts--;
      const best = bestCardFor(state, id, direction, cards, budget);
      if (best) actions.push({ kind: 'card', card: best.card, deck: best.deck, label: `Spielen: ${best.card.name}`, expected: `laut Prognose ${signed(best.delta, digits)}${option.unit === '%' ? ' Punkte' : ''} in sechs Monaten` });
    }
    if (id.startsWith('problem.')) {
      const issue = id.slice('problem.'.length);
      actions.push({ kind: 'intent', text: `… den Problemdruck bei ${world.issues[issue]?.label ?? issue} senken`, label: 'Den Game Master fragen' });
    }
    actions.push({ kind: 'area', view: 'why', label: 'Warum bewegt es sich?' });
    const pull = strongestPull(world, id, direction === 1 ? -1 : 1);
    // A problem's pressure and a course have no unit of their own: said in words, the numbers on tap and on the 0–100
    // scale of the Lagebild (owner's ballot, December 3: model values in words). "Umfrage SPD" says itself with a percentage.
    const problem = id.startsWith('problem.') ? world.issues[id.slice('problem.'.length)] : undefined;
    const course = id.startsWith('policy.') ? world.issues[id.slice('policy.'.length)] : undefined;
    const abstract = !!problem || !!course;
    const target = describeTarget(world, condition);
    const bound = condition.op === '>=' ? 'mindestens' : 'höchstens';
    const subject = problem ? `Druck bei ${problem.problemLabel}` : course ? `Kurs bei ${course.label}` : option.unit === '%' ? '' : option.label.replace(/^[^:]*: /, '');
    const now = abstract || option.unit === 'Index 0–100' ? `${subject} heute ${measureWords(world, option, value)}` : `${subject ? `${subject} ` : ''}${formatMeasureValue(option, value)}, Ziel ${bound} ${formatMeasureValue(option, condition.target)}`;
    const per = option.unit === '%' || option.unit === 'Index 0–100' ? ' Punkte' : '';
    let pace: string;
    if (abstract && needed !== null) {
      const who = problem ? 'der Druck' : 'der Kurs';
      const way = problem ? (needed < 0 ? 'sinken' : 'steigen') : `weiter Richtung „${needed > 0 ? course!.highPole : course!.lowPole}“ rücken`;
      const fast = recent !== null && recent * Math.sign(needed) >= Math.abs(needed) * 0.9;
      const lately = recent === null ? '' : Math.abs(recent) < 0.0005 ? `; zuletzt ${problem ? 'stand er still' : 'bewegte er sich kaum'}`
        : recent * Math.sign(needed) > 0 ? `; zuletzt tat er das ${fast ? 'schnell genug' : 'zu langsam'}`
          : `; zuletzt ${problem ? (recent > 0 ? 'stieg er' : 'sank er') : 'rückte er in die andere Richtung'}`;
      pace = `Dafür müsste ${who} bis zur Wahl stetig ${way}${lately} ${numbers(`nötig ${signed(needed * 100, 1)}${recent !== null ? `, zuletzt ${signed(recent * 100, 1)}` : ''} Punkte im Monat`)}.`;
    } else {
      pace = needed !== null ? `Bis zur Wahl braucht es ${signed(needed, digits + 1)}${per} im Monat${recent !== null ? `, zuletzt waren es ${signed(recent, digits + 1)}${per}` : ''}.` : `Es fehlen ${de(gap, digits)}.`;
    }
    const scale = abstract ? 100 : 1;
    insights.push({
      id: `goal:${goal.id}`, area: 'month', tone: onCourse ? 'progress' : 'warning', rank: onCourse ? 60 : 25, metric: id,
      title: onCourse ? `„${name}“ ist auf Kurs: ${now}.` : `„${name}“: ${now} – im bisherigen Tempo reicht es nicht.`,
      detail: [
        abstract || option.unit === 'Index 0–100' ? `Ziel: ${target}.` : '',
        pace,
        pull ? `Am stärksten dagegen wirkte zuletzt: ${pull}.` : '',
      ].filter(Boolean).join(' '),
      visual: { kind: 'track', start: start * scale, value: value * scale, target: condition.target * scale, unit: option.unit === '%' ? ' %' : '', digits: abstract ? 0 : digits, needed: needed === null ? null : needed * scale, recent: recent === null ? null : recent * scale },
      actions,
    });
  }
  return insights;
}

// ------------------------------------------------------------------
// The lines at which the world acts: the coalition, the members
// ------------------------------------------------------------------

function dangerInsights(state: GameState, cards: ReturnType<typeof playableCards>, budget: Budget): Insight[] {
  const world = state.world!;
  const insights: Insight[] = [];
  for (const kpi of cockpitKpis(state)) {
    const danger = kpi.meter.danger;
    if (!danger) continue;
    const pace = recentPace(world, kpi.id);
    const room = kpi.value - danger.at;
    // The other side's line (in opposition: the government's coalition near breaking) is no danger to the player, and whether it is a chance is theirs to decide: a notice.
    if (kpi.rival) {
      if (room > 15) continue;
      insights.push({
        id: `notice:${kpi.id}`, area: 'month', tone: 'notice', rank: 5, metric: kpi.id,
        title: `${kpi.label}: nur noch ${Math.round(kpi.value)} – ${Math.max(0, Math.round(room))} Punkte bis zum Bruch.`,
        detail: `${danger.text} Strittige Anträge, Kritik in den Medien und Angebote an den Juniorpartner schwächen die Regierung; Zusammenarbeit stützt sie. Was du willst, entscheidest du.`,
        visual: { kind: 'line', value: kpi.value, line: danger.at, min: 0, max: 100, perMonth: pace },
        actions: [{ kind: 'area', view: 'why', label: 'Was zieht daran?' }],
      });
      continue;
    }
    const monthsLeft = pace !== null && pace < -0.05 ? room / -pace : null;
    if (room > 25 && !(monthsLeft !== null && monthsLeft < 12)) continue;
    const actions: InsightAction[] = [];
    if (budget.forecasts > 0) {
      budget.forecasts--;
      const best = bestCardFor(state, kpi.id, 1, cards, budget);
      if (best) actions.push({ kind: 'card', card: best.card, deck: best.deck, label: `Spielen: ${best.card.name}`, expected: `laut Prognose ${signed(best.delta, 0)} Punkte in sechs Monaten` });
    }
    if (kpi.id.startsWith('members.')) {
      const free = world.people ? teamOffices(world).find(entry => entry.person && entry.free > 0) : null;
      if (free?.person) actions.push({ kind: 'assignment', person: free.person.id, task: { kind: 'base', target: 'members' }, label: `${free.person.name}: Basisarbeit mit den Mitgliedern` });
    }
    actions.push({ kind: 'area', view: 'why', label: 'Was zieht daran?' });
    const pull = strongestPull(world, kpi.id, -1);
    insights.push({
      id: `danger:${kpi.id}`, area: 'month', tone: room <= 10 || (monthsLeft !== null && monthsLeft <= 4) ? 'danger' : 'warning', rank: room <= 10 ? 0 : 10, metric: kpi.id,
      title: `${kpi.label} ${Math.round(kpi.value)}${monthsLeft !== null ? ` – im Tempo der letzten Monate in etwa ${Math.max(1, Math.round(monthsLeft))} ${Math.round(monthsLeft) === 1 ? 'Monat' : 'Monaten'} an der Grenze` : ` – noch ${Math.round(room)} Punkte bis zur Grenze`}.`,
      detail: `${danger.text}${pull ? ` Am stärksten zog zuletzt: ${pull}.` : ''}`,
      visual: { kind: 'line', value: kpi.value, line: danger.at, min: 0, max: 100, perMonth: pace },
      actions,
    });
  }
  return insights;
}

// ------------------------------------------------------------------
// The player's bills: where each would fail today, and what could save it
// ------------------------------------------------------------------

function billInsights(state: GameState): Insight[] {
  const world = state.world!;
  if (!world.procedures) return [];
  const talk = world.people && !state.campaign.pendingDilemma ? suggestedTalk(world) : null;
  const insights: Insight[] = [];
  for (const proposal of (world.proposals ?? []).filter(entry => entry.status === 'pending' && entry.author === world.meta.player)) {
    // The stages still to come: `previewProcedure` leaves out those already decided.
    const failed = previewProcedure(world, proposal).find(record => !record.passed);
    if (!failed) continue;
    const stage = world.procedures[proposal.procedure]?.stages[failed.stage];
    const actions: InsightAction[] = [];
    if (talk && talk.proposal.id === proposal.id) actions.push({ kind: 'talk', person: talk.person.id, proposal: proposal.id, actor: talk.actor, label: `Gespräch: ${talk.person.name} mit ${talk.actorName}` });
    actions.push({ kind: 'area', view: 'legislation', label: 'Entwurf ansehen, ändern, Tauschgeschäft suchen' });
    const votes = failed.votes;
    insights.push({
      id: `bill:${proposal.id}`, area: 'legislation', tone: 'warning', rank: 15,
      title: `„${proposal.title}“ scheitert nach heutigem Stand ${stage ? atStage(stage) : 'im Verfahren'}${votes ? `: ${votes.yes} von ${votes.required} nötigen Stimmen` : ''}.`,
      detail: `${failed.note}${talk && talk.proposal.id === proposal.id && talk.risk ? ` ${talk.risk}.` : ''} Ein Gespräch zählt bei dieser Entscheidung; eine Änderung des Entwurfs kann den Preis zahlen.`,
      ...(votes ? { visual: { kind: 'votes' as const, yes: votes.yes, required: votes.required, total: votes.total, body: stage?.kind === 'bundesrat' ? 'Bundesrat' : stage?.kind === 'bundestag' ? 'Bundestag' : 'Stimmen' } } : {}),
      actions,
    });
  }
  return insights;
}

// ------------------------------------------------------------------
// The budget: what the debt brake leaves this year and next
// ------------------------------------------------------------------

function budgetInsights(state: GameState): Insight[] {
  const world = state.world!;
  const v = world.variables;
  if (v['budget.allowed'] === undefined || !playerGoverns(world)) return [];
  const gap = (v['budget.borrowing'] ?? 0) - (v['budget.allowed'] ?? 0);
  const room = v['budget.room'] ?? 0;
  const inForce = (world.institutions.debt_brake?.effective.inForce ?? 1) >= 0.5;
  if (!inForce) return [];
  if (gap > 0.5) {
    // What the partner refuses follows its own line (December 23, 2026: „die Union lehnt größere Steuererhöhungen ab“ in a government without the Union).
    const partner = world.meta.partner && world.meta.partner !== world.meta.player ? world.meta.partner : null;
    const lean = budgetLean(world, partner);
    const name = partner ? world.actors[partner]?.displayName ?? partner : '';
    const refuses = (wanted: 'cuts' | 'revenue'): string =>
      partner && lean === wanted ? ` (${withArticle(name, 'nominative')} ${verbFor(name, 'lehnt', 'lehnen')} größere ${wanted === 'cuts' ? 'Steuererhöhungen' : 'Kürzungen'} ab)` : '';
    return [{
      id: 'budget:gap', area: 'budget', tone: 'warning', rank: 20,
      title: `Der Haushalt reißt die Schuldenbremse um ${bn(gap)}.`,
      detail: `Jeder neue Ausgabenwunsch muss gegenfinanziert werden: über Einnahmen${refuses('cuts')}, Kürzungen${refuses('revenue')}, eine Ausnahme der Schuldenbremse (Notlage) oder ihre Reform (Zweidrittelmehrheit). Die Gesetzeswerkstatt zeigt für jeden Weg Kosten, Gewinner und Mehrheiten.`,
      visual: { kind: 'line', value: v['budget.borrowing'], line: v['budget.allowed'], min: 0, max: Math.max(v['budget.borrowing'], v['budget.allowed']) * 1.15, perMonth: null, dangerAbove: true, unit: ' Mrd. €', valueLabel: 'Kreditaufnahme', lineLabel: 'erlaubt' },
      actions: [{ kind: 'workshop', label: 'Gegenfinanzierung entwerfen' }, { kind: 'area', view: 'budget', label: 'Haushalt ansehen' }],
    }];
  }
  if (room > 2) {
    return [{
      id: 'budget:room', area: 'budget', tone: 'opportunity', rank: 55,
      title: `Spielraum unter der Schuldenbremse: ${bn(room)} in diesem Jahr.`,
      detail: 'Genug für ein Programm, ohne Steuern zu erhöhen. Was es Wählergruppen bringt und wer zustimmt, zeigt die Gesetzeswerkstatt vor dem Einbringen.',
      actions: [{ kind: 'workshop', label: 'Programm entwerfen' }],
    }];
  }
  return [];
}

// ------------------------------------------------------------------
// Voters' concerns against the party's strengths
// ------------------------------------------------------------------

/**
 * Per issue, the player's competence against the rival voters trust most on it
 * (the Lagebild draws it; the assessment reads strengths and weaknesses from it).
 */
export interface IssueStanding { issue: string; salience: number; own: number; rival: string | null; rivalValue: number }

export function issueStandings(world: World): IssueStanding[] {
  const player = world.meta.player;
  const parties = Object.keys(world.actors).filter(id => id !== player && world.variables[`poll.${id}`] !== undefined);
  return Object.keys(world.issues).map(issue => {
    const salience = world.variables[`salience.${issue}`] ?? 0;
    const own = world.variables[`competence.${player}.${issue}`] ?? 0;
    const rival = parties.filter(id => world.variables[`competence.${id}.${issue}`] !== undefined)
      .sort((a, b) => world.variables[`competence.${b}.${issue}`] - world.variables[`competence.${a}.${issue}`] || a.localeCompare(b))[0] ?? null;
    return { issue, salience, own, rival, rivalValue: rival ? world.variables[`competence.${rival}.${issue}`] : 0 };
  });
}

function issueInsights(state: GameState, cards: ReturnType<typeof playableCards>): Insight[] {
  const world = state.world!;
  const player = world.meta.player;
  const rows = issueStandings(world).filter(row => row.salience > 0 && row.rival).sort((a, b) => b.salience - a.salience).slice(0, 5);
  const insights: Insight[] = [];
  const strength = rows.find(row => row.own - row.rivalValue >= 0.05);
  if (strength) {
    const label = world.issues[strength.issue].label;
    const card = cards.find(entry => entry.acts.some(act => act.kind === 'communicate' && Array.isArray(act.issues) && act.issues.includes(strength.issue as IssueId)));
    insights.push({
      id: `issue:strength:${strength.issue}`, area: 'situation', tone: 'opportunity', rank: 50,
      // The model's competence values back the words; they stay one tap away (owner's ballot, December 3).
      title: `${label} gehört zu den Themen, die Wählern am wichtigsten sind – und dort traut man ${withArticle(world.actors[player]?.displayName ?? player, 'dative')} mehr zu als ${withArticle(world.actors[strength.rival!]?.displayName ?? strength.rival!, 'dative')} ${numbers(`Kompetenz ${de(strength.own, 2)} zu ${de(strength.rivalValue, 2)}`)}.`,
      detail: 'Eine Botschaft oder ein Gesetz auf diesem Thema zahlt doppelt: Es zählt viel, und es zahlt auf dein Konto.',
      actions: [
        ...(card ? [{ kind: 'card' as const, card: card.card, deck: card.deck, label: `Spielen: ${card.card.name}` }] : []),
        { kind: 'intent', text: `… beim Thema ${label} einen eigenen Akzent setzen`, label: 'Den Game Master fragen' },
      ],
    });
  }
  const weakness = rows.slice(0, 3).find(row => row.rivalValue - row.own >= 0.1);
  if (weakness) {
    const label = world.issues[weakness.issue].label;
    insights.push({
      id: `issue:weakness:${weakness.issue}`, area: 'situation', tone: 'warning', rank: 45,
      title: `${label} drängt – und dort ${verbFor(world.actors[weakness.rival!]?.displayName ?? weakness.rival!, 'liegt', 'liegen')} ${withArticle(world.actors[weakness.rival!]?.displayName ?? weakness.rival!, 'nominative')} in der Kompetenz klar vorn ${numbers(`Kompetenz ${de(weakness.own, 2)} zu ${de(weakness.rivalValue, 2)}`)}.`,
      detail: 'Solange das Thema oben steht, zahlt es auf den Gegner ein; entweder du besetzt es mit einem eigenen Vorhaben, oder du lenkst die Aufmerksamkeit auf deine Stärken.',
      actions: [{ kind: 'intent', text: `… beim Thema ${label} Kompetenz zeigen`, label: 'Den Game Master fragen' }, { kind: 'area', view: 'situation', label: 'Lagebild ansehen' }],
    });
  }
  return insights;
}

// ------------------------------------------------------------------
// The Länder: the Bundesrat's arithmetic and the Landtag elections ahead
// ------------------------------------------------------------------

function laenderInsights(state: GameState): Insight[] {
  const world = state.world!;
  if (!world.procedures) return [];
  const insights: Insight[] = [];
  const soon = upcomingLandElections(world).filter(entry => entry.round - world.meta.round <= 4);
  if (soon.length) {
    const names = soon.map(entry => `${entry.name} (${monthLabel(world, entry.round)}, ${entry.votes} Stimmen im Bundesrat)`).join(', ');
    insights.push({
      id: 'laender:elections', area: 'laender', tone: 'warning', rank: 35,
      title: `Bald wählen ${soon.length === 1 ? 'die Wählerinnen und Wähler in' : ''} ${names}.`,
      detail: `Was dort entschieden wird, verschiebt den Bundesrat und gilt als Urteil über die Bundespolitik. Dein bundesweiter Stand und ${playerGoverns(world) ? 'deine Regierungsbilanz' : 'deine Oppositionsarbeit'} wirken dort mit; ein Auftritt deiner Leute zu dem Thema, das im Land drängt, hilft.`,
      actions: [{ kind: 'area', view: 'laender', label: 'Länder ansehen' }],
    });
  }
  if (playerGoverns(world)) {
    const blocs = bundesratBlocs(world);
    if (blocs.coalition < blocs.majority) {
      const swing = landsView(world).filter(land => land.bloc === 'mixed').sort((a, b) => b.votes - a.votes).slice(0, 3);
      insights.push({
        id: 'laender:bundesrat', area: 'laender', tone: 'warning', rank: 40,
        title: `Im Bundesrat fehlen dir ${blocs.majority - blocs.coalition} sichere Stimmen für Zustimmungsgesetze.`,
        detail: `${blocs.coalition} von ${blocs.majority} nötigen Stimmen kommen aus Ländern, die nur deine Koalition regiert. Entscheidend sind Länder, in denen andere mitregieren${swing.length ? ` – die größten: ${swing.map(land => `${land.name} (${land.votes})`).join(', ')}` : ''}. Ein Zustimmungsgesetz braucht deren Interessen: Einnahmen der Länder, Kosten, Zuständigkeiten.`,
        visual: { kind: 'votes', yes: blocs.coalition, required: blocs.majority, total: blocs.total, body: 'Bundesrat' },
        actions: [{ kind: 'area', view: 'laender', label: 'Wie die Länder heute stimmen würden' }],
      });
    }
  }
  return insights;
}

/** What the player tells the Game Master they want, per key number (the start of a sentence they finish). */
const LEVER_AIMS: Record<string, string> = {
  poll: '… in den Umfragen zulegen',
  gov: '… die Zustimmung zur Regierung heben',
  members: '… die eigene Basis hinter mich bringen',
  coalition: '… die Koalition stabilisieren',
};

/**
 * What moves one key number now ("Warum?" asks why it changed; the next
 * question is what to do about it): the world's own trace of last month's
 * pulls on it, and the card that would lift it most by the advisers'
 * six-month forecast. Null when the number has no trace yet.
 */
export function leverFor(state: GameState, metric: string): Insight | null {
  const world = state.world;
  if (!world || state.campaign.result) return null;
  const explanation = latestExplanation(world, metric);
  if (!explanation) return null;
  const best = bestCardFor(state, metric, 1, playableCards(state));
  const against = strongestPull(world, metric, -1);
  const behind = strongestPull(world, metric, 1);
  const unit = metric.startsWith('poll.') ? ' Punkte' : '';
  const actions: InsightAction[] = best ? [{ kind: 'card', card: best.card, deck: best.deck, label: `Spielen: ${best.card.name}`, expected: `laut Prognose ${signed(best.delta, 1)}${unit} in sechs Monaten` }] : [];
  const aim = LEVER_AIMS[metric.split('.')[0]];
  if (aim) actions.push({ kind: 'intent', text: aim, label: 'Den Game Master fragen' });
  return {
    id: `lever:${metric}`, area: 'month', tone: best ? 'opportunity' : 'warning', rank: 50, metric,
    title: best
      ? `Am meisten hebt diese Zahl in diesem Monat: ${best.card.name}.`
      : state.campaign.pendingDilemma ? 'Zuerst die politische Entscheidung dieses Monats; danach rechnet die Prognose, welche Karte diese Zahl am meisten hebt.'
        : state.actionPlayed ? 'Dein Zug für diesen Monat ist gespielt; die nächste Gelegenheit kommt mit dem neuen Monat.'
          : 'Keine Karte dieses Monats hebt diese Zahl spürbar – hier wirken Gesetze, Gespräche und die Lage.',
    detail: [
      behind ? `Dafür wirkte zuletzt am stärksten: ${behind}.` : '',
      against ? `Dagegen: ${against}.` : '',
      'Die Prognose spielt jede Karte sechs Monate weiter und vergleicht mit „nichts tun“.',
    ].filter(Boolean).join(' '),
    actions,
  };
}

/**
 * The situation assessment, most urgent first. `forecasts` bounds the
 * numbers for which the best card is searched (each search forecasts up to
 * three cards half a year ahead; forecasts are kept per world).
 */
export function insights(state: GameState, options: { forecasts?: number } = {}): Insight[] {
  return assess(state, { ...options, compute: true }).items;
}

/**
 * The assessment for a screen that must stay responsive: with `compute` off it
 * uses only forecasts already made and returns the next missing one as `next`
 * (one forecast run, about a tenth of a second); call it, then assess again,
 * until `next` is null — the result is then the same as `insights`.
 */
export function assess(state: GameState, options: { forecasts?: number; compute?: boolean } = {}): { items: Insight[]; next: (() => void) | null } {
  const world = state.world;
  if (!world || state.campaign.result) return { items: [], next: null };
  const cards = playableCards(state);
  const budget: Budget = { forecasts: options.forecasts ?? 2, compute: options.compute ?? false, next: null };
  const items = [
    ...dangerInsights(state, cards, budget),
    ...billInsights(state),
    ...goalInsights(state, cards, budget),
    ...budgetInsights(state),
    ...laenderInsights(state),
    ...issueInsights(state, cards),
  ].sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id));
  return { items, next: budget.next };
}

export type { GoalCondition, Proposal };
