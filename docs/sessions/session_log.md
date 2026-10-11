# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here; the full history up to Session 18 is in git: `git show efdba4e:docs/sessions/session_log.md`; Sessions 20–24 (vision as benchmark, Milestone 1 causal core, coalition talks, own goals, M1 closure) are in the history of this file.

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

---

## Session 26: Milestone 2, Second Slice — Budget, Economy and Debt Brake (Oct 11, 2026)
**Status**: COMPLETED (slice B of M2)
**Agent**: Claude
**Goal**: Replace the single fiscal-stress stock (G8) with a federal budget, a small economy and the debt brake as a constitutional institution, so that the budget becomes the annual political drama of vision 4.2 and L3 can be played.

### Work Log

*   Meta-model (no new kinds): institutions declare `costs` per budget line and `revenues` per level of government; `World.fiscal` holds the budget lines as a declarative table; variable families `macro.*`, `line.*`, `budget.*`, `debtBrake.*`, `debt.*`.
*   2025 library: `finances.ts` (budget 2025, economy, debt), new institutions `debt_brake`, `emergency_borrowing`, `budget_law`, `vat`, `solidarity_surcharge`; procedures `budget_law` and `emergency_budget`; assumptions `fiscal_multiplier`, `debt_yield_sensitivity`; party traits `fiscalDiscipline`, `taxAversion`.
*   Engine: `fiscal.ts` (programme budget, budget evaluation, debt brake, macro step, projection, fiscal impact of a bill); mechanics `economy` (25) and `public_finances` (27); problems coupled to gap, interest burden, output gap and unemployment; provisional budget holds discretionary ramps (`delayRamp`).
*   Politics: fiscal judgement in coalition and opposition stances, Länder revenue in the Bundesrat; annual budget situation (`budget-events.ts`, `Campaign.budgetSituation`, `dilemmaFor` with stored params); debt-brake reform card.
*   UI: `BudgetPanel`, neutral fiscal forecast chip, macro and fiscal goal measures, "Haushalt und Wirtschaft" in the final balance; years formatted without thousands separators.
*   Docs: data model, architecture, roadmap, gap register (G8, G18 partly closed; G19 new), testing strategy, README, playtest guide, changelog.

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean; Vitest 170 tests; coverage thresholds met.
*   Production build and Playwright 3/3 (the full campaign passes five budgets).
*   Bot campaigns: cooperative ≈ 19.5 % SPD with all budgets passed, passive ≈ 15 %, confrontation collapses in month 19.

### Context Handoff

*   **Branch**: `feature/m2-fiscal-core` (based on `feature/m1-causal-core`).
*   **Owner decisions needed**: the parameters listed in the changelog entry; whether the budget table in `World.fiscal` is acceptable as a declarative mechanic rather than a new kind.
*   **Next Step**: the ECB as an actor, distribution by household group (L2), Länder budgets, the Constitutional Court as a check (G19); an observed playtest of the budget cycle.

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

