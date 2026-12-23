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

import { PARTY_COLORS, type Party } from '../types/enums';
import type { World } from '../types/world';
import { calendarYear, monthLabel, MONTHS } from './world/fiscal';
import type { GameState } from '../types/game-state';
import type { ElectionResult } from '../types/static-data';
import { ELECTION_2025, PREVIOUS_ELECTION_2021, SPD_LOWEST_BEFORE_2025 } from '../game-data/election-2025';
import { LAND_SHAPES } from '../game-data/geo/laender';
import { partyActors } from '../game-data/scenario-2025/parties';
import { allocateSeats, ELECTORAL_THRESHOLD, THRESHOLD_EXEMPT } from './world/elections';
import { compatibleBy } from './world/coalition-mood';
import { withArticle } from './world/party-names';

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
  /** The player's party. */
  player: string;
  /** The year of the previous election, for "9,3 Punkte weniger als 2021". */
  previousYear?: number;
  /** The player's lowest share at any earlier Bundestag election, when known: a new low is news. */
  lowest?: number;
  parties: NightParty[];
  totalSeats: number;
  majority: number;
  /** Two- and three-party majorities, smallest first, without parties others refuse to work with. */
  majorities: Majority[];
  /** Two-party majorities by seats that the parties rule out (one refuses to govern with the other). */
  ruledOut: Majority[];
  /**
   * The strongest pair that would govern together and still falls short: with
   * the player's party when no majority needs it (its own best try, „Union und
   * Grüne kommen auf 293 Sitze“), otherwise without it (what the others manage
   * alone). Persona quick check, December 23, 2026: a Greens' evening said
   * „Union und SSW kommen auf 209 Sitze“, a pair nobody counts.
   */
  nearest: Majority | null;
  /** The evening's lines, in the order a broadcast would bring them. */
  lines: string[];
  /** The chief of staff's line for the player's party (the game's own; the Game Master may replace it). */
  aside: string;
  /**
   * Where the player's party stands as the vote closes, said before the first numbers: its years in government or in
   * opposition („Drei Jahre Opposition, und seit Monaten sehen die Umfragen die Union vorn.“). Absent: nothing said.
   */
  before?: string;
}

// The electoral law lives in the world (a rule politics can change); the 2025 opening uses the law of 2023.
export { allocateSeats, ELECTORAL_THRESHOLD, THRESHOLD_EXEMPT } from './world/elections';

/**
 * Majorities of two or three parties, without a party in a combination that refuses to work with another in it; of
 * four only where no two or three make one (as the formation explores them, `formation.ts`).
 */
export function majorities(seats: Record<string, number>, names: Record<string, string>, majority: number, compatible: (a: string, b: string) => boolean): Majority[] {
  const parties = Object.keys(seats).filter(party => seats[party] > 0).sort((a, b) => seats[b] - seats[a]);
  const found: Majority[] = [];
  const consider = (combo: string[]) => {
    const total = combo.reduce((sum, party) => sum + seats[party], 0);
    if (total < majority) return;
    if (combo.some((a, index) => combo.slice(index + 1).some(b => !compatible(a, b)))) return;
    // A majority of three or four that does not need one of them is not a coalition anyone forms.
    if (combo.length >= 3 && combo.some(party => total - seats[party] >= majority)) return;
    found.push({ parties: combo, names: combo.map(party => names[party] ?? party).join(' + '), seats: total });
  };
  for (let i = 0; i < parties.length; i++) {
    for (let j = i + 1; j < parties.length; j++) {
      consider([parties[i], parties[j]]);
      for (let k = j + 1; k < parties.length; k++) consider([parties[i], parties[j], parties[k]]);
    }
  }
  if (!found.length) {
    for (let i = 0; i < parties.length; i++) for (let j = i + 1; j < parties.length; j++) for (let k = j + 1; k < parties.length; k++) {
      for (let l = k + 1; l < parties.length; l++) consider([parties[i], parties[j], parties[k], parties[l]]);
    }
  }
  return found.sort((a, b) => a.parties.length - b.parties.length || b.seats - a.seats);
}

