/**
 * The player's monthly loop (vision pillar 10, Section 9.1: orient → choose →
 * act → experience consequences → reflect and adapt).
 *
 * Three read-only projections of the world, so that the screen leads with
 * decisions instead of statistics:
 * - `briefing`: where the government stands at the start of a month and what
 *   is on its desk (a pending decision, bills on their way, the budget, the
 *   election), plus what deserves watching;
 * - `monthReport`: what the month just past did — bills that moved, passed or
 *   failed, how the headline numbers moved and why, events, goals, rules that
 *   now apply in full;
 * - `recommendations`: what the advisers would do next, ranked by the
 *   player's own goals, today's chances and the forecast.
 *
 * Everything is read from the log, the trace, the proposals and the model's
 * forecasts. Nothing is invented to make feedback feel good (vision 9.1:
 * "reward reflects the world").
 */

import { numbers } from '../text/model-numbers';
import { demandWords } from './world/alliances';
import { groupDative, partyPronoun, subjectName, verbFor, withArticle } from './world/party-names';
import { pressedCoalition } from './opposition';
import { assignmentTitle, contestView, freeAssignments, suggestedTalk, teamWarnings } from './team';
import type { ActionCard, GameState } from '../types/game-state';
import type { ActorAct, PartyLine, Proposal, StageKind, World, WorldChange } from '../types/world';
import { isOppositionMotion } from './world/parties';
import type { Goal, GoalCondition } from '../types/world';
import type { ActionDeckId } from '../game-data/action-cards';
import { OPPOSITION_CARD_IDS } from '../game-data/opposition-cards';
import { dilemmaFor } from '../game-data/campaign-events';
import { getCardBlockReason, menuDecks } from './action-availability';
import { BUDGET_SEASON_START, forming, issuePressure, monthsUntilElection, playerGoverns, termNumber } from './Campaign';
import { billActs, billBlockReason, capacity, draftableInstitutions, draftChanges, monthLabel, pendingPhrase, type BillDraft } from './bills';
import { upcomingLandElections } from './world/laender';
import { describeCondition, evaluateGoal, formatMeasureValue, goalVocabulary, isYesNo, measureRef, measureValue, measureWords } from './goals';
import { calendarMonth, calendarYear } from './world/fiscal';
import { forecastAlternatives, forecastSources, formatForecast, type ForecastItem } from './world/forecast';
import { latestExplanation } from './world/explain';
import { previewPlay } from './play-preview';
import { asSentence, atStage, changeImpact, finalVoteRound, formatPreview, landTolerance, previewActs, previewProcedure } from './world/legislation';
import { mediaRules } from './world/broadcasting';
import { pensionOutlook } from './world/pensions';
import { healthOutlook } from './world/health';
import { officeOf } from './world/people-core';
import { euDeficit, hasEuRules } from './world/eu-fiscal';
import { CLIMATE_LAW, hasEmissions } from './world/emissions';
import { monthsToElection } from './world/situation';
import { loggedPersons } from './world/gm-records';
import { decisionsIn } from './decisions';
import { model } from './world/settings';
import { exitLine } from './world/coalition-mood';
import { listed } from '../text/list';
import { narrationFact } from '../modules/game-master';
import { deliveryFullRound, isDelivery } from './world/housing';
import { lawEffectLines, lawsTakingEffect, lawTiming, weightiestLines } from './law-effects';
import { parameterChangeText } from './world/changes';

export type Tone = 'positive' | 'negative' | 'neutral' | 'warning';

export interface ReportLine {
  tone: Tone;
  text: string;
  /** Why, or what follows (one short sentence). */
  detail?: string;
  /** Shown as the month's lead ("Jetzt entscheiden") above the briefing, so the briefing need not repeat it. */
  lead?: boolean;
  /** The bill the line is about, where it is about one (the chief of staff names it). */
  bill?: string;
  /** For a bill that cleared a stage this month: what it cleared, as the chief of staff says it („ist durchs Kabinett“). */
  cleared?: string;
  /** The key number the line explains, where it explains one (the month report puts it behind that number's figure). */
  metric?: string;
  /**
   * The line changed the month for the player: a shock or an election, a voice or a vote on their own bill, a rebel
   * in their own party, a party's answer to their move, a goal reached or lost. At the simple level the month report
   * shows the world's news only with these lines in front, the rest behind one tap (screen audit 2).
   */
  pivotal?: boolean;
}

const signed = (value: number, digits = 1) =>
  `${value > 0 ? '+' : value < 0 ? '−' : '±'}${Math.abs(value).toLocaleString('de-DE', { maximumFractionDigits: digits, minimumFractionDigits: digits })}`;

// ------------------------------------------------------------------
// The month just past
// ------------------------------------------------------------------

export interface MonthReport {
  round: number;
  /** "April 2025" — the month the report covers. */
  month: string;
  /** What the player decided that month (the month as decisions, October 27): course, card, lines, backing, bills. */
  decisions: ReportLine[];
  laws: ReportLine[];
  numbers: ReportLine[];
  events: ReportLine[];
  goals: ReportLine[];
  inForce: ReportLine[];
  /**
   * The player's own laws while they take effect (December 23, 2026: the report named a law only when a rule of it
   * worked in full, a year after „Beschlossen“): how far, what works already against the full effect.
   */
  taking?: ReportLine[];
  /** What the team did: the assignments of the month and how they went. */
  team: ReportLine[];
  /** What persons did on their own (G29): the player's people and the other parties' figures. */
  persons: ReportLine[];
  /** Who chose what the persons did: the Game Master (a model) or the rules; null when nobody acted. */
  personsBy: 'model' | 'rules' | null;
  /** What the other parties did on their own (M3, third slice): motions, initiatives, campaigns. */
  parties: ReportLine[];
  partiesBy: 'model' | 'rules' | null;
  /**
   * In opposition: the government's quarrels in one place (persona run 10:
   * "Koalitionsbruch, Fraktionszwang und parteiinterne Spannungen" were
   * invisible) — its cohesion and the junior partner's mood with their causes,
   * votes against a coalition member's own wish, and its figures breaking
   * ranks. Tone from the player's side: a quarrel is good news. Empty in government.
   */
  coalition: ReportLine[];
}

/** What a bill just cleared, in the chief of staff's words; other bodies say „kommt voran“. */
const CLEARED: Partial<Record<StageKind, string>> = {
  coalition: 'ist durch den Koalitionsausschuss', cabinet: 'ist durchs Kabinett', bundestag: 'ist durch den Bundestag',
  bundesrat: 'ist durch den Bundesrat', party_conference: 'ist durch den Parteitag',
};

const HEADLINES = (world: World) => [
  { metric: `poll.${world.meta.player}`, label: `${world.actors[world.meta.player]?.displayName ?? world.meta.player}-Umfrage`, threshold: 0.1 },
  { metric: 'gov.approval', label: 'Zustimmung zur Regierung', threshold: 0.2 },
  { metric: `members.${world.meta.player}`, label: 'Parteibasis', threshold: 0.3 },
  { metric: 'coalition.stability', label: 'Koalitionsstabilität', threshold: 0.3 },
];

function lawLines(world: World, round: number): ReportLine[] {
  const player = world.meta.player;
  const lines: ReportLine[] = [];
  for (const proposal of world.proposals ?? []) {
    const decided = proposal.record.filter(record => record.round === round);
    if (!decided.length) continue;
    const own = proposal.author === player || proposal.agreedBy.includes(player);
    const procedure = world.procedures?.[proposal.procedure];
    const court = procedure?.stages.some(stage => stage.kind === 'court');
    const last = decided.at(-1)!;
    // The Game Master's judgements that entered these decisions (made before the month ended).
    const judged = [...new Map((proposal.judgements ?? []).filter(entry => entry.round === round - 1).map(entry => [`${entry.actor}:${entry.line}`, entry])).values()];
    if (court) {
      lines.push({ tone: last.passed ? 'negative' : 'positive', text: `Karlsruhe: ${proposal.title}`, detail: last.note });
    } else if (proposal.status === 'failed') {
      const stage = procedure?.stages[last.stage];
      lines.push({ tone: own ? 'negative' : 'neutral', text: `Gescheitert ${atStage(stage)}: ${proposal.title}`, detail: last.note, bill: proposal.title });
      const blocker = Object.entries(last.votes?.byActor ?? {}).find(([party, vote]) => vote.vote !== 'yes' && world.actors[party]?.kind === 'party')?.[0];
      if (own && stage) lines.push({ tone: 'neutral', text: 'Was jetzt?', detail: nextMoves(stage.kind, last.note, blocker ? world.actors[blocker]?.displayName ?? blocker : undefined) });
    } else if (proposal.status === 'enacted') {
      lines.push({ tone: own ? 'positive' : 'neutral', text: `Beschlossen: ${proposal.title}`, detail: `${decided.map(record => procedure?.stages[record.stage]?.label).filter(Boolean).join(', ')} – damit gilt es; die Umsetzung folgt.`, bill: proposal.title });
    } else {
      const next = procedure?.stages[proposal.stage];
      const passed = decided.map(record => procedure?.stages[record.stage]?.label).filter(Boolean).join(' und ');
      const kind = procedure?.stages[last.stage]?.kind;
      const cleared = kind ? CLEARED[kind] : undefined;
      lines.push({
        tone: own ? 'positive' : 'neutral',
        bill: proposal.title,
        ...(cleared ? { cleared } : {}),
        text: `${proposal.title}: ${passed} passiert`,
        detail: next ? `Als Nächstes ${atStage(next)}, Entscheidung frühestens im ${monthLabel(world, finalVoteRound(world, proposal))}.` : undefined,
      });
    }
    for (const entry of judged) {
      lines.push({ tone: 'neutral', text: `Game Master zu ${world.actors[entry.actor]?.displayName ?? entry.actor}: „${entry.line}“`, detail: `Festigkeit ×${entry.factor.toLocaleString('de-DE')} – ${asSentence(entry.reason)}` });
    }
  }
  return lines;
}

