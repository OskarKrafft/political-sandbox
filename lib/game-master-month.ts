/**
 * The Game Master keeps pace with the player's move (pillar 10; UI layer:
 * network and time live here, never in the engine).
 *
 * Measured on October 22, 2026, a month end waited 23 s for the Game Master
 * in the median: the month report sat behind it. Neither of its two calls
 * needs the player's whole move. The red lines of a bill decided next month
 * can be judged as soon as the bill is due, and which persons and parties act
 * depends on the situation more than on the move. So both are asked when the
 * month opens, and asked again only for what the player's moves change: a
 * bill introduced or amended, an office changed, a line on a motion. The
 * month end then waits only for answers still on their way.
 *
 * Nothing about the rules changes: every answer is a logged input, as
 * before, held by the engine to what it offers when the month is computed,
 * and a replay reads it from the log. What changes is when the model is
 * asked, and that it sees the world as it was then: an option it was offered
 * and passed over stays passed over this month, and it decides on what the
 * player does afterwards in a follow-up that names what is already decided.
 */

import type { World } from './types/world';
import { askedThisMonth, dueJudgements, type AskedThisMonth } from './game-engine/game-master';
import { judgementKey, type JudgedLine } from './game-engine/world/gm-records';
import { model } from './game-engine/world/settings';
import { decidePersons, gameMasterAvailable, judgeDueBills, type RecordPersons } from './game-master-client';
import type { GmProvenance } from './types/world';

export interface MonthRecorders {
  recordJudgements: (proposalId: string, lines: JudgedLine[], ruleFirmness: Record<string, number>, provenance: GmProvenance) => void;
  recordPersons: RecordPersons;
}

/** A month of one game: answers for another month or another game are dropped. */
const monthKey = (world: World): string => `${world.meta.start?.seed ?? ''}:${world.meta.startRound}:${world.meta.round}`;

export class GameMasterMonth {
  private key = '';
  private asked: AskedThisMonth | null = null;
  /** The red lines asked about this month, with the rule firmness and the bill's amendments when asked. */
  private judged = new Map<string, { firmness: number; amendments: number }>();
  private deciding = false;
  private pending = new Set<Promise<unknown>>();

  constructor(
    /** The game's world now (it moves while answers are on their way). */
    private readonly world: () => World | null | undefined,
    private readonly recorders: MonthRecorders,
    private readonly onBusy?: (busy: boolean) => void,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  /** Whether an answer is on its way. */
  get busy(): boolean {
    return this.pending.size > 0;
  }

  /**
   * Asks for whatever the month still needs and has not been asked: due
   * judgements of red lines, and the persons' and parties' choices (one call
   * at a time; a follow-up when the move opened new options). Does not wait.
   */
  sync(): void {
    const world = this.world();
    if (!world || !gameMasterAvailable()) return;
    const key = monthKey(world);
    if (key !== this.key) {
      this.key = key;
      this.asked = askedThisMonth(world);
      this.judged.clear();
    }
    this.judge(world, key);
    if (!this.deciding) this.decide(world, key);
  }

  /** Before the month ends: waits for the answers on their way, asks for what the latest moves changed, and waits for that. */
  async settle(): Promise<void> {
    await this.drain();
    this.sync();
    await this.drain();
  }

  private async drain(): Promise<void> {
    while (this.pending.size) await Promise.allSettled([...this.pending]);
  }

  private track(promise: Promise<unknown>): void {
    const tracked = promise.catch(() => null).finally(() => {
      this.pending.delete(tracked);
      if (!this.pending.size) this.onBusy?.(false);
    });
    this.pending.add(tracked);
    if (this.pending.size === 1) this.onBusy?.(true);
  }

  private current(key: string): boolean {
    const world = this.world();
    return !!world && monthKey(world) === key;
  }

  /**
   * Due judgements not asked yet this month, or asked before the bill was
   * amended or the rule firmness moved by more than the model's renewal share
   * (`gm.rejudgeShift`): an abstention is not asked again for nothing.
   */
  private judge(world: World, key: string): void {
    const shift = model(world).gm.rejudgeShift;
    const due = dueJudgements(world)
      .map(entry => {
        const amendments = entry.proposal.amendments?.length ?? 0;
        const crossings = entry.crossings.filter(crossing => {
          const asked = this.judged.get(`${entry.proposal.id}\u0000${judgementKey(crossing.actor, crossing.line)}`);
          return !asked || asked.amendments !== amendments || Math.abs(crossing.ruleFirmness - asked.firmness) > shift * Math.max(1e-9, asked.firmness);
        });
        return { ...entry, crossings, amendments };
      })
      .filter(entry => entry.crossings.length);
    if (!due.length) return;
    for (const entry of due) {
      for (const crossing of entry.crossings) {
        this.judged.set(`${entry.proposal.id}\u0000${judgementKey(crossing.actor, crossing.line)}`, { firmness: crossing.ruleFirmness, amendments: entry.amendments });
      }
    }
    this.track(judgeDueBills(world, (...args) => { if (this.current(key)) this.recorders.recordJudgements(...args); }, due, this.fetcher));
  }

  private decide(world: World, key: string): void {
    const asked = this.asked;
    if (!asked) return;
    this.deciding = true;
    const call = decidePersons(world, (...args) => { if (this.current(key)) this.recorders.recordPersons(...args); }, this.fetcher, asked)
      .finally(() => { this.deciding = false; });
    this.track(call);
  }
}
