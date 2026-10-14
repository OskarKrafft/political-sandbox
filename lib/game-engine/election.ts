/**
 * Election night (design: the 2025 opening and the end of the term as a
 * broadcast): seats from second-vote shares, the arithmetic of majorities and
 * the evening's lines — all computed from the shares and the electoral law,
 * nothing scripted. A projection: it writes no state.
 *
 * Seats follow the Federal Electoral Act as amended in 2023 in simplified
 * form: 630 seats by the Sainte-Laguë/Schepers method among the parties with
 * at least five percent of the second votes; parties of national minorities
 * (the SSW) are exempt from the threshold. Not modelled: the basic-mandate
 * clause, separate CDU and CSU lists, constituency winners without
 * second-vote coverage.
 */

import { PARTY_COLORS } from '../types/enums';
import type { Actor } from '../types/world';
import type { GameState } from '../types/game-state';
import type { ElectionResult } from '../types/static-data';
import { ELECTION_2025, PREVIOUS_ELECTION_2021 } from '../game-data/election-2025';
import { partyActors } from '../game-data/scenario-2025/parties';

export interface NightParty {
  id: string;
  name: string;
  color: string;
  share: number;
  seats: number;
  /** The share at the previous election, if the party stood. */
  previous?: number;
  /** Points against the previous election (null for a party that did not stand). */
  delta: number | null;
  /** Below the threshold and not exempt: no seats. */
  out: boolean;
}

export interface Majority { parties: string[]; names: string; seats: number }

export interface ElectionNight {
  title: string;
  date: string;
  parties: NightParty[];
  totalSeats: number;
  majority: number;
  /** Two- and three-party majorities, smallest first, without parties others refuse to work with. */
  majorities: Majority[];
  /** The evening's lines, in the order a broadcast would bring them. */
  lines: string[];
  /** The chief of staff's line for the player's party (the game's own; the Game Master may replace it). */
  aside: string;
}

export const ELECTORAL_THRESHOLD = 5;
export const THRESHOLD_EXEMPT = ['SSW'];

/** Seats by Sainte-Laguë (highest averages with divisors 0.5, 1.5, 2.5 …) among the parties over the threshold. */
export function allocateSeats(shares: Record<string, number>, seats = 630, threshold = ELECTORAL_THRESHOLD, exempt: string[] = THRESHOLD_EXEMPT): Record<string, number> {
  const eligible = Object.entries(shares).filter(([party, share]) => share > 0 && party !== 'Sonstige' && (share >= threshold || exempt.includes(party)));
  const result: Record<string, number> = Object.fromEntries(Object.keys(shares).filter(party => party !== 'Sonstige').map(party => [party, 0]));
  for (let seat = 0; seat < seats; seat++) {
    let best: string | null = null;
    let bestQuotient = -1;
    for (const [party, share] of eligible) {
      const quotient = share / (result[party] + 0.5);
      // Ties go to the larger party, then alphabetically (deterministic).
      if (quotient > bestQuotient + 1e-12 || (Math.abs(quotient - bestQuotient) <= 1e-12 && best !== null && (share > shares[best] || (share === shares[best] && party < best)))) {
        best = party;
        bestQuotient = quotient;
      }
    }
    if (!best) break;
    result[best]++;
  }
  return result;
}

/** Majorities of two or three parties, without a party in a combination that refuses to work with another in it. */
export function majorities(seats: Record<string, number>, names: Record<string, string>, majority: number, compatible: (a: string, b: string) => boolean): Majority[] {
  const parties = Object.keys(seats).filter(party => seats[party] > 0).sort((a, b) => seats[b] - seats[a]);
  const found: Majority[] = [];
  const consider = (combo: string[]) => {
    const total = combo.reduce((sum, party) => sum + seats[party], 0);
    if (total < majority) return;
    if (combo.some((a, index) => combo.slice(index + 1).some(b => !compatible(a, b)))) return;
    // A three-party majority that does not need its third party is not a coalition anyone forms.
    if (combo.length === 3 && combo.some(party => total - seats[party] >= majority)) return;
    found.push({ parties: combo, names: combo.map(party => names[party] ?? party).join(' + '), seats: total });
  };
  for (let i = 0; i < parties.length; i++) {
    for (let j = i + 1; j < parties.length; j++) {
      consider([parties[i], parties[j]]);
      for (let k = j + 1; k < parties.length; k++) consider([parties[i], parties[j], parties[k]]);
    }
  }
  return found.sort((a, b) => a.parties.length - b.parties.length || b.seats - a.seats);
}