/**
 * Feasible responses to a setback (vision 9.1: a blocked proposal explains
 * who blocks it and what the player can still do). Advice from the stage and
 * the reason, not a promise.
 */
export function nextMoves(stage: string, note: string, blocker = 'CDU/CSU'): string {
  if (stage === 'coalition') {
    // The partner that blocked, by name (December 23, 2026: a CDU/CSU government read „Die Union hält hier eine rote Linie“ about the SPD).
    const its = partyPronoun(blocker) === 'es' ? 'sein' : 'ihr';
    return /Rote Linie/.test(note)
      ? `${subjectName(blocker)} ${verbFor(blocker, 'hält', 'halten')} hier eine rote Linie. Möglich: in der Werkstatt einen kleineren Schritt prüfen, den Game Master nach einem Weg fragen, bei dem ${withArticle(blocker, 'nominative')} ${its} Gesicht wahren ${verbFor(blocker, 'kann', 'können')}, auf eine Lage warten, in der die Linie weicher wird (Krise, Haushaltslücke), oder das Ziel anders erreichen.`
      : `Möglich: beim nächsten Versuch vorher ein Gespräch mit ${withArticle(blocker, 'dative')} führen (Auftrag an dein Team) und ${its}en Preis erfahren, in der Werkstatt einen kleineren oder anders zugeschnittenen Schritt prüfen, das Koalitionsklima pflegen oder es nach der Abkühlzeit erneut versuchen.`;
  }
  if (stage === 'bundestag') return 'Im Bundestag fehlen Stimmen. Möglich: einen Schritt wählen, den die Koalition allein trägt, oder Teile der Opposition im Gespräch gewinnen.';
  if (stage === 'bundesrat') return 'Die Länder sagen nein. Möglich: Länderanteile ausgleichen, die Zustimmungspflicht vermeiden oder Landesregierungen mit eigenen Partnern gewinnen.';
  if (stage === 'party_conference') return 'Die eigene Partei folgt nicht. Möglich: die Flügel einbinden (Gespräche und Basisarbeit deines Teams, Partei-Aktionen) und es später erneut versuchen.';
  if (stage === 'member_states') return 'Andere Mitgliedstaaten blockieren. Vertragsänderungen brauchen alle; ein anderer Weg führt oft schneller zum Ziel.';
  if (stage === 'commission') return 'Die Kommission greift die Initiative nicht auf. Möglich: den Vorschlag so zuschneiden, dass er ihrer Mehrheit aus EVP, S&D und Renew näher kommt, oder das Ziel national angehen.';
  if (stage === 'european_parliament') return 'Im Europäischen Parlament fehlt die Mehrheit. Möglich: einen Zuschnitt wählen, den die großen Fraktionen mittragen.';
  if (stage === 'council') return 'Im Rat steht eine Sperrminorität. Möglich: den Vorschlag so ändern, dass Regierungen mit genug Bevölkerung zustimmen, oder einen kleineren Schritt prüfen.';
  return 'Möglich: einen anderen Weg zum Ziel prüfen.';
}

/**
 * The story behind "Medienecho" (audit, December 15: the report named the cause but not what the papers wrote about):
 * the most present story about the player's party or the government whose tone points the same way as the change.
 */
export function leadStory(world: World, sign: number): string | null {
  const subjects = new Set<string>([world.meta.player, 'government', ...(playerGoverns(world) ? world.meta.governingParties : [])]);
  const weighed = world.narratives
    .filter(narrative => subjects.has(narrative.subject))
    .map(narrative => {
      const tones = Object.values(narrative.tones);
      const tone = tones.length ? tones.reduce((sum, value) => sum + value, 0) / tones.length : 0;
      return { title: narrative.title, weight: narrative.intensity * tone };
    })
    .filter(entry => Math.sign(entry.weight) === sign && Math.abs(entry.weight) > 0.01)
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));
  return weighed[0]?.title ?? null;
}

/** A driver as the report says it: the media's echo names its lead story. */
function driverText(world: World, driver: { id: string; label: string; value: number }): string {
  const story = driver.id === 'media' ? leadStory(world, Math.sign(driver.value)) : null;
  return `${driver.label}${story ? ` zu „${story}“` : ''} (${signed(driver.value)})`;
}

function numberLines(world: World, round: number): ReportLine[] {
  const lines: ReportLine[] = [];
  // In opposition the government's cohesion is reported with its quarrels (coalitionLines).
  const pressed = pressedCoalition(world);
  for (const headline of HEADLINES(world).filter(entry => !(pressed && entry.metric === 'coalition.stability'))) {
    const explanation = latestExplanation(world, headline.metric);
    if (!explanation || explanation.round !== round) continue;
    const delta = explanation.after - explanation.before;
    if (Math.abs(delta) < headline.threshold) continue;
    const drivers = [...explanation.drivers].filter(driver => Math.sign(driver.value) === Math.sign(delta) && Math.abs(driver.value) >= 0.05)
      .sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 2);
    lines.push({
      tone: delta > 0 ? 'positive' : 'negative', metric: headline.metric,
      text: `${headline.label} ${signed(delta)}`,
      detail: drivers.length ? `Vor allem: ${drivers.map(driver => driverText(world, driver)).join(', ')}.` : undefined,
    });
  }
  const partner = world.meta.partner;
  const satisfaction = partner ? world.history[`satisfaction.${partner}`] : undefined;
  if (partner && satisfaction && satisfaction.length >= 2) {
    const delta = satisfaction.at(-1)! - satisfaction.at(-2)!;
    if (Math.abs(delta) >= 1) {
      lines.push({ tone: delta > 0 ? 'positive' : 'negative', metric: `satisfaction.${partner}`, text: `${capitalised(withArticle(world.actors[partner]?.displayName ?? partner, 'nominative'))} ${verbFor(world.actors[partner]?.displayName ?? partner, 'ist', 'sind')} ${delta > 0 ? 'zufriedener' : 'unzufriedener'} mit der Koalition ${numbers(`${signed(delta, 0)}, jetzt ${Math.round(satisfaction.at(-1)!)} von 100`)}` });
    }
  }
  return lines;
}

/** A party's answer to the player's move (`respond` in parties.ts). */
const RESPONSE = /^party:\d+:[^:]+:respond$/;

/** A person's or party's act that shows the government divided: against its own party's line, its leadership or its own wish. */
const QUARREL = /gegen die Linie|kritisiert die Führung|stimmen (für|gegen) „|^Koalitionszwang/;

