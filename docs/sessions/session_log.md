# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here; the full history up to Session 18 is in git: `git show efdba4e:docs/sessions/session_log.md`; Sessions 20–33 (vision as benchmark, Milestone 1 causal core, coalition talks, own goals, M1 closure, the legislative process, the fiscal core, distribution and Karlsruhe, money and Europe, the bill workshop, disposition × situation, Codex's review of the M2 alpha, player experience in the vision, the Lagezentrum and model values) Sessions 34–43 (up to the cockpit, election night, the rule smith, office and mandate, and the measurement of the Game Master) Sessions 44–45 (the Game Master in the background, one branch for everything) Sessions 46–48 (a first month a newcomer can read, delegation, elections as milestones) Sessions 49–50 (the rules of competition, a new party out of a wing in revolt) and Sessions 51–52 (Landtag elections, a world that grows with its assumptions and issues) are in the history of this file. Sessions 39–42 ran on `feature/experience-redesign`, Sessions 43–44 on `main` and `claude/funny-brahmagupta-5qoqyh` in parallel (both lines numbered from 39 at first; renumbered when they were merged on October 23).

---

## Session 54: Litmus and CI, an Accessible Way In, Reality as a Benchmark, Social Insurance and Land Politics (Oct 26–27, 2026)
**Status**: COMPLETED
**Agent**: Claude Code
**Goal**: The owner asked how far the build is from the vision and what comes next besides the playtest ("Keep making ambitious progress. I will playtest later but thoroughly"). Order agreed: litmus scenarios and CI, playable new depth with accessibility, a backtest against reality, world-model depth (Level-5 grammar waits for the owner).

### Work Log

