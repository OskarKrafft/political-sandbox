# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here (AGENTS.md, Section 5). Earlier sessions (up to Session 136) are in git history: [Sessions 76–103](https://github.com/OskarKrafft/political-sandbox/blob/80938dc7052da90d177804bff3403a5711551eeb/docs/sessions/session_log.md), [Sessions 104–114](https://github.com/OskarKrafft/political-sandbox/blob/0ce15b5c5f3714bff665be735d83ab1e4e2e8e41/docs/sessions/session_log.md), [Sessions 115–116](https://github.com/OskarKrafft/political-sandbox/blob/d75a2406d03468ad10284b6faca836a5fc69b0a1/docs/sessions/session_log.md), [Session 117](https://github.com/OskarKrafft/political-sandbox/blob/42328b302d1af962da570fc75213d19ef33e299b/docs/sessions/session_log.md), [Session 118](https://github.com/OskarKrafft/political-sandbox/blob/8892200e8c67b7756f180e1ca48f9d08c193901d/docs/sessions/session_log.md), [Session 119](https://github.com/OskarKrafft/political-sandbox/blob/2b5b50b780bc27eddac37aed70c10503358d56fb/docs/sessions/session_log.md), [Session 120](https://github.com/OskarKrafft/political-sandbox/blob/e4aeab53c89d8eb1638ce05fc8025674154c8cfb/docs/sessions/session_log.md), [Session 121](https://github.com/OskarKrafft/political-sandbox/blob/d905478cef7e79b61ced35b0652e559e873e040f/docs/sessions/session_log.md), [Session 122](https://github.com/OskarKrafft/political-sandbox/blob/7b477b148b0148718daa212026048798737d9d06/docs/sessions/session_log.md), [Session 123](https://github.com/OskarKrafft/political-sandbox/blob/06892926f48c9ca40febe618e5146e53ba70028b/docs/sessions/session_log.md), [Session 124](https://github.com/OskarKrafft/political-sandbox/blob/7b1521c2dc82348f34930d6d28c08f2bc8bdc4d1/docs/sessions/session_log.md), [Session 125](https://github.com/OskarKrafft/political-sandbox/blob/c05482a7e62a2c82c9658b5c79fc6278eb02e74e/docs/sessions/session_log.md), [Session 126](https://github.com/OskarKrafft/political-sandbox/blob/7f9a3fc675c308efa639e9ea9b172a04776eb977/docs/sessions/session_log.md), [Session 127](https://github.com/OskarKrafft/political-sandbox/blob/1fb55d1ec7a9e30ea1eee093523fc1505c97dd63/docs/sessions/session_log.md), [Session 128](https://github.com/OskarKrafft/political-sandbox/blob/26c77f3b6915223cbd4f7f541a39213199bbbffc/docs/sessions/session_log.md), [Session 129](https://github.com/OskarKrafft/political-sandbox/blob/4a2d86cf6b3a96e1359d9fec6c8236a3ed2de2f7/docs/sessions/session_log.md), [Session 130](https://github.com/OskarKrafft/political-sandbox/blob/420bce9565452696542fdf871f87da19ccdda122/docs/sessions/session_log.md), [Session 131](https://github.com/OskarKrafft/political-sandbox/blob/252391c21946671a0c38e89ce61e39999fbc67fd/docs/sessions/session_log.md), [Session 132](https://github.com/OskarKrafft/political-sandbox/blob/252391c21946671a0c38e89ce61e39999fbc67fd/docs/sessions/session_log.md), [Session 133](https://github.com/OskarKrafft/political-sandbox/blob/6eba6a4218b7776aa51e172b8ada8684a0251f25/docs/sessions/session_log.md), [Sessions 134–136](https://github.com/OskarKrafft/political-sandbox/blob/3f4abeded7db264eb3c653f5956084dbf24265d2/docs/sessions/session_log.md).

---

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

## Session 146: The Month's Report Is Not Held Back (December 23, 2026)
**Status**: COMPLETED
**Goal**: The full game's most frequent tap, „Monat beenden“, without a stuttering phone.
### Work Log
*   Measured on saves of months 1 and 15 (seeded into localStorage) at CPU ×4: report after 2.7–2.9 s; profile: `advanceRound` 0.13 s, the rest the dashboard's assessment forecasts (`cardForecasts` via `assess`, one per tick).
*   Request `insights` (`assess(state, { compute: true })`) with `AssessedState` (items, the cards' forecasts); `insightsFor` in `advisers-client.ts` (once per state, adopts the forecasts); the dashboard asks only when `assess` still has a forecast to make; `cardForecasts` takes known cards without a baseline.
*   Tests: worker = screen, adoption on a copy leaves nothing to compute and never overwrites, client asks once; related 16 files / 103, E2E 10/10. Phone check: report after 1.6 s.
### Context Handoff
*   **Branch**: `feat/insights-worker` (on `feat/own-idea-worker`, PR 119) → PR after PR 119.
*   **Current State**: UI layer and worker protocol only; no world field, no save change.
*   **Next Step**: the ~0.5 s block of the month's step and render; the own idea's carrier search in the worker; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).
