# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here; the full history up to Session 18 is in git: `git show efdba4e:docs/sessions/session_log.md`; Sessions 20–33 (vision as benchmark, Milestone 1 causal core, coalition talks, own goals, M1 closure, the legislative process, the fiscal core, distribution and Karlsruhe, money and Europe, the bill workshop, disposition × situation, Codex's review of the M2 alpha, player experience in the vision, the Lagezentrum and model values) and Sessions 34–36 (up to persons as actors) are in the history of this file.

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

---

## Session 41: Coalition Phase, Chief of Staff, Election Night in Scenes and the Rule Smith (Oct 15, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: The owner's playtest feedback: rebuild the coalition phase ("how is this all the same???"); make the AI connection say what fails; "Ich möchte …" as an adviser with free-text answers; then "best of both worlds" with the design canvas — election night in scenes and the month's decision first.

### Work Log

*   Coalition phase on the new design: `CoalitionFrame` (steps in words), `InvitationScene` (options and invitation merged), `AgreementScenes`; restyled mandate, talks, agreement, team.
*   AI connection: OpenAI's 429 read (which limit, wait, too large); one short wait-and-retry on per-minute limits; stale test status cleared after a model answer.
*   "Ich möchte …" voiced by the chief of staff (one model call, the Game Master behind her; decision and reasons in the changelog); free-text answers to her questions; narration drops headlines naming people the facts do not name; plainer press disclaimer.
*   Election night in scenes (`nightStory`, `landStory`, map mode `result`, the call into the invitation); sourced 2025 data (strongest party per Land, turnout, SPD's earlier low).
*   The month's lead: the pending decision or the motions with a real choice above the press and the briefing ("Auch auf dem Tisch").
*   Vision revisited (owner: "revisit the product vision"): pillar 1's biggest gap → M4 begun: the rule smith at the data level (`lib/modules/rule-smith.ts`, `world/extensions.ts`, log entry `extension`, `RuleSmith.tsx`), in the chief of staff's reading and the idea mode; grown rules listed in "Lage & Akteure"; the idea mode's start as in the canvas.
*   Docs: changelog (owner decisions), design system, architecture, data model, module spec 01, gap register G12, README.

### Verification

*   `npx tsc --noEmit`, `npm run lint` clean; Vitest 370 tests (60 files); Playwright 4/4 on a production build.
*   Screenshots of every new scene (light, dark, phone); the design canvas rendered locally for comparison; the rule smith with a stubbed model (a chatbot ban: blocked by the Union in the coalition committee, priced by the bargain search).
*   No live model run of the rule smith yet (the owner's key): the prompt is untested against a real model.

### Context Handoff

*   **Branch**: `feature/experience-redesign`, pushed; not merged.
*   **To try**: pull, `npm run dev`; "Regierung bilden" opens election night in scenes; in the month, decisions lead. With `.env.local` (note the leading dot) the chief of staff answers "Ich möchte …".
*   **Owner decisions needed**: the `extension` log entry (recorded "noch zu bestätigen"); unchanged from Session 40 otherwise.
*   **Next Step**: a live run of the rule smith with the owner's key (do drafts stay plausible and in scale?); the next rule-smith slices — new issue dimensions with every actor's position, new actors and assumptions, procedures as routes (G11, G31); an observed playtest (G27).

## Session 42: Office and Mandate, Readable Routes, an Eval for the Game Master (Oct 15, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: The owner's requests after the first live run of the rule smith: make the idea mode's routes understandable; research which parties separate party office and government office or mandate, model it faithfully and make it changeable; let the agent test with the model itself.

### Work Log

*   Research (sources in the changelog): Greens separate chair and government office or group chair (8 months' transition; one third MPs, since July 2026 one half); Linke: no majority of mandate holders on the board; SPD, CDU/CSU, AfD: no separation (the SPD debates it).
*   Party statutes `office_separation_<party>` with `Institution.party`; the SPD chair may hold a second office (formation, reshuffle, a won contest) unless the statute bars it; costs and benefits as model values; `PeopleState.incompatibility` and the transition period in the `personnel` mechanic; other parties' statutes refused for SPD bills and hidden from the workshop; team panel, cockpit and assignment dialog show one diary per person; "Amt und Mandat in den Parteien" in "Lage & Akteure".
*   Idea mode routes: one-line headline per route, a bargain named by its prices, duplicates merged, details behind "Was genau im Entwurf steht"; units with their own range said once.
*   Rule smith: no ordinance for new rules (Art. 80 GG), rule contents not activities.
*   `evals/` with `vitest.eval.config.ts`: `npm run eval` (recorded/synthetic answers, a parser regression), `npm run eval:live` (real model, report in `evals/reports/`, `EVAL_RECORD=1` records).
*   Docs: changelog, data model, architecture, testing strategy, roadmap, gap register G33–G35.

### Verification

*   `npx tsc --noEmit`, `npm run lint` clean; Vitest 378 tests (61 files) plus the eval (8 cases on synthetic answers); Playwright 4/4 on a production build.
*   No live model run from this session: the cloud environment's network allowlist blocks `api.openai.com` (403), and a network secret added mid-session did not reach the running session. The owner set it up for another session.

### Context Handoff

*   **Branch**: `feature/experience-redesign`, pushed; not merged.
*   **To try**: pull; "Lage & Akteure" → "Amt und Mandat in den Parteien"; at the formation pick the chair for a ministry ("zusätzlich zum Parteivorsitz"); in the idea mode, "Die SPD soll Parteivorsitz und Ministeramt trennen" (needs the model) or the workshop's "Trennung von Amt und Mandat (SPD)".
*   **Live eval**: in a session where `api.openai.com` is reachable (network secret on the environment), run `EVAL_RECORD=1 npm run eval:live`, read `evals/reports/…-live.md`, commit `evals/recorded/`.
*   **Owner decisions needed**: `Institution.party`, `PeopleState.incompatibility` and the three double-role model values (recorded "noch zu bestätigen"); the `extension` log entry (Session 41).
*   **Next Step** (proposed): the EU legislative procedure (Commission, Council by qualified majority, Parliament) so that EU ideas stop being approximated as German law (L1, the chatbot ban); then an emergent statute debate (G34: wings with views on party organisation, a statute motion as a person's action — a new action kind, needs approval); procedural routes in the idea mode (G31).

