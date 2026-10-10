# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here; the full history up to Session 18 is in git: `git show efdba4e:docs/sessions/session_log.md`.

---

## Session 18: Private-Alpha Browser Coverage (Oct 10, 2026)
**Status**: COMPLETED
**Goal**: Automate the quick coalition → cabinet → dashboard → card → reload path and prepare the alpha for observed playtesting.

### Work Log

*   Added two Playwright tests against a fresh production build and isolated Chromium storage, with no live AI requests.
*   Covered ministry priorities, policy budget guards, unique cabinet assignments, government formation, card effects, polls, reload, module cancellation, round advance and reset.
*   Marked interactive negotiations as experimental and removed inactive Settings, Sound and Help controls.
*   Added accessible labels for preparation controls, ministry groups and selected cabinet members; ministry controls now appear on keyboard focus too.
*   Added `docs/playtesting/private-alpha.md` with a guided session and feedback questions; updated README, roadmap, testing strategy, changelog and technical debt.

### Verification

*   `npm run lint` and `npx tsc --noEmit` — passing.
*   `npm run test:coverage -- --run` — 54/54 passing; global floors and core thresholds pass. Core engine line coverage remains 96.55%.
*   `npm run test:e2e` — fresh production build and both Chromium tests passing; full flow reports zero browser errors and zero API requests.
*   Inspected the captured dashboard screenshot after card play and reload.
*   Browser tests are excluded from Vitest; generated reports and screenshots are ignored by Git and ESLint.
*   In this sandbox, Chromium was installed under `/private/tmp/political-sandbox-browsers`; the verified browser command used `PLAYWRIGHT_BROWSERS_PATH=/private/tmp/political-sandbox-browsers npm run test:e2e`. Normal local setup is documented in README.

### Context Handoff

*   **Branch**: `codex/alpha-playtest-coverage`
*   **Starting state**: clean; local `main`, `dev` and `feature/coalition-refactor-v2` already share the private-alpha handoff commit.
*   **Scope**: P0 browser coverage and playtest clarity. Complex save migrations and long-game mechanics remain follow-up work.
*   **Next step**: Add validated, versioned save migrations with old-save fixtures, then run an observed private playtest. Browser coverage currently targets German desktop Chromium; interactive negotiation, real AI responses and mobile layouts remain outside this suite.

---

## Session 19: Complete Playable Campaign (Oct 10, 2026)
**Status**: ACTIVE
**Goal**: Deliver a complete campaign with political dilemmas, delayed consequences, reusable actions, mandate-gated reforms and election/defeat endings.

*   **Branch**: `codex/playable-campaign`, based on the verified private-alpha browser coverage.
*   **Design**: campaign rules were recorded in `campaign_design.md`; since Session 20 they are summarised in `docs/ai_context/architecture.md`, Part A.3.
*   **User direction**: Be more ambitious; prioritize a substantial playable milestone over additional alpha housekeeping.

---

## Session 20: Product Vision as Benchmark and Documentation Consolidation (Oct 10, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: Rewrite the product vision as a binding benchmark and align or remove every conflicting document.

### Decisions (owner)

*   Ideologically open game for everyone; party wargaming survives only as a workshop mode. Project name becomes "Political Sandbox".
*   Contested assumptions of the world model are explicit, visible and adjustable by the player.
*   The AI Game Master may extend the world through data and, where data is insufficient, through generated, sandboxed, tested and persisted code.
*   A game spans multiple legislative periods; players define their own goals.

### Work Log

*   `product_vision.md` rewritten: pillars, Game Master and its prohibition, rules as part of the world, world-model scope, nine litmus scenarios, forbidden shortcuts, maturity ladder (current: Level 0), definition of done.
*   `data_model.md` rewritten as meta-model ("grammar fixed, vocabulary open"), with an honest Level 0 inventory and answers to the owner's former TODOs (media, aggression modifier, government vs. opposition, view models, file structure).
*   `architecture.md` rewritten (current implementation incl. alpha campaign rules, target layers, open decisions); `roadmap.md` rewritten as milestones M1–M5 along the ladder; `testing_strategy.md` condensed with determinism, invariants, long runs and litmus scenarios.
*   New `AGENTS.md` as the single instruction file for all agents; `CLAUDE.md` imports it.
*   `technical_debt.md` turned into a gap register (G1–G13) plus active engineering debt.
*   Coalition module spec, design system, README and playtest guide aligned.
*   Deleted: `ANTIGRAVITY.md`, `principles.md`, `user_persona.md`, `campaign_design.md` (merged into AGENTS.md / architecture.md), all 2025 review reports, `docs/_temp`, `docs/fixtures`, the Loveable prototype in `docs/archive`. Older session history trimmed from this log (see header).

### Context Handoff

