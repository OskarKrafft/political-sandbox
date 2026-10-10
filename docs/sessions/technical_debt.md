# Gap Register and Technical Debt

**Status:** October 10, 2026 (Milestone 2 in progress, branch `feature/m1-causal-core`). Resolved items are removed; their history is in the changelog and in git.

## 1. Vision gaps

Where the code falls short of the [product vision](../ai_context/product_vision.md). Each gap names the forbidden shortcut it violates (vision 11.2) and the milestone that should close it ([roadmap.md](../ai_context/roadmap.md)). Agents add a line whenever they knowingly build a stepping stone.

| ID | Gap | Where | Shortcut | Closes in |
|---|---|---|---|---|
| G8 | No economy, public finances, markets or distribution; fiscal stress is a single problem stock fed by programme costs | `mechanics.ts` (problems) | — (pillar 4) | M2 |
| G9 | Procedures exist (coalition committee, cabinet, Bundestag, Bundesrat, party conference, two-thirds amendments), but: procedures cannot themselves be amended; no Constitutional Court review, committee hearings, mediation committee or EU procedures; stage durations are authored; opposition parties vote by policy gain only (no bargaining for their votes), Länder only by their parties (no Land interests such as revenue); the player cannot lobby a pending stage except through ordinary interactions | `legislation.ts`, `scenario-2025/parliament.ts` | 6 (partly closed) | M2–M5 |
| G11 | No free-text policy input beyond the press release and goals, no Game Master; the negotiation mandate's guidelines, strategy and team are not interpreted | — | 5 | M3 |
| G12 | Ministries do not grant powers; coalition commitments are not institutions (the agreement records who leads a field and how strongly, not what was agreed, so the coalition committee treats any bill in the author's field as covered by the contract); the partner never walks away from talks; no opposition path | coalition module, `lib/game-engine/negotiation/`, `legislation.ts` (`coalitionStance`) | — | M2–M3 |
| G13 | One legislative period, SPD only, CDU/CSU as the only partner; goals end with the term (no own deadlines) | `Campaign.ts`, `goals.ts`, `scenario-2025/negotiation.ts` | — | M5 |
| G14 | Scenario data are authored estimates (platforms, segments, affinities, competence, problem trends, institution effects), tuned with bot simulations, not calibrated against surveys or time series. The negotiation is calibrated to the 2025 outcome (portfolios, member vote) by construction, which is not a validation | `lib/game-data/scenario-2025/` | — (pillar 4) | M2 |
| G18 | Goals measure only what the world models today: no economy, poverty, emissions or debt figures yet, so goals on those are translated into the nearest problem stock or refused | `lib/game-engine/goals.ts` | — (pillar 4) | M2 |
| G15 | The partner's governing behaviour is rule-based (maximise own policy gain every six months); in office it does not deliberate or negotiate (it does in the coalition talks) | `Campaign.ts` (`choosePartnerInitiative`) | — (pillar 6) | M3 |
| G16 | Voices do not receive what the engine computed: media texts can diverge from the computed tone; the partner's negotiation statements are assembled from computed reasons, the model voice contract is not wired | `app/api/simulate/route.ts`, `negotiation/describe.ts` | — | M3 |
| G17 | Other parties do not act; only the coalition partner has an agenda | — | — (pillar 6) | M3–M5 |

Closed in Milestone 1: authored metric deltas in cards, reforms, dilemmas and the monthly pressure (former G1); model-chosen deltas in the press release (former G2); scripted situations with fixed effects (former G3, calendar situations remain but their effects are computed); directly written metrics without trace (former G5); missing seed, log and replay (former G6); the pre-world negotiation with `aggressionModifier`, `patience`, a fixed trust score and a hard-coded outcome (former G7, now a bargaining model on the scenario's actors); the fixed win condition (part of G13, now player-defined goals with a balance at the end); closed unions for parties, ministries, clusters and wings (former G4, now open vocabulary); explanations without assumptions (former G10, now named per driver plus a replay under every alternative assumption).

## 2. Engineering debt

- **Forecast cost.** Each adviser forecast steps the world six months per alternative (about 4–6 ms per month), so that a bill's first stages fall inside the horizon; a full hand costs roughly 200 ms per state change. Procedure previews are cheap (one decision per stage, no stepping). Move forecasts to a worker or cache them by world version if the model grows.
- **Negotiation cost.** A context takes about 100–150 ms (four Nash searches, three of them with portfolio swaps), each partner response 10–40 ms, a full delegated negotiation about 250 ms, all synchronous on the main thread. Fine for 16 portfolios and 5 clusters; a larger package space needs a smarter search or a worker. The search is local: the negotiating line's effect is reliable at its three positions, not as a continuous slider.
- **Goal translation.** One model call per goal, no retry or caching; a failed call falls back to suggestions. Model id and raw answer are stored with the goal, but the request (vocabulary) is not hashed or logged yet.
- **Coverage gap.** The world engine, the negotiation engine and campaign logic are covered by unit, simulation and replay tests; global coverage is still dominated by the branched coalition UI.
- **Persistence.** `localStorage` with schema migrations up to version 5 (about 150 KB per save, plus a few KB for the negotiation protocol and a few KB of proposals with their vote records). Saves from before the legislative process have no procedures: they keep enacting proposals at once and cannot be replayed under the current rules (the "Warum?" replay says so). Save slots, validation of corrupted saves and server-side storage are missing.
- **Unused UI components.** About 40 shadcn/ui components imported from the Loveable prototype are unused.
- **Browser coverage.** Only German desktop Chromium; real model responses, mobile layouts and accessibility are not covered, interactive negotiation only through component tests. In sandboxed environments without access to Google Fonts the browser tests report font loading errors.