function coalitionLines(world: World, round: number): ReportLine[] {
  const pressed = pressedCoalition(world);
  if (!pressed) return [];
  const governing = world.meta.governingParties as string[];
  const lines: ReportLine[] = [];
  const explanation = latestExplanation(world, 'coalition.stability');
  if (explanation && explanation.round === round && Math.abs(explanation.after - explanation.before) >= 0.3) {
    const delta = explanation.after - explanation.before;
    const drivers = [...explanation.drivers].filter(driver => Math.sign(driver.value) === Math.sign(delta) && Math.abs(driver.value) >= 0.05)
      .sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 2);
    lines.push({
      tone: delta < 0 ? 'positive' : 'negative',
      metric: 'coalition.stability',
      text: `${delta < 0 ? 'Die Koalition bröckelt' : 'Die Koalition rückt zusammen'} ${numbers(`Stabilität ${signed(delta)}, jetzt ${Math.round(explanation.after)} von 100`)}`,
      detail: drivers.length ? `Vor allem: ${drivers.map(driver => `${driver.label} ${numbers(signed(driver.value))}`).join(', ')}.` : undefined,
    });
  }
  const junior = world.actors[pressed.junior]?.displayName ?? pressed.junior;
  const mood = world.history[`satisfaction.${pressed.junior}`];
  if (mood && mood.length >= 2 && Math.abs(mood.at(-1)! - mood.at(-2)!) >= 1) {
    const delta = mood.at(-1)! - mood.at(-2)!;
    const exit = exitLine(world, pressed.junior).value;
    lines.push({
      tone: delta < 0 ? 'positive' : 'negative',
      metric: `satisfaction.${pressed.junior}`,
      text: `${capitalised(withArticle(junior, 'nominative'))} ${delta < 0 ? 'wird unzufriedener' : 'ist zufriedener'} ${numbers(`${signed(delta, 0)}, jetzt ${Math.round(mood.at(-1)!)} von 100`)}`,
      detail: `Wird der Streit in der Koalition zu groß ${numbers(`Stabilität unter ${Math.round(exit)}`)}, steigt ${withArticle(junior, 'nominative')} aus.`,
    });
  }
  for (const entry of world.log) {
    if (entry.kind !== 'decision' || entry.round !== round) continue;
    // The government's answer to the player's move (December 7): who reacted, right in the coalition's section.
    if (RESPONSE.test(entry.id)) { lines.push({ tone: entry.tone === 'positive' ? 'positive' : 'negative', text: entry.title, detail: entry.description }); continue; }
    const governingActor = entry.actor !== undefined && governing.includes(entry.actor);
    if (entry.title.startsWith('Koalitionszwang') || (entry.id.startsWith('person:') && governingActor && QUARREL.test(`${entry.title} ${entry.description}`))) {
      lines.push({ tone: 'positive', text: entry.title, detail: entry.description });
    }
  }
  return lines;
}

const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * What persons did on their own in the month (their own party's first); tone from the player's view. A statement
 * along the own party's line is routine (screen audit 2: six lines of "X stellt sich gegen den Antrag der AfD" buried
 * the one that mattered): those are counted in one line, everything else is listed.
 */
function personLines(world: World, round: number): ReportLine[] {
  const player = world.meta.player;
  const acts = world.log
    .filter((entry): entry is Extract<World['log'][number], { kind: 'decision' }> => entry.kind === 'decision' && entry.round === round && entry.id.startsWith('person:'))
    .sort((a, b) => Number(b.actor === player) - Number(a.actor === player));
  // The player's own bills (and those they agreed to) are never routine: every voice on them weighs on the vote.
  const ownTitles = (world.proposals ?? []).filter(proposal => proposal.author === player || proposal.agreedBy?.includes(player as never)).map(proposal => `„${proposal.title}“`);
  const routine = (entry: (typeof acts)[number]) => entry.id.endsWith(':statement') && entry.tone === 'neutral' && !/gegen die Linie/.test(entry.description)
    && !ownTitles.some(title => entry.title.includes(title));
  // A tone is set only from the player's view (their own party's people), so a toned act or a voice on the player's bill is theirs to know.
  const lines: ReportLine[] = acts.filter(entry => !routine(entry))
    .map(entry => ({ tone: entry.tone === 'positive' ? 'positive' : entry.tone === 'negative' ? 'negative' : 'neutral', text: entry.title, detail: entry.description,
      ...(entry.tone !== 'neutral' || ownTitles.some(title => entry.title.includes(title)) ? { pivotal: true } : {}) }));
  const rest = acts.filter(routine);
  if (rest.length) {
    const names = rest.map(entry => entry.title.split(/ (?:wirbt für|stellt sich gegen) /)[0]);
    lines.push({ tone: 'neutral', text: rest.length === 1 ? `${rest[0].title}, auf der Linie ${withArticle(world.actors[rest[0].actor]?.displayName ?? rest[0].actor, 'genitive')}` : `${rest.length} Wortmeldungen auf der Linie der eigenen Partei`, detail: rest.length === 1 ? undefined : names.join(', ') });
  }
  return lines;
}

/** What the other parties did on their own in the month; tone from the player's view. */
function partyLines(world: World, round: number): ReportLine[] {
  return world.log
    .filter((entry): entry is Extract<World['log'][number], { kind: 'decision' }> => entry.kind === 'decision' && entry.round === round && entry.id.startsWith('party:') && !(RESPONSE.test(entry.id) && pressedCoalition(world)))
    .map(entry => ({ tone: entry.tone === 'positive' ? 'positive' : entry.tone === 'negative' ? 'negative' : 'neutral', text: entry.title, detail: entry.description,
      // A party's answer to the player's own move is pivotal; its routine motions and campaigns are not.
      ...(RESPONSE.test(entry.id) ? { pivotal: true } : {}) }));
}

/** A group's campaign on a bill, as the lobby mechanic logs it: "Gewerkschaften: Kampagne für „…“". */
const CAMPAIGN = /^(.+): Kampagne (für|gegen) „(.+)“$/;

/** An election in a Land: it changes the Bundesrat, so it is pivotal. */
const ELECTION = /^Landtagswahl /;

function eventLines(world: World, round: number): ReportLine[] {
  const lines: ReportLine[] = [];
  // Campaigns on one bill fold into one line (screen audit 2: four lines on one motion filled the month report).
  const campaigns = new Map<string, { line: ReportLine; single: ReportLine; for: string[]; against: string[]; lobby: string[] }>();
  for (const entry of world.log) {
    if (entry.round !== round) continue;
    if (entry.kind === 'shock') { lines.push({ tone: 'warning', text: entry.title, detail: entry.description, pivotal: true }); continue; }
    if (entry.kind !== 'decision') continue;
    // Persons' and parties' own acts have their sections.
    if (entry.id.startsWith('person:') || entry.id.startsWith('party:')) continue;
    // Bills and rulings are reported with the laws.
    if (/^(Beschlossen|Gescheitert|Bundesverfassungsgericht|Karlsruhe prüft)/.test(entry.title)) continue;
    const tone: Tone = entry.tone === 'positive' ? 'positive' : entry.tone === 'neutral' ? 'neutral' : 'negative';
    const campaign = entry.title.match(CAMPAIGN);
    const group = entry.actor ? world.actors[entry.actor] : undefined;
    if (campaign && group?.kind === 'interest_group') {
      const [, name, side, bill] = campaign;
      let folded = campaigns.get(bill);
      if (!folded) {
        folded = { line: { tone: 'neutral', text: '' }, single: { tone, text: entry.title, detail: entry.description }, for: [], against: [], lobby: [] };
        campaigns.set(bill, folded);
        lines.push(folded.line);
      }
      (side === 'für' ? folded.for : folded.against).push(name);
      const allies = Object.entries(group.affinity ?? {}).filter(([, tie]) => (tie ?? 0) >= 0.5).map(([party]) => world.actors[party]?.displayName ?? party);
      if (allies.length) folded.lobby.push(`${name} bei ${listed(allies)}`);
      continue;
    }
    // A toned event is one the player is party to (their own wing's motion on their bill); an election changes the board.
    lines.push({ tone, text: entry.title, detail: entry.description, ...(tone !== 'neutral' || ELECTION.test(entry.title) ? { pivotal: true } : {}) });
  }
  for (const [bill, folded] of campaigns) {
    if (folded.for.length + folded.against.length === 1) { Object.assign(folded.line, folded.single); continue; }
    const sides = [folded.for.length ? `dafür ${listed(folded.for)}` : '', folded.against.length ? `dagegen ${listed(folded.against)}` : ''].filter(Boolean).join(', ');
    Object.assign(folded.line, { text: `Verbände zu „${bill}“: ${sides}`, ...(folded.lobby.length ? { detail: `Sie werben um Unterstützung: ${folded.lobby.join('; ')}.` } : {}) });
  }
  return lines;
}

/** A condition's value one month earlier, where the world still knows it. */
function previousValue(world: World, condition: GoalCondition): number | null {
  const measure = condition.measure;
  if (measure.kind === 'variable') {
    const history = world.history[measure.variable];
    return history && history.length >= 2 ? history.at(-2)! : null;
  }
  if (measure.kind === 'parameter') {
    const institution = world.institutions[measure.institution];
    const change = institution?.history.filter(entry => entry.parameter === measure.parameter && entry.round === world.meta.round).at(0);
    return change ? change.from : institution?.parameters[measure.parameter] ?? null;
  }
  return null;
}

