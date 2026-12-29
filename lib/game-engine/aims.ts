/**
 * The month's move as aims (gap G67): what the player wants to achieve first, then which moves lead there. The full menu
 * sorts the same cards by who handles them („Regierungsgeschäfte“, „Medien & Öffentlichkeit“), which tells a player what
 * a card is but not what it is for; the opposition's moves have been aims since December 28, 2026. Which aim a card
 * serves is read from its acts (a bill, a gesture to the partner, a word to the party or to the public), never authored
 * per card, so a new card finds its place by itself. A card may serve two aims. A projection: the rules that open or
 * close a card stay in `action-availability.ts`.
 */

import type { ActionCard, GameState } from '../types/game-state';
import type { ActorAct, World, WorldChange } from '../types/world';
import type { BillDraft } from './bills';
import { OPPOSITION_CARD_IDS } from '../game-data/opposition-cards';
import { actionMenu, type MenuEntry } from './action-availability';
import { evaluateGoal } from './goals';
import { blockSentence } from './reason-words';
import { previewPlay } from './play-preview';
import { cockpitKpis } from './cockpit';
import { bodyPhrase } from './plain-words';
import { asSentence, changeImpact, type ProcedurePreview } from './world/legislation';
import { subjectName, verbFor, withArticle } from './world/party-names';

export type AimId = 'law' | 'bold' | 'coalition' | 'party' | 'public';

export interface AimMove {
  card: ActionCard;
  /** Why it cannot be played now. */
  closed: string | null;
  /** How its bill would fare today; null for a move without a bill. */
  preview: ProcedurePreview | null;
  /** The player's goals its rules bear on. */
  goals: string[];
}

export interface Aim {
  id: AimId;
  title: string;
  /** Where the player stands on it today, in one sentence. */
  standing: string;
  /** The world gives a reason to act on it now. */
  urgent: boolean;
  /** Playable now first, then the closed ones with their reason. */
  moves: AimMove[];
}

const actsOf = (card: ActionCard): ActorAct[] => (card.execution.kind === 'immediate' ? card.execution.outcome.acts : []);
const changesOf = (acts: ActorAct[]): WorldChange[] => acts.flatMap(act => (act.kind === 'propose' ? act.changes : []));

/** The gestures that bring a partner closer. */
const FRIENDLY = new Set<string>(['cooperation', 'consultation', 'concession']);

/** The aims a card's acts serve. */
function aimsOf(world: World, card: ActionCard, preview: ProcedurePreview | null, governs: boolean): AimId[] {
  const acts = actsOf(card);
  const aims = new Set<AimId>();
  if (preview) aims.add(governs && !preview.passes ? 'bold' : 'law');
  for (const act of acts) {
    if (act.kind === 'interact' && act.target === 'wings') aims.add('party');
    if (governs && act.kind === 'interact' && act.target === world.meta.partner && FRIENDLY.has(act.interaction)) aims.add('coalition');
    if (!preview && act.kind === 'communicate') aims.add(act.channel === 'party' ? 'party' : 'public');
  }
  // The press release's text is the player's own: its acts exist only once it is written.
  if (card.execution.kind === 'module') aims.add('public');
  if (!aims.size) aims.add('public');
  return [...aims];
}

/** The player's open goals whose issue or rule a set of changes bears on (whether it helps is the forecast's to say). */
function touchedGoals(state: GameState, world: World, changes: WorldChange[]): string[] {
  if (!changes.length || !world.goals?.length) return [];
  const impact = changeImpact(world, changes);
  return world.goals.filter(goal => !evaluateGoal(state, goal).met && goal.conditions.some(({ measure }) => {
    if (measure.kind === 'parameter') return impact.parameters.some(entry => entry.institution === measure.institution && entry.parameter === measure.parameter);
    const issue = measure.kind === 'variable' ? measure.variable.match(/^(?:problem|policy)\.(.+)$/)?.[1] : undefined;
    return !!issue && Math.abs(impact.course[issue] ?? 0) > 1e-6;
  })).map(goal => goal.text);
}

/** Who votes how, without the count in front („149 Ja, 480 Nein, 1 Enthaltung; nötig: 315 …“ says less than the names). */
const voters = (note: string | undefined): string | undefined => note?.replace(/^\d+ Ja, .*?(?=Dafür: )/, 'Zu wenige sind dafür. ');

/** Whether a move's bill would pass today, for a player who does not know the procedures. */
export function moveChance(preview: ProcedurePreview): { passes: boolean; short: string; text: string } {
  if (preview.passes) {
    const risk = preview.risks[0] ? ' Das Verfassungsgericht könnte es später kippen.' : '';
    return { passes: true, short: preview.risks[0] ? 'Hätte heute eine Mehrheit, ist aber angreifbar' : 'Hätte heute eine Mehrheit', text: `Heute käme das Gesetz überall durch. Bis zum Beschluss dauert es rund ${preview.months} ${preview.months === 1 ? 'Monat' : 'Monate'}.${risk}` };
  }
  const where = bodyPhrase(preview);
  const blocker = preview.note?.match(/^(.+?) blockiert: (.+?)\.?$/);
  const why = blocker ? blockSentence(blocker[1], blocker[2], '') : asSentence(voters(preview.note) ?? 'Dort fehlt die Mehrheit');
  return { passes: false, short: `Würde heute ${where} scheitern`, text: `Heute würde das Gesetz ${where} scheitern. ${why}` };
}

