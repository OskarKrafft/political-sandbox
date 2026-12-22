# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here (AGENTS.md, Section 5). Earlier sessions (up to Session 100, December 16, 2026) are in git history: [the log as of December 22, 2026](https://github.com/OskarKrafft/political-sandbox/blob/80938dc7052da90d177804bff3403a5711551eeb/docs/sessions/session_log.md).

---

## Session 101: Second Audit of Screens and Actions (December 16, 2026)
**Status**: COMPLETED
**Goal**: Oskar: check again that everything is up to speed and every action meaningful ("put in a lot of effort"); fix what is found while he playtests.
### Work Log
*   Photographed every tab, sub-view, dialog and daily challenge in nine self-play states on phone and desktop; checked each finding against the engine.
*   Fixed contradictions between screens (calendar month, objection vs. consent law, delegate counts, outlook word), dead ends (team warnings, vacant offices, idle builder talks), duplicates (Vorhaben), the month report's tone after a failure, the poll chart, the Chronik, grammar and phone overflow. Report `docs/reviews/20261216_review_screens-and-actions.md`.
*   Then the open list's first item: Analyse as concept board 2e (Übersicht with economy, household gains from the player's bill, the room under the debt brake with the bill, the Atlas count; Wirtschaft, Haushalt, Haushalte tabs; Welt inside the Atlas; Lagebild); old area names („Lage & Akteure“, Dossiers) replaced in texts.
### Context Handoff
*   **Branch**: `fix/screen-audit-2` → PR #68, `feat/analyse-board` → PR #69, both merged on green CI.
*   **Current State**: no change to game state or mechanics; self-play fingerprints unchanged.
*   **Next Step**: the report's open list (goals in words, TV answer from the bill's direction, one TV door, a shorter month report).

## Session 102: Goals in Words (December 22, 2026)
**Status**: COMPLETED
**Goal**: The second audit's next open item: goals said in words instead of model values (owner's ballot, December 3: "model values in words, numbers on tap").
### Work Log
*   `goals.ts`: `measureWords`, `describeTarget`, `pressureWord`, `isYesNo`; problem pressure as a change from the start or a level, a course as a direction, an index "von 100", incomes as euros more or less since the government began, yes/no goals as sentences.
*   Used in Deine Linie, the term's balance, the briefing, findings (goal, pace, strongest pull, competence) and the KPI popover via `ModelText`; the goal editor works on the 0–100 scale with the word beside it; the goal translation prompt asks for words.
*   Vitest 888, Playwright 10/10, phone screenshots of the briefing, Deine Linie and a finding.
### Context Handoff
*   **Branch**: `feat/goals-in-words` → PR #70, merged on green CI.
*   **Current State**: display and input only; goals are stored in world values as before; old saves keep their stored summaries.
*   **Next Step**: TV answer „Kurs halten“ from the player's bill (G55), then one TV door.

## Session 103: TV Answers Stand by the Own Bill (December 22, 2026)
**Status**: COMPLETED
**Goal**: The second audit's next item: the TV answer „Kurs halten“ contradicted the player's own bill.
### Work Log
*   `ownBillOn` and `billIssue` (`world/people.ts`): on the issue of the player's pending bill, every answer and statement starts from the course the bill would set, as the bill's own announcement does (`billActs`).
*   TV: „Zum Gesetz stehen“ with the bill's direction, bridge and sharpening from the bill, one-word tally; Presse statement hint and the month report's outcome follow.
*   Multi-round test in `press-screen.test.ts`; Vitest 889; self-play unchanged (it gives no interviews).
### Context Handoff
*   **Branch**: `fix/tv-answers-own-bill` → PR, merged on green CI.
*   **Current State**: engine change limited to answers and statements on a pending own bill's issue; no new state.
*   **Next Step**: one TV door (the Presse slot instead of the card „Fernsehinterview geben“), then a shorter month report.