/** "noch 2,18 €/h entfernt" for an unmet condition; a problem's pressure or a course says where it stands today, in words. */
function distance(world: World, condition: GoalCondition, value: number | null): string {
  if (value === null) return '';
  const option = goalVocabulary(world).find(candidate => candidate.ref === measureRef(condition.measure));
  if (!option || isYesNo(option.unit)) return '';
  if (option.ref.startsWith('problem.') || option.ref.startsWith('policy.') || option.ref.startsWith('income.')) return ` – heute ${measureWords(world, option, value)}`;
  const gap = Math.abs(condition.target - value);
  return ` – noch ${option.unit === 'Index 0–100' ? `${Math.round(gap)} Punkte` : formatMeasureValue(option, gap)} entfernt`;
}

export function goalLines(state: GameState, compare = true): ReportLine[] {
  const world = state.world;
  if (!world) return [];
  return (world.goals ?? []).map((goal: Goal) => {
    const evaluation = evaluateGoal(state, goal);
    const before = compare ? goal.conditions.map(condition => {
      const value = previousValue(world, condition);
      return value === null ? null : condition.op === '>=' ? value >= condition.target - 1e-9 : value <= condition.target + 1e-9;
    }) : [];
    const wasMet = before.length && before.every(entry => entry !== null) ? before.every(Boolean) : null;
    const open = goal.conditions.map((condition, index) => ({ condition, value: evaluation.conditions[index].value, met: evaluation.conditions[index].met })).filter(entry => !entry.met);
    const detail = evaluation.met ? goal.summary
      : open.map(entry => `${describeCondition(world, entry.condition)}${distance(world, entry.condition, Number.isFinite(entry.value) ? entry.value : null)}`).join('; ');
    const text = evaluation.met
      ? (wasMet === false ? `Ziel jetzt erfüllt: ${goal.text}` : `Ziel auf Kurs: ${goal.text}`)
      : (wasMet === true ? `Ziel nicht mehr erfüllt: ${goal.text}` : `Ziel offen: ${goal.text}`);
    return { tone: evaluation.met ? 'positive' : wasMet === true ? 'negative' : 'neutral', text, detail, ...(wasMet !== null && wasMet !== evaluation.met ? { pivotal: true } : {}) };
  });
}

/**
 * The player's laws while they take effect, and in the month they work in full: one line each with what works already
 * against the full effect, the money first (`lawEffects`; the same lines as Lage's card). A law decided this month is
 * said under „Gesetzgebung“.
 */
function takingLines(world: World, round: number): { lines: ReportLine[]; rules: Set<string> } {
  const lines: ReportLine[] = [];
  const rules = new Set<string>();
  for (const effects of lawsTakingEffect(world)) {
    // Money for homes builds before anything works: the month report says how far, from the first project on.
    const building = !!effects.building && effects.building.funded > 0;
    if (effects.enactedRound >= round - 1 && effects.progress < 1e-9) continue;
    const done = effects.progress >= 1 - 1e-9;
    if (done && effects.fullRound !== round) continue;
    const started = effects.progress > 1e-9;
    // The largest budget and the household group most affected, as Lage's card picks them; a law without money
    // effects names its weightiest other effect once it works in full (while it phases in, only money says „jetzt“).
    const all = lawEffectLines(effects);
    const money = weightiestLines(all.filter(line => line.kind === 'budget' || line.kind === 'households' || line.kind === 'homes' || (line.kind === 'control' && (done || line.now !== undefined))), 2);
    const named = money.length || !done ? money : all.slice(0, 1);
    // „Bundeshaushalt kostet jetzt 23 Mrd. € von 96 Mrd. € im Jahr“; in full, what it does.
    const said = started || building ? named.map(line => {
      if (line.kind === 'homes' && line.now !== undefined) return `${line.label}: ${line.now}`;
      const verb = line.text.match(/^(kostet|bringt) (.+)$/);
      if (line.now === undefined) return verb ? `${line.label} ${line.text}` : `${line.label}: ${line.text}`;
      return verb ? `${line.label} ${verb[1]} jetzt ${line.now} von ${verb[2]}` : `${line.label}: jetzt ${line.now} von ${line.text}`;
    }) : [];
    const timing = lawTiming(world, effects, Number.POSITIVE_INFINITY);
    if (done) for (const rule of effects.rules) rules.add(`${rule.institution}.${rule.parameter}`);
    lines.push({
      tone: 'neutral', bill: effects.title,
      text: done ? `Wirkt jetzt voll: ${effects.title}` : started ? `Wirkt zu ${Math.round(effects.progress * 100)} %: ${effects.title}` : building ? `Im Bau: ${effects.title}` : `Wirkt noch nicht: ${effects.title}`,
      detail: [said.length ? `${said.join('; ')}.` : '', done ? '' : `Voll ab ${monthLabel(world, effects.fullRound)}.`, timing.waiting ?? '']
        .filter(Boolean).join(' '),
    });
  }
  return { lines, rules };
}

function inForceLines(world: World, round: number, except: Set<string> = new Set()): ReportLine[] {
  const lines: ReportLine[] = [];
  for (const institution of Object.values(world.institutions)) {
    for (const [parameter, ramp] of Object.entries(institution.ramps)) {
      if (Math.abs(ramp.to - ramp.from) < 1e-9 || except.has(`${institution.id}.${parameter}`)) continue;
      const building = isDelivery(world, institution, parameter);
      // How long homes stay bound says nothing on its own.
      if (building && institution.delivery!.parameter !== parameter) continue;
      const complete = building ? deliveryFullRound(world, institution) === round : institution.implementationLag <= 0 ? ramp.startRound === round : round - ramp.startRound === institution.implementationLag;
      if (!complete) continue;
      const definition = institution.parameterDefinitions[parameter];
      // What changed, in words with the numbers on tap („Umstellungstempo deutlich niedriger (0,7 → 0,45, Index 0–1)“);
      // a year without a thousands separator (before: „2.026 Jahr“).
      lines.push({ tone: 'neutral', text: `Wirkt jetzt voll: ${institution.label}`, detail: parameterChangeText(definition?.label ?? parameter, definition?.unit ?? '', ramp.from, ramp.to) });
    }
  }
  return lines;
}

/** What the month just past did (the world's last step), or null before the first one. */
export function monthReport(state: GameState): MonthReport | null {
  const world = state.world;
  if (!world || world.meta.round <= world.meta.startRound) return null;
  const round = world.meta.round;
  const coalition = coalitionLines(world, round);
  const shown = new Set(coalition.map(line => line.text));
  const persons = personLines(world, round).filter(line => !shown.has(line.text));
  const parties = partyLines(world, round);
  const logged = loggedPersons(world, round - 1);
  const taking = takingLines(world, round);
  return {
    round,
    month: monthLabel(world, round - 1),
    decisions: decisionsIn(state, state.round.number - 1),
    laws: lawLines(world, round),
    numbers: numberLines(world, round),
    events: eventLines(world, round).filter(line => !shown.has(line.text)),
    goals: goalLines(state),
    inForce: inForceLines(world, round, taking.rules),
    taking: taking.lines,
    team: (world.people?.assignments ?? []).filter(entry => entry.round === round - 1).map(entry => ({
      tone: entry.tone, text: assignmentTitle(world, entry.person, entry.task), detail: entry.outcome,
    })),
    persons,
    personsBy: persons.length ? (logged ? 'model' : 'rules') : null,
    parties,
    partiesBy: parties.length ? (logged?.parties ? 'model' : 'rules') : null,
    coalition,
  };
}

// ------------------------------------------------------------------
// The month ahead
// ------------------------------------------------------------------

export interface Briefing {
  /** "Die ersten 100 Tage" */
  title: string;
  /** "April 2025" */
  month: string;
  /** "1. Legislatur · noch 53 Monate bis zur Wahl" */
  clock: string;
  /** What is on the government's desk, most urgent first. */
  agenda: ReportLine[];
  /** What deserves watching. */
  watch: ReportLine[];
}

export function phaseTitle(state: GameState): string {
  const round = state.round.number;
  if (state.campaign.result) return 'Die Bilanz';
  if (forming(state)) return 'Regierungsbildung';
  if (monthsUntilElection(state) <= 6) return 'Wahlkampf';
  const world = state.world;
  // The first government took office in round 1 (February 2025); later ones when they were formed.
  const inOffice = round - (world?.meta.governmentSince ?? 1) + 1;
  if (world && !playerGoverns(world)) return inOffice <= 4 ? 'Neu in der Opposition' : 'Opposition mit Biss';
  if (inOffice <= 4) return 'Die ersten 100 Tage';
  if (inOffice < 24) return 'Regieren und Vertrauen gewinnen';
  return 'Die Reformbilanz wächst';
}

const LINE_TEXT: Record<PartyLine, string> = { no: 'mit der Koalition ablehnen', yes: 'zustimmen', free: 'Abstimmung freigegeben' };

