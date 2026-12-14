# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here; the full history up to Session 18 is in git: `git show efdba4e:docs/sessions/session_log.md`; Sessions 20–33 (vision as benchmark, Milestone 1 causal core, coalition talks, own goals, M1 closure, the legislative process, the fiscal core, distribution and Karlsruhe, money and Europe, the bill workshop, disposition × situation, Codex's review of the M2 alpha, player experience in the vision, the Lagezentrum and model values) Sessions 34–43 (up to the cockpit, election night, the rule smith, office and mandate, and the measurement of the Game Master) Sessions 44–45 (the Game Master in the background, one branch for everything) Sessions 46–48 (a first month a newcomer can read, delegation, elections as milestones) Sessions 49–50 (the rules of competition, a new party out of a wing in revolt) Sessions 51–52 (Landtag elections, a world that grows with its assumptions and issues) Sessions 53–54 (the fear scenario's checks, a richer economy, a calibrated electorate, litmus and CI, social insurance and Land politics) and Session 55 (the month as decisions, every party playable, changeable procedures) are in the history of this file. Sessions 39–42 ran on `feature/experience-redesign`, Sessions 43–44 on `main` and `claude/funny-brahmagupta-5qoqyh` in parallel (both lines numbered from 39 at first; renumbered when they were merged on October 23).

---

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

## Session 57: Save Games and a Feedback Channel Inside the Game (Oct 28, 2026)
**Status**: COMPLETED
**Agent**: Claude Code
**Goal**: The owner's request of October 28: "start and continue, resume games" — save games as part of playability (the owner's go to add them to the vision) — and "a channel … to give player feedback … directly in the playthroughs".

### Work Log

*   Vision 9.1 gains **Saves and continuity** (owner's decision), 11.5 a sentence on capturing feedback with its moment.
*   The library of saves (`lib/saves/library.ts`, IndexedDB `mehrheiten`): `GameState.gameId`/`startedAt`, each game's autosave under its id (`useAutosave`: 0.8 s after a change, at once when the page is hidden), save points, loading that saves the game in play first and runs the store's migration, save files (`mehrheiten-spielstand` v1, imported as a new game), persistent storage requested with the first save point. Screens: "Spielstände" in the game, "Weiterspielen" on the landing page, "Zur Startseite" that deletes nothing (was "Spiel zurücksetzen"), the recap "Wo Sie stehen" after loading or three hours away (`ResumeRecap`).
*   Playtest notes (`lib/feedback/notes.ts`, `components/feedback/PlaytestNotes.tsx`): the "Notiz" button on every screen and Alt+N; text, six labels, voice notes (MediaRecorder), the moment (game, month, role, screen, detail level, seed, last chronicle entries) and a save point of it; transcription on request (`/api/feedback/transcribe`, `TRANSCRIBE_MODEL`); export as one file with recordings and save points; `npm run feedback:report` writes `bericht.md` with the audio and save files beside it. Guide: `docs/playtesting/private-alpha.md`, first section.

### Verification

*   `npx tsc --noEmit`, lint clean; Vitest 619 (105 files; new: `lib/saves/saves.test.ts`, `components/saves/Saves.test.tsx`, `lib/feedback/notes.test.ts`, `components/feedback/PlaytestNotes.test.tsx`, `app/api/feedback/transcribe/route.test.ts`); production build and Playwright (the alpha path now leaves for the start page, reloads and continues the same game through the recap).

### Context Handoff

*   **Branch**: `claude/funny-brahmagupta-5qoqyh`; `main` at `3adc001` — the commits since need the owner's approval to merge.
*   **Owner decisions needed**: the "Noch zu bestätigen" items of October 27 and 28 (changelog), now with `GameState.gameId`/`startedAt`, the save and notes file formats; accounts and saves on a server (architecture B.7: provider, hosting, data protection) when playtests move to several devices or players.
*   **Next Step**: the owner's playtest with notes (Alt+N), exported and turned into a report in `docs/playtesting/notes/<date>/`; agents read it next session. Open threads as in Session 56, plus G44 (accounts, sync, the recap's commitments).

## Session 58: The Polish Round Before the Playtest (Oct 28, 2026)
**Status**: COMPLETED
**Agent**: Claude Code
**Goal**: The owner: before the playtest the game should look and feel great, its stats should be intuitive, its language concise, and it should introduce its dynamics.

### Work Log

