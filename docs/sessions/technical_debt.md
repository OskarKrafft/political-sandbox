# Gap Register and Technical Debt

**Status:** October 10, 2026 (Milestone 1, branch `feature/m1-causal-core`). Resolved items are removed; their history is in the changelog and in git.

## 1. Vision gaps

Where the code falls short of the [product vision](../ai_context/product_vision.md). Each gap names the forbidden shortcut it violates (vision 11.2) and the milestone that should close it ([roadmap.md](../ai_context/roadmap.md)). Agents add a line whenever they knowingly build a stepping stone.

| ID | Gap | Where | Shortcut | Closes in |
|---|---|---|---|---|
| G4 | Parties, ministries, factions and policy fields are closed TypeScript unions | `lib/types/enums.ts` | 4 | M1–M3 |
| G7 | The coalition negotiation (before a world exists) still uses `aggressionModifier`, `patience` and template logic | `lib/game-engine/modules/` | — | M1 (rest) |
| G8 | No economy, public finances, markets or distribution; fiscal stress is a single problem stock fed by programme costs | `mechanics.ts` (problems) | — (pillar 4) | M2 |
| G9 | No institutions-changing procedures: a proposal is enacted when the card is played; the partner can only react afterwards or through its own initiatives | `engine.ts` (applyActs) | 6 | M2 |
| G10 | Explanations do not yet name the assumption behind a driver (L8) | `explain.ts` | 9 | M1–M2 |
| G11 | No free-text policy input beyond the press release, no Game Master | — | 5 | M3 |
| G12 | Ministries do not grant powers; coalition commitments are not institutions; no opposition path | coalition module | — | M2–M3 |
| G13 | One legislative period, fixed win condition, SPD only | `Campaign.ts` | — | M5 |
| G14 | Scenario data are authored estimates (platforms, segments, affinities, competence, problem trends, institution effects), tuned with bot simulations, not calibrated against surveys or time series | `lib/game-data/scenario-2025/` | — (pillar 4) | M2 |
| G15 | The partner's behaviour is rule-based (maximise own policy gain every six months); it does not deliberate or negotiate | `Campaign.ts` (`choosePartnerInitiative`) | — (pillar 6) | M3 |
| G16 | Media voices (LLM texts) do not receive the tone the engine computes; text and computed tone can diverge | `app/api/simulate/route.ts` | — | M3 |
| G17 | Other parties do not act; only the coalition partner has an agenda | — | — (pillar 6) | M3–M5 |

Closed in Milestone 1: authored metric deltas in cards, reforms, dilemmas and the monthly pressure (former G1); model-chosen deltas in the press release (former G2, the negotiation contracts no longer carry numbers either); scripted situations with fixed effects (former G3, calendar situations remain but their effects are computed); directly written metrics without trace (former G5); missing seed, log and replay (former G6).

## 2. Engineering debt

- **Forecast cost.** Each adviser forecast steps the world three months per alternative (about 4–6 ms per month); a full hand costs roughly 100 ms per state change. Fine for now; move to a worker or cache by world version if the model grows.
- **Coverage gap.** The world engine and campaign logic are covered by unit, simulation and replay tests; global coverage is still dominated by the branched coalition UI.
- **Persistence.** `localStorage` with schema migrations up to version 3 (about 150 KB per save). Save slots, validation of corrupted saves and server-side storage are missing.
- **Interactive negotiation.** Guidelines and counter-offers do not yet fully change the partner's behaviour; marked experimental. The quick simulation ignores some mandate inputs.
- **Unused UI components.** About 40 shadcn/ui components imported from the Loveable prototype are unused.
- **Browser coverage.** Only German desktop Chromium; interactive negotiation, real model responses, mobile layouts and accessibility are not covered. In sandboxed environments without access to Google Fonts the browser tests report font loading errors.