function billLine(world: World, proposal: Proposal): ReportLine {
  const player = world.meta.player;
  const own = proposal.author === player || proposal.agreedBy.includes(player);
  const procedure = world.procedures?.[proposal.procedure];
  const stage = procedure?.stages[proposal.stage];
  const failing = previewProcedure(world, proposal).find(record => !record.passed);
  const verdict = failing ? `nach heutigem Stand scheitert er ${atStage(procedure?.stages[failing.stage])}` : 'nach heutigem Stand geht er durch';
  // A party's own bill carries its name in the title ("Antrag der Grünen: …").
  const motion = isOppositionMotion(world, proposal);
  const author = own || proposal.title.startsWith('Antrag ') || proposal.title.startsWith('Initiative ') ? '' : ` (${world.actors[proposal.author]?.displayName ?? proposal.author})`;
  const line = proposal.lines?.[player];
  const party = withArticle(world.actors[player]?.displayName ?? player, 'genitive');
  const hint = motion ? (line ? ` Linie ${party}: ${LINE_TEXT[line]}.` : ` Unter „Dein Zug“ legst du die Linie ${party} fest.`) : '';
  return {
    tone: own ? (failing ? 'warning' : 'positive') : 'neutral',
    text: `${proposal.title}${author}: ${stage ? atStage(stage) : 'im Verfahren'}`,
    detail: `Beschluss frühestens im ${monthLabel(world, finalVoteRound(world, proposal))}; ${verdict}${failing?.note ? ` – ${asSentence(failing.note)}` : '.'}${hint}`,
  };
}

const bnText = (value: number) => `${Math.abs(value).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} Mrd. €`;
const pctText = (value: number) => `${Math.round(value * 100)} %`;

/**
 * Slow developments of the world that deserve watching once they are
 * unusual (L6, L7, G8): a trade dispute or an energy price shock that has not
 * faded, budgets of the Länder and municipalities under stress, a
 * broadcaster that lost its independence or its audience, and norm-breaking
 * that voters remember. Nothing at a calm start.
 */
export function worldWatch(world: World): ReportLine[] {
  const v = world.variables;
  const lines: ReportLine[] = [];
  const tariff = v['trade.usTariff'];
  if (tariff !== undefined && tariff - (v['reference.trade.usTariff'] ?? tariff) >= 3) {
    lines.push({
      tone: 'warning', text: `Handelsstreit: US-Zoll ${tariff.toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`,
      detail: `Die Exporte liegen ${Math.abs(v['trade.exportGap'] ?? 0).toLocaleString('de-DE', { maximumFractionDigits: 1 })} % ${(v['trade.exportGap'] ?? 0) < 0 ? 'unter' : 'über'} dem Trend; das kostet Wachstum, Arbeitsplätze und Steuern, bis Verhandlungen den Zoll abbauen.`,
    });
  }
  const energy = v['energy.price'];
  if (energy !== undefined && energy >= 110) {
    lines.push({ tone: 'warning', text: `Energiepreise bei ${Math.round(energy)} (Start 100)`, detail: 'Sie treiben die Inflation und kosten Wirtschaftsleistung; ohne neuen Schock klingen sie in etwa acht Monaten zur Hälfte ab.' });
  }
  const stress = Math.max(v['laender.stress'] ?? 0, v['kommunen.stress'] ?? 0);
  if (stress >= 1) {
    lines.push({
      tone: 'warning', text: 'Kassen von Ländern und Kommunen unter Druck',
      detail: `Defizit der Kommunen ${bnText(v['kommunen.balance'] ?? 0)}, der Länder ${bnText(v['laender.balance'] ?? 0)} im Jahr: Kommunen investieren weniger, Länder sparen an Schulen, und im Bundesrat tolerieren die Landesregierungen nur noch ${bnText(landTolerance(world))} Einnahmeausfälle.`,
    });
  }
  // The pension rate: the autumn's estimate for January, and what a cap costs the federal budget.
  const outlook = calendarMonth(world.meta.round) >= 9 ? pensionOutlook(world) : null;
  const rate = v['pension.rate'];
  if (outlook && rate !== undefined && Math.abs(outlook.rate - rate) >= 0.05) {
    const year = calendarYear(world, world.meta.round) + 1;
    lines.push({
      tone: outlook.rate > rate ? 'warning' : 'neutral',
      text: `Rentenbeitrag ${outlook.rate > rate ? 'steigt' : 'sinkt'} im Januar ${year} voraussichtlich auf ${outlook.rate.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`,
      detail: `Die Rücklage reicht Ende des Jahres für ${outlook.reserveMonths.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} Monatsausgaben; die Formel des § 158 SGB VI hält sie zwischen 0,2 und 1,5. Arbeitnehmer und Arbeitgeber zahlen je die Hälfte. Das Rentenniveau, das Rentenalter oder eine Obergrenze ändern die Rechnung – die Formel selbst nicht.`,
    });
  }
  // The health insurance's additional contribution: the autumn's estimate for January; the care insurance's loans (October 28).
  const health = calendarMonth(world.meta.round) >= 10 ? healthOutlook(world) : null;
  if (health && v['health.addOn'] !== undefined && Math.abs(health.addOn - v['health.addOn']) >= 0.05) {
    lines.push({
      tone: health.addOn > v['health.addOn'] ? 'warning' : 'neutral',
      text: `Zusatzbeitrag der Krankenkassen ${health.addOn > v['health.addOn'] ? 'steigt' : 'sinkt'} im Januar ${calendarYear(world, world.meta.round) + 1} voraussichtlich auf ${health.addOn.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`,
      detail: 'Die Ausgaben wachsen schneller als die Löhne. Ein höherer Bundeszuschuss oder eine Kostendämpfung bei Kliniken, Arzneien und Honoraren ändert die Rechnung – Letztere mit weniger Versorgung.',
    });
  }
  if ((v['care.loans'] ?? 0) >= 0.5) {
    lines.push({ tone: 'warning', text: `Pflegeversicherung lebt auf Pump: ${bnText(v['care.loans'])} Darlehen des Bundes`, detail: `Der Beitrag von ${(v['care.rate'] ?? 0).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} % deckt die Ausgaben nicht (Saldo ${bnText(v['care.balance'] ?? 0)} im Jahr). Ein höherer Beitrag oder ein Bundeszuschuss schließt die Lücke; die Darlehen sind ab 2029 zurückzuzahlen.` });
  }
  if ((v['pension.extraSubsidy'] ?? 0) >= 0.5) {
    lines.push({ tone: 'warning', text: `Die Beitragsobergrenze kostet den Bund ${bnText(v['pension.extraSubsidy'])} im Jahr`, detail: `Die Formel verlangte ${(v['pension.neededRate'] ?? 0).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %; den Unterschied zahlt der Bundeshaushalt – unter der Schuldenbremse.` });
  }
  if ((v['laender.cuts'] ?? 0) >= 0.5) {
    lines.push({
      tone: 'warning', text: `Schuldenbremse der Länder: ${bnText(v['laender.cuts'])} Kürzungen im Jahr`,
      detail: `Bundesgesetze nehmen den Ländern mehr, als sie leihen dürfen (zusammen 0,35 % des BIP und was der Abschwung nimmt); sie kürzen – vor allem an Schulen – und tolerieren im Bundesrat nur noch ${bnText(landTolerance(world))} Einnahmeausfälle. Ein Ausgleich oder eine weitere Länderkomponente ändert das.`,
    });
  }
  // The EU's deficit rule (L3): a procedure running, or the count close to the limit before June's assessment.
  if (hasEuRules(world)) {
    const eu = euDeficit(world, id => v[id]);
    const pct = (value: number) => value.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
    if ((v['eu.excessiveDeficit'] ?? 0) >= 0.5) {
      lines.push({ tone: 'warning', text: `EU-Defizitverfahren läuft (${pct(eu.counted)} % des BIP)`, detail: `Anleger verlangen einen Aufschlag auf Bundesanleihen, und wer auf Konsolidierung pocht, pocht lauter. Liegt das Defizit des Staates im Jahresschnitt bei höchstens ${pct(eu.limit)} %, stellt die Kommission das Verfahren im Juni darauf ein.` });
    } else if (eu.counted > eu.limit - 0.3) {
      lines.push({ tone: 'warning', text: `Defizit nahe der EU-Grenze: ${pct(eu.counted)} % von höchstens ${pct(eu.limit)} %`, detail: 'Bund, Länder, Kommunen und Sozialversicherungen zusammen. Liegt das Defizit im Jahresschnitt darüber, eröffnet die Kommission im Juni darauf ein Verfahren – gleich, was die Schuldenbremse erlaubt.' });
    }
  }
  // The climate target (October 28): a gap in the projection before the March data, or a large one at any time.
  const release = model(world).emissions.releaseMonth;
  const due = calendarMonth(world.meta.round) < release && calendarMonth(world.meta.round) >= release - 2;
  if (hasEmissions(world) && world.institutions[CLIMATE_LAW] && (v['emissions.gap'] ?? 0) >= (due ? 5 : 60)) {
    lines.push({
      tone: 'warning', text: `Klimaziel ${Math.round(v['emissions.targetYear'])}: ${Math.round(v['emissions.gap']).toLocaleString('de-DE')} Mio. t Lücke`,
      detail: `Mit den Regeln, die gelten, lägen die Emissionen dann bei ${Math.round(v['emissions.projection']).toLocaleString('de-DE')} Mio. t; das Klimaschutzgesetz erlaubt ${Math.round(v['emissions.allowed']).toLocaleString('de-DE')}. ${due ? 'Im März legt das Umweltbundesamt die Zahlen vor – die Presse misst die Regierung daran.' : 'Jeden März legt das Umweltbundesamt die Zahlen vor.'} Ein höherer CO₂-Preis, ein früherer Kohleausstieg oder Programme für Gebäude und Verkehr schließen sie; ein schwächeres Ziel auch.`,
    });
  }
  for (const rule of mediaRules(world)) {
    const outlet = rule.media!.outlet;
    const name = world.actors[outlet]?.displayName ?? outlet;
    const capture = v[`media.capture.${outlet}`] ?? 0;
    const reach = v[`media.reach.${outlet}`] ?? 1;
    if (capture > 0) lines.push({ tone: 'warning', text: `${name} abhängig von denen, die die Gremien besetzen (${pctText(capture)})`, detail: 'Mehr als ein Drittel staatsnahe Mitglieder: Der Sender berichtet zugunsten der Parteien der Landesregierungen. Karlsruhe zieht die Grenze bei einem Drittel.' });
    if (reach < 0.9) lines.push({ tone: 'neutral', text: `${name} erreicht ${pctText(reach)} seines früheren Publikums`, detail: 'Ein niedrigerer Beitrag kostet Reichweite; das Publikum wandert zu den anderen Medien, die es nutzt.' });
  }
  const player = world.meta.player;
  // A law promised to an ally and not yet brought in (L10, T3).
  for (const alliance of world.alliances ?? []) {
    if (alliance.party !== player || alliance.status !== 'running') continue;
    const ally = world.actors[alliance.group]?.displayName ?? alliance.group;
    const left = alliance.until - world.meta.round;
    lines.push({
      tone: left <= 3 ? 'warning' : 'neutral', text: `Versprochen im Bündnis mit ${groupDative(ally)}: ein Gesetz bis ${monthLabel(world, alliance.until)}`,
      detail: `${demandWords(world, alliance.demand)}. Du musst es einbringen; ob es durchkommt, ist nicht Teil der Abmachung. Bis dahin wirbt der Verband mit Geld aus seiner Kampagnenkasse um Mitglieder.`,
    });
  }
  const broken = v[`promises.${player}`] ?? 0;
  if (broken >= 0.5) {
    lines.push({ tone: 'warning', text: `Gebrochene Versprechen wirken nach (${broken.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })})`, detail: `Deine eigenen Wählerinnen und Wähler rechnen es ${withArticle(world.actors[player]?.displayName ?? player, 'dative')} an; nach ${model(world).promises.halfLife} Monaten ist es zur Hälfte vergessen.` });
  }
  // A scandal around one of the player's (fictional) office holders, in the two months after (October 27).
  for (const person of Object.values(world.people?.persons ?? {})) {
    if (person.lastScandal === undefined || world.meta.round - person.lastScandal > 2 || !world.people || !officeOf(world.people, person.id)) continue;
    lines.push({ tone: 'warning', text: `Vorwürfe gegen ${person.name}: halten oder umbesetzen?`, detail: `${person.history.filter(event => event.text.startsWith('Vorwürfe')).at(-1)?.text ?? 'Vorwürfe'}. Beliebtheit jetzt ${Math.round(person.popularity)}; die Presse fragt, ob du festhältst. Unter „Team“ kannst du umbesetzen – ein Rücktritt bleibt die eigene Entscheidung.` });
  }
  const own = v[`norms.${player}`] ?? 0;
  if (own >= 0.3) {
    lines.push({ tone: 'warning', text: `Dein Ruf in Machtfragen: Normbrüche ${own.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })}`, detail: `Wer demokratische Normen hoch hält, wählt ${withArticle(world.actors[player]?.displayName ?? player, 'accusative')} seltener; nach drei Jahren ist die Hälfte vergessen.` });
  }
  const rival = Object.values(world.actors).filter(actor => actor.kind === 'party' && actor.id !== player && (v[`norms.${actor.id}`] ?? 0) >= 1)
    .sort((a, b) => (v[`norms.${b.id}`] ?? 0) - (v[`norms.${a.id}`] ?? 0))[0];
  if (rival) {
    lines.push({ tone: 'neutral', text: `${rival.displayName} greift nach den Regeln des Wettbewerbs`, detail: `Bilanz der Normbrüche ${(v[`norms.${rival.id}`] ?? 0).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })}: Wählerinnen und Wähler, Zivilgesellschaft und Karlsruhe sind die Kontrollen.` });
  }
  return lines;
}