/** A card's bill as a draft the workshop can open, to change it before it goes in. */
export function draftOf(world: World, card: ActionCard): BillDraft | null {
  const { parameters } = changeImpact(world, changesOf(actsOf(card)));
  return parameters.length ? { changes: parameters.map(entry => ({ institution: entry.institution, parameter: entry.parameter, value: entry.to })) } : null;
}

const count = (n: number, one: string, many: string) => `${n === 1 ? one : `${n} ${many}`}`;

/** The aims open to the player this month, each with its moves. The opposition's own three stand in `OppositionMoves`. */
export function monthAims(state: GameState): Aim[] {
  const world = state.world;
  if (!world) return [];
  const governs = (world.meta.governingParties as string[]).includes(world.meta.player);
  const own = new Set<string>(OPPOSITION_CARD_IDS);
  const entries = Object.values(actionMenu(state)).flat().filter((entry: MenuEntry) => !entry.governmentOnly && !own.has(entry.card.id)
    // A reform that is law, or a bill already under way, is no move: it lies on the desk or in Vorhaben.
    && entry.reform !== 'enacted' && entry.reform !== 'pending');
  const moves = new Map<AimId, AimMove[]>();
  for (const entry of entries) {
    const acts = actsOf(entry.card);
    const closed = entry.waiting ? null : entry.blocked;
    const preview = previewPlay(world, acts)[0] ?? null;
    const move: AimMove = { card: entry.card, closed, preview, goals: touchedGoals(state, world, changesOf(acts)) };
    for (const aim of aimsOf(world, entry.card, preview, governs)) moves.set(aim, [...(moves.get(aim) ?? []), move]);
  }
  const kpi = (prefix: string) => cockpitKpis(state).find(entry => entry.id.startsWith(prefix));
  const partner = governs && world.meta.partner && !world.meta.coalitionEndedBy ? world.actors[world.meta.partner]?.displayName ?? world.meta.partner : null;

  const aim = (id: AimId, title: string, standing: string, urgent = false): Aim | null => {
    const list = moves.get(id) ?? [];
    if (!list.some(move => !move.closed)) return null;
    // Playable first; among them the ones that bear on a goal.
    const rank = (move: AimMove) => (move.closed ? 2 : move.goals.length ? 0 : 1);
    return { id, title, standing, urgent, moves: [...list].sort((a, b) => rank(a) - rank(b)) };
  };
  const open = (id: AimId) => (moves.get(id) ?? []).filter(move => !move.closed).length;

  const members = kpi('members.');
  const mood = partner ? kpi('satisfaction.') : undefined;
  const stability = partner ? kpi('coalition.stability') : undefined;
  const poll = kpi('poll.');
  const reference = poll?.meter.reference?.at;
  const gap = poll && reference !== undefined ? Math.round((poll.value - reference) * 10) / 10 : null;
  const percent = (value: number) => value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  return [
    aim('law', governs ? 'Ein Gesetz durchbringen' : 'Zeigen, was du anders machen würdest',
      governs ? count(open('law'), 'Ein Vorhaben hätte heute eine Mehrheit.', 'Vorhaben hätten heute eine Mehrheit.') : 'Eigene Anträge haben es schwer. Aber alle müssen dazu abstimmen.'),
    aim('bold', 'Für etwas Großes kämpfen', count(open('bold'), 'Einem Vorhaben fehlt heute noch die Mehrheit. Du kannst es trotzdem versuchen.', 'Vorhaben fehlt heute noch die Mehrheit. Du kannst sie trotzdem versuchen.')),
    partner && mood ? aim('coalition', 'Die Koalition zusammenhalten', partnerMood(partner, mood.value), mood.value < 50 || stability?.status.tone === 'warn' || stability?.status.tone === 'bad') : null,
    aim('party', 'Deine Partei hinter dich bringen', members ? memberMood(members.status.tone, members.value) : 'Deine Mitglieder tragen dich durch die Wahlperiode.', members?.status.tone === 'warn' || members?.status.tone === 'bad'),
    aim('public', 'Wählerinnen und Wähler gewinnen',
      poll ? `Du stehst bei ${percent(poll.value)} Prozent${gap === null || Math.abs(gap) < 0.1 ? '' : `, ${percent(Math.abs(gap))} Punkte ${gap > 0 ? 'über' : 'unter'} der letzten Wahl`}.` : 'Was die Leute von dir halten, entscheidet die nächste Wahl.', gap !== null && gap <= -1),
  ].filter((entry): entry is Aim => entry !== null);
}

/** The partner's mood, in the bands of the key numbers. */
function partnerMood(partner: string, value: number): string {
  const who = subjectName(partner);
  if (value >= 65) return `${who} ${verbFor(partner, 'ist', 'sind')} zufrieden mit euch.`;
  if (value >= 50) return `${who} ${verbFor(partner, 'macht', 'machen')} mit, aber ohne Begeisterung.`;
  if (value >= 35) return `${who} ${verbFor(partner, 'ist', 'sind')} verärgert. ${verbFor(partner, 'Steigt', 'Steigen')} ${withArticle(partner, 'nominative')} aus, ist die Regierung am Ende.`;
  return `${who} ${verbFor(partner, 'ist', 'sind')} auf Konfrontation. Ein Bruch ist möglich.`;
}

function memberMood(tone: string, value: number): string {
  if (tone === 'bad') return 'Deine Mitglieder rebellieren. Verlierst du sie, verlierst du die Führung.';
  if (tone === 'warn') return 'Deine Mitglieder werden unruhig.';
  return value >= 65 ? 'Deine Mitglieder stehen geschlossen hinter dir.' : 'Deine Mitglieder sind zufrieden.';
}
