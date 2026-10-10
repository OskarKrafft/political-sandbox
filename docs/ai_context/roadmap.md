# Roadmap — Political Sandbox

**Status:** October 10, 2026. **Current maturity: Level 0** (see [product_vision.md](product_vision.md), Section 11.3).

Milestones are steps up the maturity ladder. Each one names the litmus scenarios (vision Section 11.1) it moves forward and ends with the definition of done (Section 11.4) plus an updated gap register in [technical_debt.md](../sessions/technical_debt.md).

## Where we are

A playable **private alpha at Level 0**: election result → coalition formation (quick simulation; interactive negotiation experimental) → cabinet → 56 monthly rounds with cards, 13 dilemmas, 5 mandate-gated reforms, delayed consequences, election or early defeat, versioned local saves, Chromium browser tests. Rules are summarised in [architecture.md](architecture.md), Part A.3.

An observed playtest of this alpha is still useful for **interface, flow and comprehension**. It is not useful for tuning card values: those numbers are scaffolding that Milestone 1 removes.

## Planning rules

- Do not add new Level 0 content (cards, dilemmas or events with authored deltas). Small fixes that keep the alpha playable during migration are fine.
- Each milestone keeps the game playable end to end. Migrate, don't rebuild from scratch.
- Breadth is cheap to fake and expensive to fix. Prefer one mechanic done properly over five done as deltas.

---

## Milestone 1 — Causal core → Level 1

**Goal:** no metric is written directly any more. Approval, polls, member satisfaction and coalition stability are derived from actors and their states.

- Introduce the meta-model kinds from [data_model.md](data_model.md) in `lib/types/world/`, next to the current `GameState`, with an event log, seeded RNG and trace entries.
- First actors with qualitative identities and memory: the SPD and its wings, the coalition partner, rival parties, a handful of media outlets, voter segments built on the household groups.
- Mechanics that derive opinion, party mood and coalition stability from actor states, relationships and narratives.
- Convert the existing cards, reforms and dilemmas into actor actions and proposals that change parameters or institutions. Their consequences then flow through mechanics. Remove `GameEffect` deltas.
- Press release: the model classifies and voices coverage (topic, frame, sentiment by outlet) into the narrative space; opinion mechanics compute the effect. Remove numeric `impacts`.
- Negotiation: remove `trustChange` and mood numbers from model output; derive trust from the history of offers against priorities and red lines.
- "Why?" panel, first version.

**Litmus progress:** groundwork for L5 (wings as actors); L9 for all Level 1 content.

## Milestone 2 — World model and parametric policy → Level 2

**Goal:** policies are real instruments, and the world computes what they do.

- Stock-flow consistent macro and fiscal core: federal budget with line items, debt and interest costs, the debt brake as an institution with parameters, household groups for distribution, the ECB as an actor with a reaction function, a bond market.
- Institutions and procedures, first version: party conference, coalition committee, cabinet, Bundestag, Bundesrat, two-thirds amendments, Constitutional Court review.
- Instruments the player can set through proposals: tax rates and bases, spending lines, transfers, regulation parameters.
- Assumptions panel with the first contested assumptions (fiscal multipliers, wealth-tax responses, inflation expectations and central bank credibility, employment effects of minimum wages).
- The annual budget cycle as a recurring event.
- Calibration data for the 2025 start.

**Litmus progress:** L2 (wealth tax), L3 (debt brake), L6 (unplayed shock), L8 (contested assumptions).

## Milestone 3 — The Game Master → Level 3

**Goal:** the player can type any policy idea that existing mechanics can represent, and the political process decides its fate.

- Free-text "I want to…" input. GM interpreter and pathfinder produce proposals, ask clarifying questions, flag approximations and log gaps.
- AI actor agents choose from their action spaces: coalition partner, rival parties, wings, interest groups. Voices for advisers, journalists and politicians.
- EU layer: Council, Commission, Parliament, ECB, member states with their own politics; treaty procedures.
- GM-minted cards as views onto proposals and actions.

**Litmus progress:** L1 up to the point where new mechanics are needed; L2 and L3 entered as free text.

## Milestone 4 — Growing world → Level 4

**Goal:** when the game cannot represent an idea, the GM extends it.

- Rule smith, data level: new variables, actors, institutions and declarative mechanics, with assumptions and sources.
- Rule smith, code level: sandboxed generated mechanics with contracts, tests, persistence and versioning (sandbox decision in [architecture.md](architecture.md), B.7).
- Artefact cache and replay without model calls.
- Long-run stability tests: many simulated rounds with generated mechanics attached.

**Litmus progress:** L1 complete, L4, L9.

## Milestone 5 — Mutable institutions everywhere → Level 5

**Goal:** everyone plays by the same rules, and the rules are in play.

- AI parties propose and enact institutional changes; courts, Länder, media and civil society act as checks.
- Multiple legislative periods; elections derived from voter segments; parties founded, split and taken over during play.
- Player-defined goals and an honest end-of-game account.
- Any party playable; co-op; online versus with a server-authoritative world; workshop mode with debrief.
- Scenarios: 2024/2025 start, later Weimar 1928 and custom worlds.

**Litmus progress:** L5, L7, and all scenarios passing.

---

## Cross-cutting tracks

- **Interface:** briefing, "why?" panel, assumptions panel, institution history, cards as views, premium feel; English UI, mobile layout.
- **Data:** start-date data per scenario, sources documented next to the data.
- **Quality:** determinism, invariants and long-run tests grow with every milestone ([testing_strategy.md](testing_strategy.md)).
- **Infrastructure:** server-side saves, cost limits and logging for model calls, privacy, deployment.
- **Naming:** rename "Progressive Politics Sandbox" to "Political Sandbox" in UI, metadata and tests.