export function briefing(state: GameState): Briefing | null {
  const world = state.world;
  if (!world) return null;
  const round = state.round.number;
  const agenda: ReportLine[] = [];
  const watch: ReportLine[] = [];
  const pending = state.campaign.pendingDilemma;
  if (pending) {
    const dilemma = dilemmaFor(pending, world);
    agenda.push({ tone: 'warning', text: `Entscheidung: ${dilemma?.title ?? 'Politische Lage'}`, detail: 'Wähl zuerst einen Kurs; erst dann geht der Monat weiter.', lead: true });
  }
  if (world.fiscal && (world.variables['budget.provisional'] ?? 0) >= 0.5) {
    agenda.push({ tone: 'warning', text: `Kein Haushalt für ${calendarYear(world, round)}`, detail: 'Vorläufige Haushaltsführung: Neue Ausgaben ruhen, bis ein Haushaltsgesetz beschlossen ist.' });
  }
  const month = calendarMonth(round);
  if (world.fiscal && month < BUDGET_SEASON_START && month >= BUDGET_SEASON_START - 2) {
    agenda.push({ tone: 'neutral', text: `Im Juni: Haushaltsaufstellung für ${calendarYear(world, round) + 1}`, detail: 'Das Finanzministerium legt dann den Entwurf vor; die Lücke unter der Schuldenbremse entscheidet über den Spielraum.' });
  }
  // A challenge for the chair: the manager has this month to act (owner, October 14).
  const contest = contestView(world);
  if (contest && !state.campaign.result) {
    agenda.push({
      tone: 'warning', text: `Kampfkandidatur: ${contest.challenger.name} gegen ${contest.holder.name}`,
      detail: `Der Parteitag entscheidet im ${contest.decides}. ${contest.verdict} ${contest.backing === undefined ? 'Unter „Dein Zug“ kannst du dich festlegen.' : contest.backing ? `Du stehst hinter ${contest.backing === contest.holder.id ? contest.holder.name : contest.challenger.name}.` : 'Du bleibst neutral.'}`,
    });
  }
  const bills = (world.proposals ?? []).filter(proposal => proposal.status === 'pending' && !world.procedures?.[proposal.procedure]?.stages.some(stage => stage.kind === 'court'));
  const player = world.meta.player;
  for (const proposal of bills.filter(entry => entry.author === player || entry.agreedBy.includes(player))) agenda.push(billLine(world, proposal));
  // The opposition's motions before their Bundestag vote lead the month when no other decision waits.
  for (const proposal of bills.filter(entry => entry.author !== player && !entry.agreedBy.includes(player))) {
    const lead = !pending && isOppositionMotion(world, proposal) && world.procedures?.[proposal.procedure]?.stages[proposal.stage]?.kind === 'bundestag';
    agenda.push({ ...billLine(world, proposal), ...(lead ? { lead } : {}) });
  }
  const courts = (world.proposals ?? []).filter(proposal => proposal.status === 'pending' && world.procedures?.[proposal.procedure]?.stages.some(stage => stage.kind === 'court'));
  for (const proposal of courts) agenda.push({ tone: 'warning', text: proposal.title, detail: `Entscheidung frühestens im ${monthLabel(world, finalVoteRound(world, proposal))}.` });

  const months = monthsToElection(world, round);
  if (months !== null && months <= 12 && !state.campaign.result) {
    watch.push({ tone: 'warning', text: months === 0 ? 'Die Wahl ist in diesem Monat' : `Noch ${months} Monate bis zur Wahl`, detail: 'Parteien halten ihre roten Linien fester, Wählerinnen achten stärker auf ihr Portemonnaie.' });
  }
  // A Landtag election in the next three months: the Bundesrat may change (G32).
  const landElection = upcomingLandElections(world).filter(entry => entry.round - round <= 3);
  if (landElection.length && !state.campaign.result) {
    const when = landElection[0].round === round ? 'in diesem Monat' : `im ${monthLabel(world, landElection[0].round)}`;
    watch.push({
      tone: 'neutral', text: `Landtagswahl${landElection.length > 1 ? 'en' : ''} ${when}: ${landElection.map(entry => entry.name).join(', ').replace(/, ([^,]+)$/, ' und $1')}`,
      detail: `${landElection.reduce((sum, entry) => sum + entry.votes, 0)} Stimmen im Bundesrat stehen zur Wahl; die neue Landesregierung stimmt von da an über deine Entwürfe ab.`,
    });
  }
  const issues = Object.values(world.issues).map(issue => ({ issue, pressure: issuePressure(world, issue.id), problem: world.variables[`problem.${issue.id}`] ?? 0 }))
    .sort((a, b) => b.pressure - a.pressure);
  const top = issues[0];
  if (top) {
    const history = world.history[`problem.${top.issue.id}`];
    const trend = history && history.length >= 2 ? history.at(-1)! - history.at(-2)! : 0;
    watch.push({ tone: top.problem > 0.6 ? 'warning' : 'neutral', text: `Drängendstes Thema: ${top.issue.label}`, detail: `${top.issue.problemLabel} – Problemdruck ${Math.round(top.problem * 100)}${Math.abs(trend) >= 0.002 ? `, ${trend > 0 ? 'steigend' : 'sinkend'}` : ''}.` });
  }
  watch.push(...worldWatch(world));
  const partner = world.meta.partner;
  if (partner && world.variables['coalition.stability'] !== undefined) {
    const stability = world.variables['coalition.stability'];
    const exit = Math.round(exitLine(world, partner).value);
    const satisfaction = world.variables[`satisfaction.${partner}`] ?? 50;
    if (stability < exit + 15 || satisfaction < 40) {
      watch.push({ tone: 'warning', text: `${world.actors[partner]?.displayName ?? partner} unzufrieden`, detail: `Zufriedenheit ${Math.round(satisfaction)}, Stabilität ${Math.round(stability)}; unter ${exit} verlässt sie die Koalition.` });
    }
  }
  const members = world.variables[`members.${player}`];
  const leadership = world.actors[player]?.traits.leadershipThreshold ?? 20;
  if (members !== undefined && members < leadership + 15) {
    watch.push({ tone: 'warning', text: 'Die eigene Partei murrt', detail: `Sinkt die Zufriedenheit der Basis weiter ${numbers(`heute ${Math.round(members)} von 100, Grenze ${leadership}`)}, verlangen die Mitglieder eine neue Führung. Dann endet das Spiel.` });
  }
  if (world.people) {
    const free = freeAssignments(world);
    if (free > 0 && !state.campaign.result) watch.push({ tone: 'neutral', text: `Dein Team: ${free} ${free === 1 ? 'Auftrag' : 'Aufträge'} frei`, detail: 'Gespräche über Entwürfe, Auftritte, Basisarbeit und Ressortarbeit – unter „Dein Zug“.' });
    for (const warning of teamWarnings(world).slice(0, 2)) watch.push(warning);
  }
  if (world.procedures) {
    const available = capacity(world);
    watch.push({ tone: available.free < 30 ? 'warning' : 'neutral', text: `Gestaltungskraft: ${Math.round(available.free)} von ${Math.round(available.total.value)} frei`, detail: available.pending.length ? `${pendingPhrase(available.pending.length)} den Rest.` : 'Kein eigener Entwurf im Verfahren.' });
  }
  return {
    title: phaseTitle(state),
    month: monthLabel(world, round),
    clock: `${termNumber(world)}. Legislatur${months !== null ? ` · noch ${months} Monate bis zur Wahl` : ''}`,
    agenda,
    watch,
  };
}

