# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here (AGENTS.md, Section 5). Earlier sessions (up to Session 150) are in git history: [Sessions 76–103](https://github.com/OskarKrafft/political-sandbox/blob/80938dc7052da90d177804bff3403a5711551eeb/docs/sessions/session_log.md), [Sessions 104–114](https://github.com/OskarKrafft/political-sandbox/blob/0ce15b5c5f3714bff665be735d83ab1e4e2e8e41/docs/sessions/session_log.md), [Sessions 115–116](https://github.com/OskarKrafft/political-sandbox/blob/d75a2406d03468ad10284b6faca836a5fc69b0a1/docs/sessions/session_log.md), [Session 117](https://github.com/OskarKrafft/political-sandbox/blob/42328b302d1af962da570fc75213d19ef33e299b/docs/sessions/session_log.md), [Session 118](https://github.com/OskarKrafft/political-sandbox/blob/8892200e8c67b7756f180e1ca48f9d08c193901d/docs/sessions/session_log.md), [Session 119](https://github.com/OskarKrafft/political-sandbox/blob/2b5b50b780bc27eddac37aed70c10503358d56fb/docs/sessions/session_log.md), [Session 120](https://github.com/OskarKrafft/political-sandbox/blob/e4aeab53c89d8eb1638ce05fc8025674154c8cfb/docs/sessions/session_log.md), [Session 121](https://github.com/OskarKrafft/political-sandbox/blob/d905478cef7e79b61ced35b0652e559e873e040f/docs/sessions/session_log.md), [Session 122](https://github.com/OskarKrafft/political-sandbox/blob/7b477b148b0148718daa212026048798737d9d06/docs/sessions/session_log.md), [Session 123](https://github.com/OskarKrafft/political-sandbox/blob/06892926f48c9ca40febe618e5146e53ba70028b/docs/sessions/session_log.md), [Session 124](https://github.com/OskarKrafft/political-sandbox/blob/7b1521c2dc82348f34930d6d28c08f2bc8bdc4d1/docs/sessions/session_log.md), [Session 125](https://github.com/OskarKrafft/political-sandbox/blob/c05482a7e62a2c82c9658b5c79fc6278eb02e74e/docs/sessions/session_log.md), [Session 126](https://github.com/OskarKrafft/political-sandbox/blob/7f9a3fc675c308efa639e9ea9b172a04776eb977/docs/sessions/session_log.md), [Session 127](https://github.com/OskarKrafft/political-sandbox/blob/1fb55d1ec7a9e30ea1eee093523fc1505c97dd63/docs/sessions/session_log.md), [Session 128](https://github.com/OskarKrafft/political-sandbox/blob/26c77f3b6915223cbd4f7f541a39213199bbbffc/docs/sessions/session_log.md), [Session 129](https://github.com/OskarKrafft/political-sandbox/blob/4a2d86cf6b3a96e1359d9fec6c8236a3ed2de2f7/docs/sessions/session_log.md), [Session 130](https://github.com/OskarKrafft/political-sandbox/blob/420bce9565452696542fdf871f87da19ccdda122/docs/sessions/session_log.md), [Session 131](https://github.com/OskarKrafft/political-sandbox/blob/252391c21946671a0c38e89ce61e39999fbc67fd/docs/sessions/session_log.md), [Session 132](https://github.com/OskarKrafft/political-sandbox/blob/252391c21946671a0c38e89ce61e39999fbc67fd/docs/sessions/session_log.md), [Session 133](https://github.com/OskarKrafft/political-sandbox/blob/6eba6a4218b7776aa51e172b8ada8684a0251f25/docs/sessions/session_log.md), [Sessions 134–137](https://github.com/OskarKrafft/political-sandbox/blob/3f4abeded7db264eb3c653f5956084dbf24265d2/docs/sessions/session_log.md), [Sessions 138–140](https://github.com/OskarKrafft/political-sandbox/blob/2ecb95499e9f201c85ad50e711421dac162b34be/docs/sessions/session_log.md), [Sessions 141–142](https://github.com/OskarKrafft/political-sandbox/blob/808bbbf4653e848dff179d32e1ebe165a016bbf3/docs/sessions/session_log.md), [Session 143](https://github.com/OskarKrafft/political-sandbox/blob/91e702ae8005a1e20bf2e8d4d443742e914f1967/docs/sessions/session_log.md), [Sessions 144–150](https://github.com/OskarKrafft/political-sandbox/blob/b3bf9ace10b36391758ff1538f2b5568145855d1/docs/sessions/session_log.md).

---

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

