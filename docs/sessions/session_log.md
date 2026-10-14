# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here; the full history up to Session 18 is in git: `git show efdba4e:docs/sessions/session_log.md`; Sessions 20–31 (vision as benchmark, Milestone 1 causal core, coalition talks, own goals, M1 closure, the legislative process, the fiscal core, distribution and Karlsruhe, money and Europe, the bill workshop, disposition × situation, Codex's review of the M2 alpha) are in the history of this file.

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

---

## Session 36: Milestone 3, Second Slice — Persons as Actors (Oct 13–14, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: Close the stepping stone of the squad (G29): persons act on their own, with motives the engine computes and choices the Game Master makes.

### Work Log

*   Owner decisions (changelog): actions "Alles", persons of "Alle" parties, convictions "Flügel und Schätzung, Game Master entscheidet für Nachwuchs (einstellbar)", decisions "Immer KI".
*   Types: `PeopleState.figures`, person fields (`convictions`, `role`, `leads`, `seat`, `followers`, `left`, `lastAct`, `lastVoice`), `PersonAction`, `PersonChoice`, `Voice`, `Dissent`, `Proposal.voices`/`dissent`, `WorldMeta.leadershipLostTo`, log entry `persons`. Scenario: convictions and followers for SPD people, 16 figures of the other parties.
*   Engine `world/persons.ts`: `personOptions` (motives), `ruleChoices`, `validChoices` (the model's order counts), monthly caps, the `persons` mechanic (phase 6: voices, dissent, criticism and support, resignation, challenge, defection; talents' convictions); voices in `pressure()`, dissent in the Bundestag tally; capability `meta` (`loseLeadership`) and a party revolt in `concludeCampaign`; public criticism moved out of `personnel`. Replay of `persons` entries.
*   GM task `persons` (contract, route, `personsRequest`, `toPersonChoices`, `decidePersons` at month end together with the judgements), `GameLoop`/store `recordPersons`.
*   UI: month report "Personen" with who decided; voices and dissent on bills and in vote records; convictions with their source on cards; warnings (challenge, defection, resignation, vacant office, dissent, criticism) in the team and the briefing; "Köpfe der anderen Parteien"; party-coloured monograms.
*   Model values: 27 `persons.*`; convictions, followers and the figures' ambition and loyalty adjustable (`person.<id>.conviction.<issue>`, `person.<id>.followers`).
*   Tuning with rules-only bots (seeds 3, 8, 11) against the previous commit: statement spam and mass criticism removed (one voice per party and side, criticism from a frustrated wing, office holders bound, budget discipline ×3); course-aware defection and no regional parties as destinations.
*   Docs: changelog, data model (2.10, 3, 5, 6, 8), architecture, roadmap, gap register (G17, G26, G29), testing strategy, design system, README, playtest guide (persons route).

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean; Vitest 296 tests (46 files).
*   Production build and Playwright 3/3 in the sandbox (mocked fonts): the stubbed GM lets the Union speak against the wealth tax, the month report shows it under "Personen" with "Wer handelt, hat der Game Master entschieden"; the complete campaign makes no model call.
*   Screenshots at 1440 px and 390 px of the month report, a bill with voices, a card with convictions and the figures; no horizontal scrolling.
*   No live model evaluation (no key in this environment): the prompts for the persons' choices are untested against a real model.

### Context Handoff

*   **Branch**: `feature/m3-game-master`, pushed; not merged.
*   **Owner decisions needed** (changelog): the new kinds of this slice; whether a lost challenge should end the campaign; the starting estimates (convictions, followers, caps, thresholds); older items unchanged.
*   **Next Step**: a first live run with a key (does the model choose plausibly and in character, how often does it let nobody act, cost per month); the owner's playtest (persons route in the guide); then the proposed next M3 work: advisers and the partner as model-backed actors (G15, G28), procedural routes for the pathfinder, voices (G16).

---

## Session 37: The Player as the Party's Manager (Oct 14, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: Apply the owner's answers to the persons slice: the player manages the party (the chair is a squad position, a challenge is announced and managed), and how much persons do follows the situation.

### Work Log

*   Owner decisions (changelog): kinds of the persons slice confirmed; the player is "der Manager der Partei, ähnlich wie bei Football Manager … der Squad entfaltet ein Eigenleben"; challenges announced with a month to act; the chair filled only at the start or when vacant; limits "vom Kontext abhängig"; the next step left to the vision.
*   Chair: office kind `party_chair` (Esken at the start), appointment rules, `leadershipLostTo` and `loseLeadership` removed. Contest: `PeopleState.contest`, announcement by the `persons` mechanic, `decideContest` (forecast and decision), `applyContest` (win, defeat, withdrawal after an office, void), input `backing` (`backContest`, replayed), GameLoop/store `backContest`.
*   Situational limits: `personsLimits` (statements, criticism, dramatic acts as base × situation), used by rules, validation and the GM's request; a section in "Verhalten nach Lage"; five model values plus three for the contest.
*   UI: `ContestCard` in "Ihr Zug" (forecast, factors, three choices with consequences, the office hint), briefing agenda, warnings wording, rules text, README, glossary (Kampfkandidatur), Team intro.
*   Docs: changelog, data model (2.10), architecture, gap register (G29), design system, testing strategy, playtest guide.

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean; Vitest 301 tests (46 files); Playwright 3/3 in the sandbox.
*   Bot runs (seeds 3, 8, 11) against the previous evening: vote shares within ±0.2 points, confrontation one month later; more statements when more bills are pending.

### Context Handoff

*   **Branch**: `feature/m3-game-master`, pushed; not merged.
*   **Owner decisions needed**: `party_chair`, `Contest`, `backing` as kinds; start values (changelog).
*   **Next Step**: the next M3 slice chosen from the vision — see the plan sent to the owner (parties as actors: the partner and the opposition choose among their legal actions, pillar 6 and Section 5).

