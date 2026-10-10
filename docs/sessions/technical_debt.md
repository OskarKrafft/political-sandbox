# Gap Register and Technical Debt

**Status:** October 10, 2026. Resolved items are removed; their history is in the changelog and in git.

## 1. Vision gaps

Where the code falls short of the [product vision](../ai_context/product_vision.md). Each gap names the forbidden shortcut it violates (vision 11.2) and the milestone that should close it ([roadmap.md](../ai_context/roadmap.md)). Agents add a line whenever they knowingly build a stepping stone.

| ID | Gap | Where | Shortcut | Closes in |
|---|---|---|---|---|
| G1 | Cards, reforms, dilemmas and the monthly "pressure" apply authored metric deltas | `lib/game-data/*`, `GameLoop.advanceRound` | 1 | M1 |
| G2 | The media analyst returns approval, faction and poll deltas; the negotiator returns `trustChange` and mood numbers | `app/api/simulate/route.ts`, `lib/types/ai-contracts.ts`, negotiation modules | 2 | M1 |
| G3 | Dilemmas are scripted at fixed milestones with fixed effects | `lib/game-engine/Campaign.ts`, `campaign-events.ts` | 3 | M1 |
| G4 | Parties, ministries, factions and policy fields are closed TypeScript unions | `lib/types/enums.ts` | 4 | M1–M3 |
| G5 | Metrics are stored and written directly instead of derived; no trace or "why?" | `lib/types/game-state.ts` | 7 | M1 |
| G6 | No seeded RNG, event log or replay of model outputs | engine, store | — (pillar 9) | M1 |
| G7 | `aggressionModifier` and `patience` drive party behaviour without a mechanic | `PartyDynamicState` | — | M1 |
| G8 | No world model: no economy, public finances, markets or distribution; `BudgetState` is a placeholder | — | — (pillar 4) | M2 |
| G9 | No institutions or procedures: a reform "passes" when its card is played | — | 6, 8 | M2 |
| G10 | No contested assumptions or assumptions panel | — | 9 | M2 |
| G11 | No free-text policy input and no Game Master | — | 5 | M3 |
| G12 | Ministries do not grant powers; coalition commitments are not institutions; no opposition path | coalition module | — | M2–M3 |
| G13 | One legislative period, fixed win condition, SPD only | `Campaign.ts` | — | M5 |

## 2. Engineering debt

- **Coverage gap.** Global Vitest coverage: 56.4 % statements, 41.05 % branches, 45.11 % functions, 58.71 % lines; `lib/game-engine`: 93.93 % statements, 96.55 % lines. The largest gap is the branched coalition UI. Next: interaction tests for the experimental negotiation and for migration cases; raise the global floor step by step.
- **Persistence.** `localStorage` with a simple schema migration. Save slots, validation of corrupted saves and complex migrations are missing. The move to an event log (G6) will replace much of this.
- **Interactive negotiation.** Guidelines and counter-offers do not yet fully change the partner's behaviour; marked experimental. The quick simulation ignores some mandate inputs.
- **Project name.** UI, metadata and tests still say "Progressive Politics Sandbox" (`messages/en.json`, `app/[locale]/layout.tsx`, `components/pages/GameDashboard.tsx`, `components/pages/Documentation.tsx`).
- **Unused UI components.** About 40 shadcn/ui components imported from the Loveable prototype are unused.
- **Browser coverage.** Only German desktop Chromium; interactive negotiation, real model responses, mobile layouts and accessibility are not covered.
