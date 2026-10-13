# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here; the full history up to Session 18 is in git: `git show efdba4e:docs/sessions/session_log.md`; Sessions 20–29 (vision as benchmark, Milestone 1 causal core, coalition talks, own goals, M1 closure, the legislative process, the fiscal core, distribution and Karlsruhe, money and Europe, the bill workshop) are in the history of this file.

---

## Session 30: Milestone 2, Sixth Slice — Disposition × Situation and Capacity (Oct 11, 2026)
**Status**: COMPLETED (slice F of M2)
**Agent**: Claude
**Goal**: Apply the owner's new design rule — every behavioural parameter is a disposition times the situation, transparent where it shapes play — and replace "one bill per month" with the government's capacity.

### Work Log

*   Owner decisions taken through questions (recorded in the changelog): slice B confirmed with the demand that values be adjustable and transparent; slice C confirmed; fiscal discipline, the tax limit, the agreement's reach and the pocketbook weight become situational ("only the situation", no opportunism trait); bills bind capacity (Gestaltungskraft); annual budget stays with the summer situation, a supplementary budget with an emergency can be drafted. Ambition for the next slice: everything adjustable and clear, with detail levels.
*   Engine: `world/situation.ts` (election closeness from `WorldMeta.electionRound`, `fiscalDisciplineNow`, `taxIncreaseLimitNow`, `agreementBandNow`, `pocketbookWeight`, `billCost`, `agendaCapacity`, `formatFactors`); `coalitionClimate` extracted in `legislation.ts`; reasons name the situational factors; rule-based red lines (`RedLine.institution/parameter`, `redLineValue`, `beyondRedLine`) with "no wealth tax" for CDU/CSU, FDP, AfD; `bills.ts` capacity and costs, supplementary budget (`validForYear` set automatically), `pendingPhrase`; `GameLoop.introduceBill` no longer uses the month.
*   Second round of owner answers: factors fine as starting values ("möglichst dynamisch und transparent"); red lines must be dynamic too ("Parteien sind flexibler als man denkt"); slice G: detail level changes display and adjustability only, values adjustable at any time and logged.
*   Red lines firm, not absolute: `redLineFirmness` (crisis, budget gap for fiscal lines, election; no climate, to avoid counting goodwill twice), `lineCrossings` replaces the veto in coalition committee and Bundestag, the tax limit costs by overshoot, `consentedCrossing` halves the partner's resentment for laws it carried; `redLineStatus` and a "Festigkeit roter Linien" section.
*   UI: capacity box in the workshop with its factors; "Verhalten nach Lage" in the situation panel (`situation-report.ts`); firmness next to the partner's red lines; rules text.
*   Tests: `situation.test.ts` (8, including a multi-round run), `WorldPanel.test.tsx`, bill and workshop tests for capacity and the supplementary budget, e2e (bill without month, capacity, situation panel).
*   Docs: data model (3, 4, 8, 9.2), architecture, roadmap (incl. the agreed next slice), gap register (G12, new G25), testing strategy, README, playtest guide, changelog.

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean; Vitest 215 tests.
*   Production build and Playwright 3/3.
*   The seeded cooperative campaigns of `simulation.test.ts` end at the election with stability 62 and 39 (seed 8: in a crisis with a large gap the Union carries the wealth tax reform; the line rankles, halved).
*   Bot campaigns (seeds 3, 8; same script run on the slice E commit for comparison): card strategies unchanged within a few tenths (cooperative ≈ 16.7 % SPD, passive ≈ 14.8 %, confrontation collapses in month 17). A bot that drafts three bills a month blindly is stopped by capacity 7–8 times and breaks the coalition in month 27 (SPD ≈ 26 %); one that drafts only what the preview says passes introduces 8–10 bills and ends at ≈ 17.3 %.

### Context Handoff

*   **Branch**: `feature/m2-situational` (based on `feature/m2-bill-workshop`).
*   **Owner decisions needed**: the firmness numbers; rule-based red lines and `WorldMeta.electionRound` as vocabulary (changelog). Factors and capacity are accepted as starting values.
*   **Next Step**: the agreed slice G — every model value inspectable and adjustable by detail level (simple, advanced, expert), adjustments logged like assumptions for replay; then Länder budgets, EU legislation, the Game Master.

---

## Session 31: Review and Playtest of the M2 Alpha (Oct 12, 2026)
**Status**: COMPLETED
**Agent**: Codex
**Goal**: Review Claude's latest work against the updated vision, check for interrupted edits, and playtest the current version.

### Work Log

