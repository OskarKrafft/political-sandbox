/**
 * Delegation on the screen (UI layer: time and the Game Master live here,
 * never in the engine). The same steps as `delegate` in the engine, month by
 * month through the game's store, so that the Game Master answers for each
 * month as it would if the player ended it by hand: the advisers' moves are
 * adopted, the month waits for the answers still on their way, then it ends.
 * Between months the screen shows how far the advisers have come, and the
 * player can stop them; the month under way is finished first.
 */

import type { GameState } from './types/game-state';
import {
  adviserMoves, digest, handBack, limitReached, monthPlayed, stopBefore,
  type DelegatedMonth, type DelegationDigest, type DelegationPolicy, type DelegationStop,
} from './game-engine/delegation';

export interface DelegationIo {
  /** The game now (the Game Master's answers land in it while a month waits). */
  state: () => GameState;
  /** Takes the advisers' moves into the game: each of them a logged move of the player. */
  adopt: (state: GameState) => void;
  /** Ends the month. */
  advance: () => void;
  /** Waits for the Game Master's answers for the month, if a model is reachable. */
  settle: () => Promise<void>;
  /** The player asked the advisers to stop. */
  stopped: () => boolean;
  /** After each month: the months played so far. */
  onMonth?: (months: DelegatedMonth[]) => void;
  /**
   * Computes the advisers' moves elsewhere (the screen: in a Web Worker, see
   * `advisers-client`); the same answer as `adviserMoves`. Absent: on this thread.
   */
  moves?: (state: GameState, policy: DelegationPolicy) => Promise<ReturnType<typeof adviserMoves>>;
}

export const STOPPED_BY_PLAYER: DelegationStop = { reason: 'player', text: 'Sie haben die Berater angehalten.' };

/** Lets the screen draw before the next month is computed. */
const breathe = () => new Promise<void>(resolve => setTimeout(resolve, 0));

export async function runDelegation(io: DelegationIo, limit: number, policy: DelegationPolicy): Promise<DelegationDigest> {
  const start = io.state();
  const months: DelegatedMonth[] = [];
  let stop: DelegationStop | null = null;
  for (let month = 0; month < limit && !stop; month++) {
    stop = stopBefore(io.state()) ?? (io.stopped() ? STOPPED_BY_PLAYER : null);
    if (stop) break;
    await breathe();
    const asked = io.state();
    let { state: moved, moves } = io.moves ? await io.moves(asked, policy) : adviserMoves(asked, policy);
    // Something landed in the game while the advisers computed elsewhere: decide on the game as it is now.
    if (io.state() !== asked) ({ state: moved, moves } = adviserMoves(io.state(), policy));
    if (moved !== io.state()) io.adopt(moved);
    await io.settle();
    const before = io.state();
    io.advance();
    const after = io.state();
    if (after === before || !after.world || after.world.meta.round === before.world?.meta.round) {
      stop = { reason: 'end', text: 'Die Kampagne ist zu Ende.' };
      break;
    }
    months.push(monthPlayed(before, after, moves));
    io.onMonth?.([...months]);
    stop = handBack(before, after, start) ?? (io.stopped() && month + 1 < limit ? STOPPED_BY_PLAYER : null);
  }
  return digest(start, io.state(), months, stop ?? limitReached(months.length));
}
