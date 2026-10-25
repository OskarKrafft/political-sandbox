/**
 * Projections for the cockpit (design: the game screen rebuilt to scale to
 * the full game): the few numbers that matter every month, each with its
 * change and — only where the world has a history — its trend; and what
 * waits on the player's desk. Read-only.
 */

import type { GameState } from '../types/game-state';
import { pendingMotions } from './motions';
import { freeSlots } from './world/people-core';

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
}

const TREND_FROM = 3;

/** The month's key numbers: the player's poll, the government's approval, the members, the coalition, the partner. */
export function cockpitKpis(state: GameState): Kpi[] {
  const world = state.world;
  const player = world?.meta.player ?? 'SPD';
  // The player's partner while the coalition holds (none in opposition or after it broke).
  const partner = world?.meta.partner && !world.meta.coalitionEndedBy && world.meta.governingParties.includes(world.meta.player) ? world.meta.partner : null;
  const partnerName = partner ? world?.actors[partner]?.displayName ?? partner : null;
  const entry = (id: string, label: string, fallback: number | null, unit: string, digits: number, hint: string): Kpi | null => {
    const value = world?.variables[id] ?? fallback;
    if (value === null || value === undefined) return null;
    const history = world?.history[id] ?? [];
    return {
      id, label, value, unit, digits, hint,
      delta: history.length >= 2 ? history.at(-1)! - history.at(-2)! : null,
      trend: history.length >= TREND_FROM ? [...history] : null,
    };
  };
  return [
    entry(`poll.${player}`, `${world?.actors[player]?.displayName ?? player} in Umfragen`, state.polls[player as keyof typeof state.polls] ?? null, ' %', 1, 'Zweitstimmen in den Umfragen des Spiels.'),
    entry('gov.approval', 'Zustimmung zur Regierung', state.publicApproval, '', 0, 'Wie zufrieden die Bevölkerung mit der Regierung ist (0–100).'),
    entry(`members.${player}`, 'Mitglieder', state.memberApproval, '', 0, 'Wie zufrieden die eigenen Mitglieder mit der Führung sind (0–100); fällt sie zu tief, verlangt die Basis eine neue Führung.'),
    // The player's own coalition only (in opposition the government's stability is not the player's number).
    partner || !world ? entry('coalition.stability', 'Koalition', state.coalition?.stability ?? null, '', 0, 'Wie stabil die Koalition ist (0–100); bei null zerbricht sie.') : null,
    partner ? entry(`satisfaction.${partner}`, `${partnerName} zufrieden`, null, '', 0, `Wie zufrieden der Koalitionspartner mit der Zusammenarbeit ist (0–100).`) : null,
  ].filter((kpi): kpi is Kpi => kpi !== null);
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
