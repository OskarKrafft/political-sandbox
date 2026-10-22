# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here; the full history up to Session 18 is in git: `git show efdba4e:docs/sessions/session_log.md`; Sessions 20–33 (vision as benchmark, Milestone 1 causal core, coalition talks, own goals, M1 closure, the legislative process, the fiscal core, distribution and Karlsruhe, money and Europe, the bill workshop, disposition × situation, Codex's review of the M2 alpha, player experience in the vision, the Lagezentrum and model values) are in the history of this file.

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
