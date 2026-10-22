# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here; the full history up to Session 18 is in git: `git show efdba4e:docs/sessions/session_log.md`; Sessions 20–33 (vision as benchmark, Milestone 1 causal core, coalition talks, own goals, M1 closure, the legislative process, the fiscal core, distribution and Karlsruhe, money and Europe, the bill workshop, disposition × situation, Codex's review of the M2 alpha, player experience in the vision, the Lagezentrum and model values, the team and the 2025 start values, the Game Master's first slice) are in the history of this file.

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


---

## Session 39: Game Master Performance Measured (Oct 22, 2026)
**Status**: COMPLETED
**Agent**: Claude Code (Chief Architect + QA)
**Goal**: Measure what the month end actually waits for, and whether a cheaper setting keeps the Game Master's judgement.

### Work Log

*   **Correction first.** An earlier live playtest in this session line ran against
    `main` @ `d2ac40d` (27 December 2025) and therefore tested a stale tree. Its
    findings on the missing simulation UI, the missing Tailwind install, the lint
    errors and the missing input cap are all resolved on the current head; its
    finding on unstable metric deltas from the analyst is moot, because the
    analyst returns an interpretation and no metrics (AGENTS.md Section 8,
    vision 11.2). That report has been removed again rather than kept as a
    superseded document; it is in git history at `4cc40a0` and `e650725`.
*   **Second correction.** That session also worked from the pre-merge `CLAUDE.md`
    and never read `AGENTS.md`, so it missed the review naming convention, the
    English-for-docs rule and the changelog duty. Fixed in this entry.
*   **Health of the current head** before measuring: `npm run build`, `npm run lint`
    and 314/314 Vitest tests green; played in the browser from the landing page
    through the coalition talks (CDU+SPD, member vote 83 %, stability 72), the
    cabinet and the goals to month 5 of 56 with no console errors.
*   **Merged `feature/m3-game-master` into `main`** (owner asked). `main` had stood
    since December 2025 and was an ancestor of the branch, so nothing was lost; the
    merged tree is identical to the branch's.
*   **Measurement.** Four real Game Master payloads captured from a running game and
    frozen (3× `persons` with 38 persons and 4 parties, 1× `judge`). The effort level
    is set per request by header, all four levels run back to back on the same
    payload, order rotating, so environment drift hits every level alike. 48 latency
    and 77 token measurements, no failures. Report:
    `docs/reviews/20261022_measurement_game_master_performance.md`.

### Key Findings

*   **86 % of the Game Master's generated tokens are reasoning tokens**, for JSON
    answers of 119–650 tokens. `reasoning_effort` is set on none of the three LLM
    routes, and `default` measures the same as `medium` for `gpt-5-mini`: the route
    runs the most expensive sensible setting today.
*   **A month end blocks for 23 s (median).** Over 56 months that is about 21 minutes
    per campaign — against pillar 10 this hits acceptance criteria 2 and 4 of
    Section 11.5 directly, because the month report sits behind the wait.
*   **`low` halves the wait** (23.3 s → 8.5 s median, 0.43× paired) and tracks
    `default`'s behaviour.
*   **`minimal` is not recommended** although 6.3× faster: it stops choosing. Where
    the limits allow two statements and every other level returns exactly two, it
    returns eight — every person with a motive, Reichinnek, Weidel and Wüst side by
    side. `monthlyCaps().admit()` caps that, but then list position decides instead
    of the Game Master. On the `judge` payload it returns judgements where `default`
    abstains in all three runs.

### Verification and limits

A first, block-wise sweep suggested `minimal`; its repeat run contradicted itself
(19–58 s for the same configuration) because the environment drifts. Those numbers
were discarded and the experiment rebuilt interleaved. Three repeats per cell is
little: the token finding is solid, the behaviour finding is a strong signal, not a
proof. A bot run over several seeds should confirm that the figures do not move
against `default` before the setting changes.

No gameplay code was changed. The instrumentation ran in a separate worktree and
was reverted.

### Context Handoff

