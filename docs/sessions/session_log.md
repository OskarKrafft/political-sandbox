# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here (AGENTS.md, Section 5). Earlier sessions (up to Session 132) are in git history: [Sessions 76–103](https://github.com/OskarKrafft/political-sandbox/blob/80938dc7052da90d177804bff3403a5711551eeb/docs/sessions/session_log.md), [Sessions 104–114](https://github.com/OskarKrafft/political-sandbox/blob/0ce15b5c5f3714bff665be735d83ab1e4e2e8e41/docs/sessions/session_log.md), [Sessions 115–116](https://github.com/OskarKrafft/political-sandbox/blob/d75a2406d03468ad10284b6faca836a5fc69b0a1/docs/sessions/session_log.md), [Session 117](https://github.com/OskarKrafft/political-sandbox/blob/42328b302d1af962da570fc75213d19ef33e299b/docs/sessions/session_log.md), [Session 118](https://github.com/OskarKrafft/political-sandbox/blob/8892200e8c67b7756f180e1ca48f9d08c193901d/docs/sessions/session_log.md), [Session 119](https://github.com/OskarKrafft/political-sandbox/blob/2b5b50b780bc27eddac37aed70c10503358d56fb/docs/sessions/session_log.md), [Session 120](https://github.com/OskarKrafft/political-sandbox/blob/e4aeab53c89d8eb1638ce05fc8025674154c8cfb/docs/sessions/session_log.md), [Session 121](https://github.com/OskarKrafft/political-sandbox/blob/d905478cef7e79b61ced35b0652e559e873e040f/docs/sessions/session_log.md), [Session 122](https://github.com/OskarKrafft/political-sandbox/blob/7b477b148b0148718daa212026048798737d9d06/docs/sessions/session_log.md), [Session 123](https://github.com/OskarKrafft/political-sandbox/blob/06892926f48c9ca40febe618e5146e53ba70028b/docs/sessions/session_log.md), [Session 124](https://github.com/OskarKrafft/political-sandbox/blob/7b1521c2dc82348f34930d6d28c08f2bc8bdc4d1/docs/sessions/session_log.md), [Session 125](https://github.com/OskarKrafft/political-sandbox/blob/c05482a7e62a2c82c9658b5c79fc6278eb02e74e/docs/sessions/session_log.md), [Session 126](https://github.com/OskarKrafft/political-sandbox/blob/7f9a3fc675c308efa639e9ea9b172a04776eb977/docs/sessions/session_log.md), [Session 127](https://github.com/OskarKrafft/political-sandbox/blob/1fb55d1ec7a9e30ea1eee093523fc1505c97dd63/docs/sessions/session_log.md), [Session 128](https://github.com/OskarKrafft/political-sandbox/blob/26c77f3b6915223cbd4f7f541a39213199bbbffc/docs/sessions/session_log.md), [Session 129](https://github.com/OskarKrafft/political-sandbox/blob/4a2d86cf6b3a96e1359d9fec6c8236a3ed2de2f7/docs/sessions/session_log.md), [Session 130](https://github.com/OskarKrafft/political-sandbox/blob/420bce9565452696542fdf871f87da19ccdda122/docs/sessions/session_log.md), [Session 131](https://github.com/OskarKrafft/political-sandbox/blob/252391c21946671a0c38e89ce61e39999fbc67fd/docs/sessions/session_log.md), [Session 132](https://github.com/OskarKrafft/political-sandbox/blob/252391c21946671a0c38e89ce61e39999fbc67fd/docs/sessions/session_log.md).

---

