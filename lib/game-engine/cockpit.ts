/**
 * Projections for the cockpit (design: the game screen rebuilt to scale to
 * the full game): the few numbers that matter every month, each with its
 * change and — only where the world has a history — its trend; and what
 * waits on the player's desk. Read-only.
 */

import type { GameState } from '../types/game-state';
import { pendingMotions } from './motions';
import { freeSlots } from './world/people-core';
import { ELECTION_2025 } from '../game-data/election-2025';
import { calendarYear } from './world/fiscal';
import { pressedCoalition } from './opposition';
import { exitFearWords, exitLine } from './world/coalition-mood';
import { verbFor, withArticle } from './world/party-names';

export type KpiTone = 'good' | 'ok' | 'warn' | 'bad';

export interface Kpi {
  id: string;
  label: string;
  /** The label where the status word stands in for the number (the simple level): „Regierung hält: hält“ says nothing. */
  plainLabel?: string;
  value: number;
  unit: string;
  digits: number;
  /** Against last month, when the world knows last month. */
  delta: number | null;
  /** The values so far, only from three months on (owner: trends only where there is history). */
  trend: number[] | null;
  /** What the number means, for its title. */
  hint: string;
  /** The reading in a word ("stabil", "wackelt") and how it stands: a presentation of the number, never a rule. */
  status: { word: string; tone: KpiTone };
  /**
   * The gauge: its scale, the line at which the world acts (the partner leaves the coalition, the members
   * remove the leadership — read from the actors' traits) and a reference (the last election).
   */
  meter: { min: number; max: number; danger?: { at: number; text: string; plain: string }; reference?: { at: number; label: string } };
  /** What moves the number, in one sentence. */
  drivers: string;
  /**
   * The other side's number (in opposition: the government's). The game never says whether its rise or fall is good for
   * the player: how to do opposition is theirs to decide (owner, December 29, 2026), so it is coloured neither way.
   */
  rival?: boolean;
  /** Last month's change against the month before, when the world knows it. */
  deltaBefore?: number | null;
  /** What a rise and a fall of the number say in words, for the month's headline. */
  moves?: { up: Move; down: Move };
}

/**
 * A change in words: a first move („die SPD legt zu“), one that goes on from last month („legt weiter zu“) and a big one
 * („legt kräftig zu“), so that three months of the same trend read as a story and not as the same line three times.
 */
export interface Move { once: string; again: string; strong: string }

/** What a change of a key number is for the player: good up, bad down, and neither where the number is the other side's. */
export const changeTone = (kpi: Pick<Kpi, 'rival'>, delta: number | null): 'good' | 'bad' | 'neutral' => (kpi.rival || !delta ? 'neutral' : delta > 0 ? 'good' : 'bad');

const TREND_FROM = 3;

/** Bands for the status word, from the highest: the first whose floor the value reaches. */
const band = (value: number, bands: [number, string, KpiTone][]): { word: string; tone: KpiTone } => {
  const hit = bands.find(([floor]) => value >= floor) ?? bands.at(-1)!;
  return { word: hit[1], tone: hit[2] };
};

/** The moods a government lives on, in words: the same bands on the signed contract and in every month after it. */
const MOOD_BANDS = {
  members: [[65, 'geschlossen', 'good'], [50, 'zufrieden', 'good'], [38, 'unruhig', 'warn'], [-Infinity, 'rebellisch', 'bad']],
  coalition: [[70, 'stabil', 'good'], [52, 'hält', 'ok'], [-Infinity, 'wackelt', 'warn']],
  partner: [[65, 'zufrieden', 'good'], [50, 'geht so', 'ok'], [35, 'verärgert', 'warn'], [-Infinity, 'auf Konfrontation', 'bad']],
} satisfies Record<string, [number, string, KpiTone][]>;
export const moodWord = (of: keyof typeof MOOD_BANDS, value: number): { word: string; tone: KpiTone } => band(value, MOOD_BANDS[of]);

