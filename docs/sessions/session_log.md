# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here; the full history up to Session 18 is in git: `git show efdba4e:docs/sessions/session_log.md`; Sessions 20–33 (vision as benchmark, Milestone 1 causal core, coalition talks, own goals, M1 closure, the legislative process, the fiscal core, distribution and Karlsruhe, money and Europe, the bill workshop, disposition × situation, Codex's review of the M2 alpha, player experience in the vision, the Lagezentrum and model values) are in the history of this file.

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

---

## Session 38: Milestone 3, Third Slice — Parties as Actors (Oct 14, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: The next M3 step the owner left to the vision: the other parties act on their own (pillar 6, Section 5; G15, G17), with the SPD's vote on opposition motions as the player's decision.

### Work Log

*   Owner decisions (changelog): "Ja, Parteien als Akteure"; the SPD's vote on opposition motions "Sie, als Entscheidung"; the pace "Nach Lage, wie bei Personen".
*   Engine: `lib/game-engine/world/parties.ts` — `partyOptions` (bills from every rule open to a party, towards its ideal; wedge bonus for the opposition, the SPD's loss for the partner; campaigns where the course is far and the issue presses), `partiesLimit` (situational), `rulePartyChoices`, `validPartyChoices`, the `parties` mechanic (phase 6.5), `voteConsequences`. `firstStageFor` (motions straight to the Bundestag), `parliamentaryStance` (own motion, firewall `refusesCooperation`, lines, coalition discipline, the partner breaking ranks for a large gain, the SPD only by the player), free votes by wings. Types `PartyAction`, `PartyChoice`, `PartyLine`, act `line`, `Proposal.lines`, `parties` in the `persons` entry; traits `cooperation_AFD`, `cooperation_LINKE`; model values `parties.*`.
*   The partner's initiatives replace `PARTNER_AGENDA` (`awaitingAnswer`, `partnerInitiativeDilemma`: agree, soften to half, block). Forecasts pin other actors' rule choices.
*   GM: the persons' call carries the parties (`parties[]`, `limits.parties`), parsed and logged; client, loop and store pass them through.
*   UI: `MotionsCard` in "Ihr Zug" (three lines with today's outcome and who remembers; a firewall leaves one), `GameLoop.setLine`, "Parteien" in the month report, motions on the briefing's desk, glossary.
*   Fixes found on the way: the SPD judged motions itself and voted with the opposition on consolidation motions — the Union's grudge then blocked the 2029 budget in cooperative runs; now the SPD keeps the coalition line unless the player decides. A screenshot showed Söder backing an AfD motion: firewalls now bind statements, dissent, lines and free votes.
*   Docs: changelog, data model (2.2, 3, 4, 5, 6, 8), architecture, roadmap, gap register (G15, G17, G9, engineering debt), design system, testing strategy, README, playtest guide.

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean; Vitest 314 tests (48 files); Playwright 3/3 in the sandbox (the campaign path sets a free vote through the card; about 2.2 minutes, limit raised to four).
*   Bot runs (seeds 3, 8, 11): passive 13.0–13.2 % SPD, cooperative 18.2–18.7 % (a budget every year, stability 38–61), confrontation breaks the coalition in month 18–19; about 31 party bills and 65 campaigns in 55 months; every opposition motion fails.
*   Screenshots of the card (desktop and phone) and the month report checked.

### Context Handoff

*   **Branch**: `feature/m3-game-master`, pushed; not merged.
*   **Owner decisions needed**: the new kinds (`line` act, `PartyLine`, `Proposal.lines`, `PartyAction`/`PartyChoice`, `parties` in the `persons` entry, `cooperation_<party>` traits) and the start values (`parties.*`, the firewalls of the 2025 scenario); whether to delete `PARTNER_AGENDA`; older items in the changelog.
*   **Observation for the owner:** in the bot runs, confrontation reaches 20.5–20.8 % for the SPD when the coalition breaks — more than cooperating until the election (18.2–18.7 %). The early election rewards a sharp profile; whether breaking the coalition should cost more (or count as a defeat in the balance) is a design question, not changed here.
*   **Next Step**: an observed playtest of the parties (guide updated); then the next M3 step (parties that bargain, advisers as agents, procedural routes for the GM).

## Session 39: The Grand Bargain, Two Themes and the Idea Mode (Oct 14, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: The owner's feedback on the redesign prototype: AI connection that works and says why not; every path for an idea, including a grand bargain; light and dark; then the idea mode in the real app.

### Work Log

*   AI connection: `lib/server/model.ts` and `lib/modules/model-status.ts` classify every failure; reasoning effort low, timeouts 120 s server / 150 s client; "KI-Verbindung testen" in the GM panel.
*   Grand bargain: `lib/game-engine/bargains.ts` — prices from the blocking deciders' preferences at every failing stage, packages judged through all stages with a cushion (checked: every offered package for six ideas was enacted), prices lowered as far as they hold, ranked by the SPD's cost; `BargainFinder` in the workshop and under the GM's failing bill moves. `legislation.ts` exposes the deciders' numbers and computes a bill's fiscal impact once per stage.
*   Found on the way: previews now count the lobby campaigns a bill will draw (a bargain failed a month later without them); a cheaper Deutschlandticket costs the budget (0.08 bn € per euro); the budget preview names credit the debt brake exempts.
*   Themes and type: tokens for "Plenum" and "Lagezentrum bei Nacht", `data-theme` before the first paint, `ThemeSwitch`; party colours as tokens; Archivo self-hosted (`@fontsource-variable/archivo`), so builds no longer need Google Fonts. Fixed the hardcoded FDP/BSW shares and the motion stage tracker.
*   Idea mode: `lib/game-engine/idea.ts` (routes, forks, autopilot month, feed, debrief), `quick-start.ts`, `lib/store/ideaStore.ts`, `components/idea/` (IdeaMode, VoteCards), landing entry, `gameStore.adoptState`.
*   Docs: changelog (two entries), data model, architecture, roadmap, design system (palette, typography, idea mode, v0.6), gap register (G17, G24, G25, new G31, engineering debt), README (idea mode, Tauschgeschäft).

### Verification

*   `npx tsc --noEmit`, `npm run lint` clean; Vitest 333 tests (53 files); Playwright 4/4 (new: `e2e/idea-mode.spec.ts`, about 9 s) on a production build in the sandbox (Chromium via a local config, not committed).
*   Screenshots of the workshop's bargain list, all coalition steps and the game in both themes, and the idea mode (desktop light and dark, phone) checked.

### Context Handoff

*   **Branch**: `feature/experience-redesign`, pushed; not merged.
*   **To try**: pull, `npm install` (new font package), `.env.local` in the working folder, "KI-Verbindung testen"; on the landing page "Eine Idee durchspielen"; in the game the workshop's "Tauschgeschäft suchen"; the theme switch top right.
*   **Owner decisions needed**: whether the cushion and the bargain search's constants should become model values; the narrator's voice (authored lines now; a model voice later?); still open from Session 38 (new kinds of the parties slice, `parties.*` start values, `PARTNER_AGENDA`), and the coalition break as a context-dependent process (proposed, not built).
*   **Next Step**: the full game's cockpit on the new foundation (scaled to the whole game), people with portraits and drag and drop, maps (Bundesrat first), the election night; procedural routes in the idea mode (G31).

## Session 40: Narrator, Map, Election Night, Portraits and the Cockpit (Oct 14, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: The owner's "Yes yes and go. Be ambitious!": the bargain search's settings as model values, an AI narrator, then the full game's cockpit on the new design, portraits with drag and drop, a Bundesrat map and election night.

### Work Log

*   Bargain search limits → model values (group "Tauschgeschäft (Suche)"; `bargains.*`).
*   Narrator: Game Master task `narrate` (contract, route, client) — the chief of staff's line and BILD/taz/FAZ headlines from the facts the world computed; the route drops a line or headline with a number the facts lack. Idea mode (overlay beside the run, epilogue in the debrief), full game (`narrationStore`, after every month; month report and stage), election night (`occasion: 'election'`).
*   Map: `lib/game-data/geo/laender.ts` (deutschlandGeoJSON, public domain), `laender-view.ts`, `previewEveryStage` (shared with the bargain search), `GermanyMap` (government, bloc in gold, vote); in idea routes/feed/debrief, the legislation panel, the cockpit's Bundesrat card and the new Länder area.
*   Election night: `lib/game-engine/election.ts` (Sainte-Laguë with threshold, reproduces the 21st Bundestag; majorities without ruled-out partners; the evening's lines), `components/election/ElectionNight.tsx`; replaces "Das Wahlergebnis liegt vor." and precedes the term's balance (once per ended campaign); 2021 shares in `election-2025.ts`.
*   Portraits and drag and drop: `components/people/Portrait.tsx` (photo / silhouette / illustration), `lib/game-data/portraits.{ts,json}` and `scripts/fetch-portraits.mjs`; `OfficeBoard` (dnd-kit) in the cabinet and the team (drop → reshuffle preview), `placeInTeam`, `fitVerdict`.
*   Cockpit: `GameDashboard` rebuilt — header with `KpiStrip`, areas as a vertical tablist, the month as one stage (`MonthVoice`, briefing, move) with the situation at a glance; phone bar for "Monat beenden"; `MetricsSidebar` and `ElectionBarChart` removed.
*   Docs: changelog, design system (narrator and press, election night, portraits and DnD, maps, cockpit), data model, architecture, roadmap, gap register (G27, G31, new G32, engineering debt), README.

### Verification

*   `npx tsc --noEmit`, `npm run lint` clean; Vitest 355 tests (59 files); Playwright 4/4 on a production build (the first flow now drags a person into an office, visits the Länder area and checks the month's narration).
*   Screenshots: idea mode with narrator, press and maps (light, dark, phone), election night (light, dark, phone), cabinet drag and drop, the cockpit (month, Länder, team; light, dark, phone).

### Context Handoff

*   **Branch**: `feature/experience-redesign`, pushed; not merged.
*   **To try**: pull, `npm install` (new: `@dnd-kit/core`); "Regierung bilden" opens election night; in the game the cockpit (Länder area, drag a person in the Team area by its grip); with `.env.local` the narrator writes after every month. Portraits: run `node scripts/fetch-portraits.mjs` on a machine with network, check every match, commit `public/portraits/` and `lib/game-data/portraits.json`.
*   **Owner decisions needed**: portraits as licensed photos or silhouettes, never drawn likenesses of real people (recorded as "noch zu bestätigen"); still open from Sessions 38–39 (parties-slice kinds, `parties.*` start values, `PARTNER_AGENDA`, the coalition break as a process).
*   **Next Step**: an observed playtest of the new opening, cockpit and idea mode (G27); procedural routes in the idea mode (G31); Landtag elections and more map modes (G32); a desktop app (Tauri) later.