## Session 133: No Dead End at the First Builder (December 23, 2026)
**Status**: COMPLETED
**Goal**: Murat's quick check on PR 107 ($0.12, 6/10), finding 3: over the Union's red line the start page's wealth tax said only „Kein einzelner Hebel trägt es heute. Kombiniere Angebote – oder bring es ein: Nach einer Niederlage zeigt dir deine Büroleiterin neue Wege“ („Sieht gerade tot aus“); which combination, nobody said, and the promise was empty.
### Work Log
*   `majority.ts`: `carrierSteps`/`findCarrier` (beam search from the bare idea, three packages per round by the bargain search's measure, then pruned; compared with the exhaustive search on the 18 daily ideas and the model-read wealth tax, seeds 42 and 7: a carrier wherever it found one, ≤ ~140 boards); `gateFix(…, FixOptions)` with kind `package` (chance) between single levers and presets; `packageLines`; `defeatWords`. `bargains.ts`: `PackageJudgement.distance`, `Board.distance` optional.
*   `MajorityBuilder.tsx`: the search in idle slices from the builder's start (`hooks/use-idle-steps.ts`), „sucht …“ meanwhile with the presets held back, the package as card lines with „Übernehmen“, the honest text where none carries, „0 Punkte, solange es scheitert“; none of it in the daily.
*   Talk labels with articles (`idea.ts`, `ideaStore.ts`).
*   Tests: engine (red line: no single lever, the carrier carries, keeps no idle lever, precedence over presets, determinism, card lines; the model-read package becomes law over months; 3 % wealth tax: none, and the defeat words at the committee and the Bundesrat); screen (the found package and its lines, „Übernehmen“ → „Trägt heute“; „sucht …“ then the honest text). Related 856/856, build, E2E 10/10. Phone check at CPU ×4: found after 1.9 s, taken, „Beschlossen nach 5 Monaten“, no errors.
### Context Handoff
*   **Branch**: `feat/carrying-package` → PR, merged on green CI.
*   **Current State**: projections and UI; no world field, no change to self-play or saves.
*   **Next Step**: the quick check's findings 1 and 2 (waits and interruptions: the start page's vote, the idea reading, the grey screen before the next idea); the daily's best counts three concessions, the builder allows four (G49); Art. 67 GG (G13); withdrawing a doomed draft (G24).

## Session 134: No Wait for an Example (December 23, 2026)
**Status**: COMPLETED
**Goal**: the same quick check's findings 1 and 2: five of Murat's sixteen steps were waits, three of them the model reading an example whose rule the game knew (5–25 s each under a grey button), and an example in the idea field took two taps.
### Work Log
*   Examples start on their own rule without the model's reading (`exampleAnswer` in `lib/game-master-client.ts`, `submitIdea` in `ideaStore.ts`: busy texts `BUILDING`/`READING`); a tap on an example in the idea field starts it; while own words are read the footer shows the progress and no button.
*   Faster start: the default deal once per session (`quick-start.ts`, `prepareQuickGovernment` ahead on the start page and the idea field via `useIdleTask`); `findBargains` remembered per world and idea (routes and offers share one search); `deNumber` in `formatFactors` and `firmnessNote` (profiled: `toLocaleString` with options was a quarter of the search).
*   Found in the live phone check: a month with a vote reason over 500 characters went unnarrated (400 from the route); facts now go through `narrationFact` (words, cut at a word), in the idea mode and the full game's `monthFacts`.
*   Tests: the cached deal builds the same worlds, each with its own copy; one search per world and idea; an example asks no model, own words show the progress; every month of both carried wealth-tax packages and the debrief pass the narrator's schema (failed before the fix); the fact helper. Related 839/839 earlier, the touched suites since; bench unchanged (noise ±60 ms). Phone check at CPU ×4 with the live model: start page's wealth tax 3.7 → 2.9 s to the builder, an example 1.5 → 1.0 s, own words 5–6 s; the play's months wait about 1 s for the persons.
### Context Handoff
*   **Branch**: `feat/instant-examples` → PR, merged on green CI.
*   **Current State**: UI-layer and pure caches; no world field, no change to self-play fingerprints or saves.
*   **Next Step**: the first builder of a session still takes ~3 s at CPU ×4 (cold engine): prepare the start page's idea in idle time or a worker; the daily's best counts three concessions, the builder allows four (G49); Art. 67 GG (G13); withdrawing a doomed draft (G24).

