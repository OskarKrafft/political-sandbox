# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here; the full history up to Session 18 is in git: `git show efdba4e:docs/sessions/session_log.md`; Sessions 20–26 (vision as benchmark, Milestone 1 causal core, coalition talks, own goals, M1 closure, the legislative process, the fiscal core) are in the history of this file.

---

## Session 27: Milestone 2, Third Slice — Distribution, Constitutional Court, Interest Groups (Oct 11, 2026)
**Status**: COMPLETED (slice C of M2)
**Agent**: Claude
**Goal**: Show who wins and who loses from every rule (vision Section 7, L2), give the wealth tax a design, add the Federal Constitutional Court as a check (G19) and let interest groups campaign on bills.

### Work Log

*   Meta-model (kinds awaiting confirmation, see changelog): actor kinds `court`, `interest_group`; `Actor.household`, `Actor.interests`; stage kind `court` with rule `judicial_review`; `Proposal.campaigns`; institutions' `incidence` and `review`, channels on costs and revenues, revenue `factors`.
*   2025 library: household profiles for the eight segments, five interest groups (`society.ts`), the court and two review procedures (`parliament.ts`), channels and incidence on rules, wealth tax design parameters and review rules on wealth tax, basic income support and emergency credit (`institutions.ts`), assumption `pocketbook_voting`, 41.3 m households.
*   Engine: `distribution.ts` (channel shares, household incomes, distribution impact, interest groups' stakes); mechanics `lobbying` (7) and `distribution` (75); court cases, applicants, rulings and constitutional risk in `legislation.ts`; lobby pressure in coalition, Bundestag and Bundesrat stances; pocketbook term in approval with its "why?" driver; household incomes as goal measures.
*   UI: distribution and risk in card and choice previews, distribution and campaigns on pending bills, rulings in the legislation panel, "Wer gewinnt, wer verliert" in the budget panel, rulings and winners/losers in the final balance.
*   Docs: data model (2.2–2.4, 2.6, 3, 7, 8), architecture A.2/A.3/A.5/A.6, roadmap, gap register (G8, G9, G18, G19 updated; G20, G21 new), testing strategy, README, playtest guide, changelog.

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean; Vitest 186 tests; `lib/game-engine` at about 98 % lines.
*   Production build and Playwright 3/3 (the full campaign shows winners and losers and records campaigns).
*   Bot campaigns (seeds 3, 8): cooperative ≈ 19.8 % SPD, stability ≈ 60, all budgets passed, about 40 campaigns; passive ≈ 15 %; confrontation collapses in month 17. From the negotiated start the 2029 budget fails in the coalition committee and the term ends on a provisional budget (left as emergent).

### Context Handoff

*   **Branch**: `feature/m2-distribution-court` (based on `feature/m2-fiscal-core`).
*   **Owner decisions needed**: the new kinds and fields listed in the changelog; household profiles, incidences, pocketbook weights, lobby parameters; reading the three rulings as review rules.
*   **Next Step**: the ECB as an actor with a reaction function, Länder budgets, EU procedures (L1); instruments set directly in a bill (wealth tax design) once the Game Master arrives; an observed playtest of the budget cycle and the distribution view.

---

## Session 28: Milestone 2, Fourth Slice — Money and Europe (Oct 11, 2026)
**Status**: COMPLETED (slice D of M2)
**Agent**: Claude
**Goal**: Make the ECB an actor whose reaction function its treaty mandate defines, anchor inflation in expectations and credibility, and model the EU treaty change with the 26 other member states, so that L1 can be played as far as cards allow.

### Work Log

*   Meta-model (awaiting confirmation, see changelog): actor kinds `central_bank`, `member_state`; stage kind `member_states` with rule `ratification`; `IssueDefinition.level`; `FiscalSetup.monetary`.
*   2025 library: issue `money` (13th value in every per-issue table; negotiation leaves EU-level issues out), `europe.ts` (ECB, 26 member states, `eu_treaty` procedure), institution `ecb_mandate`, assumption `central_bank_credibility`, CDU red line, monetary start data (ECB rate 2.25 %, euro-area HICP 2.2 %), two economy cards.
*   Engine: `monetary.ts` (rate decision, threats to independence, credibility, expectations); mechanic `monetary_policy` (26) with the rest of the euro area, doubts and market memory, ECB decisions and warnings; the economy takes the real rate, expectations and credibility; the money problem follows inflation; `memberStateStance` and the `member_states` stage; the credibility assumption named behind the cost-of-living driver.
*   UI: "Geldpolitik der EZB" in the budget panel, member states' votes, monetary figures in the final balance.
*   Docs: data model (2.0, 2.2–2.4, 2.6, 7, 8), architecture, roadmap, gap register (G8, G9 updated; G22, G23 new), testing strategy, README, playtest guide, changelog.

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean; Vitest 194 tests.
*   Production build and Playwright 3/3.
*   Bot campaigns (seeds 3, 8): cooperative ≈ 20 % SPD, stability ≈ 60; passive ≈ 15 %; confrontation collapses in month 17; a bot that plays the ECB cards whenever it can ends at ≈ 17 % with stability ≈ 40 and ECB credibility at 0.8.

### Context Handoff

*   **Branch**: `feature/m2-money-europe` (based on `feature/m2-distribution-court`).
*   **Owner decisions**: the kinds, the `money` issue, member state positions and the monetary parameters were confirmed on Oct 11, 2026. The owner asked to push the feature branches; this environment has no GitHub credentials, so the owner pushes from the Mac.
*   **Next Step**: Länder budgets; EU legislation beyond treaty change (Commission, Council by qualified majority, Parliament); instruments set directly in a bill as the bridge to the Game Master (M3); an observed playtest.

---

## Session 29: Milestone 2, Fifth Slice — The Bill Workshop (Oct 11, 2026)
**Status**: COMPLETED (slice E of M2)
**Agent**: Claude
**Goal**: Deliver the defining capability of maturity level 2: players set real instruments themselves, and the world computes the consequences before and after.

### Work Log

*   Owner confirmed slice D (kinds, `money` issue, parameters) and asked to push the feature branches; no GitHub credentials here or in the Mac sandbox, so the owner pushes (command given).
*   Engine: `lib/game-engine/bills.ts` (draftable rules, drafts, titles, block reasons, preview bundle), `GameLoop.introduceBill`, store action `introduceBill`; `campaignStances` shared by the lobbying mechanic and previews; `asSentence`.
*   Coalition realism exposed by free instruments: agreement coverage limited to moderate bills (`MODEL.legislation.agreementBand`), fiscal red line `taxIncreaseLimitPct` (CDU/CSU, AfD 0.2 % of GDP; FDP 0.05 %), `RevenueEffect.enforcement` for tax enforcement.
*   UI: `BillWorkshop` dialog (rule picker grouped by issue, sliders, own title, live preview: procedure, risk, budget, winners and losers, campaigns, forecast) and a "Gesetzeswerkstatt" section on the dashboard.
*   Docs: data model (3, 4, 8), architecture, roadmap, gap register (G12 narrowed, G24 new), testing strategy, README, playtest guide, changelog.

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean; Vitest 203 tests.
*   Production build and Playwright 3/3 (the quick path drafts and introduces a rail investment bill).
*   Bot campaigns (seeds 3, 8): cooperative ≈ 20.5 % SPD, stability 50–55; passive ≈ 15 %; confrontation collapses in month 17; all budgets pass.

### Context Handoff

*   **Branch**: `feature/m2-bill-workshop` (based on `feature/m2-money-europe`).
*   **Owner decisions needed**: agreement bands, tax limits, the workshop's exclusions and cost (changelog).
*   **Next Step**: Länder budgets; EU legislation beyond treaty change; calibration; then the Game Master (M3) translating free text into workshop drafts. An observed playtest of the workshop is now the most valuable feedback.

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
