# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here (AGENTS.md, Section 5). Earlier sessions (up to Session 146) are in git history: [Sessions 76–103](https://github.com/OskarKrafft/political-sandbox/blob/80938dc7052da90d177804bff3403a5711551eeb/docs/sessions/session_log.md), [Sessions 104–114](https://github.com/OskarKrafft/political-sandbox/blob/0ce15b5c5f3714bff665be735d83ab1e4e2e8e41/docs/sessions/session_log.md), [Sessions 115–116](https://github.com/OskarKrafft/political-sandbox/blob/d75a2406d03468ad10284b6faca836a5fc69b0a1/docs/sessions/session_log.md), [Session 117](https://github.com/OskarKrafft/political-sandbox/blob/42328b302d1af962da570fc75213d19ef33e299b/docs/sessions/session_log.md), [Session 118](https://github.com/OskarKrafft/political-sandbox/blob/8892200e8c67b7756f180e1ca48f9d08c193901d/docs/sessions/session_log.md), [Session 119](https://github.com/OskarKrafft/political-sandbox/blob/2b5b50b780bc27eddac37aed70c10503358d56fb/docs/sessions/session_log.md), [Session 120](https://github.com/OskarKrafft/political-sandbox/blob/e4aeab53c89d8eb1638ce05fc8025674154c8cfb/docs/sessions/session_log.md), [Session 121](https://github.com/OskarKrafft/political-sandbox/blob/d905478cef7e79b61ced35b0652e559e873e040f/docs/sessions/session_log.md), [Session 122](https://github.com/OskarKrafft/political-sandbox/blob/7b477b148b0148718daa212026048798737d9d06/docs/sessions/session_log.md), [Session 123](https://github.com/OskarKrafft/political-sandbox/blob/06892926f48c9ca40febe618e5146e53ba70028b/docs/sessions/session_log.md), [Session 124](https://github.com/OskarKrafft/political-sandbox/blob/7b1521c2dc82348f34930d6d28c08f2bc8bdc4d1/docs/sessions/session_log.md), [Session 125](https://github.com/OskarKrafft/political-sandbox/blob/c05482a7e62a2c82c9658b5c79fc6278eb02e74e/docs/sessions/session_log.md), [Session 126](https://github.com/OskarKrafft/political-sandbox/blob/7f9a3fc675c308efa639e9ea9b172a04776eb977/docs/sessions/session_log.md), [Session 127](https://github.com/OskarKrafft/political-sandbox/blob/1fb55d1ec7a9e30ea1eee093523fc1505c97dd63/docs/sessions/session_log.md), [Session 128](https://github.com/OskarKrafft/political-sandbox/blob/26c77f3b6915223cbd4f7f541a39213199bbbffc/docs/sessions/session_log.md), [Session 129](https://github.com/OskarKrafft/political-sandbox/blob/4a2d86cf6b3a96e1359d9fec6c8236a3ed2de2f7/docs/sessions/session_log.md), [Session 130](https://github.com/OskarKrafft/political-sandbox/blob/420bce9565452696542fdf871f87da19ccdda122/docs/sessions/session_log.md), [Session 131](https://github.com/OskarKrafft/political-sandbox/blob/252391c21946671a0c38e89ce61e39999fbc67fd/docs/sessions/session_log.md), [Session 132](https://github.com/OskarKrafft/political-sandbox/blob/252391c21946671a0c38e89ce61e39999fbc67fd/docs/sessions/session_log.md), [Session 133](https://github.com/OskarKrafft/political-sandbox/blob/6eba6a4218b7776aa51e172b8ada8684a0251f25/docs/sessions/session_log.md), [Sessions 134–137](https://github.com/OskarKrafft/political-sandbox/blob/3f4abeded7db264eb3c653f5956084dbf24265d2/docs/sessions/session_log.md), [Sessions 138–140](https://github.com/OskarKrafft/political-sandbox/blob/2ecb95499e9f201c85ad50e711421dac162b34be/docs/sessions/session_log.md), [Sessions 141–142](https://github.com/OskarKrafft/political-sandbox/blob/808bbbf4653e848dff179d32e1ebe165a016bbf3/docs/sessions/session_log.md), [Session 143](https://github.com/OskarKrafft/political-sandbox/blob/91e702ae8005a1e20bf2e8d4d443742e914f1967/docs/sessions/session_log.md), [Sessions 144–146](https://github.com/OskarKrafft/political-sandbox/blob/b3bf9ace10b36391758ff1538f2b5568145855d1/docs/sessions/session_log.md).