// ------------------------------------------------------------------
// What the advisers would do
// ------------------------------------------------------------------

export interface Recommendation {
  kind: 'card' | 'draft' | 'talk';
  id: string;
  title: string;
  /** Why the advisers suggest it, plainly. */
  reasons: string[];
  /** What stands in the way today. */
  risk?: string;
  /** Adviser forecast for six months (cards only; drafts are previewed in the workshop). */
  forecast: string[];
  /** The same forecast as numbers, by metric (against doing nothing), where one was made: a screen can draw it
   *  (December 23: an opposition move's push on the coalition's gauges). */
  effects?: ForecastItem[];
  card?: ActionCard;
  draft?: BillDraft;
  deck?: ActionDeckId;
  /** A talk the advisers suggest: who, about which bill, with whom. */
  talk?: { person: string; proposal: string; actor: string };
  /** More speaks for it than against it: the advisers would take it themselves (delegation). */
  promising: boolean;
}

interface Candidate extends Omit<Recommendation, 'promising'> { score: number; acts?: ActorAct[] }

/** How a set of changes moves a goal's condition: +1 towards it, −1 away, 0 not at all. */
function goalAlignment(world: World, condition: GoalCondition, changes: WorldChange[]): number {
  const measure = condition.measure;
  const wants = condition.op === '>=' ? 1 : -1;
  if (measure.kind === 'parameter') {
    const impact = changeImpact(world, changes);
    const change = impact.parameters.find(entry => entry.institution === measure.institution && entry.parameter === measure.parameter);
    return change ? Math.sign((change.to - change.from) * wants) : 0;
  }
  if (measure.kind === 'variable' && measure.variable.startsWith('policy.')) {
    const delta = changeImpact(world, changes).course[measure.variable.slice('policy.'.length)] ?? 0;
    return Math.abs(delta) < 1e-6 ? 0 : Math.sign(delta * wants);
  }
  return 0;
}

/**
 * What the advisers count as a gain, by forecast item. The party's own poll
 * leads in every role. In government the government's approval and the
 * coalition's cohesion are the party's own capital; in opposition they are
 * the rival's, so the advisers count their inverses instead (the items
 * `opposition.*`, already signed so that "up" is good for the player): the
 * vote-seeking opposition's interest, mirrored. A party that wants to prop the
 * government up states that as a goal, which re-weights these items.
 */
function forecastWeights(world: World): Record<string, number> {
  const player = world.meta.player;
  const own = { [`poll.${player}`]: 1, [`members.${player}`]: 0.2 };
  if ((world.meta.governingParties as string[]).includes(player)) return { ...own, 'gov.approval': 0.3, 'coalition.stability': 0.15 };
  const sources = forecastSources(world);
  const unrest = Object.keys(sources).filter(id => id.startsWith('opposition.unrest.'));
  return { ...own, 'opposition.disapproval': 0.3, 'opposition.pressure': 0.15, ...Object.fromEntries(unrest.map(id => [id, 0.1])) };
}

/**
 * The advisers' weights with the player's goals on top: an item whose variable a goal
 * measures counts 2.5 times as much, in the direction the goal wants (a goal
 * `gov.approval >= …` makes even an opposition party's advisers want the
 * government to gain).
 */
export function adviserWeights(world: World, conditions: { condition: GoalCondition }[]): Record<string, number> {
  const weights = forecastWeights(world);
  const sources = forecastSources(world);
  for (const { condition } of conditions) {
    if (condition.measure.kind !== 'variable') continue;
    const wants = condition.op === '>=' ? 1 : -1;
    for (const [id, source] of Object.entries(sources)) {
      if (source.variable === condition.measure.variable && weights[id] !== undefined) weights[id] = 2.5 * Math.abs(weights[id]) * source.sign * wants;
    }
  }
  return weights;
}

/**
 * The advisers' suggestions for this month: actions that serve the player's
 * own unmet goals, can pass today and help in the forecast. A goal on a rule
 * the workshop can set yields a draft to that target. Ranked, not decided:
 * the player may ignore them.
 */