## Session 157: What Your Law Has Done So Far (December 23, 2026)
**Status**: COMPLETED
**Goal**: the open item from Session 154: while a law phases in, say what it does already, line by line, and have the month report name it before it works in full.
### Work Log
*   PR 132 merged on green CI.
*   `law-effects.ts`: `LawEffects.now` (each rule at its ramp's value today, only while the law phases in); `effectsOf(…, exact)` counts every problem and any climate change for the shares; `LawEffectLine.share` and `now` (money in its own measure, „0 €“ while nothing works yet).
*   `LawEffects.tsx` `EffectLines`: a bar of one length under each label while the law phases in, „jetzt …“ under the full amount.
*   `briefing.ts`: `MonthReport.taking` (`takingLines`): „Wirkt zu N %“ with the largest budget and the most affected group, today against full, the month it works in full and what waits; „Wirkt jetzt voll“ once in its month, and `inForceLines` leaves out that law's rules; a rule in force says its change in words (`parameterChangeText`; before „2.026 Jahr“). `MonthReportDialog`: „Dein Gesetz wirkt“ / „Deine Gesetze wirken“, detailed at the simple level.
*   Tests: 14 months of the start page's bargain (the budget's share rises every month, the ticket's group at 0 € while the ticket waits, the report every month and once in full, no rule lines then), the minimum wage in the report, the bars on Lage, the dialog's section; related 941/941, E2E 12/12; phone walk over four months (390 px, 0 errors).
### Context Handoff
*   **Branch**: `feat/law-so-far` → PR, merge on green CI.
*   **Current State**: projections and UI; no world field, no save change.
*   **Next Step**: the own idea's carrier search in the worker; a debate's tone by the critic's stance (G55, reward check); Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 158: No Button Looks Dead (December 23, 2026)
**Status**: COMPLETED
**Goal**: the top finding of a persona quick check (Jonas and Selin on PR 133's build, 7/10 each, $0.22): grey buttons while the model reads, and a grey workshop button over a draft that changes nothing, read as broken.
### Work Log
*   PR 133 merged on green CI.
*   `components/common/ReadingProgress.tsx`: the idea field's reading progress (steps, a bar that approaches its end), shared; `IdeaMode` uses it.
*   `GoalSetup` and `GameMasterPanel`: while the model reads, the progress stands where the button stood; the separate status line under the office is gone.
*   `BillWorkshop`: a rule at today's values says „Noch wie heute: Schieb einen Regler …“; beside the grey button the reason in the text colour, for a draft without change what to do (`NO_CHANGE` in `bills.ts`).
*   Found: a wedge motion's message carries the party's platform stance, not the motion's course: the FAZ calls a Greens' minimum wage motion „Solide“ (G55).
*   Tests: goals and the office during and after the reading, the workshop before and after the first slider; related 946/946; phone walk (390 px) with a delayed stand-in for the model.
### Context Handoff
*   **Branch**: `feat/visible-waits` → PR, merge on green CI.
*   **Current State**: UI only; no world field, no save change.
*   **Next Step**: a wedge motion's message in the motion's course (G55, self-play); the own idea's carrier search in the worker; a debate's tone by the critic's stance (G55, reward check); Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 159: The Election Night Says What the Numbers Mean (December 23, 2026)
**Status**: COMPLETED
**Goal**: finding 5 of the persona quick check on PR 133's build: the Greens' 11.6 percent and the seats needed their political meaning; and the chief of staff's model line on election night said „Ihre Idee“.
### Work Log
*   `electionNight`: `nearest` is the player's own best pair when no majority needs the player (before: always without the player, which for the Greens was „Union und SSW, 209“).
*   `nightStory`: the only majority names its margin („12 mehr als nötig“); the opposition aside says what opposition means.
*   `playerRole(night)` goes into the narrator's standing; the narrate prompt says „du“ and asks for the party's role on election night instead of „the idea“; `formalAddress` drops a line that says „Sie“ inside a sentence.
*   Phone walk (Greens, seed 42), one live narrate call: the line says „du“ and „Opposition“.
### Context Handoff
*   **Branch**: `fix/election-night-meaning` (on top of `feat/visible-waits`) → PR, merge on green CI after PR 134.
*   **Current State**: text and projection only; no world field, no save change.
*   **Next Step**: a wedge motion's message in the motion's course (G55, self-play run); the own idea's carrier search in the worker; a debate's tone by the critic's stance (G55, reward check).

## Session 160: A Motion's Story Is Its Course (December 23, 2026)
**Status**: COMPLETED
**Goal**: the FAZ called a Greens' minimum wage motion „Solide“ (persona quick check): a motion's message carried the party's programme without a starting point, so every paper praised almost every opposition motion.
### Work Log
*   `courseMessage(world, changes)` in `world/legislation.ts` (the issue a change moves most, its end and its start); `billActs` uses it unchanged.
*   `motionMessage` in `opposition-events.ts`: the wedge's and the firewall motion's message carries the motion's course and `profileStance: 'platform'`.
*   New optional `communicate.profileStance` (`acts.ts`, `applyActs` in `engine.ts`): where the message moves the acting party's own profile; absent, the story's stance as before. `data_model.md` updated.
*   Compared three versions in opposition self-play against main (12 runs each, 60 months): the motion as the party's profile cost the Greens two points in varied play; the programme as the story's end point judged the Left by its programme; the chosen one keeps varied play as it was and ends the free praise for wedge spam.
### Context Handoff
*   **Branch**: `fix/wedge-course` → PR, merge on green CI.
*   **Current State**: opposition self-play fingerprints change (Greens, Left, AfD), SPD and CDU do not; old saves replay unchanged.
*   **Next Step**: a debate's tone by the critic's stance (G55, reward check); the own idea's carrier search in the worker; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24); the Greens' polls in opposition (most runs end below the start).