*   Litmus L1–L9 end to end (`lib/game-engine/litmus.test.ts`) and CI (`.github/workflows/ci.yml`: lint, types, Vitest, eval, build, Playwright).
*   The new depth when it matters: "Im Blick" and four situational lessons; axe-core on the newcomer's path in both themes (`e2e/accessibility.spec.ts`), contrast and landmark fixes.
*   Reality as a comparison, never an input (`reality.ts`, `RealityComparison`): the idle world moves the right way but a quarter as far; report `docs/reviews/20261026_measurement_backtest_reality.md`.
*   The pension insurance as a fund (`pensions.ts`, phase 26.5): the § 158 SGB VI formula each January, a rate cap the federal budget pays, a retirement age phasing in; rate path within 0.2 points of the official projection to 2030.
*   The Länder debt brake (`subnational`): 0.35 % of GDP plus the cyclical component; a federal tax cut beyond it is cut within a year, at schools; the workshop warns.
*   Land politics (G38, `laender.ts`): heads of government with their approval (LänderTREND where found), successors, a rally behind an incumbent against a front-runner all others refuse; calibrated on Saxony, Thuringia and Brandenburg 2024, tested on 2026 (Baden-Württemberg, Rheinland-Pfalz, Mecklenburg-Vorpommern closer; Sachsen-Anhalt further off because the world's Haseloff runs again). The team suggestion leaves minister-presidents in their Länder.

### Verification

*   `npx tsc --noEmit`, `npm run lint` clean; Vitest 544 (91 files); eval 14/14 recorded; production build and Playwright 6/6 (two of them accessibility sweeps) at the last commit; CI green on the debt brake push.

### Context Handoff

*   **Branch**: `claude/funny-brahmagupta-5qoqyh`, pushed; `main` at `f69ba64` — about twenty commits since need the owner's approval to merge.
*   **Owner decisions needed**: the "Noch zu bestätigen" items of the October 26–27 changelog entries (among them `pension_insurance`, `FiscalSetup.pensions`, `debt_brake.laenderLimitPct`, `laender.cuts`, `Actor.head`/`LandHead`, the `laender.*` values replacing `incumbency`); Level-5 grammar (amendable procedures, playing any party).
*   **Next Step**: the owner's playtest. Then: approval that moves with a head's record and challengers' own vote (G38), the opinion inertia the backtest found (a named "fast realignment" option), health and long-term care insurance as funds, EU fiscal rules.

---

## Session 55: The Month as Decisions, a World That Reacts, Every Party Playable, Changeable Procedures (Oct 27, 2026)
**Status**: COMPLETED
**Agent**: Claude Code
**Goal**: The owner's ambitious version before the playtest (decisions of October 27, changelog): (1) the month as decisions, (2) a world that reacts visibly, (3) every Bundestag party playable; then changeable procedures, world depth for goals, people with history.

### Work Log

*   The month as decisions (G27): "Ihre Entscheidungen im <Monat>" at the top (`decisions.ts`, `MonthAgenda`), decisions first, the advisers' price on every level, the month report opens with the player's decisions.
*   Broken promises (G14): red lines are promises; a law that crosses one with the party's votes is a broken promise its voters hold against it (`promises.ts`, assumption `promise_punishment`); the Union starts with the debt brake of March 2025. Landtag results as national news (G38). Backtest: Union 23.8 (default) or 19.1 (strong reading) against 19.8 in reality; the AfD's rise stays half.
*   Every Bundestag party playable (G39, Level 5): `scenario2025(player)` for SPD, CDU/CSU, Greens, Linke, AfD; wings and real rosters of February 2025 for the four new parties (`society.ts`, `rosters.ts`), the SPD's leaders as figures; a party other than the SPD opens on election day with the caretaker government and plays the formation (`openingWorld`, `NewTerm` opening mode): the Union leads the talks with the SPD (Merz chancellor as chair), the others go into opposition. Texts name the player's party with the right article and verb (`party-names.ts`); model prompts get the player's role (`playerRole`). Authored situations stay the SPD's.
*   Procedures as changeable institutions (G40, Level 5, L7): rules over procedures (`Institution.procedureRules`: a gate drops a stage or turns it into a fallback rule, a share sets a qualified majority) — the Bundesrat's objection and consent, the majority of Art. 79 Abs. 2 GG, a referendum on constitutional amendments; a shaped procedure is registered under its own id, so a bill keeps the rules it began with; the Länder bring a case on their participation (Art. 79 Abs. 3 GG), the amendment rule is guarded under a contested reading (`eternity_scope`); parties weigh such changes by power (`vetoShift`), discounted when their camp lacks the qualified majority; "Wie Gesetze heute entstehen" under Spielregeln.

### Verification

*   `npx tsc --noEmit`, lint clean; Vitest 573 (96 files); production build; walkthroughs in the browser as the Greens (opposition, four months) and as the Union (talks, team, three months).

### Context Handoff

*   **Branch**: `claude/funny-brahmagupta-5qoqyh`, pushed; `main` at `3adc001` (merged October 27) — the commits since need the owner's approval to merge.
*   **Owner decisions needed**: the "Noch zu bestätigen" items of October 27 (promises; any party: `GameState.party`, `WorldStart.pendingFormation`, `CampaignDilemma.players`, the rosters and wings as data; procedures: `Institution.procedureRules`, `ProcedureStage.share`, `ReviewRule.assumption`/`standing`, the three rules, `electorate`, `eternity_scope`).
*   **Next Step**: EU fiscal rules, emissions, health and care funds (world depth for goals); then people with history. Situations written for each party (G39); rules over procedures the rule smith can grow (G40).

## Session 56: World Depth for Goals — the EU's Fiscal Rules (Oct 28, 2026)
**Status**: COMPLETED
**Agent**: Claude Code
**Goal**: Part 5 of the owner's build order of October 27: world depth for goals — the EU's fiscal rules (L3), emissions and a CO₂ price, health and long-term care insurance as funds; then people with history.

### Work Log

*   The EU's fiscal rules (L3, G41): the general government's balance and Maastricht debt (`eu-fiscal.ts`, phase 29), calibrated to the 2025 deficit of 2.7 % by a reconciliation fixed at the start; the Commission's June assessment opens or closes an excessive deficit procedure (log, press), which adds a bond premium and raises fiscal discipline; `eu_fiscal_rules` (EU treaty) and `eu_defence_escape` through the new procedure `eu_council_decision`. Budget panel section, "Im Blick" line, Game Master situation line, goal measures (deficit, debt ratio, procedure, pension rate). L3 now checks that the EU rule binds without the debt brake.
*   Emissions (G42): six sectors on the UBA's projected trends (`emissions.ts`, phase 31), `Institution.emissions` effects working through over 36 months (CO₂ price under the new assumption `carbon_price_response`, coal exit, heating, retrofits, rail, Deutschlandticket), the Climate Protection Act as a rule, projection and gap (468 Mt, 30 Mt as the UBA), the March data in the press; the rule smith declares emissions effects; Klimabilanz, workshop preview, briefing, GM line, goal measures. A power test now asks whether the AfD wants the court bill at all once its other bills are tabled; the targets' weight on the climate course was scaled down.
*   Health and long-term care insurance as funds (G8): `health.ts` (phase 26.6), the additional contribution set each January (2026: 3.4 %, reality's rise without the loan and savings package), the care rate in the law and federal loans below half a month's reserve (2026: 2.7 bn €), rules `health_insurance` and `care_insurance`, incomes, labour costs and the general government's balance; the budget panel's section with the total of contributions (42.3 %), briefing, goals, GM line. The EU now judges the year before (the escape clause covers whole years): no procedure in 2025/26 as in reality.
*   People with history (G43, Task 43): `relations.ts` — relations grown only from events (dismissed, passed over, contests, criticism, support), fading, acting on criticism and challenge motives, satisfaction and capacity ("Rivalitäten im Team"); careers recorded from the office board; scandals for fictional talents only (seeded; press, popularity, resignation motive, a line in "Im Blick"); Länder heads' approval following their record (`standingTarget`). Team cards show relations and the career.

### Verification

*   EU slice: `npx tsc --noEmit`, lint clean; Vitest 578 (97 files); production build; Playwright 7/7 (pushed `7121c4c`).
*   Emissions slice: `npx tsc --noEmit`, lint clean; Vitest 586 (98 files); production build; Playwright 7/7 (pushed).
*   Health and care slice: `npx tsc --noEmit`, lint clean; Vitest 592 (99 files); production build; Playwright 7/7; screenshots of the three new sections (pushed).
*   People with history: `npx tsc --noEmit`, lint clean; Vitest 602 (100 files); production build; Playwright 7/7.

### Context Handoff

*   **Branch**: `claude/funny-brahmagupta-5qoqyh`; `main` at `3adc001` — the commits since need the owner's approval to merge.
*   **Owner decisions needed**: the "Noch zu bestätigen" items of October 27 and 28 (changelog).
*   **Next Step**: the owner's build order of October 27 is complete; the observed playtest is next (owner). Open threads: situations written for each party (G39), relations across parties and bonds from working together (G43), the EU expenditure path (G41), ETS markets (G42).