*   Audit: 39 screenshots of the newcomer's path (production build, seed 42) → bare numbers in the header, a silent month change, a list as the month's report, ten empty offices, a data wall at „Einfach“, jargon.
*   Vision 9.2: „Look and feel are part of done“ (owner's decision). Design system: „The polish round (October 28, 2026)“.
*   Built: gauges with words, danger lines from the actors' thresholds and explanations (`KpiStrip`, `cockpitKpis`); `lib/motion.ts` (count-up, change glow); the month turn (`MonthTurn`); the report as a scene with `monthVerdict`; the cockpit tour (`CockpitTour`, `uiPreferences.tourDone`); the Bundesrat bar; team dots explained; budget folded at „Einfach“; the team prefilled; monogram portraits; plain wording (advisers, negotiation, mandate, goals, „Parteibasis“); tab fade, card lift, button press; the note tab at the left edge; the header's gauges in their own row below 1400 px.

### Verification

*   `npx tsc --noEmit`, lint clean; Vitest 622 in 106 files; production build and Playwright 7/7 (the alpha path walks the tour; the accessibility sweep checks the tour; the campaign runs with reduced motion, 2.0 min instead of 2.7); screenshots at 1440, 1280, 1024 and 390 px, light and dark.

### Context Handoff

*   **Branch**: `claude/funny-brahmagupta-5qoqyh`; `main` at `3adc001` — the commits since need the owner's approval to merge.
*   **Owner decisions needed**: the „Noch zu bestätigen“ items of October 27 and 28.
*   **Next Step**: the owner's playtest with notes (Alt+N). Open polish: the „Jetzt entscheiden“ card for motions at „Einfach“ is still large; the opposition's month at „Einfach“; the idea mode has not had this round.

## Session 59: Choosing the Models, and Analysis That Points to a Move (Oct 28, 2026)
**Status**: COMPLETED
**Agent**: Claude Code
**Goal**: The owner: pick the model behind each AI role (Game Master, media, …) without timeout trouble for slower, better models; and make every screen actionable — the analysis should point the player to a political move, with top-notch data presentation.

### Work Log

*   AI settings (`lib/modules/ai-settings.ts`, `lib/store/aiSettings.ts`, `components/settings/AiSettings.tsx`, `/api/models`): per role a model, a thinking effort and a test; waiting time 2–15 min (default 5, `GM_TIMEOUT_MS` 300000, routes `maxDuration` 900); "Nicht länger warten" at the month end. Options are validated per request (`readAiOptions`) and stay in hash and provenance, so replays are unchanged.
*   Actionability audit: the player's question per screen (design system, "Actionable analysis and the AI settings").
*   Situation assessment (`lib/game-engine/insights.ts`, read-only): goals against the needed pace, danger lines with months left, failing own bills with the talk that counts, the debt brake, the Bundesrat, Landtag elections, issues against competence; cards only by the six-month forecast (≤3 candidates, two numbers), made one per tick after paint and kept per world (measured: 0.9 s in one block before, now 4 ms for the findings and steps of about 0.2 s). `leverFor` per number; `issueStandings`.
*   Screens (`components/cockpit/Insights.tsx`): "Was die Lage von Ihnen verlangt" in the month, the gauge popovers, "Als Nächstes" in the report, the dossier heads; "Was diese Zahl jetzt bewegt" in "Warum?"; a competence dumbbell per issue in the Lagebild; "Den Game Master fragen" fills "Ich möchte …" once.
*   Live check through this environment's key: 34 usable models listed; the Game Master's reading in the cockpit came from the chosen model (`gpt-5.4-mini` low: 7 s; `gpt-6.1-terra` high: 20 s), the background persons call too. Fixed on the way: GPT 6 models were not recognised as thinking (effort silently dropped), dated snapshots and Responses-only "pro" models cluttered the list, the error for an unusable model pointed only to `.env.local`, a refused effort is now named in the test result. In this container Node's fetch needs `NODE_USE_ENV_PROXY=1` and `NODE_EXTRA_CA_CERTS` to reach OpenAI.
*   Docs: README (AI settings, Lagebeurteilung), architecture, data model (AI options, the assessment as a projection), design system, changelog (two entries with "Noch zu bestätigen"), gaps G45 and G46.

### Verification

*   `npx tsc --noEmit`, lint clean; Vitest 645 in 111 files; production build and Playwright 7/7 (the accessibility sweep caught the dossier heads' heading order, fixed); screenshots of the month, "Warum?", Lage (light and dark) and Länder at 1440 px and a phone.

### Context Handoff

*   **Branch**: `claude/funny-brahmagupta-5qoqyh`; `main` at `3adc001` — the commits since need the owner's approval to merge.
*   **Owner decisions needed**: the „Noch zu bestätigen“ items of October 27 and 28 (now also `useAiSettings`, the request fields `model`/`effort`/`timeoutMs`, `/api/models`, the five-minute default, the `Insight` types); whether another provider (e.g. Anthropic) should get an adapter (G46).
*   **Next Step**: the owner's playtest with notes (Alt+N), trying a few models. Open: findings for the opposition's month and for income and economy goals; the advisers (G28) and the assessment (G45) as one adviser model; the red lines in the Lagebild still a list.


## Session 60: Main Brought Up to Date Before the Playtest (Dec 3, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: The owner asked where the project stands, then approved bringing `main` up to date so the playtest runs on the current version.

### Work Log

*   Status check: nothing pushed since November 2. `main` (`40db5a3`, October 28) already carried Sessions 56–59 (merged by the owner after October 28, although their handoffs still name `3adc001`); only the notes export fix (`afdb6e4`, November 2, after the owner's first short playtest found no exported file) was still on `claude/funny-brahmagupta-5qoqyh`.
*   `main` fast-forwarded to `afdb6e4` (owner's approval, December 3). The owner's local checkout was still on `feature/m3-game-master` (October 14) and was switched to `main`.

### Verification

*   `npx tsc --noEmit`, `npm run lint` — clean; Vitest 647 tests (111 files). No browser run (the fix was checked in Chromium on November 2).

### Context Handoff

*   **Branch**: `main` (everything is merged; `claude/funny-brahmagupta-5qoqyh` equals `main` up to this entry).
*   **Owner decisions needed**: the „Noch zu bestätigen“ items of October 27 and 28 and November 2 (changelog); G46 (another provider).
*   **Next Step**: the owner's playtest with notes (Alt+N); "Alle exportieren" or "Als Text kopieren", then `npm run feedback:report` into `docs/playtesting/notes/<date>/`. Open threads as in Session 59.


## Session 61: AI Playtester Personas (Dec 4, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: The coordinator, on the owner's "keep pushing": personas that play the real game in a browser on a phone, including the new idea entrance, and write structured reports with screenshots; one command; a digest for the backlog and `now.md`; one run against `main`.

### Work Log

*   `playtest/personas/`: `personas.mjs` (five personas), `agent.mjs` (prompts, zod contracts for step, report and digest, Markdown digest, phone gallery), `run.mjs` (server, Playwright on 390×844 with touch, labelled controls, the loop, reports, clustering, `--publish`, `--render`), `agent.test.ts` (11 tests).
*   First run against `c78ede5` with the live Game Master: digest in `docs/playtesting/personas/2026-12-04/`; the lead checked the themes on the screenshots and wrote them into `now.md`.
*   Docs: `feedback-loop.md` (section 4), `testing_strategy.md`, `AGENTS.md` commands, gap G47, changelog.

### Verification

*   `npx tsc --noEmit`, lint clean; Vitest (the persona contracts); two live runs (one persona, four steps; all five).

### Context Handoff

*   **Branch**: `claude/project-thread-ox9xqk`, merged to `main`.
*   **Runs**: three persona runs (December 4) compared in `now.md`; taps without effect 21 → 1 after the fixes on `main`, waiting on the models (idea reading ~40 s, Game Master ~30 s) is the theme left for all five.
*   **Next Step**: show the world's answer before the model's (the reading and the Game Master must not block the next screen), then run `npm run playtest:personas -- --publish` again and compare.


## Session 62: Opposition as a Full Role (Dec 4, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: Self-play found an opposition player met almost no decision in two years. Make opposition meaningful, fun and instructive: motions, Bundesrat leverage, media pressure, coalition-breaking pressure — built on the lead's `oppositionBillDilemma`, not redone.

### Work Log

*   The government the opposition presses is a coalition with a mood of its own: `coalitionPair` (`world/formation.ts`), the coalition mechanic for a pair without the player (grudges both ways, `courted`, the coalition committee conceding, no exit in the last six months), satisfaction and stability defined at formation.
*   AI governments no longer block themselves: anticipation screens a governing party's bills with the partner's own assessment, every 3 months (also kept the month at ~0.3 s).
*   Koalitionszwang (`coalitionStrain` in `voteConsequences`); five situations in `lib/game-engine/opposition.ts` / `lib/game-data/opposition-events.ts`; `nextDilemma` and `dilemmaFor` wired; cockpit, month verdict, insights and delegation stops from the opposition's side (`Kpi.inverse`).
*   Tests: `lib/game-engine/opposition.test.ts` (10), Campaign and delegation tests adjusted. Docs: data model (Section 2.2), changelog, G48, now.md.

### Verification

*   `npx tsc --noEmit`, lint clean; Vitest 664 in 114 files (before merging `main`'s personas); `npm run bench` green; self-play 48 months for five parties × 2 seeds × 2 strategies without errors (p95 ≤ 511 ms).

### Context Handoff

*   **Branch**: `claude/project-thread-xf16kp`, merged to `main` on green CI.
*   **Current State**: opposition 3.3–5 decisions a year; AI governments can fall; calibration values are estimates (changelog, G48).
*   **Next Step**: a persona playtest as an opposition player; tell the wedge's outcome as a scene; the AfD's thin opposition game; court challenge and constructive vote of no confidence as moves.

## Session 63: AI Answers in Seconds (Dec 4, 2026)
**Status**: COMPLETED
**Goal**: Cut the 30–40 s AI waits the personas hit on every run (idea reading and Game Master turns).
### Work Log
*   Measured the same 38 KB reading request across models: `gpt-5-mini` low 55 s, `gpt-5.4-mini` low 3 s (14/14 live evals). `DEFAULT_MODEL` is now `gpt-5.4-mini`.
*   Idea mode asks the Game Master for the next turn while the player reads (prefetch from the experience thread's 401efa7, with a store test); the turn waits at most 20 s.
*   Persona run 4: longest wait 40–45 s → 10 s, wait actions 55 → 22. The top themes are now content (the blocker in one sentence, quiet months, jargon).
*   Instant world read before the reading and streaming were not built: at ~3 s they do not pay off (changelog).
### Context Handoff
*   **Branch**: `claude/project-thread-ox9xqk` (merged to main via PR)
*   **Current State**: Default model switched; check that `GM_MODEL` on Vercel does not pin the old model.
*   **Next Step**: The content themes from run 4 in now.md.

## Session 64: Experience Pass for the Phone (Dec 3–4, 2026)
**Status**: COMPLETED
**Goal**: Act on the owner's ballot answers and the persona runs: du, words before numbers, a lighter first minute, readable idea mode on a phone.
### Work Log
*   Du everywhere; `numbers()` markers folded by `GlossaryText`; red lines and a deal's prices in words; terms explained on tap.
*   Idea mode: plain routes, debrief with a stamp, one-sentence failure reason, quiet months folded, gap notes behind a tap.
*   Campaign: start-page jump, the mandate as one proposal, quotes as speech bubbles. Live link fixed (`…-git-main-…`), ballot cards c12–c14.
### Context Handoff
*   **Branch**: `claude/faces`, merged to `main` (77183ff) on green CI.
*   **Current State**: all tests green (677 Vitest, 7 e2e); owner's answers to c12–c14 pending on the ballot page.
*   **Next Step**: read the ballot; faces on election night and in the campaign feed; the wedge's outcome as a scene.

*   **Next Step**: see Session 65.

## Session 65: Opposition Playable From the Start Page (Dec 4, 2026)
**Status**: COMPLETED
**Agent**: Claude
**Goal**: The coordinator's go after PR 4: a persona test as an opposition player, the wedge's outcome as a scene, a ballot card.

### Work Log

*   The wedge vote as a scene (`wedgeScene` in `world/parties.ts`).
*   New persona Selin (`playtest/personas/personas.mjs`); three runs with Jonas. Fixes from them: the start page names the opposition, the tour card stays on screen and a tap beside it ends the tour, opposition wording in the welcome dialog and the goals, the action menu's „Parlament“ deck with government-only plans folded away (`MenuEntry.governmentOnly`), party-neutral card texts.
*   Digest of run 3 published to `docs/playtesting/personas/2026-12-04_0424/`; findings in now.md.

### Verification

*   tsc, lint clean; affected suites green (140 tests); PR CI.

### Context Handoff

*   **Branch**: `claude/project-thread-xf16kp` (second PR after #4).
*   **Next Step**: team assignments for an opposition (talks with another group, an Anfrage); the first opposition situation in month 2; then a persona run that reaches month 4.

## Session 65: Retention hooks and persona run 5 (December 4, 2026)
**Status**: COMPLETED
**Goal**: Keep going overnight on the first minutes and retention; measure with personas.
### Work Log
*   After the debrief: „Noch eine Idee?“ (three examples plus „Eigene Idee schreiben“) and „Ergebnis teilen“; the election-night caller has a portrait (`360c485`).
*   Persona run 5 on that build: "would return" 6.2 (best so far). Fixed what it found (`bb801d4`): numbers button „wie viel?“ instead of „123“, `reasonWords` for a no without a red line, the stamp follows the failure sentence, a new idea clears the previous run at once.
### Context Handoff
*   **Branch**: all on `main` (`bb801d4`).
*   **Current State**: green CI; now.md has run 5 in the comparison table.
*   **Next Step**: faces and quotes in the campaign feed; the Game Master's turn after a bill is tabled (~20 s in run 5); read the owner's ballot answers c12–c14.

## Session 66: The Opposition's Team at Work (December 4, 2026)
**Status**: COMPLETED
**Goal**: Give the team real work in opposition (talks with another group, Kleine Anfragen) and bring the opposition's first situation to month 2.
### Work Log
*   Two new assignment kinds `group` and `inquiry`, only in opposition, through existing acts (cooperation interaction; a conflict story about the government with its own course); dialog, Game Master contract, advisers.
*   Self-play showed monthly courting toppled the government alone in ten months: `courted` now saturates (tanh).
*   First opposition situation in round 2 (`FIRST_OPPOSITION_ROUND`).
### Context Handoff
*   **Branch**: `claude/project-thread-xf16kp` → PR to `main`.
*   **Current State**: Vitest, lint and types green; changelog, data model 2.10, G48 and now.md updated.
*   **Next Step**: persona run with Selin to check whether opposition play now holds; the AfD's thinner game.

## Session 69: Cutting the OpenAI Bill (December 4, 2026)
**Status**: COMPLETED
**Goal**: Find what spent ~6.3 M tokens since December 2 and cut cost without losing quality.
### Work Log
*   Persona runs were the driver (nine runs overnight, ~3.4 M tokens in the published digests) plus the Game Master each run triggers (~half again).
*   The screenshot goes to the persona model at phone size (~430 tokens instead of ~1,600): −35 % per step.
*   Cost per call priced (`usageCost`), shown per persona and per run in the digest; the server logs the Game Master's usage (`MODEL_USAGE_LOG`); `PERSONA_BUDGET_USD` (default 1.50) caps a run.
*   `prompt_cache_key` per task; measured that caching gives 0 cached tokens for our calls (shared system prompt only), so no prompt reshuffle.
*   Cost rules for every agent in now.md.
### Context Handoff
*   **Branch**: `claude/project-thread-lzbakw` → PR to `main`.
*   **Current State**: Vitest, lint and types green; two 8-step runs measured (mini $0.06, nano $0.04 with Game Master).
*   **Next Step**: shrink the Game Master's requests (interpret ~10 k, persons ~6 k input tokens per call) if its share stays large in the digests' cost lines.

## Session 67: Opposition Persona Run and the AfD Behind the Firewall (December 4, 2026)
**Status**: COMPLETED
**Goal**: Run Selin (opposition) and Jonas on the new opposition assignments, fix what they find, and give the AfD a livelier opposition within the firewall.
### Work Log
*   Persona run 6: Selin stuck on a disabled „Auftrag erteilen“ while the month-2 situation waited → the dialog names the decision and offers „Zur Entscheidung“.
*   Firewall motions (`firewall:` family) for a party behind every government firewall; scene and press story about the chancellor's party. AfD 5 → 8 situations in two years.
*   Persona publish no longer overwrites another run's digest.
### Context Handoff
*   **Branch**: `claude/project-thread-xf16kp` → PR to `main`.
*   **Current State**: Vitest 694, lint and types green; changelog, data model, G48, now.md updated; digest in `docs/playtesting/personas/2026-12-04_0911/`.
*   **Next Step**: Selin again after the dialog fix; court challenge and constructive vote of no confidence as opposition moves.

## Session 68: The Firewall as a Setting, and No Dead Button While a Decision Waits (December 4, 2026)
**Status**: COMPLETED
**Goal**: Run Selin again, fix what she finds, and make the firewall a player setting.
### Work Log
*   Persona run 7: Selin stuck in the bill workshop behind a pending decision → `decisionFirst` text for every blocked move, „Zur Entscheidung“ in the workshop; placeholder „zum Beispiel: …“.
*   Assumption `firewall` (holds / bends / gone) read through `cooperationWith`; firewall scene tells holds, coalition discipline or broken.
### Context Handoff
*   **Branch**: `claude/project-thread-xf16kp` → PR to `main`.
*   **Current State**: Vitest, lint and types green; changelog, data model 2.5, G48, now.md updated; digest in `docs/playtesting/personas/2026-12-04_0934/`.
*   **Next Step**: Selin again; court challenge and constructive vote of no confidence as opposition moves.

## Session 69: The Month's Button Leads to the Waiting Decision (December 4, 2026)
**Status**: COMPLETED
**Goal**: Persona run 8 with Selin on the merged firewall/decision-first build; fix what she finds.
### Work Log
*   Run 8: greyed „Monat beenden“ in another dossier while the month-2 situation waited → „Zur Entscheidung ↑“ switches to the month and scrolls to the card (header, phone bar, month end; team dialog and workshop too).
*   The tour in opposition: three steps instead of six, in the opposition's words.
### Context Handoff
*   **Branch**: `claude/project-thread-xf16kp` → PR to `main`.
*   **Current State**: Vitest, lint and types green; digest in `docs/playtesting/personas/2026-12-04_0957/`.
*   **Next Step**: Selin again; the empty „Warum?“ dossier in the first months.

## Session 70: „Warum?“ in the First Month (December 4, 2026)
**Status**: COMPLETED
**Goal**: Fill the empty „Warum?“ of the first month (persona run 8) without model calls.
### Work Log
*   The opinion, party and coalition mechanics explain the first step after a start with one driver `start` (the whole change); self-play fingerprints unchanged.
*   Persona runs paused on the owner's cost note, then resumed under the model-cost budget.
### Context Handoff
*   **Branch**: `claude/project-thread-xf16kp` → PR to `main`.
*   **Current State**: Vitest 700, lint, types green.
*   **Next Step**: model-free work for the opposition (court challenge, constructive vote of no confidence as moves); Selin again within the model-cost budget.

## Session 71: The Tour Ends at the Waiting Situation (December 4, 2026)
**Status**: COMPLETED
**Goal**: Quick persona check (Selin, $0.11) of the decision-first fixes; fix what it finds.
### Work Log
*   Selin 6/10: reached the first situation via „Zur Entscheidung“; the tour's last step still said „Monat beenden“ → names the waiting situation and ends at its card.
*   Measured that a court challenge would rarely arise in opposition (1 in 18 self-play games): not built.
### Context Handoff
*   **Branch**: `claude/project-thread-xf16kp` → PR to `main`.
*   **Current State**: Vitest, lint, types green; digest in `docs/playtesting/personas/2026-12-04_1103/`.
*   **Next Step**: show right after a vote what it set off in the coalition (Selin's remaining wish).

## Session 72: What a Move Sets Off (December 4, 2026)
**Status**: COMPLETED
**Goal**: Show right after a decision what it sets off (Selin's wish in quick check 9).
### Work Log
*   Card „Was das auslöst“ after a decision (vote outlook by group, forecast) until the month ends; opposition forecast metrics for pressure and the junior partner's unrest; Bundestag notes list the groups by vote.
*   Self-play fingerprints unchanged; the advisers' weights in opposition logged as engineering debt.
### Context Handoff
*   **Branch**: `claude/project-thread-xf16kp` → PR to `main`.
*   **Current State**: Vitest 708, lint, types green.
*   **Next Step**: a quick Selin check on the merged build (within the cost budget); the advisers' sign per role.

## Session 73: The Advisers Count From the Player's Side (December 4, 2026)
**Status**: COMPLETED
**Goal**: Close the debt "advisers' weights in opposition", then a quick Selin check.
### Work Log
*   `adviserWeights` (`briefing.ts`): role-dependent forecast weights; goals re-weight items by variable and direction (`forecastSources` in `forecast.ts`).
*   Self-play: SPD unchanged, opposition fingerprints changed as intended; all 24 self-play targets and perf hold (PR #14).
*   Quick check 10 (Selin, $0.11): 7/10. A set line was asked again and the decided card showed no vote → set lines compact with „Linie ändern“, vote outlook by group on line-setting decisions.
### Context Handoff
*   **Branch**: `claude/project-thread-xf16kp` → PR to `main`.
*   **Current State**: Vitest 712, lint, types, affected e2e green.
*   **Next Step**: Selin's remaining wishes: more direct opposition tools early, visible coalition conflict.

## Session 74: Opposition From the First Month (December 4, 2026)
**Status**: COMPLETED
**Goal**: Selin's wishes: direct opposition tools early, visible coalition conflict.
### Work Log
*   `opposition-cards.ts`: wedge motion, Aktuelle Stunde and offer to the junior partner as world-computed cards in the parliament's deck (`menuDecks`, `findCard(id, world)`).
*   Month report `coalition` section „Streit in der Koalition“; cockpit KPI for the junior partner's mood; dissent and initiative labels fixed.
*   Self-play: SPD unchanged; opposition fingerprints changed (the advisers play the new cards).
### Context Handoff
*   **Branch**: `claude/project-thread-xf16kp` → PR to `main`.
*   **Current State**: Vitest 718, lint, types, any-party e2e green.
*   Quick check 11: advisers never forecast the opposition cards; harness could not operate a select → both fixed (PR #17).
*   Quick check 12: 7/10, she played the offer to the SPD and saw its effect in the month report.
*   **Next Step**: the opposition's moves as big buttons at „Dein Zug“; a shorter way from election night to the first move; a visible chain from levers to a coalition break.

## Session 75: Pressure on the Coalition (December 4, 2026)
**Status**: COMPLETED
**Goal**: Selin's wishes from quick check 12: the opposition's moves as big buttons, the chain to a coalition break, a shorter way in.
### Work Log
*   `OppositionMoves` („Druck auf die Koalition“) at the top of „Dein Zug“: the three cards as big buttons with their lever (`LEVER`), above them `breakChain` (opposition.ts) — what weighs on the junior partner, its satisfaction and the conciliation line, the stability and the exit line.
*   Shorter way in: election night skippable from the countdown, a sticky start button in the goal setup, a two-step opposition tour.
*   Quick check 13 (Selin, $0.11): 5/10; the big buttons work (wedge played at once), but her own pending motion blocked a workshop draft on the same rule without her understanding it → the clash is named on the rule with „Regel herausnehmen“.
### Context Handoff
*   **Branch**: `claude/project-thread-xf16kp` → PR #19, merged December 7 (`49354a5`).
*   **Current State**: Vitest 727, lint, types, any-party / private-alpha / accessibility e2e green.
*   **Next Step**: right after an opposition move, show what it sets off in the coalition (the pending vote and the Koalitionszwang to come).

## Session 76: Handoff to ChatGPT/Codex (December 7, 2026)
**Status**: COMPLETED
**Goal**: Merge the open work and leave the repository ready for another agent to take over cold.
### Work Log
*   PR #19 merged on green. `now.md` now opens with a handoff section; `AGENTS.md` points to it and lists the self-play and quick-check commands.
### Context Handoff
*   **Branch**: none open; `main` at the handoff commit.
*   **Current State**: all green, nothing in flight.
*   **Next Step**: `now.md` → „Handoff to the next agent“, item 1 (show what an opposition move sets off).

## Session 77: What an Opposition Move Sets Off (December 7, 2026)
**Status**: COMPLETED
**Goal**: The handoff's first next step, done with the last budget.
### Work Log
*   `moveConsequences` (opposition-cards.ts), shown as „Was dein Zug auslöst“ in `OppositionMoves` after an opposition move.
### Context Handoff
*   **Branch**: `claude/project-thread-xf16kp` → PR #20 (with the handoff), merged on green.
*   **Current State**: all green, nothing in flight.
*   **Next Step**: `now.md` handoff, items 1 and 2 (one Selin quick check; numbers on the consequences).

## Session 78: Forecasts on the Opposition's Moves (December 7, 2026)
**Status**: COMPLETED
**Goal**: Handoff item 2: numbers on what an opposition move sets off.
### Work Log
*   `OppositionMoves` reads the advisers' cached forecast (`adviceFor`) and shows it on each move and after the move.
*   Opposition skips the detail-level dialog. Quick check 14: 6/10; the consequences moved above the chain; the wedge's capacity cost is the next problem.
### Context Handoff
*   **Branch**: `claude/project-thread-xf16kp` → PR #21.
*   **Current State**: all green.
*   **Next Step**: `now.md` handoff, item 1 (the wedge card's capacity cost).

## Session 79: What the Wedge Binds, a One-Tap Start (December 7, 2026)
**Status**: COMPLETED
**Goal**: Handoff items 1 and 3 after quick check 14.
### Work Log
*   The wedge card's preview names the capacity it binds; the opposition's goal setup starts with the first suggestion taken.
### Context Handoff
*   **Branch**: `claude/project-thread-xf16kp` → PR #22.
*   **Current State**: all green.
*   **Next Step**: `now.md` handoff, item 1 (capacity calibration for opposition motions; run the self-play suite).


## Session 80: Opposition Motions Bind Half (December 7, 2026)
**Status**: COMPLETED
**Goal**: Handoff item 1, the capacity calibration for opposition motions.
### Work Log
*   `billCost` takes `oppositionMotionShare` (0.5) of a government bill's cost in opposition; multi-round test; self-play suite 24/24.
### Context Handoff
*   **Branch**: `claude/project-thread-xf16kp` → PR #22.
*   **Current State**: all green.
*   **Next Step**: done in the same session: quick check 15 (first decision at step 12) and the decided card's coalition line with a jump to the open move. Next: `now.md` item 3.

## Session 81: The Majority Builder and the Daily Challenge (December 13, 2026)
**Status**: COMPLETED
**Goal**: Owner: "be very ambitious … great design and playability … creative, out of the box". Make finding a majority the thing the player does.
### Work Log
*   Merged PR #25 (the government answers opposition moves; CI green).
*   The idea mode's routes phase is the majority builder (`majority.ts`, `MajorityBuilder.tsx`): share of the idea, concessions from the naysayers' own asks, every gate live, a score; routes became presets.
*   "Mehrheit des Tages" (`daily.ts`, `daily-challenges.ts`, `DailyCard.tsx`, `DailyResult.tsx`): seeded, model-free, scored, shareable, with a streak.
### Context Handoff
*   **Branch**: `claude/project-thread-6haaf0` → PR (see `now.md`).
*   **Current State**: Vitest 118 files, lint, types, Playwright 8/8 green.
*   **Next Step**: `now.md` handoff, items 1–3 (owner's judgement of the builder on the phone; talks and the party conference as builder moves; the daily on the opposition side).


## Session 82: "Knapp" Becomes a Gamble (December 13, 2026)
**Status**: COMPLETED
**Goal**: Make the difference between "knapp" and "mit Puffer" felt (`now.md` item 3), after PR #26 merged on local checks (GitHub Actions blocked by the account's billing).
### Work Log
*   Probe: every tight package of the 18 dailies was tight only in the coalition committee, and none failed in play.
*   The coalition committee decides with the partners' form on the day (`dayForm`, `yesChance`, `coalitionChance`; `legislation.dayForm` 0.1). Previews show the chance; the builder shows odds per gate and for the package, picks the best package by expected score; the debrief and share text say "Zitterpartie gewonnen/verloren".
*   Audit for making the repo public (owner's question): no secrets in the history; the owner's address in 89 commits is the only personal item.
### Context Handoff
*   **Branch**: `claude/project-thread-6haaf0` → PR (see `now.md`).
*   **Current State**: see the PR for checks (CI blocked; local checks).
*   **Next Step**: `now.md` handoff item 3 (who could tip a tight Bundestag/Bundesrat gate; talks that raise a gate's chance).

## Session 83: Talks in the Majority Builder (December 14, 2026)
**Status**: COMPLETED
**Goal**: Let the player work the deciders before the vote, so a talk can turn a "Zitterpartie" into a safe majority.
### Work Log
*   PR #27 merged on the owner's approval; the owner made the repo public, so GitHub Actions runs again (main green).
*   Talk cards in the builder (`talksFor`, `TalkCard`, `judgePackage(..., talks)`), held as talk assignments by `introducePackage`; scored −3 each; the best package knows talks.
### Context Handoff
*   **Branch**: `feat/builder-talks` → PR (branch names now `feat/`, `fix/`, `chore/`, `docs/` + kebab-case).
*   **Current State**: Vitest 754, lint, types, Playwright 8/8 green locally.
*   **Next Step**: `now.md` handoff items 2–4.