/** Two parties govern together only if neither refuses to (the world's rule, `world/coalition-mood.ts`). */
export { compatibleBy } from './world/coalition-mood';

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
  previousYear?: number;
  lowest?: number;
  names: Record<string, string>;
  player: string;
  totalSeats?: number;
  /** The threshold the election applied (the electoral law in force); 5 % by default. */
  threshold?: number;
  /** Whether two parties would govern together (the world's incompatibilities). */
  compatible: (a: string, b: string) => boolean;
  /** Where the player's party stands as the vote closes (see `ElectionNight.before`). */
  before?: string;
}

/** The evening as a broadcast tells it: results, seats, majorities and the lines that matter. */
export function electionNight(input: NightInput): ElectionNight {
  const totalSeats = input.totalSeats ?? 630;
  const threshold = input.threshold ?? ELECTORAL_THRESHOLD;
  const seats = input.seats ?? allocateSeats(input.shares, totalSeats, threshold);
  const hurdle = threshold === 5 ? 'Fünf-Prozent-Hürde' : `${de(threshold, threshold % 1 ? 1 : 0)}-Prozent-Hürde`;
  const majority = Math.floor(totalSeats / 2) + 1;
  const parties: NightParty[] = Object.entries(input.shares)
    .filter(([party]) => party !== 'Sonstige')
    .map(([id, share]) => {
      const previous = input.previous?.[id];
      return {
        id, name: input.names[id] ?? id, color: (PARTY_COLORS as Record<string, string>)[id] ?? 'var(--color-muted-foreground)', share, seats: seats[id] ?? 0,
        ...(previous !== undefined ? { previous } : {}), delta: previous !== undefined ? share - previous : null,
        out: share < threshold && !THRESHOLD_EXEMPT.includes(id),
      };
    })
    .sort((a, b) => b.share - a.share);
  const seatsBy = Object.fromEntries(parties.map(party => [party.id, party.seats]));
  const found = majorities(seatsBy, input.names, majority, input.compatible);
  // The arithmetic a viewer tries and the parties refuse; the closest a majority without the player gets.
  const seated = parties.filter(party => party.seats > 0);
  const pairs = seated.flatMap((a, index) => seated.slice(index + 1).map(b => ({ parties: [a.id, b.id], names: `${a.name} + ${b.name}`, seats: a.seats + b.seats })));
  const ruledOut = pairs.filter(pair => pair.seats >= majority && !input.compatible(pair.parties[0], pair.parties[1]));
  const shortOf = (withPlayer: boolean) => pairs
    .filter(pair => pair.seats < majority && pair.parties.includes(input.player) === withPlayer && input.compatible(pair.parties[0], pair.parties[1]))
    .sort((a, b) => b.seats - a.seats)[0] ?? null;
  const playerCounts = found.some(entry => entry.parties.includes(input.player));
  const nearest = (playerCounts ? null : shortOf(true)) ?? shortOf(false);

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
    const wasIn = input.previousSeats ? (input.previousSeats[party.id] ?? 0) > 0 : party.previous !== undefined && party.previous >= threshold;
    if (party.out && party.share >= threshold - 0.1) lines.push(`${party.name} scheitert denkbar knapp an der ${hurdle}: ${sharePct(party.share)}${change}.`);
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
  else if (found[0]?.parties.length === 3) lines.push(`Keine Mehrheit zu zweit; zu dritt: ${found.slice(0, 2).map(entry => `${entry.names} (${entry.seats})`).join(', ')}.`);
  else if (found.length) lines.push(`Keine Mehrheit zu zweit oder zu dritt; zu viert: ${found.slice(0, 2).map(entry => `${entry.names} (${entry.seats})`).join(', ')}.`);
  else lines.push('Keine Mehrheit ohne Parteien, mit denen niemand regieren will.');

  // The strongest party that every majority needs is not consoled with „trotzdem“, and a party whose only majority is
  // one the parties rule out hears that it is (walk of all five parties, December 23, 2026: the Union's 28,6 % read
  // „und trotzdem führt an uns kein Weg vorbei“, the AfD's 20,8 % „keine Mehrheit braucht uns“ beside Union and AfD's 360).
  const share = player ? `${de(player.share)} Prozent` : '';
  const only = found.length === 1 ? found[0].parties.filter(party => party !== input.player) : [];
  const blocked = player ? ruledOut.find(pair => pair.parties.includes(input.player)) : undefined;
  const opposition = withoutPlayer.length === 1
    ? 'Also Opposition: Wo die Koalition uneins ist, stellen wir Anträge, und jede Stimme, die ihr fehlt, zählt.'
    : 'Das wird eine Oppositionszeit.';
  const aside = !player ? 'Ein langer Abend.'
    : player.seats >= majority ? `${share} und die absolute Mehrheit. Wir können allein regieren.`
    : withPlayer.length && !withoutPlayer.length && player === first
      ? only.length === 1
        ? `${share} und stärkste Kraft. Die einzige Mehrheit geht nur mit ${dativeOf(only[0], input.names)}, und ${calledBy(only[0], input.names)} ${pluralParty(only[0]) ? 'wissen' : 'weiß'} das. Merk dir das für die Verhandlungen.`
        : `${share} und stärkste Kraft. Ohne uns gibt es keine Mehrheit, und ab morgen suchen wir uns aus, mit wem.`
    : withPlayer.length && !withoutPlayer.length ? `${share} – und trotzdem führt an uns kein Weg vorbei. Ohne uns gibt es keine Mehrheit. Merk dir das für die Verhandlungen.`
    : withPlayer.length ? `${share}. Es gibt Mehrheiten mit uns und ohne uns. Ab morgen zählt, wer den anderen mehr braucht.`
    : blocked ? `${share}. Rechnerisch reicht es mit ${dativeOf(blocked.parties.find(party => party !== input.player)!, input.names)}, aber zusammen regieren wir nicht. ${opposition}`
    // What opposition means here: the government's margin is its lever (persona quick check, December 23: the numbers needed their meaning).
    : `${share}, und keine Mehrheit braucht uns. ${opposition}`;

  return {
    title: input.title, date: input.date, player: input.player, ...(input.previousYear ? { previousYear: input.previousYear } : {}), ...(input.lowest !== undefined ? { lowest: input.lowest } : {}),
    parties, totalSeats, majority, majorities: found, ruledOut, nearest, lines, aside, ...(input.before ? { before: input.before } : {}),
  };
}

