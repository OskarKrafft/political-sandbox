# Review and Playtest — Milestone 2 Alpha

**Date:** October 12, 2026  
**Reviewer:** Codex  
**Reviewed revision:** `58dd7c6`, `feature/m2-situational`  
**Review branch:** `codex/review-current-alpha`  
**Scope:** updated vision and documentation, focused review of the workshop, procedures, fiscal timing and cabinet setup; existing automated suite; manual German desktop playtest. This is not an exhaustive audit of every change since `main`. Owner feedback and the resulting vision decision were appended on October 12 after the original review; gameplay is unchanged.

## Status update (October 13, 2026, Claude, `feature/m2-player-experience`)

- **R1 resolved:** procedures are composed when a bill needs independent decisions; the mixed bill of the reproduction now needs "Einspruchsgesetz mit Satzungsänderung auf dem Parteitag" and fails without the conference (multi-round regression test in `legislation.test.ts`).
- **R2 resolved (owner chose an expedited route):** the supplementary budget with an emergency resolution is decided within two months and effective at once; the workshop shows each draft's timetable and refuses one that would only pass in the next year. The July 2025 reproduction is now decided in September 2025; if it passes, the credit counts for 2025 at once.
- **R3 resolved as suggested:** chemistry is labelled a preview without effect; G26 stays open for causal personnel.
- **Usability observations:** the dashboard was rebuilt around a briefing and the player's move, with the statistics in dossier tabs; exact numeric entry sits next to every workshop slider. The deferred strategy text and negotiation team and the landing page's progressive framing remain.
- **Owner feedback (G27):** addressed by design, not yet by evidence; the next observed playtest should use the route in `docs/playtesting/private-alpha.md`.

## Assessment

The recent work substantially advances the vision. Structural policy changes now pass through actors and procedures, implementation takes time, households and interest groups react, and monetary expectations can respond to announcements. The workshop exposes the existing instruments directly. Separating model arithmetic from model-generated prose, keeping a seeded world and logging inputs are sound foundations for the future Game Master.

The branch is a playable causal simulation with meaningful Level 2 capabilities. It is not yet the AI-native, open-ended sandbox in the vision: there is no general free-text policy interpreter or rule smith, procedures cannot be amended, individual politicians have no governing behaviour, and the campaign still ends after one term. The existing gap register is unusually explicit about most of these limits. Passing tests demonstrates consistency within the implemented model, not empirical or political validity of its estimates.

No unfinished edits were present when the review began. The working tree was clean; Session 30 records slice F as completed. Slice G (detail levels and adjustable model values) is agreed next work, with no partial implementation found in this checkout. Some firmness values and contract fields remain awaiting owner confirmation in the handoff. This review does not approve those choices or merge the feature branches.

## Findings

### R1 — P1: Mixed bills can bypass the party conference

**Location:** `lib/game-engine/world/legislation.ts:188–196` (`procedureFor`), with `STRICTNESS` at line 29.

The workshop permits a party statute and a public-policy instrument in one draft. `procedureFor` selects a single procedure by its position in `STRICTNESS`; `party_statute` is absent and therefore ranks below every listed public procedure. Adding even a small public-policy change drops the party conference completely. Public and internal-party authority are distinct requirements, not interchangeable levels of strictness.

**Reproduction:** from the default delegated negotiation, seed 42, set `spd_member_vote.enabled = 1`. Alone, the preview requires a two-month party statute procedure. Add `rail_investment.bnPerYear = 0.2`: the preview becomes a five-month federal objection law. Introduce it and advance the world. The recorded stages are `coalition`, `cabinet`, `bundestag`, `bundesrat`; the proposal is enacted and `spd_member_vote.enabled` becomes 1 without any `party_conference` vote. Reproduced both in the browser (March–August 2025) and a six-month engine probe.

**Impact:** defeats the very veto players the world is supposed to enforce (pillar 7). Generalising free-text proposal composition on top of this routing would amplify the problem.

