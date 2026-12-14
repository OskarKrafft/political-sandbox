/**
 * The daily challenge ("Mehrheit des Tages", December 13, 2026): one idea a
 * day in the same seeded world for everyone, played with the majority
 * builder. Pure: the day's number comes in, the challenge comes out. The
 * date itself is read by the UI (the engine never reads a clock).
 *
 * Fair by construction (vision pillar 9): the world is `quickGovernment(seed)`
 * and a daily run asks no model — the rules decide every month — so two
 * players with the same package get the same result.
 */
import { DAILY_IDEAS, type DailyIdea } from '../game-data/daily-challenges';
import type { Gate } from './majority';

/** Challenge no. 1 was played on December 13, 2026. */
const FIRST_DAY = { year: 2026, month: 12, day: 13 };

export interface DailyChallenge {
  number: number;
  seed: number;
  idea: DailyIdea;
}

/** Days since the first challenge, plus one, for a calendar date (the player's local date). */
export function dailyNumber(year: number, month: number, day: number): number {
  const days = Math.round((Date.UTC(year, month - 1, day) - Date.UTC(FIRST_DAY.year, FIRST_DAY.month - 1, FIRST_DAY.day)) / 86_400_000);
  return Math.max(1, days + 1);
}

/** The challenge of a day: the pool in its order (every idea once per cycle), and a seed of its own. */
export function dailyChallenge(number: number): DailyChallenge {
  const size = DAILY_IDEAS.length;
  const index = (((number - 1) % size) + size) % size;
  return { number, seed: 7_000 + number * 7919, idea: DAILY_IDEAS[index] };
}

export interface DailyResult {
  number: number;
  ideaId: string;
  enacted: boolean;
  score: number;
  /** One mark per gate: passed, failed, never reached. */
  gates: ('passed' | 'failed' | 'open')[];
  share: number;
  offers: number;
  months: number;
  /** A package the board gave less than certain odds: its chance, and whether the partners' form on the day carried it. */
  gamble?: { chance: number; won: boolean };
}

const MARK = { passed: '🟩', failed: '🟥', open: '⬜' } as const;

/** A chance in whole percent, never 0 or 100 for an open chance. */
export const percent = (chance: number): number => (chance <= 0 ? 0 : chance >= 1 ? 100 : Math.min(99, Math.max(1, Math.round(chance * 100))));

/** The result as a short text to send, Wordle-style: no spoilers, only the shape of the fight. */
export function shareText(challenge: DailyChallenge, result: DailyResult, streak: number): string {
  const lines = [
    `Mehrheiten · Mehrheit des Tages #${challenge.number}`,
    `${challenge.idea.icon} ${challenge.idea.title}`,
    `${result.gates.map(gate => MARK[gate]).join('')} ${result.enacted ? `Gesetz nach ${result.months} ${result.months === 1 ? 'Monat' : 'Monaten'}` : 'Gescheitert'}`,
    `${Math.round(result.share * 100)} % der Idee · ${result.offers} ${result.offers === 1 ? 'Zugeständnis' : 'Zugeständnisse'} · ${result.score} Punkte`,
  ];
  if (result.gamble) lines.push(`🎲 Zitterpartie ${result.gamble.won ? 'gewonnen' : 'verloren'} (${percent(result.gamble.chance)} %)`);
  if (streak > 1) lines.push(`🔥 ${streak} Tage in Folge`);
  return lines.join('\n');
}

/** A board's gates as share marks before the play (for a preview). */
export const gateMarks = (gates: Gate[]): DailyResult['gates'] =>
  gates.map(gate => (!gate.reached ? 'open' : gate.verdict === 'fail' ? 'failed' : 'passed'));

/** Days in a row up to `today` with a played challenge. */
export function streakOf(played: number[], today: number): number {
  const days = new Set(played);
  let streak = 0;
  // Today not played yet does not break yesterday's streak.
  for (let day = days.has(today) ? today : today - 1; days.has(day); day--) streak++;
  return streak;
}