## Session 104: A Shorter Month Report (December 22, 2026)
**Status**: COMPLETED
**Goal**: The second audit's next item: the month report often filled three phone screens.
### Work Log
*   `ReportLine.pivotal` (`briefing.ts`): shocks, Landtag elections, toned events, persons' acts with a tone or on the player's bill, parties' answers to the player's move, goals reached or lost.
*   `MonthReportDialog`: at „Einfach“ the world's sections show only pivotal lines; the rest sits right below behind „Alles aus dem Monat · N weitere Punkte“ (a disclosure button); no numbers section; one finding ahead. Campaigns on one bill fold into one line; a card names the bill it introduced in its own line (`decisions.ts`).
*   The delegation digest lists the month's pivotal events first.
*   Phone: 3,306 → 2,136 px at „Einfach“; Vitest 893, Playwright 10/10. This log trimmed to the latest eight sessions (AGENTS.md: older ones in git history).
### Context Handoff
*   **Branch**: `feat/month-report-shorter` → PR, merged on green CI.
*   **Current State**: projection and display only; no game state, no mechanic; self-play fingerprints unchanged.
*   **Next Step**: one TV door (the Presse slot instead of the card „Fernsehinterview geben“), then the daily builder's desktop layout.

## Session 105: One TV Door (December 22, 2026)
**Status**: COMPLETED
**Goal**: The second audit's next item: three ways led onto TV (a card, a team assignment, the Presse slot).
### Work Log
*   The team's „Fernsehinterview“ opens the Presse slot's studio for that person (`onInterview` in `AssignmentDialog`, the studio's guest held by the dashboard, `PresseScreen` controlled); no appearance without the interview from the player's side.
*   The card „Fernsehinterview geben“ became „Bilanz vorstellen“ (press conference, channel press; id kept for saves).
*   Tests: the dialog sends the person into the studio; the dashboard opens the interview in Presse; e2e answers the questions in the studio.
### Context Handoff
*   **Branch**: `feat/one-tv-door` → PR, merged on green CI.
*   **Current State**: one content change in the card deck (its channel), which shifts self-play results slightly; no new state.
*   **Next Step**: the daily builder's desktop layout; bill descriptions in words in the month report's party lines.

## Session 106: Presse Gauge, Motions in Words (December 22, 2026)
**Status**: COMPLETED
**Goal**: Two phone findings of the second audit: the media climate looked like sliders; other parties' motions showed model values in the month report.
### Work Log
*   `ClimateRow`: a diverging bar from the neutral middle (red critical, sage favourable), the stories' range as a thin whisker, no handle.
*   Party motions' log description via `describeBillWords` (numbers on tap); „Deine Auftritte“ points to „Klartext um zehn“, not „the right side“.
### Context Handoff
*   **Branch**: `feat/presse-gauge` (on top of `feat/one-tv-door`) → PR, merged on green CI.
*   **Current State**: display and log text only; no game state, no mechanic.
*   **Next Step**: the daily builder's desktop layout; authored headline templates for Presse without a model.

## Session 107: Daily Challenges on a Desktop (December 22, 2026)
**Status**: COMPLETED
**Goal**: The second audit's open item: on a desktop the daily builder's right column stood empty and its levers began below the fold.
### Work Log
*   `MajorityBuilder` and `WedgeBuilder` (daily and in-game wedge): from `lg` two columns, header and track (or the coalition) left and sticky, levers, score and side panels right; the bottom bar as wide as the content. Phones unchanged.
*   The share control speaks in words (`shareLabel` via `describeBillWords`); the wedge's index rules say today's level as a word (`levelWord`, shared with the goals).
### Context Handoff
*   **Branch**: `feat/builder-desktop` (on top of `feat/presse-gauge`) → PR, merged on green CI.
*   **Current State**: layout and display text only; no game state, no mechanic.
*   **Next Step**: authored headline templates for Presse without a model; Atlas tile contrast; a vacant party chair; a late-game pass.

## Session 108: Presse Headlines, Campaigns by Their Author (December 22, 2026)
**Status**: COMPLETED
**Goal**: The Presse list on a phone: a voice pill over a squeezed headline, and four campaigns on one opposition motion filling the list.
### Work Log
*   Headline rows as a grid: on a phone outlet and pill on the first line, the headline below at full width.
*   `pressItems` folds the groups' campaigns on one bill into one story (attention-weighted tones) and shows a message on several issues once; `listed` moved to `lib/text/list.ts`.
*   Engine (`lobby` mechanic): a campaign on a bill is the government's story only when a governing party wrote the bill; otherwise its author's. Multi-round test in `lobbying.test.ts`; calibration bound for the first three months 1.5 → 2 points (Union −1.8; real −2.5 by April 2025).
### Context Handoff
*   **Branch**: `feat/presse-headlines` → PR, merged on green CI.
*   **Current State**: one engine change (story subject), so self-play results move: all 20 self-play terms without errors; the reward check is recorded with the next change.
*   **Next Step**: headlines in each outlet's voice without a model; Atlas tile contrast; a vacant party chair; a late-game pass.

## Session 109: Atlas Objection Count (December 22, 2026)
**Status**: COMPLETED
**Goal**: The second audit's Atlas item (tile contrast).
### Work Log
*   Contrast checked on a phone and a desktop: readable, no change.
*   Found: an objection law showed "69/35"; the tally now counts the objection's votes (`tally.against`), red cells, the unit under the number, also in the Übersicht's Atlas card.
### Context Handoff
*   **Branch**: `fix/atlas-tally` (on top of `feat/presse-headlines`) → PR, merged on green CI.
*   **Current State**: display only.
*   **Next Step**: headlines in each outlet's voice without a model; a vacant party chair; a late-game pass.

## Session 110: Late Game on a Phone (December 22, 2026)
**Status**: COMPLETED
**Goal**: The late-game pass of the second audit: month 40 and the second term on a 390 px phone.
### Work Log
*   Swept every tab of the month-40 and month-70 self-play saves (screenshots, text, overflow, console): no errors.
*   `MonthAgenda` lists decisions with a default (muted, „Standard gilt“); `stateWithMotion` moved to `test-helpers.ts`.
*   `legislation.ts`: a simple Bundestag majority's `required` is half of the yes and no votes plus one; `bargains.ts` keeps its calibrated no + 1 (`target`). Fingerprints identical on three runs.
*   Vorhaben: the latest eight decisions, „ältere Entwürfe zeigen“; `StageTrack` puts a rule under its body; household names wrap; `teamWarnings` orders vacancies by weight.
### Context Handoff
*   **Branch**: `fix/late-game-pass` → PR, merged on green CI.
*   **Current State**: display and contract fixes; no world behaviour changed.
*   **Next Step**: G59, the 2029 election in March (round 50) instead of September (round 56), with self-play and reward checks.

## Session 111: The 2029 Election in March (December 22, 2026)
**Status**: COMPLETED
**Goal**: G59: hold the first election when Art. 39 GG requires it (26 January to 25 March 2029), not in September.
### Work Log
*   `electionRound: 50` in the 2025 scenario; `LEGACY_ELECTION_ROUND` (56) for worlds without one and pre-world saves (migration in `gameStore.ts`); `calendarRound` shifts the campaign events by the world's own election round; campaign launch 42, debate 47.
*   Texts name the month the world holds (`GameRules`, `CampaignSummary`, a legacy `closingNight`); `MONTHS` exported from `fiscal.ts`.
*   Tests follow round 50; the cooperative simulation's budget and stability expectations explained in place.
### Context Handoff
*   **Branch**: `fix/election-2029` → PR, merged on green CI.
*   **Current State**: world behaviour changed on purpose (a shorter first term); fingerprints changed; self-play and reward re-run (changelog).
*   **Next Step**: Presse headlines in each outlet's voice without a model (and bills from situations named like option labels); a vacant party chair the party fills; four-party coalitions (G12).