*   **Branch**: `codex/playable-campaign` (nothing committed in this session; Session 19's uncommitted code is untouched).
*   **Current State**: Docs consistent with the vision; code is Level 0.
*   **Next Step**: Milestone 1 (causal core): plan the `lib/types/world/` meta-model and the migration of cards and dilemmas from deltas to actions and mechanics; get owner approval before implementing.

---

## Session 21: Milestone 1 — Causal Core (Oct 10, 2026)
**Status**: COMPLETED (Milestone 1 largely done; open items below)
**Agent**: Claude
**Goal**: Replace authored metric deltas with a world model whose consequences emerge, and reach Level 1 of the maturity ladder.

### Work Log

*   Meta-model types in `lib/types/world/` (issues, variable families, actors with memory, institutions with implementation ramps, acts, narratives, shocks, log, trace).
*   World engine in `lib/game-engine/world/`: calibration to the current standing, acts, twelve mechanics with enforced reads/writes/assumptions/randomness, invariants, seeded RNG, replay, adviser forecasts and "why?" explanations.
*   2025 starting library in `lib/game-data/scenario-2025/`: 12 issues, 8 parties, 8 voter segments, 3 SPD wings, 5 outlets, 26 institutions, 7 contested assumptions with sources, 11 shock templates.
*   Cards, reforms and all 13 situations rewritten as acts; situations triggered by calendar, crises, issue pressure and a rule-based CDU agenda (6 initiatives: agree / soften / block). `GameEffect` and scheduled consequences removed.
*   Press release: the analyst returns an interpretation (issue, stance, frame), validated in `lib/modules/press-interpretation.ts`; no numeric impacts.
*   UI: adviser forecasts on cards and choices, "Warum hat sich das verändert?", "Lagebild" with red lines, wings and an assumptions selector, implementation queue, changed rules in the final review.
*   Saves: schema version 3; v1/v2 saves get a world calibrated to their standing. `?seed=` makes worlds reproducible.
*   Balancing with seeded bot campaigns: passive ≈ 16 %, cooperative ≈ 19–20 %, forecast-greedy ≈ 22 % SPD; confrontation ends the coalition around month 30. Election target set to 22 %.
*   Docs updated: data model (Section 8, new kinds Issue and Shock template flagged for owner confirmation), architecture Part A, roadmap (Level 1), gap register, testing strategy, README, playtest guide, AGENTS.md.

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean.
*   Vitest: 100 tests, including determinism, replay, mechanic contracts, a 200-month invariant run and seeded strategy campaigns.
*   Production build and Playwright (3 tests, seeded): all functional assertions pass; in the cloud sandbox only Google Fonts loading errors remain (no font access there).

### Context Handoff

*   **Branch**: `feature/m1-causal-core` (based on `codex/playable-campaign`).
*   **Owner decisions needed**: confirm the new meta-model kinds *Issue* and *Shock template*; confirm the election target of 22 %.
*   **Next Step**: close the rest of M1 (negotiation module on world logic, explanations naming assumptions, open registries), then an observed playtest focused on plausibility; afterwards Milestone 2 (procedures, economy).

---

## Session 22: Coalition Talks on the World's Actors (Oct 10, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: Close gap G7: replace the pre-world negotiation (aggression, patience, fixed trust, hard-coded outcome, `Math.random`) with a bargaining model on the scenario's actors.

### Work Log

*   `lib/game-engine/negotiation/`: package → expected course → utilities (policy loss + concave office share); asymmetric Nash bargaining solution by seat share as the fair reference; partner agent (Boulware aspiration, trade-off counteroffers, public red lines, declared ministry, member-vote anticipation, final offer); delegation agent driven by the mandate; SPD member vote by wing (anchor 84.6 %), one renegotiation after a failed vote; computed reasons and statements.
*   `lib/game-engine/government.ts`: forming a government settles the agreement (partner satisfaction, wing moods, stability recomputed from the package) and calibrates the world to it.
*   UI: bargaining situation in the preparation screen (seats, partner priorities and red lines, member vote); interactive talks with package view, counteroffer editor and vote forecast; quick mode replays the delegation's protocol; agreement view with starting conditions, vote and protocol.
*   Removed `AgenticNegotiator`, `PartyLogic`, `CoalitionNegotiator`, `CoalitionModule`, the power formula, `partyStates` and `negotiation` in the save (schema 4). AI contract for negotiation is now voice-only (not wired).
*   Tests: 10 engine tests, 3 interactive view tests, a quick-mode flow test, store settlement, v3 save migration, a long-run campaign from a negotiated start; e2e follows the computed agreement.
*   Docs: module spec 01 (Section 5, current model), data model Section 8, architecture A.4, roadmap, gap register (G7 closed), changelog.

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean; Vitest 110 tests.
*   Production build and Playwright: all functional assertions pass; only the sandbox's Google Fonts errors remain.
*   Bot campaigns from a negotiated start (default mandate): members start ≈ 59 (was a fixed 65), stability ≈ 72; cooperative play reaches the election with ≈ 19 % SPD, members ≈ 63, stability ≈ 35.

### Context Handoff

*   **Branch**: `feature/m1-causal-core`.
*   **Owner decisions needed**: the negotiation parameters (changelog entry); whether a default mandate that values small ministries should cost member approval at the start (it does now: ≈ −6).
*   **Next Step**: explanations that name the assumptions behind drivers (G10/L8), then open registries (G4); afterwards an observed playtest.

