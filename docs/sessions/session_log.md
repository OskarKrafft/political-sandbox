# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here; the full history up to Session 18 is in git: `git show efdba4e:docs/sessions/session_log.md`; Sessions 20–33 (vision as benchmark, Milestone 1 causal core, coalition talks, own goals, M1 closure, the legislative process, the fiscal core, distribution and Karlsruhe, money and Europe, the bill workshop, disposition × situation, Codex's review of the M2 alpha, player experience in the vision, the Lagezentrum and model values) Sessions 34–43 (up to the cockpit, election night, the rule smith, office and mandate, and the measurement of the Game Master) Sessions 44–45 (the Game Master in the background, one branch for everything) Sessions 46–48 (a first month a newcomer can read, delegation, elections as milestones) Sessions 49–50 (the rules of competition, a new party out of a wing in revolt) and Sessions 51–52 (Landtag elections, a world that grows with its assumptions and issues) are in the history of this file. Sessions 39–42 ran on `feature/experience-redesign`, Sessions 43–44 on `main` and `claude/funny-brahmagupta-5qoqyh` in parallel (both lines numbered from 39 at first; renumbered when they were merged on October 23).

---

## Session 53: The Fear Scenario's Checks, a Richer Economy, the EU and a Calibrated Electorate (Oct 26, 2026)
**Status**: COMPLETED
**Agent**: Claude Code
**Goal**: The owner: "Merge and then be ambitious about the next steps": finish L4 (a body that votes, the sandbox decision B.7), EU legislation, a richer economy (trade, the euro, energy, Länder and municipal budgets), deepen L7 (public broadcasting, civil society, voters who punish norm-breaking), calibration (G14).

### Work Log

*   Merged the branch into `main` at the owner's word (`f69ba64`); everything below is on the branch only.
*   L4: bodies that vote (`assembly` actors, `body` stage, `suspensive` delay; the owner approved the grammar); B.7 decided — generated mechanics as formulas the engine interprets, with ports into problems and course and a ten-year self-test (`formula.ts`, `generated.ts`).
*   EU legislation (owner approved the grammar): Commission, Parliament by groups, Council by qualified majority (`europe.ts`, `legislation.ts`).
*   L6/G8: trade, the euro and energy prices as persistent shocks; the Länder and the municipalities as two aggregate budgets at their 2024 accounts (spending with potential output, municipal social spending with unemployment; stress raises infrastructure and education problems and shrinks the Länder's patience in the Bundesrat).
*   L7: a norm-breaking record per party (bills stamped with their author's gain in the rules of competition), voters who punish it by their own commitment × a contested assumption, civil society that protests such bills; public broadcasting as Länder law (a state treaty all sixteen Land governments sign) whose boards and fee shape the ARD/ZDF outlet (capture, reach), a power question, with Karlsruhe's lines as review rules. The rule smith routes Länder matters through the state treaty (live: a school phone ban).
*   G14: segment weights from the electorate (pensioners 0.30), twelve cells of the 2025 vote by group fitted with the national polls at the start.

### Verification

*   `npx tsc --noEmit`, `npm run lint` clean; Vitest 509 (86 files); eval 12/12 recorded (one live recording); production build; Playwright 4/4 (with the session's local config: the project's Playwright wants a browser build the container lacks).

### Context Handoff

*   **Branch**: `claude/funny-brahmagupta-5qoqyh`, pushed; `main` at `f69ba64` — the commits since need the owner's approval to merge.
*   **Owner decisions needed**: the new fields and values listed under "Noch zu bestätigen" in today's changelog entries (among them `Proposal.powerGain`, `Institution.media`, the `state_treaty` procedure as a `bundesrat` stage with `unanimity`, `ScenarioDefinition.segmentVotes`, the new segment weights, `FiscalSetup.subnational`, `ShockTemplate.persistent`); the forbearance and commitment estimates.
*   **Next Step**: playtest (owner). Then: the press and the Federal President as checks, Landtage that break with their governments; single Länder budgets and their debt brake; the remaining calibration (media diets from the Reuters Digital News Report, the residual cells, time series); more ports for generated mechanics (budget, incomes, opinion).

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