// ------------------------------------------------------------------
// The two nights of a campaign
// ------------------------------------------------------------------

const NIGHT_NAMES: Record<string, string> = { CDU: 'CDU/CSU', AFD: 'AfD', SPD: 'SPD', GRUNE: 'Grüne', LINKE: 'Die Linke', BSW: 'BSW', FDP: 'FDP', SSW: 'SSW' };

/**
 * Where each party stood as the 2025 vote closed, before the first numbers (real parties as they were: the Ampel of
 * SPD, Greens and FDP from December 2021, broken in November 2024; the polls of that winter).
 */
const BEFORE_2025: Record<string, string> = {
  SPD: 'Seit Wochen sehen die Umfragen die SPD nur auf Platz drei.',
  CDU: 'Drei Jahre Opposition, und seit Monaten sehen die Umfragen die Union vorn.',
  GRUNE: 'Drei Jahre Ampel stehen zur Wahl.',
  LINKE: 'Drei Jahre Opposition, und im Herbst sahen die Umfragen die Linke noch unter fünf Prozent.',
  AFD: 'Drei Jahre Opposition, und seit Monaten sehen die Umfragen die AfD auf Platz zwei.',
};

const YEARS = ['', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs'];

/**
 * Where the player's party stands as a vote the world holds closes: its years in government or opposition since the
 * election before (the outgoing government still governs on the night), and whether the coalition broke early.
 */
function termBefore(world: World, record: { round: number; early: boolean }, since: number): string {
  const governed = (world.meta.governingParties as string[]).includes(world.meta.player);
  // Whole years, a term of four years and some months counting as four (a legislative term is four years).
  const years = Math.max(1, Math.floor((record.round - since) / 12 + 0.25));
  const count = YEARS[years] ?? String(years);
  const span = years === 1 ? 'einem Jahr' : `${count} Jahren`;
  if (record.early) return governed ? `Die Koalition ist zerbrochen; nach ${span} Regierung wird früher gewählt.` : `Die Regierung ist zerbrochen; nach ${span} Opposition wird früher gewählt.`;
  const amount = years === 1 ? 'Ein Jahr' : `${capital(count)} Jahre`;
  return governed ? `${amount} Regierung ${years === 1 ? 'steht' : 'stehen'} zur Wahl.` : `${amount} Opposition ${years === 1 ? 'liegt' : 'liegen'} hinter euch.`;
}

/** The 2025 opening: the official result, its seats, and the changes against 2021, seen by the player's party. */
export function openingNight(election: ElectionResult = ELECTION_2025, player: Party = 'SPD'): ElectionNight {
  const shares = Object.fromEntries(Object.entries(election.results).map(([party, result]) => [party, result.percentage]));
  const seats = Object.fromEntries(Object.entries(election.results).map(([party, result]) => [party, result.seats]));
  const actors = Object.fromEntries(partyActors().map(actor => [actor.id, actor]));
  return electionNight({
    title: 'Bundestagswahl 2025', date: '23. Februar 2025', shares, seats, previous: PREVIOUS_ELECTION_2021, previousYear: 2021, ...(player === 'SPD' ? { lowest: SPD_LOWEST_BEFORE_2025 } : {}), names: NIGHT_NAMES, player,
    totalSeats: election.totalSeats, compatible: compatibleBy(actors), ...(BEFORE_2025[player] ? { before: BEFORE_2025[player] } : {}),
  });
}

/**
 * An election held in the world (several terms): its shares and seats as the
 * world computed them under the electoral law then in force, the changes
 * against the election before (2025's official result for the first).
 */
export function termNight(world: World, index = (world.meta.elections?.length ?? 0) - 1): ElectionNight | null {
  const record = world.meta.elections?.[index];
  if (!record) return null;
  const before = index > 0 ? world.meta.elections![index - 1] : null;
  const previous = before ? before.shares : Object.fromEntries(Object.entries(ELECTION_2025.results).map(([party, entry]) => [party, entry.percentage]));
  const previousSeats = before ? before.seats : Object.fromEntries(Object.entries(ELECTION_2025.results).map(([party, entry]) => [party, entry.seats]));
  const year = calendarYear(world, record.round);
  const previousYear = before ? calendarYear(world, before.round) : 2025;
  const names = Object.fromEntries(Object.keys(record.shares).map(party => [party, world.actors[party]?.displayName ?? NIGHT_NAMES[party] ?? party]));
  const player = world.meta.player;
  const lowestBefore = Math.min(SPD_LOWEST_BEFORE_2025, ...[ELECTION_2025.results.SPD?.percentage ?? Infinity, ...(world.meta.elections ?? []).slice(0, index).map(entry => entry.shares[player] ?? Infinity)]);
  return electionNight({
    title: `${record.early ? 'Vorgezogene ' : ''}Bundestagswahl ${year}`, date: monthLabel(world, record.round), shares: record.shares, seats: record.seats,
    previous, previousSeats, previousYear, names, player, totalSeats: record.totalSeats, threshold: record.threshold,
    ...(player === 'SPD' ? { lowest: lowestBefore } : {}), compatible: compatibleBy(world.actors),
    before: termBefore(world, record, before ? before.round : world.meta.startRound),
  });
}

/** The end of the term: the game's final polls as votes, seats by the electoral law, the changes against 2025. */
export function closingNight(state: GameState): ElectionNight | null {
  const result = state.campaign.result;
  if (!result || result.reason !== 'election') return null;
  // An election the world held: its own night.
  const held = state.world?.meta.elections?.at(-1);
  if (state.world && held && held.round === result.endedAt.number) return termNight(state.world);
  const previous = Object.fromEntries(Object.entries(ELECTION_2025.results).map(([party, entry]) => [party, entry.percentage]));
  const previousSeats = Object.fromEntries(Object.entries(ELECTION_2025.results).map(([party, entry]) => [party, entry.seats]));
  const names = Object.fromEntries(Object.keys(result.voteShares).map(party => [party, state.world?.actors[party]?.displayName ?? NIGHT_NAMES[party] ?? party]));
  const actors = state.world?.actors ?? Object.fromEntries(partyActors().map(actor => [actor.id, actor]));
  const player = state.world?.meta.player ?? 'SPD';
  return electionNight({
    title: `Bundestagswahl ${result.endedAt.year}`, date: `${MONTHS[result.endedAt.month - 1] ?? 'September'} ${result.endedAt.year}`, shares: result.voteShares as Record<string, number>, previous, previousSeats, previousYear: 2025, names,
    player, ...(player === 'SPD' ? { lowest: Math.min(SPD_LOWEST_BEFORE_2025, previous.SPD ?? SPD_LOWEST_BEFORE_2025) } : {}), compatible: compatibleBy(actors),
    ...(state.world ? { before: termBefore(state.world, { round: result.endedAt.number, early: false }, state.world.meta.startRound) } : {}),
  });
}

// ------------------------------------------------------------------
// The evening in scenes (design: one statement, one picture, one voice)
// ------------------------------------------------------------------

/** How a party is called in a sentence, and in a pair ("Union und Grüne"). */
const CALLED: Record<string, string> = { CDU: 'die Union', AFD: 'die AfD', SPD: 'die SPD', LINKE: 'die Linke', GRUNE: 'die Grünen', FDP: 'die FDP', BSW: 'das BSW', SSW: 'der SSW' };
const SHORT: Record<string, string> = { CDU: 'Union', AFD: 'AfD', SPD: 'SPD', LINKE: 'Linke', GRUNE: 'Grüne', FDP: 'FDP', BSW: 'BSW', SSW: 'SSW' };
const called = (party: NightParty) => CALLED[party.id] ?? party.name;
const DATIVE: Record<string, string> = { CDU: 'der Union', AFD: 'der AfD', SPD: 'der SPD', LINKE: 'der Linken', GRUNE: 'den Grünen', FDP: 'der FDP', BSW: 'dem BSW', SSW: 'dem SSW' };
/** A party by id as a sentence names it, from the night's names where the game knows no short form („das Bündnis …“). */
const calledBy = (id: string, names: Record<string, string>) => CALLED[id] ?? withArticle(names[id] ?? id, 'nominative');
const dativeOf = (id: string, names: Record<string, string>) => DATIVE[id] ?? withArticle(names[id] ?? id, 'dative');
const pluralParty = (id: string) => id === 'GRUNE';
const short = (id: string, night: ElectionNight) => SHORT[id] ?? night.parties.find(party => party.id === id)?.name ?? id;
const pairWords = (entry: Majority, night: ElectionNight) => entry.parties.map(id => short(id, night)).join(entry.parties.length === 2 ? ' und ' : ', ').replace(/, ([^,]+)$/, ' und $1');
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** How far a majority lies above the line: „12 mehr als nötig“, „genau so viele wie nötig“. */
const marginWords = (margin: number) => (margin <= 0 ? 'genau so viele wie nötig' : margin === 1 ? 'einer mehr als nötig' : `${margin} mehr als nötig`);

/**
 * Where the evening leaves the player's party, in plain words, for the Game
 * Master's line on the seats (persona quick check, December 23, 2026: the
 * numbers needed their political meaning, and a live line spoke of „Ihre Idee“
 * to a party just sent into opposition).
 */
export function playerRole(night: ElectionNight): string {
  const player = night.parties.find(party => party.id === night.player);
  if (!player) return '';
  const name = CALLED[player.id] ?? player.name;
  const withPlayer = night.majorities.filter(entry => entry.parties.includes(night.player));
  if (!night.majorities.length) return 'Es gibt keine Mehrheit ohne Parteien, mit denen niemand regieren will.';
  if (withPlayer.length === night.majorities.length) return `Ohne ${name} gibt es keine Mehrheit.`;
  if (withPlayer.length) return `Es gibt Mehrheiten mit und ohne ${name}.`;
  const only = night.majorities.length === 1 ? night.majorities[0] : null;
  return `Keine Mehrheit braucht ${name}. Also Opposition${only ? `, gegen ${pairWords(only, night)}: ${only.seats} Sitze, ${marginWords(only.seats - night.majority)}` : ''}.`;
}

export interface NightVoice { by: string; text: string }
export interface SeatOption { parties: string[]; label: string; seats: number; verdict: 'majority' | 'short' | 'ruled_out' }

export interface NightStory {
  result: { title: string; body: string; voice: NightVoice };
  seats: { title: string; body: string; options: SeatOption[]; voice: NightVoice };
}

/**
 * The evening told in scenes, each sentence from the result itself: the
 * player's share and how it compares, who won and who fell out, which
 * majorities exist, which fall short and which the parties rule out.
 */
export function nightStory(night: ElectionNight): NightStory {
  const player = night.parties.find(party => party.id === night.player);
  const first = night.parties[0];
  const withPlayer = night.majorities.filter(entry => entry.parties.includes(night.player));
  const needed = night.majorities.length > 0 && withPlayer.length === night.majorities.length;
  const since = night.previousYear ? ` als ${night.previousYear}` : ' als bei der letzten Wahl';

  // The player's result.
  const own: string[] = [];
  if (player && player.delta !== null) {
    const change = player.delta < 0 ? `${de(-player.delta)} Punkte weniger${since}` : player.delta > 0 ? `${de(player.delta)} Punkte mehr${since}` : `so viel wie zuletzt`;
    own.push(night.lowest !== undefined && player.share < night.lowest ? `Das schlechteste Ergebnis der ${player.name} bei einer Bundestagswahl, ${change}.` : `${capital(change)}.`);
  }
  // Everyone else, as the evening's news.
  const clauses: string[] = [];
  if (first && player && first.id !== player.id) clauses.push(`${called(first)} ${first.delta !== null && first.delta > 0 ? 'gewinnt' : 'bleibt vorn'}`);
  for (const party of night.parties) {
    if (party === first || party === player || party.out || !party.previous) continue;
    // Doubling is news for a party that matters, not for one going from 0.1 to 0.2 percent.
    if (party.share >= ELECTORAL_THRESHOLD && party.share >= 1.9 * party.previous) clauses.push(`${called(party)} verdoppelt sich`);
  }
  const fallen = night.parties.filter(party => party.out && party.share >= 3);
  if (fallen.length) clauses.push(`${fallen.map(party => party.name).join(' und ')} ${fallen.length === 1 ? 'scheitert' : 'scheitern'} an der Hürde`);
  if (clauses.length) own.push(`${capital(clauses.join(', '))}.`);

  const lost = !!player && player.delta !== null && player.delta < 0;
  const resultVoice = !player ? 'Ein langer Abend.'
    : first?.id === player.id ? 'Stärkste Kraft. Jetzt fehlt nur noch eine Mehrheit.'
    : lost && needed ? `Wir haben verloren. Aber ${first ? called(first) : 'der Sieger'} hat nicht allein gewonnen. Rechne mal nach.`
    : lost ? 'Wir haben verloren. Und die Rechnung sieht nicht besser aus.'
    : needed ? 'Wir haben zugelegt – und ohne uns geht nichts. Ein guter Abend.'
    : 'Wir haben zugelegt. Ob es reicht, entscheiden die anderen.';

  // The seats: what falls short, what is ruled out, what remains.
  const seatLines: string[] = [];
  if (night.nearest) seatLines.push(`${pairWords(night.nearest, night)} kommen auf ${night.nearest.seats} Sitze, zu wenig.`);
  for (const entry of night.ruledOut.slice(0, 2)) seatLines.push(`${pairWords(entry, night)} hätten ${entry.seats}, regieren aber nicht miteinander.`);
  if (!night.majorities.length) seatLines.push('Eine Mehrheit gibt es nicht, auch nicht zu viert.');
  else if (night.majorities[0].parties.length === 4) seatLines.push(`Zu zweit oder zu dritt reicht es nicht, erst zu viert: ${night.majorities.slice(0, 3).map(entry => `${pairWords(entry, night)} (${entry.seats})`).join('; ')}.`);
  else if (night.majorities.length === 1) seatLines.push(`Es bleibt eine Mehrheit: ${pairWords(night.majorities[0], night)}, ${night.majorities[0].seats} Sitze, ${marginWords(night.majorities[0].seats - night.majority)}.`);
  else seatLines.push(`Mehrheiten gibt es ${night.majorities.length}: ${night.majorities.slice(0, 3).map(entry => `${pairWords(entry, night)} (${entry.seats})`).join(', ')}.`);
  const seatsTitle = !night.majorities.length ? 'Keine Mehrheit in Sicht.'
    : needed ? 'Ohne dich geht es nicht.'
    : withPlayer.length ? 'Mit dir – oder ohne dich.'
    : 'Es geht ohne dich.';
  const label = (entry: Majority) => entry.parties.map(id => short(id, night)).join(' + ');
  const options: SeatOption[] = [
    ...night.majorities.slice(0, 2).map(entry => ({ parties: entry.parties, label: label(entry), seats: entry.seats, verdict: 'majority' as const })),
    ...(night.nearest ? [{ parties: night.nearest.parties, label: label(night.nearest), seats: night.nearest.seats, verdict: 'short' as const }] : []),
    ...night.ruledOut.slice(0, 1).map(entry => ({ parties: entry.parties, label: label(entry), seats: entry.seats, verdict: 'ruled_out' as const })),
  ];

  return {
    result: { title: player ? `${de(player.share)} Prozent.` : night.title, body: own.join(' '), voice: { by: 'Dein Wahlkampfleiter', text: resultVoice } },
    seats: { title: seatsTitle, body: seatLines.join(' '), options, voice: { by: 'Deine Büroleiterin', text: night.aside } },
  };
}

const NUMBER_WORDS = ['null', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht'];
const EAST = ['bb', 'mv', 'sn', 'st', 'th'];

/** "Ein Land, vier Farben.": who led in which Land, from the strongest party per Land. */
export function landStory(strongest: Record<string, { party: string; label: string }>): { title: string; body: string } {
  const names = Object.fromEntries(LAND_SHAPES.map(shape => [shape.id, shape.name]));
  const groups = new Map<string, string[]>();
  for (const [land, entry] of Object.entries(strongest)) groups.set(entry.party, [...(groups.get(entry.party) ?? []), land]);
  const ordered = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
  const word = (party: string) => CALLED[party] ?? party;
  const list = (lands: string[]) => lands.map(land => names[land] ?? land).sort((a, b) => a.localeCompare(b, 'de')).join(', ').replace(/, ([^,]+)$/, ' und $1');
  const [largest, ...rest] = ordered;
  const clauses = rest.map(([party, lands], index) => {
    const where = lands.length === EAST.length && EAST.every(land => lands.includes(land)) ? 'im Osten' : `in ${list(lands)}`;
    return index === 0 ? `${capital(where)} liegt ${word(party)} vorn` : `${where} ${word(party)}`;
  });
  const colours = NUMBER_WORDS[ordered.length] ?? String(ordered.length);
  return {
    title: ordered.length === 1 ? 'Ein Land, eine Farbe.' : `Ein Land, ${colours} Farben.`,
    body: `${clauses.length ? `${clauses.join(', ')}. ` : ''}${largest ? `${rest.length ? 'Überall sonst' : 'Überall'} ${word(largest[0])}.` : ''}`,
  };
}