**Suggested correction:** preserve all required authorities. A scoped interim fix could reject incompatible combinations with a clear instruction to introduce separate proposals; a more general solution needs composed procedures. Merely adding the party statute to the ranking would allow bypasses in the opposite direction. Add a multi-round regression test that prevents enactment without the party decision.

### R2 — P2: Late-year supplementary budgets expire before becoming effective

**Location:** `lib/game-engine/bills.ts:34–35,79–82`; interacts with the six-month `emergency_budget` procedure in `scenario-2025/parliament.ts:92–98`, the implementation lag and the year check in `world/fiscal.ts:141–142`.

The workshop automatically fixes emergency borrowing to the introduction year and hides that field from the player. Its procedure takes six months; implementation adds another month. A July proposal therefore becomes effective in February of the next year with an already-expired authorisation. The fiscal preview nevertheless presents the borrowing allowance at today's date, and the workshop allows introduction without an expiry warning.

**Reproduction:** `governmentState(6, 42)` (July 2025), introduce `emergency_borrowing.amountBn = 1` through `GameLoop.introduceBill`, then run eight world months. The preview allowance is €1bn and duration is six months. The law passes in round 12 (January 2026), its effective amount reaches €1bn in round 13, but `validForYear` remains 2025. `debtBrake.emergency` is zero throughout. No forced votes or changed actor dispositions were needed.

**Impact:** the promised current-year supplementary-budget capability cannot deliver fiscal relief in the latter part of the year, even when every actor agrees. The player spends capacity and incurs political effects on an instrument whose fiscal effect is impossible on the shown timetable.

**Suggested correction:** make timing and validity consistent, with explicit warnings for expired instruments and tests around the year boundary. An urgent supplementary-budget route would be a design decision; silently moving the authorisation into another year would change the player's intent. The annual budget's deliberate next-year authorisation is a separate case.

### R3 — P2: Cabinet chemistry is presented as consequential but is unused

**Location:** `components/modules/coalition/CabinetSelectionView.tsx:128–129`; `lib/game-engine/government.ts:38–40`; `world/start.ts`.

The cabinet screen asks players to optimise chemistry and states that harmony affects governing capacity. `formGovernment` builds the world before attaching the cabinet; neither the politician assignments nor chemistry enter that world. Current capacity depends on party ministry share and coalition stability, not on the selected people.

**Reproduction:** hold the negotiated agreement, seed and actions constant; form two different seven-person cabinets using the scenario's politician profiles. Their computed chemistry is approximately 51.81 and 47.43. The initial worlds are identical, and remain identical after six monthly steps. The different cabinet assignments persist only in the surrounding game state.

**Impact:** players spend time on an advertised strategic decision that cannot affect their campaign. This is particularly misleading against the party-management pillar.

**Suggested correction:** label the selection and chemistry as a preview of future functionality until individual politicians have causal roles. Implementing those roles requires an approved design; do not restore an arbitrary chemistry-to-stability bonus. Track the unimplemented party-management layer explicitly (G26).

## Observed playtest

Used a fresh browser origin, German UI, seed 42, default mandate and delegated talks, with no live model calls. Negotiations yielded seven SPD ministries, 83% member approval and starting stability 72. Filled all seven ministries, selected coalition survival and a €15 minimum wage as goals, and played March–August 2025.

- Introduced the mixed bill from R1, then drew and played the minimum-wage card. The preview warned of coalition opposition; the bill failed with reasons and campaigns by business associations and unions. Polling could still improve from communication while the policy itself failed. That separation is promising and deserves clearer explanation to players.
- Chose a common coalition programme in the first dilemma. Reload preserved the month, goals, events and pending bill.
- Reached the June budget choice, selected balanced consolidation and watched the tax bill fail independently while the budget bill remained pending. The UI exposed the tax-tolerance reason.
- Saw the mixed bill enact in August and the Union initiate its own asylum-policy demand.

**Usability observations (not additional correctness findings):** the dashboard stacks goals, legislation, fiscal statistics, explanations and the situation report above the workshop and cards. It offers considerable inspectability but little prioritisation of what the player should do this month. The planned detail levels will help most if paired with a short decision briefing and nearby drill-down. The workshop is a useful central interaction, but exact numeric entry alongside sliders would make deliberate tax and spending experiments easier. Strategy text and the negotiation team are explicitly marked as deferred, yet still look like actionable setup controls. Landing-page copy still uses the older progressive-governing framing.

