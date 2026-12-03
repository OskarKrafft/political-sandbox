/**
 * General elections in the world (vision Section 8: "Elections are
 * milestones, not the end"). When the election round comes, the second-vote
 * shares are the polls of that day, normalised; the seats follow the
 * electoral law then in force (`electoral_law`, a rule politics can change —
 * vision 11.2, shortcut 8); the next regular election is four years on. After
 * a coalition breaks the election is called early (Art. 68 GG). Until a new
 * government is formed the world waits (`formationPending`).
 */

import type { ElectionRecord, World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import { partyIds } from './model';

/** Months from one regular election to the next. */
export const TERM_MONTHS = 48;
/** Months from a coalition's end to the early election (vote of confidence, dissolution within 21 days, election within 60). */
export const EARLY_ELECTION_MONTHS = 3;
/** The electoral law before it is a rule of the world (older saves) and the 2025 opening's official result. */
export const ELECTORAL_THRESHOLD = 5;
export const THRESHOLD_EXEMPT = ['SSW'];

export interface ElectoralLaw {
  threshold: number;
  seats: number;
  exempt: string[];
}

/** The electoral law in force: the Bundeswahlgesetz's implemented values, or the 2023 law in older saves. */
export function electoralLaw(world: Pick<World, 'institutions'>): ElectoralLaw {
  const law = world.institutions?.electoral_law;
  const value = (parameter: string, fallback: number) => law?.effective[parameter] ?? law?.parameters[parameter] ?? fallback;
  return {
    threshold: value('threshold', ELECTORAL_THRESHOLD),
    seats: Math.round(value('seats', 630)),
    exempt: value('minorityExemption', 1) >= 0.5 ? THRESHOLD_EXEMPT : [],
  };
}

/** Seats by Sainte-Laguë (highest averages with divisors 0.5, 1.5, 2.5 …) among the parties over the threshold. */
/*
 * Pure in its arguments, and asked again and again for the same polls (every
 * party weighs a change of the electoral law against today's seats, in every
 * forecast branch): remembered for the last few hundred distinct calls.
 */
const seatMemo = new Map<string, Record<string, number>>();
const SEAT_MEMO_SIZE = 512;

export function allocateSeats(shares: Record<string, number>, seats = 630, threshold = ELECTORAL_THRESHOLD, exempt: string[] = THRESHOLD_EXEMPT): Record<string, number> {
  const key = JSON.stringify([shares, seats, threshold, exempt]);
  const known = seatMemo.get(key);
  if (known) return { ...known };
  const result = sainteLague(shares, seats, threshold, exempt);
  if (seatMemo.size >= SEAT_MEMO_SIZE) seatMemo.delete(seatMemo.keys().next().value!);
  seatMemo.set(key, result);
  return { ...result };
}

function sainteLague(shares: Record<string, number>, seats: number, threshold: number, exempt: string[]): Record<string, number> {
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

/** Shares in tenths of a percent that sum to exactly 100 (largest remainders), in the parties' order. */
export function normaliseShares(values: Record<string, number>): Record<string, number> {
  const parties = Object.keys(values);
  const total = parties.reduce((sum, party) => sum + Math.max(0, values[party]), 0);
  const units = parties.map(party => {
    const exact = total > 0 ? Math.max(0, values[party]) / total * 1000 : 1000 / parties.length;
    return { party, units: Math.floor(exact), remainder: exact % 1 };
  });
  const missing = 1000 - units.reduce((sum, entry) => sum + entry.units, 0);
  [...units].sort((a, b) => b.remainder - a.remainder || a.party.localeCompare(b.party)).slice(0, missing).forEach(entry => entry.units++);
  return Object.fromEntries(units.map(entry => [entry.party, entry.units / 10]));
}

/** The election as it would end today: the polls normalised, the seats by the law in force. */
export function electionToday(world: World, early = false): ElectionRecord {
  const shares = normaliseShares(Object.fromEntries(partyIds(world).map(party => [party, world.variables[`poll.${party}`] ?? 0])));
  const law = electoralLaw(world);
  const seats = allocateSeats(shares, law.seats, law.threshold, law.exempt);
  return { round: world.meta.round, shares, seats, totalSeats: law.seats, threshold: law.threshold, early };
}

/** The last election held during play, if any. */
export const lastElection = (world: Pick<World, 'meta'>): ElectionRecord | null => world.meta.elections?.at(-1) ?? null;

/** How a party fared: "SPD 19,3 % (+2,9), 128 Sitze" — for the log and the news. */
function resultLine(world: World, record: ElectionRecord, previous: Record<string, number>, party: string): string {
  const share = record.shares[party] ?? 0;
  const before = previous[party];
  const change = before === undefined ? '' : ` (${share - before >= 0 ? '+' : '−'}${Math.abs(share - before).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })})`;
  return `${world.actors[party]?.displayName ?? party} ${share.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} %${change}, ${record.seats[party] ?? 0} Sitze`;
}

/**
 * The election (phase 85: after the month's opinion, before the parties' and
 * the coalition's moods): on the election round the voters' shares become
 * seats; the next regular election is set four years on; the world waits for
 * a new government.
 */
export const electionMechanic: MechanicDefinition = {
  id: 'election', label: 'Bundestagswahl', phase: 85,
  reads: ['poll.*', 'seats.*'], writes: ['seats.*'], assumptions: [],
  capabilities: ['meta', 'log'],
  run(ctx) {
    const world = ctx.world;
    if (world.meta.electionRound === undefined || world.meta.round !== world.meta.electionRound) return;
    const early = !!world.meta.coalitionEndedBy;
    const record = electionToday(world, early);
    for (const party of Object.keys(record.seats)) {
      if (world.variables[`seats.${party}`] !== undefined) ctx.set(`seats.${party}`, record.seats[party]);
    }
    const previous = lastElection(world)?.shares ?? world.meta.start?.targets.polls ?? {};
    ctx.holdElection(record, world.meta.round + TERM_MONTHS);
    const order = Object.keys(record.shares).filter(party => record.shares[party] > 0).sort((a, b) => record.shares[b] - record.shares[a]);
    ctx.appendLog({
      id: `election:${world.meta.round}`, round: world.meta.round, kind: 'decision', actor: 'electorate',
      title: `${early ? 'Vorgezogene ' : ''}Bundestagswahl: ${resultLine(world, record, previous, world.meta.player)}`,
      description: `${order.map(party => resultLine(world, record, previous, party)).join(' · ')}. Bis eine neue Regierung steht, ist die bisherige geschäftsführend im Amt.`,
      tone: 'neutral',
    });
  },
};
