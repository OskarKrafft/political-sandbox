# Architecture — Political Sandbox

**Status:** October 10, 2026. Part A describes what runs today (Level 0 on the maturity ladder). Part B describes the target architecture that the [product vision](product_vision.md) requires. The data contracts are in [data_model.md](data_model.md); the order of work is in [roadmap.md](roadmap.md).

---

## Part A — Current implementation (Level 0)

### A.1 Stack
- **Next.js 16** (App Router, Turbopack), **React 19**, **TypeScript** (strict). One language for client, server and engine.
- **Zustand 5** with `localStorage` persistence (key `political-sandbox-v5`, schema version 2 with migration).
- **OpenAI SDK** in server-side API routes; model selectable in settings. The provider sits behind a small interface and can be swapped.
- **Tailwind CSS 4** with `@theme` tokens, **shadcn/ui**, **Recharts** and custom SVG (hemicycle). See [design_system.md](design_system.md).
- **next-intl** for German and English UI.
- **Vitest** + Testing Library for unit and component tests, **Playwright** for browser tests. See [testing_strategy.md](testing_strategy.md).

### A.2 Layers and files

```
app/
  [locale]/page.tsx            entry; switches landing → coalition → dashboard → summary
  api/simulate/route.ts        media simulation (BILD, taz, FAZ personas + analyst)
components/
  pages/                       LandingPage, GameDashboard, CampaignSummary, Documentation
  modules/coalition/           election → preparation → negotiation → cabinet
  game/                        cards, hand, decks, event feed, ticker, polls, hemicycle, press release
  ui/                          shadcn/ui primitives
lib/
  types/                       canonical types (see data_model.md, Section 8)
  game-data/                   authored content: parties, politicians, ministries, policy fields,
                               2025 election, campaign promises, action cards, reforms, dilemmas
  game-engine/
    GameState.ts               initial state
    GameLoop.ts                resolveAction, resolveDilemma, advanceRound (pure functions)
    Campaign.ts                calendar, election and defeat checks, dilemma scheduling
    action-availability.ts     shared rules for which cards can be played
    modules/                   coalition options, party logic, agentic negotiator
  modules/CoalitionNegotiator  model-generated negotiation text
  personas.ts                  media and analyst personas (German)
  store/                       gameStore (dispatches to GameLoop, persists), settingsStore
e2e/private-alpha.spec.ts      full browser path on a production build
```

The one discipline that already matches the target: **every state change goes through `GameLoop`**, components never mutate state, and every applied effect is logged as an event.

### A.3 The current campaign (private alpha)
- 56 monthly rounds: round 1 is February 2025 (coalition formation), round 56 is September 2029 (election). Round 48 starts the campaign phase.
- One action per round: play a card or pass. Ordinary cards return after four rounds; reforms are one-off and need a matching SPD ministry or an agreed policy priority; the hand holds five cards.
- Every governing month costs one point of public approval, member approval and coalition stability.
- 13 authored dilemmas with 39 choices appear regularly and at milestones; choices have immediate and scheduled effects that resolve once and survive reloads.
- Coalition stability at 0 ends the government; member approval at 10 or below removes the leadership. The election is won with ≥ 25 % normalised SPD share, ≥ 35 stability and ≥ 40 member approval.
- The press-release card calls the media simulation; the analyst's numeric "impacts" are bounded and applied as effects.

### A.4 Where Level 0 falls short of the vision
All effects are authored deltas (`GameEffect`) or deltas chosen by a language model. There is no world model, no economy, no actors acting on their own, no institutions, no procedures, no free-text policy, no causal trace and no determinism guarantee for AI output. These are tracked in the gap register in [technical_debt.md](../sessions/technical_debt.md).

---

## Part B — Target architecture