## Owner interim feedback and vision decision (October 12)

**Source:** Oskar's follow-up after playing the current version himself. This is an owner report, not a moderated session observed by Codex or a study of a wider player population.

- **Current experience:** the game is still not sufficiently playable from the player's perspective. Its growing simulation ambition has not yet translated into a comparably strong playing experience.
- **Target:** player experience, user-centred design, game design and enjoyment should be ambitious and excellent — state of the art for this category. The player's view must be part of every design decision, with explicit attention to the diversity of people who might play.
- **Desired quality:** mechanics should feel rewarding and make the game engaging to play. The owner left the precise reward design open; this feedback does not select a points system, progression currency or specific redesign.
- **Decision:** extend the product vision with this ambition and retain the interim feedback alongside the existing review. This is now reflected in pillar 10, Section 9 and the acceptance criteria in Section 11.

**Reviewer's interpretation:** the earlier description of a "playable causal simulation" refers to a functioning campaign path. The owner's feedback identifies a separate, still unmet quality bar: a satisfying experience of making political decisions. The observed dashboard hierarchy and weak prioritisation above are concrete starting points for investigation, but do not establish every cause of the owner's experience. Detail settings alone cannot establish that the decision loop is engaging.

**Design implications to validate:** make the current political situation and worthwhile choices easy to grasp; make stakes, procedural progress and consequences legible; give players interesting responses to setbacks; support guided play and deeper inspection in the same world. Reward should arise from real agency, mastery, relationships and progress towards self-chosen goals, in line with the causal and ideologically open vision. These are criteria for the next design and playtest, not claims about features already implemented.

**Next evidence:** observe the owner and additional players with varied political knowledge, strategy-game experience and play motivations. Include accessibility needs. Capture where they act unaided, feel overwhelmed, experience a meaningful achievement or lose interest. Track this as G27; repeat the affected journey after changes. Existing R1–R3 remain open.

## Verification and limits

| Check | Result |
|---|---|
| Existing Vitest suite | 215/215 passed, 34 files |
| Lint | Passed |
| TypeScript check | Passed |
| Production build | Passed as part of the browser run |
| Existing Playwright suite | 3/3 passed, including a full campaign to the election |
| Additional review probes | Three observations reproduced: mixed-procedure bypass, expired emergency authority, inert cabinet selection |
| Manual browser play | Default delegated start through August 2025, workshop, card, dilemmas, budget and reload |

The first production attempt could not fetch Google Fonts in the restricted environment. Network-enabled execution resolved it. The browser suite then required its missing Chromium installation; after installing it, all three tests passed. These were environment prerequisites, not game failures.

Temporary probes asserted the observed defects for diagnosis, not desired behaviour; they were removed after recording these results so they do not bless bugs as permanent test expectations. No gameplay code was changed. No live goal translation or press-release model response, full manual term, mobile layout, empirical calibration, or broad seed distribution was tested. Automated full-campaign success should not be read as an observed human playtest or evidence that all institutional combinations are sound.

## Recommended order

1. Correct the two workshop failures and label the cabinet's current limit. These can be handled without weakening the vision.
2. Use the owner's interim feedback above to guide an observed playtest of the route in `docs/playtesting/private-alpha.md`. Include an unguided choice before prescribed tasks and assess comprehension, agency, pacing and enjoyment. Extend observation to different player profiles; the owner's report is an initial signal, not validation for everyone.
3. Continue the agreed detail-level/adjustability slice with a small, approved configuration contract and replay tests. Distinguish facts, political rules and contested assumptions; avoid turning configuration into an unstructured editor for arbitrary engine internals.
4. Prove one policy chain deeply (wealth tax is a strong candidate): design → political coalition → procedure → Länder revenue → household incidence → response. Add the GM against those tested contracts. A longer list of actors or sliders alone is not evidence of a deeper simulation.