* Reviewed clean revision `58dd7c6` on `feature/m2-situational`; no partial slice G implementation found. Read the vision, contracts, architecture and handoff before review.
* Existing checks passed: 215 Vitest tests, lint, TypeScript, production build and 3 Playwright tests (including the full campaign). Build needed access to Google Fonts; missing Playwright Chromium was installed. No live model calls.
* Manual seed-42 playtest: default delegated negotiation, seven ministers, two suggested goals, workshop, failed minimum-wage bill, first dilemma, reload, June budget and August enactment/partner initiative.
* Reported R1: a party statute bundled with rail spending bypasses the party conference; R2: July emergency credit expires before becoming effective; R3: cabinet teams/chemistry do not affect the world despite the UI claim. Verified with three temporary multi-round probes, then removed them. Added the review, focused playtest route, G26 and engineering-debt entries. Gameplay unchanged.

### Context Handoff

*   **Branch**: `codex/review-current-alpha`, based on `58dd7c6`; documentation only, no merge or push.
*   **Current State**: playable M2 alpha, with the three findings in `docs/reviews/20261012_review_m2_alpha.md`. Existing pending owner decisions from Session 30 remain unchanged. A local production review server was started on port 3001 with live AI calls disabled.
*   **Next Step**: address R1/R2 and the R3 label, conduct the focused owner playtest, then continue the approved planning direction for slice G. Do not infer approval for a new procedure-composition or personnel model from this review.

---

## Session 32: Player Experience in the Product Vision (Oct 12, 2026)
**Status**: COMPLETED
**Agent**: Codex
**Goal**: Incorporate the owner's explicit ambition for excellent, inclusive and enjoyable player experience, and retain their interim playtest feedback beside the existing review.

### Work Log

* Added vision pillar 10, expanded the player-experience and game-design section, and added experience acceptance scenarios and definition-of-done criteria. Preserve causal effects, ideological openness, optional depth and the same world across presentation levels.
* Recorded the owner's report of insufficient current playability separately from Codex's observed usability issues in the existing M2 review. Added G27 and aligned the design system, cross-cutting roadmap track, testing strategy and playtest guide.
* Documentation only; checked the diff, local links and document structure. No implementation tests rerun; earlier test results remain evidence for the unchanged reviewed build.

### Context Handoff

*   **Branch**: `codex/player-experience-vision`, based on the review commit `ff8fb7d`; no merge or push.
*   **Current State**: owner-approved player-experience ambition is now part of the North Star. Current game behaviour and R1–R3 are unchanged; G27 is open. Session 30's pending model decisions remain pending.
*   **Next Step**: use the new criteria in planning and observed playtests, starting with orientation, meaningful decisions and feedback. Benchmark major flows against relevant contemporary games, include varied player profiles, and validate proposed improvements before closing G27. Continue the agreed slice G direction with these experience requirements; this session does not approve a specific redesign.

---

## Session 33: Milestone 2, Seventh Slice — The Lagezentrum, Model Values and Review R1–R3 (Oct 13, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: Answer the owner's playtest ("noch nicht ausreichend spielbar") and vision pillar 10 with a rebuilt monthly loop; fix the review's findings; build the core of slice G (every model value inspectable and adjustable).

### Work Log

