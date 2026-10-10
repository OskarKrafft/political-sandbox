# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here; the full history up to Session 18 is in git: `git show efdba4e:docs/sessions/session_log.md`; Sessions 20–21 (vision as benchmark, Milestone 1 causal core) are in the history of this file.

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

---

## Session 23: Owner Decisions — Own Goals, Negotiating Line, 2025 Calibration (Oct 10, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: Act on the owner's answers: confirm Issue and Shock template; bring player-defined goals forward with free-text translation and a balance instead of a win; let the player choose the delegation's negotiating line; calibrate the coalition talks to 2025.

### Work Log

*   Data model: Issue and Shock template confirmed as kinds; Goal (2.8) specified and implemented (`lib/types/world/goals.ts`): conditions over world variables, enacted institution parameters and `term_completed`, deadline at the end of the term, model answer stored for replay.
*   `lib/game-engine/goals.ts`: vocabulary of measures, validation, evaluation, suggestions, legacy goals. `app/api/goals/route.ts` + `lib/modules/goal-interpretation.ts`: model translation, validated against the measures; 503 without a key → suggestions.
*   UI: `GoalSetup` after forming the government (free text → translation with adjustable targets, suggestions), `GoalsProgress` on the dashboard and in the end-of-term balance. `CampaignResult.won` and `ELECTION_TARGETS` removed; every ending evaluates the goals. Schema 5: old saves get the former win condition as a legacy goal.
*   Negotiation: negotiating line (`stance` 0/50/100) mixes mandate and members in the delegation's utility; the delegation's reference is the Nash solution for that utility, seeded by the pure mandate and pure members' solutions, searched with portfolio swaps. Three positions instead of a slider because the discrete package space makes small steps noisy.
*   Calibration: office seeking SPD 0.5 / CDU 0.4, discretion 0.1, revealed portfolio interests (SPD Finance, Defence; CDU/CSU Economy, Foreign Office, Interior, Agriculture, Research). Fair package: 7 SPD portfolios, 44 % of office value, 5 of the real 7; default quick game: 7 portfolios, 83 % member approval (real 84.6 %). Default mandate = five of the SPD's 2025 portfolios, Finance first.
*   Docs: data model (2.8, 5, 8), architecture A.2/A.4/A.5, module spec 01, roadmap, gap register (part of G13 closed, G18 new), testing strategy, README, playtest guide, changelog.

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean; Vitest 129 tests.
*   Production build; Playwright 3/3 including a stubbed goal translation (in the sandbox only after filtering Google Fonts tunnel errors).
*   Bot campaigns from the negotiated start: cooperative ≈ 19 % SPD, members ≈ 67, stability ≈ 25 (Finance in SPD hands lets the tax agenda strain the partner; the coalition holds).

### Context Handoff

*   **Branch**: `feature/m1-causal-core`.
*   **Owner decisions needed**: none blocking. Worth a look: the remaining negotiation parameters (changelog); whether stability ending near the exit threshold under cooperative play is the intended difficulty.
*   **Next Step**: explanations that name the assumptions behind drivers (G10/L8), then open registries (G4); afterwards an observed playtest including goal setting with a real model.

---

## Session 24: Milestone 1 Closed — Assumptions in Explanations, Replay, Open Vocabulary (Oct 10, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: Close the last M1 gaps (G10/L8, G4) before starting Milestone 2.

### Work Log

*   `explain.ts`: `driverAssumptions` names the assumptions behind each driver (term-level ones from the mechanic contracts; for problem and competence drivers the assumptions of rules in force on that issue).
*   `counterfactual.ts`: `rebuildWorld` recreates the world from `meta.start` and the logged inputs (acts, assumption changes); `assumptionImpact` replays it with one assumption held at another option. `setAssumption` now logs. The Why panel replays all alternatives on request, one per tick.
*   `enums.ts`: open vocabulary (`Known… | string`, maps checked with `satisfies`); polls, vote shares and wing moods follow the world's actors.
*   Docs: data model (6, 8), architecture A.2, roadmap (M1 done), gap register (G4, G10 closed), testing strategy, changelog.

### Verification

*   tsc, lint clean; Vitest 136 tests, including an exact rebuild of a 20-month game and a counterfactual that moves the SPD poll in the expected direction.

### Context Handoff

*   **Branch**: `feature/m1-causal-core`.
*   **Next Step**: Milestone 2 (macro-fiscal core, procedures, parametric policy).

---

## Session 25: Milestone 2, First Slice — The Legislative Process (Oct 10, 2026)
**Status**: COMPLETED (slice A of M2; the fiscal core follows)
**Agent**: Claude
**Goal**: Close the core of G9: no change is enacted because a card was played; every change is a proposal that must pass the procedure its institutions require, decided by the actors' own motives.

### Work Log

*   Meta-model (data model 2.4 and 3, existing kinds): `Procedure` with stages (`coalition`, `cabinet`, `bundestag`, `bundesrat`, `party_conference`) and decision rules; `Proposal` with status, stage, record and per-actor votes; institutions name their `amendment` procedure and legal basis; Länder governments as actors (`land_government`, weight = Bundesrat votes); `seats.*` variables.
*   2025 library (`scenario-2025/parliament.ts`): 630 Bundestag seats, the 16 Länder governments of spring 2025 (69 votes), five procedures, legal bases (Art. 105(3), 104c, 104d, 84/91e, 143h GG).
*   Engine: `propose` introduces a bill (strictest procedure wins); `legislation` mechanic (phase 8) decides due stages and enacts; `legislation.ts` holds the decision functions, previews and helpers. The coalition agreement now binds the partner in fields it gives the author; a blocked bill leaves a dispute in the blocker's memory.
*   Game layer: card and choice previews (procedure and today's verdict with reason); reform cards blocked while pending or enacted, reintroducible four months after failing; bill titles on cards; partner initiatives go through the same procedures; 6-month forecasts.
*   UI: `LegislationPanel` ("Gesetzgebung": stages, remaining months, preview, votes with seats and reasons), procedure lines on cards and choices, reform status in "Regierungsauftrag & Reformen", legislative record in the final balance. Replays of pre-legislation saves are refused with a note.
*   Docs: data model (2.2–2.4, 3, 6, 8), architecture A.2/A.3/A.5/A.6, roadmap (M2 in progress), gap register (G9 partly closed, G12 sharpened), testing strategy, README, playtest guide, module spec 01, changelog.

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean; Vitest 151 tests; coverage thresholds met (`lib/game-engine` 95.7 % statements).
*   Production build and Playwright 3/3 (sandbox: Google Fonts tunnel errors filtered in a temporary copy of the spec).
*   Bot campaigns (seeds 3, 8): cooperative ≈ 19 % SPD with 26–28 laws enacted, passive ≈ 15 %, confrontation collapses in month 17 after 12–13 bills blocked; from the negotiated start the tax reform fails at the Union.

### Context Handoff

*   **Branch**: `feature/m1-causal-core`.
*   **Owner decisions needed**: the legislative parameters listed in the changelog (stage durations, coalition-committee weights, procedure mapping, abstention rule, four-month cooling-off).
*   **Next Step**: M2 slice B — fiscal core (federal budget lines, debt, interest, structural balance), the debt brake as a constitutional institution (two-thirds), the annual budget cycle; L3 playable through the existing procedures.