### B.1 Principles
1. **The engine is the only writer.** Everything else proposes; the engine validates and applies (data model, Section 4).
2. **Language models sit at the boundary, never inside the arithmetic.** They interpret, map, author rules, choose for actors and speak. They do not compute outcomes.
3. **Event-sourced world.** A game is an initial state plus an ordered log. Snapshots are an optimisation, not the source of truth.
4. **Determinism.** Seeded RNG, fixed phase order, no wall clock in mechanics, logged model outputs reused on replay.
5. **Everything explainable.** Every variable change writes a trace entry.

### B.2 Layers

```
┌──────────────────────────────────────────────────────────────────────┐
│ PRESENTATION   cards · briefing · free-text "I want to…" · why? panel │
│                assumptions panel · institutions history · charts      │
│                (projections of the world + player intents, no rules)  │
├──────────────────────────────────────────────────────────────────────┤
│ SESSION        player seats · turn manager · visibility rules         │
│                (local single player → co-op → online versus)          │
├──────────────────────────────────────────────────────────────────────┤
│ AI LAYER       GM: interpreter · pathfinder · rule smith · explainer  │
│                actor agents · voices                                  │
│                schema validation · artefact cache (input hash → output)│
├──────────────────────────────────────────────────────────────────────┤
│ WORLD ENGINE   world store (event log + snapshots)                    │
│                action validation against action spaces                │
│                procedure engine (stages, veto players, decision rules) │
│                mechanics runtime: core · declarative · sandboxed      │
│                invariant checker · trace recorder · seeded RNG        │
├──────────────────────────────────────────────────────────────────────┤
│ PERSISTENCE    saves = initial state + log (+ snapshots)              │
│                localStorage now → server storage for multiplayer      │
└──────────────────────────────────────────────────────────────────────┘
```

### B.3 Round phases
1. **Briefing:** news, narratives, adviser notes, pending procedures and deadlines.
2. **Decisions:** player seats and AI actors choose from their action spaces (simultaneously in multiplayer). Free-text intents go to the GM interpreter and become proposals or actions.
3. **Procedures:** proposals advance through their stages; deciding actors vote, negotiate or block.
4. **Enactment:** completed proposals apply their `WorldChange`s; the GM rule smith's extensions are validated and attached.
5. **Mechanics:** in a fixed order — economy and markets → public finances → distribution → narratives and opinion → party internals and relationships.
6. **Shocks:** exogenous events enter and propagate in the next round's mechanics.
7. **Close:** trace entries, projections for the UI, snapshot.

### B.4 The world model
Built bottom-up from mechanics over variables (data model, Section 2). The macro core should be **stock-flow consistent**, so that every flow has a source and a destination, with expectations and lags. Contested relationships read from assumptions. Calibration uses real data for each scenario's start date (budget, macro series, election results). The scope is fixed by vision Section 7; depth grows with each milestone.

### B.5 Sandbox for generated mechanics
Requirements from vision Section 6.3: isolation, a capability-limited world API, no network, file system or clock, only the seeded RNG, CPU and memory limits, identical results in browser and server, declared reads and writes enforced, tests run before attachment, and source stored in the save with a content hash.

Candidate technologies (decision open, see B.7): a JavaScript engine compiled to WebAssembly (e.g., QuickJS) running in a worker, or a restricted expression language for declarative mechanics plus a WASM runtime for full code. Whichever is chosen must run the same in client and server.

### B.6 Where things run
- Model calls run server-side (API keys, cost limits, logging).
- The engine is pure TypeScript and runs wherever the authoritative world lives: in the browser for local single player, on a server for online multiplayer.
- The artefact cache and the save log make a game portable between the two.

### B.7 Open architectural decisions
Record each decision in the changelog when made.

| Decision | Options | Needed by |
|---|---|---|
| Sandbox runtime | QuickJS/WASM in a worker · restricted DSL + WASM · other | Level 4 |
| Macro core design | own SFC model · adapt an existing open model · hybrid | Level 1–2 |
| Declarative mechanic format | equations as data · causal graph · table-driven | Level 1 |
| Authoritative world location | client (single player) · server (multiplayer) · both | Level 5 |
| Model provider strategy | single provider · provider-agnostic with per-role models | Level 3 |