*   Owner decisions through questions (changelog): Lagezentrum layout (briefing, the player's move, dossiers as tabs; "dem SOTA … 1 klingt erstmal ganz gut"), a month report after "Monat beenden", an action menu instead of drawing cards, an expedited supplementary budget for R2. Earlier answers for slice G applied: detail level changes display and adjustability only; values settable at any time and logged.
*   R1–R3: composed procedures (`composeProcedures`, `procedureFor`, `Procedure.addendum`, registration on introduction), 0-month stages decided in the same month (`decideDueStage` in `mechanics.ts`), emergency credit without lag, `billTiming` and the too-late block, cabinet chemistry labelled a preview, exact value inputs in the workshop.
*   Model values: `world/settings.ts` (284 definitions in 14 groups, `model(world)`, `setModelValue`, `changedSettings`, `formatSetting`), `World.settings`, log entry and replay input `setting`, store action; expert tab `ModelSettingsPanel`; the final balance marks a campaign played with own values.
*   Player experience: `briefing.ts` (briefing, month report with "Was jetzt?", recommendations), `MonthBriefing`, `AdviserPanel`, `ActionMenu` (`actionMenu`, `findCard`), `MonthReportDialog` (focus on "Weiter"), `DetailLevel` (switch, welcome; `uiPreferences` store per browser), `GlossaryText` with 17 terms, `ReportList`; `GameDashboard` rebuilt (dossier tabs controlled, introduced bills confirmed, the menu folds after the card); `HandPanel`/`ActionDeck` removed; playing a card no longer ends the month. Detail gating in World, Budget, Legislation, Why and Workshop panels.
*   Mobile pass: no horizontal scrolling at 390 px on landing, coalition preparation and game screen; header not sticky on phones; "Gesamtstrategie".
*   Docs: changelog, data model (2.4, 2.5, 3, 6, 8), architecture, roadmap, design system (Lagezentrum and dated category references), gap register (G25–G27 updated, new G28; R1/R2 debt removed; hand and composite-procedure debt added), testing strategy, README, playtest guide (focused route for the new loop), review status note.

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean; Vitest 227 tests (37 files).
*   Production build and Playwright 3/3 (the alpha path through welcome, briefing, menu, month report, simple and expert levels and a model value set in the browser; the full campaign ending every month through the report).
*   Bot campaigns (seeds 3 and 8): passive 14.7–14.8 % SPD, cooperative 16.6–16.8 %, confrontation collapses in month 17 — unchanged from slice F; a bot that always follows the first recommendation ends at 21.6–22 % with the coalition intact (stability 23 and 61).
*   Screenshots at 1440 px and 390 px reviewed (briefing, played state, month report, model values, phone).

### Context Handoff

*   **Branch**: `feature/m2-player-experience`, based on `codex/player-experience-vision` (`0056d98`); not merged, not pushed (the GitHub app cannot see the private repository yet).
*   **Owner decisions needed** (changelog): composed procedures and `Procedure.addendum`; the expedited procedure's durations; `World.settings` and the `setting` log entry; the recommendation weights; still open from slice F: firmness numbers and `WorldMeta.electionRound`.
*   **Next Step**: an observed playtest of the new loop (G27, route in the playtest guide); then the proposed next slice — what the player can do between cards (talks with the partner, wings, Länder and interest groups about pending bills; amendments and side payments, G24), the remaining adjustable values (stage durations, institution effects), Länder budgets.

---

## Session 34: Milestone 2, Eighth Slice — "Mehrheiten", the Team and the 2025 Start Values (Oct 13, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: The owner's next slice — "zwischen den karten und personalpolitik … wie ein Football Manager Game aber halt für die Politik" — plus a landing page that is "viel ansprechender" under a new name, and a calibration fix found on the way.

### Work Log

*   Owner decisions through questions (changelog): real 2025 roster with fictional talents; "your people are your budget" (assignments per office and month); the name "Mehrheiten". The owner asked when the Game Master comes and would like it to judge red-line firmness; proposed to start M3 next.
*   Landing: `components/landing/MajorityHemicycle.tsx` (630 seats, coalition chips, 316 line, count-up, live verdict, one orchestrated animation, reduced motion), `LandingPage` rewritten, messages, tokens `--color-majority*`, global reduced-motion rule; Documentation view removed; title "Mehrheiten".
*   Calibration: the election data and first polls held seat shares; now the 2025 vote shares (G14 note on the missing "others").
*   Squad engine (data model 2.10): `lib/types/world/people.ts`, `world/people-core.ts`, `people-model.ts` (`personnel` mechanic, phase 95), `people.ts` (assignments, talks with price, amendments, appointments), `scenario-2025/people.ts` (21 real, 6 fictional), `MODEL.people`, settings groups `people` and `persons`, capability `people`, log inputs and replay, capacity factor from ministers' expertise, `Proposal.talks`/`amendments`.
*   UI: `components/game/team/` (PersonCard, TeamMoves, AssignmentDialog, TeamPanel), `CabinetSelectionView` rewritten (offices incl. party offices, team check, suggestion), `lib/game-engine/team.ts`, briefing/report/adviser integration, Team tab; legacy politicians, cabinet panel and coalition logic removed.
*   Review at 390 px: skills shown on phones when forming the team, team buttons in a grid, an info icon for neutral lines (the empty circle read as a radio button); the suggestion now keeps incumbents (Miersch stays general secretary).
*   Balance: a bot sending every office holder on TV monthly reached 33 % (from 20 %); capped at one TV slot and one members' mobilisation per month (model values).
*   Docs: changelog, data model (2.2 note, new 2.10, Section 3 talks and amendments, 2.5 count, Section 8 row), architecture, roadmap (eighth slice done; GM proposed next), design system (team, landing, motion, v0.4), gap register (G26 largely closed, G24 and G25/G27 updated, G14 note, new G29, sandbox and greedy-suggestion debt), testing strategy, README, playtest guide (team route).

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean; Vitest 242 tests (40 files).
*   Production build and Playwright 3/3 (sandbox run with mocked fonts): the alpha path forms the team by hand and by suggestion, gives an appearance and reshuffles in the browser.
*   Bot campaigns (seeds 3 and 8): passive 13.7/13.9 % SPD, cooperative 15.7/15.8 %, confrontation collapses in month 17, adviser 20.7/20.4 %, adviser plus the whole team 24.5/25.3 % with fewer failed bills (5/6 instead of 8/11).
*   Screenshots at 390 px reviewed (team formation, assignments in the move, dialog, Team tab; landing earlier in the session); no horizontal scrolling.

### Context Handoff

*   **Branch**: `feature/m2-people` (based on `feature/m2-player-experience`), pushed to origin; not merged.
*   **Owner decisions** (end of session): Game Master next; the team's effect size and the skill estimates are fine; persons as actors "bald nachziehen" (soon, not a lasting stepping stone). Still open: formal confirmation of the new kinds; the plan for the first GM slice (to be presented before building, per AGENTS.md).
*   **Next Step**: M3's first slice — free text "Ich möchte …" into workshop drafts (validated, previewed, logged, replayed without a model call) and the GM judging red-line firmness within bounds. Observed playtests of the loop, the team and the landing page (G27; route in the playtest guide).

---

## Session 35: Milestone 3, First Slice — The Game Master (Oct 13, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: Build the agreed first GM slice: free text into moves the world previews, and the GM as judge of red-line firmness.

### Work Log

*   **Recovery:** the conversation's context was compacted at 23:16 and the summary restarted from slice G; the cloud workspace was reset. Everything up to `c9a8048` (17:28, pushed) was intact; work after it had not been pushed and was lost. The GitHub app now has access: cloned directly, branch `feature/m3-game-master` pushed after every step.
*   Owner decisions re-asked (changelog): "Alles, was ein Zug sein kann"; judgements "wann es Sinn ergibt"; bounds ×0.25–×2; keyword search without a model. After the presentation: the new kinds confirmed ("so festschreiben"); "öfter fragen" — every crossed line at a decided stage is judged (model value `gm.judgeAll`, default 1); next: persons as actors (G29).
*   Contract `lib/modules/game-master.ts` (vocabulary, interpret and judge schemas, prompts, validation, request hash); route `app/api/game-master/route.ts` (GET availability, POST interpret/judge); types `lib/types/world/game-master.ts`, log entries `intent` and `judgement`, `Proposal.intent`/`judgements`, `propose.intent`; `world/gm-records.ts`; judgements in `redLineFirmness`, `lineCrossings`, the stances, `decideStage`, previews and the coalition's resentment; model values `gm.*`.
*   Engine `lib/game-engine/game-master.ts`: vocabulary, `resolveMove`, `localReading`, `stageCrossings`, `judgementMatters`, `dueJudgements`, `draftCrossings`, `judgeRequest`. Client `lib/game-master-client.ts` (availability once per session, fallbacks, `judgeDueBills`). UI `GameMasterPanel` in "Ihr Zug", month end judges due bills, LegislationPanel shows the idea and judgements, month report lists them, glossary terms, press release takes the GM's draft.
*   Fix: the header's month in a UTC server time zone (it showed the previous month).
*   Docs: changelog, data model (3, 4, 5, 6, 8), architecture, roadmap (Level 3 begun, M3 next), gap register (G11 narrowed, G27 note, new G30, GM engineering debt), testing strategy, design system (GM pattern, v0.5), README, playtest guide (GM route), AGENTS.md map.

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean; Vitest 276 tests (45 files).
*   Production build and Playwright 3/3 in the sandbox (mocked fonts): the alpha path asks the stubbed GM for a wealth tax, introduces its route, sees the preview say a judgement would not tip the Union's no, gets the line judged before the month ends (the Union still says no, the record names the GM's factor) and keeps the gap; the complete campaign makes no model call.
*   Screenshots at 1440 px and 390 px of the panel with four moves and a gap; no horizontal scrolling.
*   No live model evaluation (no key in this environment).

### Context Handoff

*   **Branch**: `feature/m3-game-master` (based on `feature/m2-people`), pushed; not merged.
*   **Owner decisions needed** (changelog): the 25 % threshold for new judgements, the keyword search's guesses; older open items unchanged.
*   **Next Step**: persons as actors (G29; owner's choice), with an observed playtest of the GM with and without a key (route in the playtest guide) and a first live evaluation of the litmus intents alongside; then procedural routes for the pathfinder.
