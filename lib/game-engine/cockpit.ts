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
import { withArticle } from './world/party-names';

export type KpiTone = 'good' | 'ok' | 'warn' | 'bad';

export interface Kpi {
  id: string;
  label: string;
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
  meter: { min: number; max: number; danger?: { at: number; text: string }; reference?: { at: number; label: string } };
  /** What moves the number, in one sentence. */
  drivers: string;
  /** A fall is good news for the player (in opposition: the government's numbers). The screen colours the change by it. */
  inverse?: boolean;
}

/** Whether a change of a key number is good for the player: up, unless the number is the other side's. */
export const goodChange = (kpi: Pick<Kpi, 'inverse'>, delta: number): boolean => (kpi.inverse ? delta < 0 : delta > 0);

const TREND_FROM = 3;

/** Bands for the status word, from the highest: the first whose floor the value reaches. */
const band = (value: number, bands: [number, string, KpiTone][]): { word: string; tone: KpiTone } => {
  const hit = bands.find(([floor]) => value >= floor) ?? bands.at(-1)!;
  return { word: hit[1], tone: hit[2] };
};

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
    rest: (value: number) => Pick<Kpi, 'status' | 'meter' | 'drivers'>): Kpi | null => {
    const value = world?.variables[id] ?? fallback;
    if (value === null || value === undefined) return null;
    const history = world?.history[id] ?? [];
    return {
      id, label, value, unit, digits, hint,
      delta: history.length >= 2 ? history.at(-1)! - history.at(-2)! : null,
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
  return [
    entry(`poll.${player}`, `${playerName} in Umfragen`, state.polls[player as keyof typeof state.polls] ?? null, ' %', 1, 'Zweitstimmen in den Umfragen des Spiels.', value => {
      const gap = electionShare === null ? 0 : value - electionShare;
      return {
        status: electionShare === null ? { word: 'Umfrage', tone: 'ok' }
          : gap >= 1 ? { word: `über der Wahl ${electionYear}`, tone: 'good' }
            : gap <= -1 ? { word: `unter der Wahl ${electionYear}`, tone: 'warn' } : { word: `wie bei der Wahl ${electionYear}`, tone: 'ok' },
        meter: { min: 0, max: Math.max(40, Math.ceil((Math.max(value, electionShare ?? 0) + 5) / 10) * 10), ...(electionShare !== null ? { reference: { at: electionShare, label: `Wahl ${electionYear}: ${fmt(electionShare, 1)} %` } } : {}) },
        drivers: 'Bewegt sich mit dem, was Wählerinnen und Wähler von deinem Kurs, deiner Kompetenz und deinen Köpfen halten – und mit dem, was die Presse daraus macht.',
      };
    }),
    entry('gov.approval', 'Zustimmung zur Regierung', state.publicApproval, '', 0, 'Wie zufrieden die Bevölkerung mit der Regierung ist (0–100).', value => ({
      // In opposition the government's standing is the other side's: a weak government is the opposition's chance.
      status: opposition
        ? band(value, [[60, 'stark', 'bad'], [45, 'solide', 'warn'], [35, 'mäßig', 'ok'], [25, 'schwach', 'good'], [-Infinity, 'im Keller', 'good']])
        : band(value, [[60, 'stark', 'good'], [45, 'solide', 'good'], [35, 'mäßig', 'ok'], [25, 'schwach', 'warn'], [-Infinity, 'im Keller', 'bad']]),
      meter: { min: 0, max: 100 },
      drivers: 'Folgt den Problemen im Land, der Wirtschaft, den Haushalten im Geldbeutel und dem Bild, das die Regierung abgibt.',
      ...(opposition ? { inverse: true } : {}),
    })),
    entry(`members.${player}`, 'Parteibasis', state.memberApproval, '', 0, 'Wie zufrieden die eigenen Mitglieder mit der Führung sind (0–100).', value => ({
      status: value <= revolt + 10 ? { word: 'Aufstand droht', tone: 'bad' } : band(value, [[65, 'geschlossen', 'good'], [50, 'zufrieden', 'good'], [38, 'unruhig', 'warn'], [-Infinity, 'rebellisch', 'bad']]),
      meter: { min: 0, max: 100, danger: { at: revolt, text: `Bei ${revolt} oder weniger verlangt die Basis eine neue Führung – das Spiel endet.` } },
      drivers: 'Steigt mit Erfolgen, die zur Partei passen; fällt mit Kompromissen gegen ihre Flügel, gebrochenen Versprechen und schlechten Umfragen.',
    })),
    // The player's own coalition only (in opposition the government's stability is not the player's number).
    partner || !world ? entry('coalition.stability', 'Koalition', state.coalition?.stability ?? null, '', 0, 'Wie stabil die Koalition ist (0–100).', value => ({
      status: value < exit + 10 ? { word: 'vor dem Bruch', tone: 'bad' } : band(value, [[70, 'stabil', 'good'], [52, 'hält', 'ok'], [-Infinity, 'wackelt', 'warn']]),
      meter: { min: 0, max: 100, danger: { at: exit, text: `Unter ${exit} verlässt ${partnerName ?? 'der Partner'} die Koalition; dann gibt es Neuwahlen.${partnerFear ? ` ${partnerFear}` : ''}` } },
      drivers: 'Hängt an der Laune des Partners, an Streit über Entwürfe und rote Linien und am Rückhalt in beiden Parteien.',
    })) : null,
    // In opposition: the government's cohesion — the opposition's lever (December 2026, vision 4.2).
    pressed && world ? entry('coalition.stability', 'Regierung hält', null, '', 0, `Wie fest die Koalition aus ${pressedNames} zusammensteht (0–100).`, value => ({
      status: value < pressedExit + 10 ? { word: 'vor dem Bruch', tone: 'good' } : band(value, [[70, 'fest', 'bad'], [52, 'hält', 'warn'], [-Infinity, 'wackelt', 'ok']]),
      meter: { min: 0, max: 100, danger: { at: pressedExit, text: `Unter ${pressedExit} verlässt ${pressedJunior} die Regierung; dann wird neu gewählt.${pressedFear ? ` ${pressedFear}` : ''}` } },
      drivers: `Hängt an der Laune ${pressedJuniorGenitive}: am Kurs der Regierung, an ihren Umfragen, an Koalitionszwang bei Oppositionsanträgen, an Streit und an Angeboten von außen.`,
      inverse: true,
    })) : null,
    // In opposition: the junior partner's mood, which decides whether it stays (persona run 10: coalition conflict visible).
    pressed && world && world.variables[`satisfaction.${pressed.junior}`] !== undefined ? entry(`satisfaction.${pressed.junior}`, `${pressedJunior} zufrieden`, null, '', 0, `Wie zufrieden ${withArticle(pressedJunior, 'nominative')} mit der eigenen Koalition ist (0–100).`, value => ({
      status: band(value, [[65, 'zufrieden', 'bad'], [50, 'geht so', 'warn'], [35, 'verärgert', 'ok'], [-Infinity, 'auf Konfrontation', 'good']]),
      meter: { min: 0, max: 100 },
      drivers: `Fällt, wenn ${withArticle(pressedJunior, 'nominative')} gegen den eigenen Wunsch stimmen muss, wenn die Regierung von ihren Zielen abweicht und wenn draußen jemand Angebote macht; mit ihr sinkt die Stabilität der Koalition.`,
      inverse: true,
    })) : null,
    partner ? entry(`satisfaction.${partner}`, `${partnerName} zufrieden`, null, '', 0, 'Wie zufrieden der Koalitionspartner mit der Zusammenarbeit ist (0–100).', value => ({
      status: band(value, [[65, 'zufrieden', 'good'], [50, 'geht so', 'ok'], [35, 'verärgert', 'warn'], [-Infinity, 'auf Konfrontation', 'bad']]),
      meter: { min: 0, max: 100 },
      drivers: `Steigt, wenn der Kurs der Regierung ${partnerName ? `den Zielen der ${partnerName}` : 'seinen Zielen'} folgt und sie ihre roten Linien gewahrt sieht; fällt mit wechselnden Mehrheiten und Profilierung gegen sie.`,
    })) : null,
  ].filter((kpi): kpi is Kpi => kpi !== null);
}

/** How much a change in each key number counts for the month's verdict (a change of this size is one step). */
const VERDICT_SCALE: Record<string, number> = { poll: 0.5, 'gov.approval': 2, members: 2, 'coalition.stability': 2, satisfaction: 2 };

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
 * world's numbers for the screen; nothing in the world depends on it.
 */
export function monthVerdict(kpis: Kpi[]): MonthVerdict {
  const scaled = kpis.filter(kpi => kpi.delta !== null).map(kpi => {
    const key = Object.keys(VERDICT_SCALE).find(prefix => kpi.id.startsWith(prefix)) ?? 'gov.approval';
    return { kpi, step: Math.max(-2, Math.min(2, (kpi.inverse ? -1 : 1) * kpi.delta! / VERDICT_SCALE[key])) };
  });
  const total = scaled.reduce((sum, entry) => sum + entry.step, 0);
  const ups = scaled.filter(entry => entry.step >= 0.25).length;
  const downs = scaled.filter(entry => entry.step <= -0.25).length;
  const top = [...scaled].sort((a, b) => Math.abs(b.step) - Math.abs(a.step))[0];
  const biggest = top && Math.abs(top.step) >= 0.25
    ? `${top.kpi.label} ${top.kpi.delta! > 0 ? '+' : '−'}${fmt(Math.abs(top.kpi.delta!), top.kpi.digits)}${top.kpi.unit.trim() ? ` ${top.kpi.unit.trim() === '%' ? 'Punkte' : top.kpi.unit.trim()}` : ''}`
    : null;
  const mover = biggest ? top.kpi.id : null;
  if (!ups && !downs) return { tone: 'calm', headline: 'Ein ruhiger Monat.', biggest, mover };
  if (total >= 1.2 && !downs) return { tone: 'good', headline: 'Ein guter Monat für dich.', biggest, mover };
  if (total <= -1.2 && !ups) return { tone: 'bad', headline: 'Ein schwerer Monat.', biggest, mover };
  if (ups && downs) return { tone: 'mixed', headline: 'Ein Monat mit Licht und Schatten.', biggest, mover };
  return total > 0 ? { tone: 'up', headline: 'Es geht leicht aufwärts.', biggest, mover } : { tone: 'down', headline: 'Es geht leicht abwärts.', biggest, mover };
}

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
