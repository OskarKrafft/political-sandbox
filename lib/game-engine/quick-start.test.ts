import { describe, expect, it, vi } from 'vitest';
import type { CoalitionState, GameState } from '../types/game-state';
import { createInitialState } from './GameState';
import { roundDate } from './Campaign';
import { formGovernment } from './government';
import { negotiationContext, runDelegation, toAgreement } from './negotiation';
import { DEFAULT_MANDATE } from '../game-data/scenario-2025/negotiation';
import { prepareQuickGovernment, quickGovernment, quickGovernmentDeal } from './quick-start';

/** The world as the build made it before December 23, 2026: the talks ran again for every world. */
function withoutCache(seed: number): GameState {
  const initial: GameState = { ...createInitialState(), gameStarted: true };
  const ctx = negotiationContext(DEFAULT_MANDATE);
  const agreement = toAgreement(ctx, runDelegation(ctx), { wings: initial.factionApproval }, roundDate(1));
  const coalition: CoalitionState = {
    isActive: true, partners: ['CDU', 'SPD'], leadingParty: 'CDU', playerRole: 'vice-chancellor',
    ministryAllocation: agreement.ministryAllocation, stability: agreement.stabilityAtSigning,
  };
  return formGovernment(initial, coalition, agreement, [], seed);
}

describe('the quick government: the default deal is worked out once (December 23, 2026)', () => {
  it('builds the same worlds as when the talks ran for every one', () => {
    prepareQuickGovernment();
    for (const seed of [42, 7]) expect(JSON.stringify(quickGovernment(seed))).toBe(JSON.stringify(withoutCache(seed)));
  });

  it('gives every world its own copy of the deal', () => {
    const one = quickGovernment(1);
    const two = quickGovernment(2);
    expect(one.agreement).not.toBe(two.agreement);
    expect(one.agreement?.protocol).not.toBe(two.agreement?.protocol);
    const before = JSON.stringify(two.agreement);
    // A test or a careless caller that changes its world in place leaves the next world as it was.
    one.agreement!.ministryAllocation.Finanzen = 'AFD';
    one.agreement!.protocol!.length = 0;
    expect(JSON.stringify(quickGovernment(2).agreement)).toBe(before);
  });

  it('builds its worlds on the deal the engine worker sends, and they are the same worlds', async () => {
    // A screen's thread that has not worked the deal out takes the worker's (December 23, 2026).
    vi.resetModules();
    const marked = await import('./quick-start');
    const sent = structuredClone(quickGovernmentDeal());
    expect(sent.protocol?.length).toBeGreaterThan(0);
    marked.adoptQuickGovernmentDeal({ ...sent, protocol: [] });
    expect(marked.quickGovernment(42).agreement?.protocol).toEqual([]);
    vi.resetModules();
    const fresh = await import('./quick-start');
    fresh.adoptQuickGovernmentDeal(sent);
    for (const seed of [42, 7]) expect(JSON.stringify(fresh.quickGovernment(seed))).toBe(JSON.stringify(withoutCache(seed)));
    // The worker's deal is copied: the message it came in may be changed afterwards.
    sent.ministryAllocation.Finanzen = 'AFD';
    expect(JSON.stringify(fresh.quickGovernment(42))).toBe(JSON.stringify(withoutCache(42)));
  });

  it('keeps the deal it worked out itself', async () => {
    vi.resetModules();
    const own = await import('./quick-start');
    own.prepareQuickGovernment();
    own.adoptQuickGovernmentDeal({ ...quickGovernmentDeal(), protocol: [] });
    expect(JSON.stringify(own.quickGovernment(42))).toBe(JSON.stringify(withoutCache(42)));
  });
});