const fmt = (value: number, digits = 0) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** The month's key numbers: the player's poll, the government's approval, the members, the coalition, the partner. */
export function cockpitKpis(state: GameState): Kpi[] {
  const world = state.world;
  const player = world?.meta.player ?? 'SPD';
  const playerName = world?.actors[player]?.displayName ?? player;
  // The player's partner while the coalition holds (none in opposition or after it broke).
  const partner = world?.meta.partner && !world.meta.coalitionEndedBy && world.meta.governingParties.includes(world.meta.player) ? world.meta.partner : null;
  const partnerName = partner ? world?.actors[partner]?.displayName ?? partner : null;
  const entry = (id: string, label: string, fallback: number | null, unit: string, digits: number, hint: string,
    rest: (value: number) => Pick<Kpi, 'status' | 'meter' | 'drivers' | 'plainLabel'>): Kpi | null => {
    const value = world?.variables[id] ?? fallback;
    if (value === null || value === undefined) return null;
    const history = world?.history[id] ?? [];
    return {
      id, label, value, unit, digits, hint,
      delta: history.length >= 2 ? history.at(-1)! - history.at(-2)! : null,
      deltaBefore: history.length >= 3 ? history.at(-2)! - history.at(-3)! : null,
      trend: history.length >= TREND_FROM ? [...history] : null,
      ...rest(value),
    };
  };
  // The last election the world held, or the 2025 result it starts from.
  const lastElection = world?.meta.elections?.at(-1);
  const electionShare = lastElection?.shares[player] ?? ELECTION_2025.results[player]?.percentage ?? null;
  const electionYear = lastElection && world ? calendarYear(world, lastElection.round) : 2025;
  const revolt = world?.actors[player]?.traits.leadershipThreshold ?? 20;
  // In opposition: the government the player presses (its junior partner and its line), if it is a coalition.
  const opposition = !!world && !world.meta.governingParties.includes(player);
  const pressed = world && world.variables['coalition.stability'] !== undefined ? pressedCoalition(world) : null;
  const pressedJunior = pressed ? world?.actors[pressed.junior]?.displayName ?? pressed.junior : '';
  const pressedJuniorGenitive = pressed ? withArticle(pressedJunior, 'genitive') : '';
  const pressedNames = pressed ? `${world?.actors[pressed.chancellor]?.displayName ?? pressed.chancellor} und ${pressedJunior}` : '';
  // Where the partner leaves: lower while an early election would cost it seats by today's polls (G13).
  const pressedExit = pressed && world ? Math.round(exitLine(world, pressed.junior).value) : 20;
  const exit = partner && world ? Math.round(exitLine(world, partner).value) : 20;
  const fear = (party: string | null | undefined) => (party && world ? exitFearWords(world, party) : '');
  const pressedFear = fear(pressed?.junior);
  const partnerFear = fear(partner);
  const own = withArticle(playerName, 'nominative');
  const gains = verbFor(playerName, 'legt', 'legen');
  const loses = verbFor(playerName, 'verliert', 'verlieren');
  // A party's mood in words: „die CDU/CSU ist zufriedener“, „… grollt weiter“, „die SPD hadert weiter mit der Koalition“.
  const pleased = (name: string, [singular, plural]: [string, string], object: string, strongDown: string): NonNullable<Kpi['moves']> => {
    const party = withArticle(name, 'nominative');
    const verb = verbFor(name, singular, plural);
    const is = verbFor(name, 'ist', 'sind');
    const rest = object ? ` ${object}` : '';
    return {
      up: { once: `${party} ${is} zufriedener`, again: `${party} ${is} noch zufriedener`, strong: `${party} ${is} deutlich zufriedener` },
      down: { once: `${party} ${verb}${rest}`, again: `${party} ${verb} weiter${rest}`, strong: `${party} ${strongDown}` },
    };
  };
  return [
    entry(`poll.${player}`, `${playerName} in Umfragen`, state.polls[player as keyof typeof state.polls] ?? null, ' %', 1, 'Zweitstimmen in den Umfragen des Spiels.', value => {
      const gap = electionShare === null ? 0 : value - electionShare;
      return {
        status: electionShare === null ? { word: 'Umfrage', tone: 'ok' }
          : gap >= 1 ? { word: `über der Wahl ${electionYear}`, tone: 'good' }
            : gap <= -1 ? { word: `unter der Wahl ${electionYear}`, tone: 'warn' } : { word: `wie bei der Wahl ${electionYear}`, tone: 'ok' },
        meter: { min: 0, max: Math.max(40, Math.ceil((Math.max(value, electionShare ?? 0) + 5) / 10) * 10), ...(electionShare !== null ? { reference: { at: electionShare, label: `Wahl ${electionYear}: ${fmt(electionShare, 1)} %` } } : {}) },
        drivers: 'Bewegt sich mit dem, was Wählerinnen und Wähler von deinem Kurs, deiner Kompetenz und deinen Köpfen halten – und mit dem, was die Presse daraus macht.',
        moves: {
          up: { once: `${own} ${gains} zu`, again: `${own} ${gains} weiter zu`, strong: `${own} ${gains} kräftig zu` },
          down: { once: `${own} ${loses} an Zuspruch`, again: `${own} ${loses} weiter an Zuspruch`, strong: `${own} ${loses} deutlich an Zuspruch` },
        },
      };
    }),
    entry('gov.approval', 'Zustimmung zur Regierung', state.publicApproval, '', 0, 'Wie zufrieden die Bevölkerung mit der Regierung ist (0–100).', value => ({
      // In opposition the government's standing is the other side's: a word, no judgement (see `rival`).
      status: opposition
        ? band(value, [[60, 'stark', 'ok'], [45, 'solide', 'ok'], [35, 'mäßig', 'ok'], [25, 'schwach', 'ok'], [-Infinity, 'im Keller', 'ok']])
        : band(value, [[60, 'stark', 'good'], [45, 'solide', 'good'], [35, 'mäßig', 'ok'], [25, 'schwach', 'warn'], [-Infinity, 'im Keller', 'bad']]),
      meter: { min: 0, max: 100 },
      drivers: 'Folgt den Problemen im Land, der Wirtschaft, den Haushalten im Geldbeutel und dem Bild, das die Regierung abgibt.',
      moves: {
        up: { once: 'die Regierung gewinnt Zustimmung', again: 'die Regierung gewinnt weiter Zustimmung', strong: 'die Regierung gewinnt deutlich Zustimmung' },
        down: { once: 'die Regierung verliert Zustimmung', again: 'die Regierung verliert weiter Zustimmung', strong: 'die Regierung verliert deutlich Zustimmung' },
      },
      ...(opposition ? { rival: true } : {}),
    })),
    entry(`members.${player}`, 'Parteibasis', state.memberApproval, '', 0, 'Wie zufrieden die eigenen Mitglieder mit der Führung sind (0–100).', value => ({
      status: value <= revolt + 10 ? { word: 'Aufstand droht', tone: 'bad' } : moodWord('members', value),
      meter: { min: 0, max: 100, danger: { at: revolt, text: `Bei ${revolt} oder weniger verlangt die Basis eine neue Führung – das Spiel endet.`, plain: 'Sinkt die Zufriedenheit sehr tief, verlangt die Basis eine neue Führung. Dann endet das Spiel.' } },
      drivers: 'Steigt mit Erfolgen, die zur Partei passen; fällt mit Kompromissen gegen ihre Flügel, gebrochenen Versprechen und schlechten Umfragen.',
      moves: {
        up: { once: 'die Basis zieht mit', again: 'die Basis zieht weiter mit', strong: 'die Basis ist begeistert' },
        down: { once: 'die Basis murrt', again: 'die Basis murrt weiter', strong: 'die Basis rumort' },
      },
    })),
    // The player's own coalition only (in opposition the government's stability is not the player's number).
    partner || !world ? entry('coalition.stability', 'Koalition', state.coalition?.stability ?? null, '', 0, 'Wie stabil die Koalition ist (0–100).', value => ({
      status: value < exit + 10 ? { word: 'vor dem Bruch', tone: 'bad' } : moodWord('coalition', value),
      meter: { min: 0, max: 100, danger: { at: exit, text: `Unter ${exit} verlässt ${partnerName ?? 'der Partner'} die Koalition; dann gibt es Neuwahlen.${partnerFear ? ` ${partnerFear}` : ''}`, plain: `Wird der Streit zu groß, verlässt ${partnerName ?? 'der Partner'} die Koalition. Dann wird neu gewählt.` } },
      drivers: 'Hängt an der Laune des Partners, an Streit über Entwürfe und rote Linien und am Rückhalt in beiden Parteien.',
      moves: {
        up: { once: 'die Koalition rückt zusammen', again: 'die Koalition rückt weiter zusammen', strong: 'die Koalition rückt eng zusammen' },
        down: { once: 'die Koalition knirscht', again: 'die Koalition knirscht weiter', strong: 'in der Koalition kracht es' },
      },
    })) : null,
    // In opposition: the government's cohesion, which the opposition can shake or support (December 2026, vision 4.2).
    pressed && world ? entry('coalition.stability', 'Regierung hält', null, '', 0, `Wie fest die Koalition aus ${pressedNames} zusammensteht (0–100).`, value => ({
      plainLabel: 'Regierung',
      status: value < pressedExit + 10 ? { word: 'vor dem Bruch', tone: 'ok' } : band(value, [[70, 'fest', 'ok'], [52, 'hält', 'ok'], [-Infinity, 'wackelt', 'ok']]),
      meter: { min: 0, max: 100, danger: { at: pressedExit, text: `Unter ${pressedExit} verlässt ${pressedJunior} die Regierung; dann wird neu gewählt.${pressedFear ? ` ${pressedFear}` : ''}`, plain: `Wird der Streit zu groß, ${verbFor(pressedJunior, 'verlässt', 'verlassen')} ${withArticle(pressedJunior, 'nominative')} die Regierung. Dann wird neu gewählt.` } },
      drivers: `Hängt an der Laune ${pressedJuniorGenitive}: am Kurs der Regierung, an ihren Umfragen, an Koalitionszwang bei Oppositionsanträgen, an Streit und an Angeboten von außen.`,
      moves: {
        up: { once: 'die Regierung festigt sich', again: 'die Regierung festigt sich weiter', strong: 'die Regierung steht deutlich fester' },
        down: { once: 'die Regierung wackelt', again: 'die Regierung wackelt weiter', strong: 'die Regierung gerät ins Wanken' },
      },
      rival: true,
    })) : null,
    // In opposition: the junior partner's mood, which decides whether it stays (persona run 10: coalition conflict visible).
    pressed && world && world.variables[`satisfaction.${pressed.junior}`] !== undefined ? entry(`satisfaction.${pressed.junior}`, `${pressedJunior} zufrieden`, null, '', 0, `Wie zufrieden ${withArticle(pressedJunior, 'nominative')} mit der eigenen Koalition ist (0–100).`, value => ({
      plainLabel: `Stimmung bei ${withArticle(pressedJunior, 'dative')}`,
      status: band(value, [[65, 'zufrieden', 'ok'], [50, 'geht so', 'ok'], [35, 'verärgert', 'ok'], [-Infinity, 'auf Konfrontation', 'ok']]),
      meter: { min: 0, max: 100 },
      drivers: `Fällt, wenn ${withArticle(pressedJunior, 'nominative')} gegen den eigenen Wunsch stimmen muss, wenn die Regierung von ihren Zielen abweicht und wenn draußen jemand Angebote macht; mit ihr sinkt die Stabilität der Koalition.`,
      moves: pleased(pressedJunior, ['hadert', 'hadern'], 'mit der Koalition', `${verbFor(pressedJunior, 'stellt', 'stellen')} die Koalition infrage`),
      rival: true,
    })) : null,
    partner ? entry(`satisfaction.${partner}`, `${partnerName} zufrieden`, null, '', 0, 'Wie zufrieden der Koalitionspartner mit der Zusammenarbeit ist (0–100).', value => ({
      plainLabel: `Stimmung bei ${withArticle(partnerName!, 'dative')}`,
      status: moodWord('partner', value),
      meter: { min: 0, max: 100 },
      drivers: `Steigt, wenn der Kurs der Regierung ${partnerName ? `den Zielen der ${partnerName}` : 'seinen Zielen'} folgt und sie ihre roten Linien gewahrt sieht; fällt mit wechselnden Mehrheiten und Profilierung gegen sie.`,
      moves: partnerName ? pleased(partnerName, ['grollt', 'grollen'], '', `${verbFor(partnerName, 'ist', 'sind')} hörbar verärgert`) : undefined,
    })) : null,
  ].filter((kpi): kpi is Kpi => kpi !== null);
}