---

## Session 147: The Red Line Is Read While You Build (December 23, 2026)
**Status**: COMPLETED
**Goal**: The persona quick check's top finding (Lena, Jonas): the office's package turned at „Einbringen“ when the Game Master read the Union's line harder only then.
### Work Log
*   `readAhead` in `lib/store/ideaStore.ts`: one reading at a time for the packages the builder shows (the one on screen, then the gate's remedy), 0.8 s after they show, at most four per builder, failed lines left to „Einbringen“; `readingAhead` (the dashed line, `readingAheadText` in `majority.ts`) and `turned` (scroll only after a tap) are unsaved store fields. `introduceBoard` waits for a reading under way and rereads the package when a reading came after the player saw it.
*   Found with a stand-in judge on a phone profile (Playwright route on `/api/game-master`, no model cost): a softer reading made the office's package worse (45 → 17). `carrierSteps(…, from)` starts from the package that carried (`rememberCarrier`/`carriedBefore`); a live reading of ×1.08 then gave +20 instead of −19. Notes say „etwas härter/weicher“ between ×1.02 and ×1.1; a package carrying at a loss says so.
*   Tests: two new idea-mode tests (reading while building; „Einbringen“ waits for it), the seeded search, the note's words; related 909/909, E2E 10/10. Live check: one judge call, 5.8 s, ~$0.005.
### Context Handoff
*   **Branch**: `feat/read-ahead` (on `feat/insights-worker`, PR 121) → PR after PR 121, merge on green CI.
*   **Current State**: UI and store only; no world field, no save change.
*   **Next Step**: the ~0.3 s block when a reading arrives (the engine worker could judge the builder's boards with it first); the ~0.5 s block of the month's step; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24); persona findings on opposition feedback and the opening's length.

## Session 148: The Opening Without Searching (December 23, 2026)
**Status**: COMPLETED
**Goal**: Jonas's quick-check findings 5 and 6: the first decision came after thirteen steps, two of them scrolls for the only button, and the month turn read as loading.
### Work Log
*   On a phone the ballot's start button sticks to the bottom while the ballot shows (`max-sm:sticky` in `LandingPage.tsx`); when the player's party is not needed, „In die Opposition“ comes before the chamber (`max-lg:order-first` in `NewTerm.tsx`). Desktop unchanged.
*   The month turn has no progress bar and is a quarter shorter (0.875 s at least; `MonthTurn.tsx`, `.month-turn` in `globals.css`, `MONTH_TURN_MS`).
*   New E2E on 390 × 844 in `e2e/any-party.spec.ts`; E2E 11/11; related Vitest green. Merged PR 121 and PR 123 on green CI before.
### Context Handoff
*   **Branch**: `feat/opening-in-reach` → PR, merge on green CI.
*   **Current State**: UI only; no world field, no save change.
*   **Next Step**: Jonas's finding 4: show on the coalition gauges how far an opposition move pushes the partner toward its threshold (the advisers' forecast has the numbers); the ~0.3 s block when a reading arrives; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 149: What a Move Does, on the Coalition's Gauges (December 23, 2026)
**Status**: COMPLETED
**Goal**: Jonas's quick-check finding 4: after a wedge the opposition saw no visible consequence on the coalition („zerschellt oder nur kurz murrt“).
### Work Log
*   `Recommendation.effects` (`briefing.ts`) carries the forecast's numbers beside its chips; `OppositionMoves` keeps them per move with the chips and, after the move, passes the junior's unrest and the pressure (inverted) to the gauges.
*   `Gauge` hatches the part the move takes off and lights ten pips for the way to the line (`pushTenths`), with `pushWords` beside them; the chips drop the two metrics the gauges show. Words and pips use the same tenths (a first version said „ein Fünftel“ beside one lit pip).
*   Tests: words and tenths (`opposition.test.ts`), the forecast's numbers on recommendations, the gauges after a wedge (`OppositionMoves.test.tsx`, plain render so the panel keeps its forecast across the rerender); related Vitest 936/936. Phone check at seed 42: a tenth of the way on both gauges.
### Context Handoff
*   **Branch**: `feat/move-push` → PR, merge on green CI.
*   **Current State**: UI and a projection field only; no world field, no save change.
*   **Next Step**: show the push before a move on the cards' gauges too, if players ask; the ~0.3 s block when a reading arrives; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 150: Every Opening Without a Scroll (December 23, 2026)
**Status**: COMPLETED
**Goal**: Walk the SPD's opening on a phone after Jonas's finding 5 and take out what still needs a scroll.
### Work Log
*   Scripted walk at 390 × 844 (ballot → election night → invitation → contract → swearing-in → goals): every primary button in view, except the goals screen's start, grey until a suggestion below the screen was taken.
*   `GoalSetup`: the first suggestion is taken for every role in the first term (was opposition only); the footer says „Dein Ziel: …“ or „n Ziele“ beside the start.
*   The same walk for the Union, Linke and AfD: the leading party's „Mit der SPD sondieren“ lay below the chamber; `NewTerm` now puts the decision first on a phone for every party.
*   Tests: `GoalSetup.test.tsx` (one new, three adjusted), `e2e/private-alpha.spec.ts` adjusted, a phone E2E for the Union in `e2e/any-party.spec.ts`.
### Context Handoff
*   **Branch**: `feat/goal-ready` (on `feat/move-push`, PR 125) → PR after PR 125, merge on green CI.
*   **Current State**: UI only; no world field, no save change.
*   **Next Step**: the ~0.3 s block when a reading arrives; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 151: A Locked Card Says Why (December 23, 2026)
**Status**: COMPLETED
**Goal**: Selin's reason to stop in the persona quick check („Wichtige Aktionen sind sichtbar, aber nicht sofort spielbar“): a greyed card with a disabled „Spielen“ and its reason at the card's foot, off the phone's screen.
### Work Log
*   PR 126 merged on green CI.
*   `ActionMenu`: the reason stands under the card's name, in the warning colour; a locked card's button says „Gesperrt“ with a lock (aria „…: gesperrt“), a waiting one „Nächsten Monat“ as before; a reform in its procedure shows its station and vote under „Im Verfahren“.
*   `getCardBlockReason`: a pending bill names its station and the month of its vote (`stageVoteRound` in `world/legislation.ts`, the month turn's own rule: a stage decides once its months have run); waits name the month (`monthLabel`), not the round. Checked in self-play: the motion said „Ende März 2025“ and was decided at the end of March.
*   `OppositionMoves`: a closed move's reason under its name at full strength, the rest recedes.
*   Tests: two new (the wedge in the menu and on Lage), four adjusted (CampaignPanel, Campaign, game-master fixture, e2e labels). Related 961/961. Phone walk (390 × 844, seed 42): reason under the name in the menu and on Lage.
### Context Handoff
*   **Branch**: `feat/blocked-says-why` → PR, merge on green CI.
*   **Current State**: projection and UI only; no world field, no save change.
*   **Next Step**: the quick check's other findings (an immediate reaction after an opposition move; consequences over months); the ~0.3 s block when a reading arrives; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 152: A Bill Players Cannot See Is No Bill, and One Month for a Vote (December 23, 2026)
**Status**: COMPLETED
**Goal**: A finding in Jonas's quick check behind his reason to stop: his own idea („das Wahlalter auf 14 senken …“, no rule in the world) was read as the amendment majority from 2/3 to 0.67 and played as „0,67 → 0,67“ to „BESCHLOSSEN“.
### Work Log
*   PR 127 merged on green CI.
*   `visibleChange` in `bills.ts`: a change counts when the value as `formatParameter` reads it moves (two decimals, whole years) or a yes/no rule crosses 0.5; `draftChanges` drops the rest. Every narrow rule in the scenario (16 on 0–1 scales, the amendment majority 0.5–0.9) has a hundred readable steps.
*   `beginIdea` then finds no bill and returns `unruled`: the rule smith drafts the rule with a model, without one the idea field says the world has no rule yet. `ideaRoutes` skips a bargain with nothing of the idea left.
*   Found in the phone walk: after a wedge in March, Lage said „Abstimmung im Mai 2025“, the locked card the end of April, the Kalender April. `lineOutlook` and `motionView` counted the record's month; both now use `stageVoteRound` („Abstimmung Ende April 2025“), and the Kalender's `stageRound` delegates to it. The idea mode keeps its own count.
*   Tests first: visibility edge cases, the workshop's „ändert noch nichts“, Jonas's reading to `unruled`; one month on Lage, the card and the Kalender, decided in that month. Related tests green, the self-play suite green.
### Context Handoff
*   **Branch**: `fix/visible-changes` → PR, merge on green CI.
*   **Current State**: engine rule on drafts; no world field, no save change.
*   **Next Step**: the quick check's other findings (an immediate reaction after an opposition move; consequences over months; the goals right after the idea's debrief); the ~0.3 s block when a reading arrives; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 153: A Wedge Gets Faces at Once (December 23, 2026)
**Status**: COMPLETED
**Goal**: Selin's findings 2 and 4 in the quick check: opposition moves lack an immediate, visible reaction („direkt sehen, wie SPD, Union oder Medien reagieren“).
### Work Log
*   PR 128 merged on green CI.
*   `voicesAhead` in `world/persons.ts`: the voices a bill draws this month (`anticipatedVoices`, the persons' own rule) with the line each crosses (`partyLine`, as the month's log says it). `moveVoices` in `opposition-cards.ts` for the motion a wedge just tabled (`tabledMotion`, shared with `moveConsequences`).
*   `OppositionMoves`: „Wer sich nach heutigem Stand meldet“ in the after box: portrait, name · party, role (own office or the person's public role), what they do, the crossed line in `text-warning`. 1–7 ms, computed like the consequences (no manual memo: the React compiler refused it).
*   Tests: one new; related 962/962, E2E 12/12. Phone check (390 × 844, seed 42): Jana Lehmann (Linke) and Torsten Becker (SPD, „– gegen die Linie der SPD“).
### Context Handoff
*   **Branch**: `feat/move-reactions` → PR, merge on green CI.
*   **Current State**: projection and UI; no world field, no save change.
*   **Next Step**: faces for the debate (the press) and the offer (the partner's answer); consequences over months (Jonas); the ~0.3 s block when a reading arrives; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 154: What Your Law Does, and From When (December 23, 2026)
**Status**: COMPLETED
**Goal**: Jonas's reason to stop in the quick check: after „Beschlossen“ the game jumped to the goals, no time to see the law work; vision 11.5, scenario 2 (tell the decision from its implementation, explain a consequence).
### Work Log
*   PR 129 merged on green CI.
*   Replayed on a phone (seed 42, the start page's first bargain): half a wealth tax with a doubled defence budget and a free Deutschlandticket costs the Bund about 95 bn € a year, and no screen said so; the goals opened mid-page with „Vor dem ersten Regierungsmonat“ after six months in office; the chief of staff said the enacted law „kommt voran“.
*   `lib/game-engine/law-effects.ts`: the world with the law against the same world with its rules where it found them, at full effect (households, budget, emissions through the workshop's projections; problems through the rules' own effects); timing from the rules' ramps, a rule waiting for a budget (Art. 111 GG); words. 0.3–1 ms.
*   `components/game/LawEffects.tsx`: the track from the decision to the election (a wedge while it phases in, a band in full, today lit) and the lines; on the idea's debrief under the stamp, on Lage under „Das läuft gerade“ while it takes effect (three lines). `chiefOfStaffLine`: „ist beschlossen“. `GoalSetup`: opens at the top, „Nach 6 Monaten im Amt“.
*   Tests: projection, 14 months of phase-in, a superseded rule, the component, the chief of staff. Phone check of debrief, goals and Lage, a month later „Wirkt zu 13 %“.
### Context Handoff
*   **Branch**: `feat/law-effects` → PR, merge on green CI.
*   **Current State**: projections and UI; no world field, no save change.
*   **Next Step**: whether a bargain says what its prices cost before it is chosen; faces for the debate and the offer; what a law has done so far; the ~0.3 s block when a reading arrives; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 155: Seeing What a Package Does Before It Is Chosen (December 23, 2026)
**Status**: COMPLETED
**Goal**: The start page's first bargain buys half a wealth tax with doubled defence and a free Deutschlandticket, about 93 bn € of new federal debt a year, and no screen said so before „Beschlossen“ (vision 3: stakes and trade-offs before the commitment; 11.5, level 1).
### Work Log
*   PR 130 merged on green CI.
*   `law-effects.ts`: `projectedEffects` runs the enacted law's projection on a package before it is chosen (against today's rules; `lawEffects` shares `effectsOf`); lines carry `kind` and `size`, `weightiestLines` picks budget, the most affected households and a problem; `lagWords`, `projectedTiming` (full effect after the slowest rule's lag, after the election or not).
*   `MajorityBuilder`: the track ends in „Wenn es voll wirkt“ (three lines, timing, the rest and the households' bars behind „Alle Wirkungen, wer gewinnt, wer zahlt“); the routes phase drops the idea's own distribution panel. `idea.ts`: routes and options carry optional `effects`; the defeat card's new attempts show them (`EffectLines inline`, a value wraps under its label on a phone).
*   Tests: projection before and after the decision with the same lines, routes and options, null cases, time words; builder and idea mode. Related 169/169, E2E 12/12; phone walk (390 px).
### Context Handoff
*   **Branch**: `feat/bargain-price` → PR, merge on green CI.
*   **Current State**: projections and UI; optional `effects` on idea routes and options (a saved run without them shows no box); no world field.
*   **Next Step**: faces for the debate and the offer; what a law has done so far and the month report naming it while it phases in; the own idea's carrier search in the worker; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 156: The Papers Answer an Opposition Move at Once (December 23, 2026)
**Status**: COMPLETED
**Goal**: Selin's findings 2 and 4 („direkt sehen, wie SPD, Union oder Medien reagieren“) for the debate and the offer; found on the way: the press printed every opposition move's card label as its headline.
### Work Log
*   PR 131 merged on green CI.
*   `press-headlines.ts`: the opposition's moves told as what they do (debate, its attack on the chancellor's party, a wedge's motion); a message about the government from outside it is its actor's, not „Koalition will …“; „Koalitionsstreit“ only inside the government; `StoryFact.scrutiny` and verdicts by how the government comes off (BILD, taz, FAZ, networks).
*   `press-screen.ts` `moveCoverage`: the loudest story of the player's move this month as BILD, taz and FAZ print it. `opposition-cards.ts` `moveAnswer`: the answering party's leader (`leads`) and the answer by today's rules; `moveConsequences(…, false)` leaves it out.
*   `OppositionMoves`: „So berichten die Zeitungen“ (slips of the front pages, `MASTHEAD` from `FrontPages`), „Wer antwortet“ with the portrait; the debate's line no longer promises headlines against the government.
*   Measured: for the Greens and the Left a debate costs the Union 0.3–0.6 points in three months and makes the SPD more content (+0.4 to +1.9); for the AfD the reverse, slightly. Noted in G55 with the canned debate tone.
*   Tests: headlines of the three moves and the opposition option, verdicts, coverage, both faces; related 939/939, E2E 12/12; phone walk (390 px) of debate, offer and Presse.
### Context Handoff
*   **Branch**: `feat/press-on-moves` → PR, merge on green CI.
*   **Current State**: projections and UI; no world field, no save change.
*   **Next Step**: what a law has done so far and the month report naming it while it phases in; the own idea's carrier search in the worker; a debate's tone by the critic's stance (G55, reward check); Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).