## Session 135: The Start Page Computes Ahead (December 23, 2026)
**Status**: COMPLETED
**Goal**: the first builder of a session, after PR 109 still the slowest step at the start: on a slow phone „Hol sie dir“ froze the page 2.8 s (one block of 2.4 s), and the start page froze 0.8 s for the coalition deal during its vote.
### Work Log
*   Profiled at CPU ×4 (production build, CDP profiler): the block was the government and the idea's routes, then the builder's offers searching the bargains again on the screen's thread (1.65 s), and `formatParameter` building a number formatter per call.
*   The advisers' worker is the engine worker (`lib/workers/engine.worker.ts`, `engine-protocol.ts`, `engine-handler.ts`; client `lib/engine-worker.ts`, used by `advisers-client.ts`). `lib/game-engine/idea-start.ts`: `beginIdea` (the store's start steps, moved out of the store), `exampleStart`, `exampleAnswer` and `IdeaReading` moved in. `lib/idea-prepare.ts`: the start page prepares the idea in the field in the worker (one at a time, the last one turned to), the tap takes it once, waits for a computing worker, not a loading one; the worker hands over the deal (`adoptQuickGovernmentDeal`) and its bargain searches (`adoptBargainSearches`). `formatParameter` uses `deNumber`.
*   Tests: the handler equals this thread's start and its searches give the same offers; a fake `Worker` for the client (taken once, another example, loading, one at a time, failure and no worker, the store opens on the prepared run); a cloned run plays six months alike; the adopted deal builds the same worlds; a copied world takes its original's searches. Related 920/920, E2E 10/10, fingerprints unchanged (SPD, Grüne, 14 months). Phone check: builder after 1.2 s (block 0.8 s); the advisers' worker loads in the full game's first month.
### Context Handoff
*   **Branch**: `feat/prepared-start` → PR, merged on green CI.
*   **Current State**: UI layer and caches; no world field, no save change.
*   **Next Step**: the builder's first render still judges ~15 packages on the screen's thread (a per-world memo of package judgements, filled by the worker); the carrier search from the worker; prepare the day's challenge; G49, Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 136: The Bar Offers What Carries (December 23, 2026)
**Status**: COMPLETED
**Goal**: the persona quick check on PR 110 (Gisela 68, Lena 17; 16 steps each, $0.16; 5/10 and 6/10). Top finding of both: „Nach dem Scheitern fehlt der nächste sinnvolle Schritt“; then „Es ist nicht klar, warum eine Partei blockiert und was ich ändern muss“.
### Work Log
*   PR 111 first (G49, part): the day's best package counts up to `maxOffers` concessions, as the builder; only the wealth tax changes its best (0 → 45 points).
*   Cause in the screenshots: over the Union's red line the builder's bar said „Scheitert im Koalitionsausschuss“ beside a prominent, enabled „Einbringen“; the gate's remedy („… findet ein Paket, das trägt … Übernehmen“) was below the fold. Both brought the failing package in; on the defeat card both took a route the card itself said would fail today too („Der halbe Schritt“, „Tauschgeschäft, unsicher“).
*   `components/idea/MajorityBuilder.tsx`: the bar's button follows the verdict. Fails for certain with a remedy (`gateFix`): „Was hilft: … · N Punkte“ (`RemedyLine`) and „Übernehmen“ (`applyFix`); while the carrier search runs, the button waits with a spinner; „Trotzdem einbringen“ is a quiet text button, the outlined button where nothing carries. The bar is a named region („Dein Paket“).
*   `lib/game-engine/idea.ts` (`failedFork`): the defeat card offers routes with `passes`, „Selbst ein Paket schnüren“ and stop; the failing routes stay in `fork.routes` as the builder's presets.
*   Tests: the bar with a remedy, while searching, without one, bringing in anyway; the defeat card without failing routes; e2e presses „Trotzdem einbringen“ for the defeat and the exact „Einbringen“ elsewhere. Phone check (390 px): the start page's wealth tax opens with the office's package (45 points) in the bar; at CPU ×4 the remedy stands after 0.9 s.
### Context Handoff
*   **Branch**: `feat/bar-offers-remedy` → PR, merge on green CI.
*   **Current State**: UI and the defeat card's options; no world field, no save change (a saved run with a failed fork keeps the options it was saved with).
*   **Next Step**: a quick check with one persona on the bar (~$0.10); then the builder's first-render judgements off the screen's thread, the carrier search from the worker, prepare the day's challenge; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 137: The Office Names the Best Way It Knows (December 23, 2026)
**Status**: COMPLETED
**Goal**: Lena's quick check after PR 112 (14 steps, $0.10, 7/10; her own idea to the law, no looping) and what it showed beyond its own findings.
### Work Log
*   PR 112 merged on green CI. The quick check: she typed „Bus und Bahn für Schüler und Azubis kostenlos machen“, took „25 % nehmen“, brought it to the law. Findings: a wait while the model read her words (kept: 5–6 s, the footer says so), the typed idea not going in on Enter, an opened Bundesrat row out of view, a button gone between her look and her tap (the story's head while the autopilot runs; runner artifact).
*   Measured the gate's remedy over the daily and start-page ideas (seed 42): in 7 of 15 failing ideas the best single lever left the package worse than the carrier search's package (long shots of 13–16 %, a later Bundesrat defeat, a quarter of the pension level). `gateFix` now prefers the package where `worthMore`; `MajorityBuilder` holds a lever that would not carry for certain while the search runs.
*   `LandingPage`: the idea field kept `key={own === null ? idea.id : 'own'}` with `autoFocus`, so the first letter mounted a new input. Key per suggestion only. `GateRow`: an opened gate scrolls its reasons into view (`scroll-mb-40`).
*   Tests: the package over the lever (pension, climate dividend; the minimum wage keeps its offer), the held lever in the bar, the same focused field while typing (fails on the old field), the opened gate's scroll; related 883/883. Phone check: typed letter by letter, the pension's package (75 points) in the bar, at CPU ×4 „sucht …“ first and never the quarter lever.
### Context Handoff
*   **Branch**: `feat/office-best-remedy` → PR, merge on green CI.
*   **Current State**: UI projections only; no world field, no save change.
*   **Next Step**: the builder's first-render judgements off the screen's thread, the carrier search from the worker, prepare the day's challenge; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 138: The Day's Challenge Opens at Once (December 23, 2026)
**Status**: COMPLETED
**Goal**: The next item by weight after PR 113: the tap on the day's challenge, measured on a phone profile.
### Work Log
*   Measured (CPU ×4, after PR 113): tap → daily builder 2.15 s, one long task of 1.86 s. `startDaily` built `quickGovernment(seed)` and started the idea after the tap; the start page's example was already prepared by the engine worker (PR 110), the daily not.
*   `dailyStart(challenge)` in `idea-start.ts` (store and worker call the same function); request `daily` in the worker protocol (run, deal, bargain searches); `prepareDaily`/`takePreparedDaily` in `lib/idea-prepare.ts` ask after the example in flight and hand a finished run once, never waiting; `DailyCard` prepares in idle time.
*   Tests: the same run as the old start and a copy that plays six months alike; the worker's answer; example first; taken once; no worker; the store opens on the prepared run. Phone check: 0.8 s (block 0.5 s), also when the tap comes 2.5 s after load.
### Context Handoff
*   **Branch**: `feat/prepared-daily` → PR, merge on green CI.
*   **Current State**: UI layer and worker protocol only; no world field, no save change.
*   **Next Step**: the builder's first-render judgements off the screen's thread (a per-world memo of package judgements filled by the worker), the carrier search from the worker; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 139: „Einbringen“ Never Freezes a Phone (December 23, 2026)
**Status**: COMPLETED
**Goal**: The day's challenge on its heaviest days, measured on a phone profile after PR 114.
### Work Log
*   PR 114 merged on green CI. Measured every daily idea's best search (Node): 15 ms to 3.3 s; wealth tax, referendum, Bürgergeld, debt brake and top rate a second or more. On the Bürgergeld day (December 25) at CPU ×4, „Einbringen“ three seconds after opening froze the page 12.3 s: `finishBest()` completed the builder's slices at once.
*   Worker request `dailyBest` (`dailyBestSteps`, sliced in the worker at 40 ms; the handler keeps the day's prepared run); `searchDailyBest`/`dailyBest` in `lib/idea-prepare.ts`; the builder hands the first package's search to the worker and slices only without one; the store sets `plan.best` when the worker answers.
*   Tests: the worker's answer equals `bestBoard`, in steps with the same answer; failure on an unknown day; asked once; the package goes in before the best, which arrives later; the builder asks the worker and finishes no search with one. Phone check: the story 2.1 s after the tap instead of 15 s; the result card names the best (92 points). E2E 10/10.
### Context Handoff
*   **Branch**: `feat/daily-best-worker` → PR, merge on green CI.
*   **Current State**: UI layer and worker protocol only; no world field, no save change.
*   **Next Step**: the builder's first-render judgements off the screen's thread (a per-world memo of package judgements filled by the worker), the carrier search from the worker; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 140: The Team on Its Seats (December 23, 2026)
**Status**: COMPLETED
**Goal**: Team in the spirit of Lage, the month report and Vorhaben (session 121): something to handle, in the game's own look.
### Work Log
*   `TeamBoard` (faces on seats, the bench, links as lines, fit on each seat's rim, drag with the mouse), `TrialPanel` (consequences, take or put back), `tryAppointment` (the engine's `appoint` on a copy, with who takes it well or badly).
*   `WingsView`: figures on tracks; Nachwuchs shorter, „Ausprobieren“ opens the trial; the sub-tabs fit one row on a 390 px phone.
*   `theOffice` in `people-core.ts`: offices with the right article in consequences and histories.
### Context Handoff
*   **Branch**: `feat/tangible-team` → PR, merged on green CI.
*   **Current State**: looked at on 390 and 360 px and desktop, in month 10, month 41 and in opposition.
*   **Next Step**: the owner's reaction (`now.md`, *More tangible screens*).

## Session 141: The First Builder Comes Ready (December 23, 2026)
**Status**: COMPLETED
**Goal**: The first frame of the start page's builder off the screen's thread, profiled after PR 114.
### Work Log
*   PR 115 merged on green CI. Profile (CPU ×4): „Hol sie dir“ → builder 1.0 s, block 625 ms: `offersFor` 325 ms (price menu and group offers, recomputed although the worker had computed them), boards 160 ms; the carrier search afterwards in slices.
*   `prepareBuilder(run, { carrier })` in `majority.ts` runs the first frame's calls in the builder's order (offers, bare idea, single levers, carrier outside the daily, `gateFix`); `adoptBuilderAhead`/`builderAhead` per world, read by `offersFor` and `boardMemo` (never with readings); the worker's example and daily answers carry `builder`; the builder takes a known carrier.
*   Tests: on a structured clone the first frame judges no board again and equals a fresh world; only the same idea, never with readings, none for a run past its first package; the worker's answers carry it; the bar names the office's package from the first frame. Related 895/895, E2E 10/10. Phone check: 0.62 s (block 0.29 s), the daily 0.45 s.
### Context Handoff
*   **Branch**: `feat/builder-ahead` → PR, merge on green CI.
*   **Current State**: UI layer, worker protocol and a per-world cache in the engine; no world field, no save change.
*   **Next Step**: the player's own idea's carrier search in the worker; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 142: The Own Idea Without a Frozen Phone (December 23, 2026)
**Status**: COMPLETED
**Goal**: The player's own idea from the start page without the screen's thread freezing around the Game Master's reading.
### Work Log
*   Measured with the live Game Master at CPU ×4: „Durchspielen“ → builder 7.7 s, frozen 0.8 s before the model was asked (`settleAgreement`'s public negotiation context, the world) and 0.8 s after (`beginIdea`, the builder's first frame).
*   The worker's example answer carries its bare government (`PreparedExample.government`); `preparedGovernment()` gives it with its seed; the store reads the own words against it; request `idea` starts them in the worker (`beginIdea`, `prepareBuilder` without the carrier, searches), `startInWorker` adopts it like the example (`adopt`), else this thread starts the same run.
*   Tests: the worker's own start equals the screen's (model reading, keyword fallback, no rule); the example's government equals `quickGovernment(42)` and stays unchanged; the store takes the worker's run and builds no government. tsc, eslint, E2E 10/10. Live check: 6.9 s, tasks 87/63/184 ms; an idea without a rule reaches the workshop without a freeze.
### Context Handoff
*   **Branch**: `feat/own-idea-worker` (on `feat/builder-ahead`, PR 117) → PR, merge on green CI after PR 117.
*   **Current State**: UI layer and worker protocol only; no world field, no save change.
*   **Next Step**: the own idea's carrier search in the worker; the model's reading time (5–6 s); Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 143: More Diverse Faces and Scenes (December 23, 2026)
**Status**: COMPLETED
**Goal**: The owner's note: the pictures are a little too uniform; more diversity, not overdone.
### Work Log
*   Counted the cast (96 faces: one Black, one East Asian). Fifteen new portraits and six new scenes with the existing scripts; looks in `cast.py`, prompts in `generate-scenes.py` (`CROWD`, `events/parteitag`).
### Context Handoff
*   **Branch**: `feat/diverse-faces` → PR, merged on green CI.
*   **Current State**: pictures only; names, biographies, values and saves unchanged.
*   **Next Step**: the owner's reaction; Kalender and Presse to handle (`now.md`, *More tangible screens*).

## Session 144: The Kalender to Handle (December 23, 2026)
**Status**: COMPLETED
**Goal**: Kalender in the spirit of Lage, the month report, Vorhaben and Team (session 121).
### Work Log
*   `CalendarScreen` with `components/screens/calendar/` (`MonthSheet`, `TermRibbon`, `DayCards`, `TermWall`, `marks`): a month grid on the phone too, leafing by swipe, arrow and handle, day cards with the votes, the wall of the term.
*   `calendar.ts`: past votes (`record`), later stages of pending bills (`expected`), Landtag results, conferences and TV appearances; `voteRound` in `legislation.ts` for the month of a vote, used by every screen that dates one; the known election days found by their Land code.
*   `BillRooms`: an objection in the Bundesrat counts the no votes. `PlansScreen` opens on a given bill (`start`).
### Context Handoff
*   **Branch**: `feat/tangible-calendar` → PR, merged on green CI.
*   **Current State**: projections and UI only; no world field, no save change. Looked at on 390 and 360 px and desktop, in month 10, month 41 and in opposition.
*   **Next Step**: Presse in the same spirit.

## Session 145: The Presse to Handle (December 23, 2026)
**Status**: COMPLETED
**Goal**: Presse in the spirit of the other five tabs (session 121).
### Work Log
*   `components/screens/press/`: `Newsroom` (state), `FrontPages`, `ToneLine`, `Reaction`, `TvRequest`; the swipe of cards shared with the Kalender (`components/common/useHand.ts`).
*   `press-screen.ts`: `tryStatement` (the engine's `assign` on a copy, read as every outlet writes it), `statementLines`, `own`; `press-headlines.ts`: statements are told by their line.
### Context Handoff
*   **Branch**: `feat/tangible-press` → PR, merged on green CI.
*   **Current State**: projections and UI only; no world field, no save change. Looked at on 390 and 360 px and desktop, in month 10, month 41 and in opposition.
*   **Next Step**: the owner's reaction to the tabs; Team's Struktur and Beziehungen.