export function recommendations(state: GameState, limit = 3): Recommendation[] {
  const world = state.world;
  if (!world || state.campaign.result) return [];
  const goals = (world.goals ?? []).filter(goal => !evaluateGoal(state, goal).met);
  const conditions = goals.flatMap(goal => goal.conditions.filter(condition => {
    const value = measureValue(state, condition.measure);
    return value === null || (condition.op === '>=' ? value < condition.target - 1e-9 : value > condition.target + 1e-9);
  }).map(condition => ({ goal, condition })));
  const candidates: Candidate[] = [];
  const governing = (world.meta.governingParties as string[]).includes(world.meta.player);

  if (!state.actionPlayed && !state.campaign.pendingDilemma) {
    for (const [deck, cards] of Object.entries(menuDecks(world)) as [ActionDeckId, ActionCard[]][]) {
      for (const card of cards) {
        if (card.execution.kind !== 'immediate' || getCardBlockReason(state, card)) continue;
        const acts = card.execution.outcome.acts;
        const changes = acts.flatMap(act => act.kind === 'propose' ? act.changes : []);
        const reasons: string[] = [];
        let score = 0;
        for (const { goal, condition } of conditions) {
          const alignment = changes.length ? goalAlignment(world, condition, changes) : 0;
          if (alignment > 0) { score += 3; reasons.push(`bringt dich deinem Ziel näher: ${goal.text}`); }
          if (alignment < 0) { score -= 3; reasons.push(`entfernt dich von deinem Ziel: ${goal.text}`); }
        }
        let risk: string | undefined;
        for (const preview of previewPlay(world, acts)) {
          // In opposition a motion that fails is the rule, not a risk: what it does is force the government to vote (quick check 11).
          if (preview.passes) { score += 1; reasons.push(`${preview.procedure}: heute mehrheitsfähig`); } else { if (governing) score -= 1; risk = formatPreview(preview, true); }
        }
        candidates.push({ kind: 'card', id: card.id, title: card.name, reasons: [...new Set(reasons)], risk, forecast: [], card, deck, score, acts });
      }
    }
  }

  // A goal on a rule the workshop can set: a draft to the target.
  const draftable = new Set(draftableInstitutions(world).map(institution => institution.id));
  for (const { goal, condition } of conditions) {
    const measure = condition.measure;
    if (measure.kind !== 'parameter' || !draftable.has(measure.institution)) continue;
    const draft: BillDraft = { changes: [{ institution: measure.institution, parameter: measure.parameter, value: condition.target }] };
    if (!draftChanges(world, draft).length) continue;
    const blocked = billBlockReason(state, draft);
    if (blocked && !/Gestaltungskraft/.test(blocked)) continue;
    const preview = previewActs(world, world.meta.player, [{ kind: 'propose', changes: draftChanges(world, draft), title: 'Entwurf' }])[0];
    const definition = world.institutions[measure.institution].parameterDefinitions[measure.parameter];
    const reasons = [`direkter Weg zu deinem Ziel: ${goal.text}`, 'kostet keinen Monat, bindet aber Gestaltungskraft'];
    if (preview?.passes) reasons.push(`${preview.procedure}: heute mehrheitsfähig`);
    candidates.push({
      kind: 'draft', id: `draft:${measure.institution}.${measure.parameter}`,
      title: `Gesetzentwurf: ${world.institutions[measure.institution].label} auf ${condition.target.toLocaleString('de-DE')} ${definition.unit}`,
      reasons, risk: blocked ?? (preview && !preview.passes ? formatPreview(preview, true) : undefined), forecast: [], draft,
      score: 2.5 + (preview?.passes ? 1 : -0.5) - (blocked ? 2 : 0),
      // A draft the workshop can table today is forecast like a card: its announcement and, once passed, its law are news
      // too (December 22, 2026), so a draft judged without a forecast would lose to every card that has one.
      ...(blocked ? {} : { acts: billActs(world, draft) }),
    });
  }

  // Forecasts only for the most promising cards and for drafts to a goal (each forecast steps the world six months).
  // On a tie the role's own moves are weighed first (in opposition: the cards computed for it; quick check 11 found them never forecast).
  const own = (candidate: Candidate) => Number(OPPOSITION_CARD_IDS.includes(candidate.id as (typeof OPPOSITION_CARD_IDS)[number]));
  const cards = candidates.filter(candidate => candidate.kind === 'card').sort((a, b) => b.score - a.score || own(b) - own(a) || a.id.localeCompare(b.id)).slice(0, 4);
  const forecast = [...cards, ...candidates.filter(candidate => candidate.kind === 'draft' && candidate.acts?.length)];
  if (forecast.length) {
    const weights = adviserWeights(world, conditions);
    const forecasts = forecastAlternatives(world, world.meta.player, forecast.map(candidate => candidate.acts ?? []));
    forecast.forEach((candidate, index) => {
      const items: ForecastItem[] = forecasts[index];
      candidate.forecast = formatForecast(items);
      candidate.effects = items;
      const value = items.reduce((sum, item) => sum + (weights[item.metric] ?? 0) * item.delta, 0);
      candidate.score += value;
      if (value > 0.3) candidate.reasons.push('hilft laut Prognose');
      if (value < -0.3) candidate.reasons.push('schadet laut Prognose');
    });
  }
  // An own bill that a decider would reject today: a talk may save it (data model 2.10).
  const talk = world.people && !state.campaign.pendingDilemma ? suggestedTalk(world) : null;
  if (talk) {
    candidates.push({
      kind: 'talk', id: `talk:${talk.proposal.id}:${talk.actor}`, title: `Gespräch: ${talk.actorName} zu „${talk.proposal.title}“`,
      reasons: talk.reasons, risk: talk.risk, forecast: [], talk: { person: talk.person.id, proposal: talk.proposal.id, actor: talk.actor }, score: 3.2,
    });
  }
  const ranked = [...cards, ...candidates.filter(candidate => candidate.kind !== 'card')]
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return ranked.slice(0, limit).map(({ score, acts: _acts, ...recommendation }) => {
    void _acts;
    return { ...recommendation, promising: score > 0 };
  });
}

// ------------------------------------------------------------------
// The chief of staff (owner: "Yes" to an AI narrator; the game's own line without one)
// ------------------------------------------------------------------

/** The game's own line on the month just past, by what happened (the Game Master may replace it). */
export function chiefOfStaffLine(report: MonthReport | null): string {
  if (!report) return 'Erster Monat im Amt. Die Ministerien sind noch höflich – das gibt sich.';
  // The player's own bills: those decided in the stages, and those that failed as they were introduced (screen audit 2:
  // "Es geht voran" in a month whose own bill had just failed in the coalition committee, and no name for a failure).
  const failed = [...(report.decisions ?? []), ...report.laws].find(line => line.tone === 'negative' && /^Gescheitert/.test(line.text));
  // A law the month enacted is a law, not a bill that "comes along" (persona quick check, December 23, 2026: Lage said
  // „kommt voran“ of the law the idea's debrief had just stamped „Beschlossen“).
  const enacted = report.laws.find(line => line.tone === 'positive' && /^Beschlossen/.test(line.text));
  const passed = report.laws.find(line => line.tone === 'positive');
  const poll = report.numbers.find(line => /Umfrage/.test(line.text));
  const named = (line: ReportLine | undefined, fallback: string) => (line?.bill ? `„${line.bill}“` : fallback);
  if (enacted && failed) return `${named(enacted, 'Dein Gesetz')} ist beschlossen, ${named(failed, 'ein anderer Entwurf')} gescheitert. Heute anstoßen, ab morgen fragen alle, ob es wirkt.`;
  if (enacted) return `${named(enacted, 'Dein Gesetz')} ist beschlossen. Genieß den Abend – ab morgen fragen alle, ob es wirkt.`;
  // What the bill cleared, so that two good months in a row do not sound alike (month walk, December 23, 2026: „kommt
  // voran. Genieß den Abend …“ word for word in March and April), and an evening line that changes with the month.
  const along = passed?.cleared ?? 'kommt voran';
  const evening = ['Genieß den Abend – morgen will die Fraktion das Nächste.', 'Kurz durchatmen, die nächste Hürde wartet schon.', 'Ein guter Tag fürs Büro. Morgen zählen alle wieder nach.'][report.round % 3];
  if (failed && passed) return `${named(failed, 'Ein Entwurf')} ist gescheitert, ${named(passed, 'ein anderer')} ${along}. Einen Abend ärgern, dann weiter.`;
  if (failed) return `${named(failed, 'Ein Entwurf')} ist gescheitert. In Berlin nennt man das Erfahrung sammeln.`;
  if (passed) return `${named(passed, 'Dein Entwurf')} ${along}. ${evening}`;
  if (poll?.tone === 'negative') return 'Die Umfragen geben nach. Niemand ruft an, um zu gratulieren – also alles wie immer.';
  if (poll?.tone === 'positive') return 'Die Umfragen ziehen an. Die ersten Parteifreunde erinnern sich, dass sie immer schon dafür waren.';
  if (report.persons.length) return 'Deine Leute haben ein Eigenleben. Das ist gut – meistens.';
  return 'Ruhiger Monat. In Berlin heißt das: Es wird verhandelt.';
}

/** The month's facts for the narrator, as the report states them. */
export function monthFacts(report: MonthReport): string[] {
  const line = (entry: ReportLine) => (entry.detail ? `${entry.text} (${entry.detail})` : entry.text);
  return [...(report.decisions ?? []).map(entry => ({ ...entry, text: `Entscheidung der Parteiführung: ${entry.text}` })), ...report.laws, ...report.numbers, ...report.events, ...report.persons, ...report.parties, ...report.team].map(line).slice(0, 30).map(narrationFact);
}
