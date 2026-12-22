import type { CoalitionAgreement, CoalitionState, GameState } from '../types/game-state';
import { createInitialState } from './GameState';
import { roundDate } from './Campaign';
import { GameLoop, syncProjections } from './GameLoop';
import { motionView, pendingMotions } from './motions';
import { dilemmaFor } from '../game-data/campaign-events';
import { startWorld } from './world/start';
import { quickGovernment } from './quick-start';
import { DEFAULT_MANDATE } from '../game-data/scenario-2025/negotiation';
import type { NegotiationPrepData } from '../types/negotiation';
import type { Proposal, World, WorldChange } from '../types/world';
import { enactChanges, stepWorld } from './world/engine';

/** A CDU-led coalition with a typical SPD ministry share, as the quick negotiation produces it. */
export function testCoalition(stability = 70): { coalition: CoalitionState; agreement: CoalitionAgreement } {
  const ministryAllocation: CoalitionState['ministryAllocation'] = {
    Kanzleramt: 'CDU', Finanzen: 'SPD', 'Arbeit & Soziales': 'SPD', Verteidigung: 'SPD', Justiz: 'SPD', Umwelt: 'SPD',
    Bildung: 'SPD', Wohnen: 'SPD', Wirtschaft: 'CDU', Inneres: 'CDU', Gesundheit: 'CDU', Verkehr: 'CDU',
  };
  const coalition: CoalitionState = { isActive: true, partners: ['CDU', 'SPD'], leadingParty: 'CDU', playerRole: 'vice-chancellor', ministryAllocation, stability };
  const agreement: CoalitionAgreement = {
    id: 'test-agreement', parties: ['CDU', 'SPD'], signedAt: roundDate(1), negotiationRounds: 1, stabilityAtSigning: stability, ministryAllocation,
    policyPriorities: {
      wirtschaft_arbeit_finanzen: { level: 'high', owningParty: 'SPD' },
      klima_umwelt_infrastruktur: { level: 'medium', owningParty: 'SPD' },
      staat_gesellschaft_recht: { level: 'high', owningParty: 'CDU' },
      bildung_zukunft_innovation: { level: 'medium', owningParty: 'SPD' },
      aussen_europa_verteidigung: { level: 'high', owningParty: 'CDU' },
    },
  };
  return { coalition, agreement };
}

/** A governing game state at a given round with a calibrated world. */
export function governmentState(round = 2, seed = 7, stability = 70): GameState {
  const { coalition, agreement } = testCoalition(stability);
  const base: GameState = { ...createInitialState(), gameStarted: true, round: roundDate(round), coalition, agreement };
  return syncProjections({ ...base, world: startWorld(base, coalition, agreement, seed) });
}

/** A government formed through the quick negotiation (the delegation acting on a mandate). */
export function negotiatedState(seed = 7, mandate: NegotiationPrepData = DEFAULT_MANDATE): GameState {
  return quickGovernment(seed, mandate);
}

const HOUSING: WorldChange[] = [
  { kind: 'set_parameter', institution: 'budget_law', parameter: 'enactedForYear', value: 2026 },
  { kind: 'set_parameter', institution: 'public_housing', parameter: 'bnPerYear', value: 10 },
];

/** G58 tests: the housing programme (10 bn €, funded) as an enacted bill of `author` (none: no bill), `count` months on. */
export function housingTerm(author: string | null, count = 24): World {
  const start = governmentState(2, 4).world!;
  const next = enactChanges(start, HOUSING, { id: 'housing', title: 'Wohnungsbauprogramm' }).world;
  const sourceLogId = next.institutions.public_housing.history.at(-1)!.sourceLogId;
  const bill = { id: 'bill:housing', title: 'Wohnungsbauprogramm', author: author ?? 'nobody', changes: HOUSING, status: 'enacted', record: [], createdRound: next.meta.round, sourceLogId } as unknown as Proposal;
  let world = author ? { ...next, proposals: [...(next.proposals ?? []), bill] } : next;
  for (let i = 0; i < count; i++) world = stepWorld(world);
  return world;
}

/** Months on from a coalition start, the first course taken whenever a dilemma waits, until an opposition motion with a real choice is on the table. */
export function stateWithMotion(): GameState {
  const loop = new GameLoop();
  let state = governmentState(2);
  for (let month = 0; month < 8; month++) {
    const pending = state.campaign.pendingDilemma;
    if (pending) state = loop.resolveDilemma(state, pending.instanceId, dilemmaFor(pending, state.world!)!.choices[0].id);
    if (pendingMotions(state.world!).some(proposal => !motionView(state.world!, proposal).firewall)) return state;
    state = loop.advanceRound(state);
  }
  throw new Error('no motion with a choice within eight months');
}