/** How much a change in each key number counts for the month's verdict (a change of this size is one step). */
const VERDICT_SCALE: Record<string, number> = { poll: 0.5, 'gov.approval': 2, members: 2, 'coalition.stability': 2, satisfaction: 2 };
const scaleKey = (id: string) => Object.keys(VERDICT_SCALE).find(prefix => id.startsWith(prefix)) ?? 'gov.approval';

export interface MonthVerdict {
  tone: 'good' | 'bad' | 'mixed' | 'calm' | 'up' | 'down';
  /** "Ein guter Monat." — read from the key numbers' changes, never invented. */
  headline: string;
  /** The number that moved most, e.g. "Zustimmung zur Regierung +2". */
  biggest: string | null;
  /** That number's id. */
  mover: string | null;
}

/**
 * The month in one line (October 28: the month report as a scene): how the key
 * numbers moved together, in words, and which moved most. A reading of the
 * world's numbers for the screen; nothing in the world depends on it. The line
 * names what rose and what fell most, from the player's side („Die SPD legt zu,
 * die Koalition knirscht.“): month walk, December 23, 2026, four of four months
 * read „Ein Monat mit Licht und Schatten.“, which said nothing about any of them.
 */
export function monthVerdict(kpis: Kpi[]): MonthVerdict {
  const moved = kpis.filter(kpi => kpi.delta !== null).map(kpi => ({ kpi, step: Math.max(-2, Math.min(2, kpi.delta! / VERDICT_SCALE[scaleKey(kpi.id)])) }));
  // The verdict judges the player's own numbers; the government's, seen from the opposition, are news and no verdict.
  const scaled = moved.filter(entry => !entry.kpi.rival);
  const total = scaled.reduce((sum, entry) => sum + entry.step, 0);
  const ups = scaled.filter(entry => entry.step >= 0.25).length;
  const downs = scaled.filter(entry => entry.step <= -0.25).length;
  const top = [...moved].sort((a, b) => Math.abs(b.step) - Math.abs(a.step))[0];
  const biggest = top && Math.abs(top.step) >= 0.25
    ? `${top.kpi.label} ${top.kpi.delta! > 0 ? '+' : '−'}${fmt(Math.abs(top.kpi.delta!), top.kpi.digits)}${top.kpi.unit.trim() ? ` ${top.kpi.unit.trim() === '%' ? 'Punkte' : top.kpi.unit.trim()}` : ''}`
    : null;
  const mover = biggest ? top.kpi.id : null;
  // What the best and the worst change say, in the number's own words.
  // A big move says so („kräftig“), and one that goes on from last month too („weiter“), so that a trend reads as one
  // and not as the same month again (the walk's March, April and May all read „Die SPD legt zu, die CDU/CSU grollt.“).
  const said = (entry: (typeof moved)[number] | undefined) => {
    if (!entry?.kpi.moves) return null;
    const up = entry.kpi.delta! > 0;
    const scale = VERDICT_SCALE[scaleKey(entry.kpi.id)];
    const before = entry.kpi.deltaBefore;
    const move = up ? entry.kpi.moves.up : entry.kpi.moves.down;
    if (Math.abs(entry.kpi.delta!) / scale >= 2) return move.strong;
    return before !== null && before !== undefined && Math.abs(before) / scale >= 0.25 && before > 0 === up ? move.again : move.once;
  };
  const best = said([...scaled].filter(entry => entry.step >= 0.25).sort((a, b) => b.step - a.step)[0]);
  const worst = said([...scaled].filter(entry => entry.step <= -0.25).sort((a, b) => a.step - b.step)[0]);
  const line = (lead: string, clause: string | null, fallback: string) => (clause ? `${lead}${capitalised(clause)}.` : fallback);
  if (!ups && !downs) {
    const news = said(moved.filter(entry => entry.kpi.rival && Math.abs(entry.step) >= 0.25).sort((a, b) => Math.abs(b.step) - Math.abs(a.step))[0]);
    return { tone: 'calm', headline: news ? `${capitalised(news)}.` : 'Ein ruhiger Monat.', biggest, mover };
  }
  if (total >= 1.2 && !downs) return { tone: 'good', headline: line('Ein guter Monat: ', best, 'Ein guter Monat für dich.'), biggest, mover };
  if (total <= -1.2 && !ups) return { tone: 'bad', headline: line('Ein schwerer Monat: ', worst, 'Ein schwerer Monat.'), biggest, mover };
  if (ups && downs) return { tone: 'mixed', headline: best && worst ? `${capitalised(best)}, ${worst}.` : 'Ein Monat mit Licht und Schatten.', biggest, mover };
  return total > 0
    ? { tone: 'up', headline: line('Es geht leicht aufwärts: ', best, 'Es geht leicht aufwärts.'), biggest, mover }
    : { tone: 'down', headline: line('Es geht leicht abwärts: ', worst, 'Es geht leicht abwärts.'), biggest, mover };
}

const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export interface DeskCounts {
  /** A decision that blocks the month. */
  decision: boolean;
  /** Opposition motions before their vote: the SPD's line. */
  motions: number;
  /** A challenge for the chair. */
  contest: boolean;
  /** The player's bills still in their procedure. */
  bills: number;
  /** Assignments the team can still take this month. */
  freeAssignments: number;
}

export function deskCounts(state: GameState): DeskCounts {
  const world = state.world;
  const people = world?.people;
  const offices = people ? Object.values(people.offices).filter(office => office.holder) : [];
  return {
    decision: !!state.campaign.pendingDilemma,
    motions: world?.procedures ? pendingMotions(world).length : 0,
    contest: !!people?.contest,
    bills: (world?.proposals ?? []).filter(proposal => proposal.author === world?.meta.player && proposal.status === 'pending').length,
    freeAssignments: world ? offices.reduce((sum, office) => sum + freeSlots(world, office), 0) : 0,
  };
}