/** Two parties govern together only if neither refuses to work with the other (traits `cooperation_<party>`, 0 = never). */
export function compatibleBy(actors: Record<string, Pick<Actor, 'traits'>>): (a: string, b: string) => boolean {
  const willing = (party: string, other: string) => (actors[party]?.traits[`cooperation_${other}`] ?? 1) > 0;
  return (a, b) => willing(a, b) && willing(b, a);
}

const de = (value: number, digits = 1) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const sharePct = (value: number) => `${de(value, value < 5 && value >= 4.9 ? 2 : 1)} %`;
const points = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${de(Math.abs(value))}`;

export interface NightInput {
  title: string;
  date: string;
  shares: Record<string, number>;
  /** Official seats (2025); without them the seats are allocated from the shares. */
  seats?: Record<string, number>;
  previous?: Record<string, number>;
  /** Seats at the previous election, when known: who enters and who leaves the Bundestag. */
  previousSeats?: Record<string, number>;
  names: Record<string, string>;
  player: string;
  totalSeats?: number;
  /** Whether two parties would govern together (the world's incompatibilities). */
  compatible: (a: string, b: string) => boolean;
}

/** The evening as a broadcast tells it: results, seats, majorities and the lines that matter. */
export function electionNight(input: NightInput): ElectionNight {
  const totalSeats = input.totalSeats ?? 630;
  const seats = input.seats ?? allocateSeats(input.shares, totalSeats);
  const majority = Math.floor(totalSeats / 2) + 1;
  const parties: NightParty[] = Object.entries(input.shares)
    .filter(([party]) => party !== 'Sonstige')
    .map(([id, share]) => {
      const previous = input.previous?.[id];
      return {
        id, name: input.names[id] ?? id, color: (PARTY_COLORS as Record<string, string>)[id] ?? 'var(--color-muted-foreground)', share, seats: seats[id] ?? 0,
        ...(previous !== undefined ? { previous } : {}), delta: previous !== undefined ? share - previous : null,
        out: share < ELECTORAL_THRESHOLD && !THRESHOLD_EXEMPT.includes(id),
      };
    })
    .sort((a, b) => b.share - a.share);
  const found = majorities(Object.fromEntries(parties.map(party => [party.id, party.seats])), input.names, majority, input.compatible);

  const lines: string[] = [];
  const first = parties[0];
  const seatsOf = (party: NightParty) => (party.id === input.player ? `, ${party.seats} Sitze` : '');
  if (first) lines.push(`${first.name} stärkste Kraft mit ${sharePct(first.share)}${first.delta !== null ? ` (${points(first.delta)})` : ''}${seatsOf(first)}.`);
  const second = parties[1];
  if (second) lines.push(`${second.name} auf Platz zwei mit ${sharePct(second.share)}${second.delta !== null ? ` (${points(second.delta)})` : ''}${seatsOf(second)}.`);
  // Gains and losses beyond the two leading parties, whose change is already told.
  const others = parties.filter(party => party.delta !== null && party !== first && party !== second);
  const gain = [...others].sort((a, b) => b.delta! - a.delta!)[0];
  const loss = others.filter(party => party.id !== input.player && !party.out).sort((a, b) => a.delta! - b.delta!)[0];
  if (gain && gain.delta! >= 2) lines.push(`Zugewinne für ${gain.name}: ${points(gain.delta!)} Punkte.`);
  if (loss && loss.delta! <= -2) lines.push(`Verluste für ${loss.name}: ${points(loss.delta!)} Punkte.`);
  for (const party of parties) {
    const change = party.delta !== null ? ` (${points(party.delta)})` : '';
    const wasIn = input.previousSeats ? (input.previousSeats[party.id] ?? 0) > 0 : party.previous !== undefined && party.previous >= ELECTORAL_THRESHOLD;
    if (party.out && party.share >= 4.9) lines.push(`${party.name} scheitert denkbar knapp an der Fünf-Prozent-Hürde: ${sharePct(party.share)}${change}.`);
    else if (party.out && wasIn) lines.push(`${party.name} fliegt aus dem Bundestag: ${sharePct(party.share)}${change}.`);
    else if (party.out && party.share >= 3) lines.push(input.previousSeats ? `${party.name} bleibt draußen: ${sharePct(party.share)}${change}.` : `${party.name} ist mit ${sharePct(party.share)}${change} nicht im Bundestag.`);
    else if (!party.out && input.previousSeats && !wasIn && !THRESHOLD_EXEMPT.includes(party.id)) lines.push(`${party.name} zieht in den Bundestag ein: ${sharePct(party.share)}${change}.`);
  }
  const player = parties.find(party => party.id === input.player);
  const withPlayer = found.filter(entry => entry.parties.includes(input.player));
  const withoutPlayer = found.filter(entry => !entry.parties.includes(input.player));
  if (player && player !== first && player !== second) lines.push(`${player.name}: ${sharePct(player.share)}${player.delta !== null ? ` (${points(player.delta)})` : ''}, ${player.seats} Sitze.`);
  const two = found.filter(entry => entry.parties.length === 2);
  if (two.length) lines.push(`Mehrheit zu zweit: ${two.map(entry => `${entry.names} (${entry.seats})`).join(', ')}.`);
  else if (found.length) lines.push(`Keine Mehrheit zu zweit; zu dritt: ${found.slice(0, 2).map(entry => `${entry.names} (${entry.seats})`).join(', ')}.`);
  else lines.push('Keine Mehrheit ohne Parteien, mit denen niemand regieren will.');

  const aside = !player ? 'Ein langer Abend.'
    : withPlayer.length && !withoutPlayer.length ? `${de(player.share)} Prozent – und trotzdem führt an uns kein Weg vorbei. Ohne uns gibt es keine Mehrheit. Merken Sie sich das für die Verhandlungen.`
    : withPlayer.length ? `${de(player.share)} Prozent. Es gibt Mehrheiten mit uns und ohne uns. Ab morgen zählt, wer den anderen mehr braucht.`
    : `${de(player.share)} Prozent, und keine Mehrheit braucht uns. Das wird eine Oppositionszeit.`;

  return { title: input.title, date: input.date, parties, totalSeats, majority, majorities: found, lines, aside };
}

// ------------------------------------------------------------------
// The two nights of a campaign
// ------------------------------------------------------------------

const NIGHT_NAMES: Record<string, string> = { CDU: 'CDU/CSU', AFD: 'AfD', SPD: 'SPD', GRUNE: 'Grüne', LINKE: 'Die Linke', BSW: 'BSW', FDP: 'FDP', SSW: 'SSW' };

/** The 2025 opening: the official result, its seats, and the changes against 2021. */
export function openingNight(election: ElectionResult = ELECTION_2025): ElectionNight {
  const shares = Object.fromEntries(Object.entries(election.results).map(([party, result]) => [party, result.percentage]));
  const seats = Object.fromEntries(Object.entries(election.results).map(([party, result]) => [party, result.seats]));
  const actors = Object.fromEntries(partyActors().map(actor => [actor.id, actor]));
  return electionNight({
    title: 'Bundestagswahl 2025', date: '23. Februar 2025', shares, seats, previous: PREVIOUS_ELECTION_2021, names: NIGHT_NAMES, player: 'SPD',
    totalSeats: election.totalSeats, compatible: compatibleBy(actors),
  });
}

/** The end of the term: the game's final polls as votes, seats by the electoral law, the changes against 2025. */
export function closingNight(state: GameState): ElectionNight | null {
  const result = state.campaign.result;
  if (!result || result.reason !== 'election') return null;
  const previous = Object.fromEntries(Object.entries(ELECTION_2025.results).map(([party, entry]) => [party, entry.percentage]));
  const previousSeats = Object.fromEntries(Object.entries(ELECTION_2025.results).map(([party, entry]) => [party, entry.seats]));
  const names = Object.fromEntries(Object.keys(result.voteShares).map(party => [party, state.world?.actors[party]?.displayName ?? NIGHT_NAMES[party] ?? party]));
  const actors = state.world?.actors ?? Object.fromEntries(partyActors().map(actor => [actor.id, actor]));
  return electionNight({
    title: `Bundestagswahl ${result.endedAt.year}`, date: `September ${result.endedAt.year}`, shares: result.voteShares as Record<string, number>, previous, previousSeats, names,
    player: state.world?.meta.player ?? 'SPD', compatible: compatibleBy(actors),
  });
}