*   **Branch**: `claude/laughing-edison-aja95s` (docs only), `main` now carries M2 and M3.
*   **Owner decisions needed**: whether to set `reasoning_effort: 'low'` on
    `/api/game-master` (patch in the report, Section 5.1) and whether the month
    report should stop waiting for the Game Master at all (Section 5.2) — the
    larger lever, and an architecture question rather than a setting.
*   **Next Step**: the observed playtest of the parties that Session 38 left open
    (`docs/playtesting/private-alpha.md`); it needs the owner, not an agent.

---

## Session 40: The Game Master in the Background and Reading the World's Law (Oct 22, 2026)
**Status**: COMPLETED
**Agent**: Claude Code
**Goal**: The owner: "just keep pushing towards the product vision". Close Session 39's open decisions (effort, the blocking month end), run the first live evaluation of the GM, and take the next M3 step the evidence points to.

### Work Log

*   **Effort** (`a8eee4b`): `reasoning_effort` `low` by default on `/api/game-master` (`GM_EFFORT`), part of the request hash and logged as `effort` in the provenance.
*   **Background calls** (`110afc7`): `lib/game-master-month.ts` asks when the month opens and, debounced, after each change of the world, only for what is new (`personsRequest(world, asked)`: persons who chose are left out, offered options stay offered, remaining limits, `earlier[]`); the month end settles only what is on its way. `loggedPersons` reads several `persons` entries a month in log order (mechanics, month report). Failed persons calls are forgotten twice a month at most; answers for another month are dropped. The dashboard shows "Der Game Master wägt im Hintergrund ab."; e2e checks of the last input ignore GM records.
*   **Tooltips through a portal** (`b62fa64`): the React DOM-nesting warning in the glossary test is gone.
*   **Live evaluation** (report `docs/reviews/20261022_evaluation_game_master_live.md`; scripts in the scratchpad, not committed; about 1.30 USD): campaigns at `low` and `medium` against rules-only on seeds 3 and 8 for 24 months; ten free-text intents. Month-end wait 0.4 s median at `low`; outcomes unchanged against `medium`; `medium` cannot hide in the background (25 s calls, timeouts).
*   **M3, fourth slice** (`25c9299`): the GM reads with the world's law — `gmLaw` puts procedures with stages and legal basis, rules' bases, the court's review standards and what the world models into the vocabulary; the prompt cites from it, reports only real gaps, shows each move's layout; `normalizeMove`/`normalizeAnswer` accept the layouts seen live and cut long texts; anchors given as references resolve to citations (`citations`); the panel tells the world's citations from the GM's own (`anchorSources`); the persons' prompt states "one voice per party and side". Live: 10/10 readings, 52 moves kept and 3 dropped (34 and 18 before), L1 anchors exactly as the vision lists them; statements dropped by the limit 25 % → 0 % in a 12-month re-run.
*   Docs: changelog, data model (Section 5 contract rows, the background calls, the fourth slice, persons as actors, Section 6), architecture, roadmap (stale status fixed, fourth slice), gap register (stale status fixed, G11 narrowed, GM call and background debt), testing strategy (live evaluations), design system (v0.6), playtest guide, README (`GM_EFFORT`).

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean; Vitest 324 tests (49 files).
*   Production build and Playwright 3/3 on the final code, with the preinstalled Chromium (the pinned Playwright 1.64 expects a newer browser build than `/opt/pw-browsers` has; a local config in the scratchpad pointed `executablePath` at `chromium-1194`). No screenshots of the two small UI changes (the background status line, the anchors line); both sit in wrapping text.
*   Live runs replayed exactly from their logs in every arm.

### Context Handoff

*   **Branch**: `claude/funny-brahmagupta-5qoqyh`, pushed; not merged (`main` is at `fa51f5a`).
*   **Owner decisions needed** (changelog): the contract additions (`procedures`, `laws`, `world`, `persons[].ministry`, `earlier`, `effort`) and several `persons` entries a month; whether office holders may speak publicly against their own government's bills, and at what cost; whether a reading's 13 s needs a progress view or streaming; older items unchanged.
*   **Next Step**: the observed playtest (G27; parties, persons and the GM — the guide is updated), now without the month-end wait. Then the next M3 step: wings and interest groups choosing from their action spaces (G21, L5), parties that bargain (G17), or the GM's procedural routes (G11).

