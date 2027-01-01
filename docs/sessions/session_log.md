# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here (AGENTS.md, Section 5). Earlier sessions (up to Session 157) are in git history: [Sessions 76–103](https://github.com/OskarKrafft/political-sandbox/blob/80938dc7052da90d177804bff3403a5711551eeb/docs/sessions/session_log.md), [Sessions 104–114](https://github.com/OskarKrafft/political-sandbox/blob/0ce15b5c5f3714bff665be735d83ab1e4e2e8e41/docs/sessions/session_log.md), [Sessions 115–116](https://github.com/OskarKrafft/political-sandbox/blob/d75a2406d03468ad10284b6faca836a5fc69b0a1/docs/sessions/session_log.md), [Session 117](https://github.com/OskarKrafft/political-sandbox/blob/42328b302d1af962da570fc75213d19ef33e299b/docs/sessions/session_log.md), [Session 118](https://github.com/OskarKrafft/political-sandbox/blob/8892200e8c67b7756f180e1ca48f9d08c193901d/docs/sessions/session_log.md), [Session 119](https://github.com/OskarKrafft/political-sandbox/blob/2b5b50b780bc27eddac37aed70c10503358d56fb/docs/sessions/session_log.md), [Session 120](https://github.com/OskarKrafft/political-sandbox/blob/e4aeab53c89d8eb1638ce05fc8025674154c8cfb/docs/sessions/session_log.md), [Session 121](https://github.com/OskarKrafft/political-sandbox/blob/d905478cef7e79b61ced35b0652e559e873e040f/docs/sessions/session_log.md), [Session 122](https://github.com/OskarKrafft/political-sandbox/blob/7b477b148b0148718daa212026048798737d9d06/docs/sessions/session_log.md), [Session 123](https://github.com/OskarKrafft/political-sandbox/blob/06892926f48c9ca40febe618e5146e53ba70028b/docs/sessions/session_log.md), [Session 124](https://github.com/OskarKrafft/political-sandbox/blob/7b1521c2dc82348f34930d6d28c08f2bc8bdc4d1/docs/sessions/session_log.md), [Session 125](https://github.com/OskarKrafft/political-sandbox/blob/c05482a7e62a2c82c9658b5c79fc6278eb02e74e/docs/sessions/session_log.md), [Session 126](https://github.com/OskarKrafft/political-sandbox/blob/7f9a3fc675c308efa639e9ea9b172a04776eb977/docs/sessions/session_log.md), [Session 127](https://github.com/OskarKrafft/political-sandbox/blob/1fb55d1ec7a9e30ea1eee093523fc1505c97dd63/docs/sessions/session_log.md), [Session 128](https://github.com/OskarKrafft/political-sandbox/blob/26c77f3b6915223cbd4f7f541a39213199bbbffc/docs/sessions/session_log.md), [Session 129](https://github.com/OskarKrafft/political-sandbox/blob/4a2d86cf6b3a96e1359d9fec6c8236a3ed2de2f7/docs/sessions/session_log.md), [Session 130](https://github.com/OskarKrafft/political-sandbox/blob/420bce9565452696542fdf871f87da19ccdda122/docs/sessions/session_log.md), [Session 131](https://github.com/OskarKrafft/political-sandbox/blob/252391c21946671a0c38e89ce61e39999fbc67fd/docs/sessions/session_log.md), [Session 132](https://github.com/OskarKrafft/political-sandbox/blob/252391c21946671a0c38e89ce61e39999fbc67fd/docs/sessions/session_log.md), [Session 133](https://github.com/OskarKrafft/political-sandbox/blob/6eba6a4218b7776aa51e172b8ada8684a0251f25/docs/sessions/session_log.md), [Sessions 134–137](https://github.com/OskarKrafft/political-sandbox/blob/3f4abeded7db264eb3c653f5956084dbf24265d2/docs/sessions/session_log.md), [Sessions 138–140](https://github.com/OskarKrafft/political-sandbox/blob/2ecb95499e9f201c85ad50e711421dac162b34be/docs/sessions/session_log.md), [Sessions 141–142](https://github.com/OskarKrafft/political-sandbox/blob/808bbbf4653e848dff179d32e1ebe165a016bbf3/docs/sessions/session_log.md), [Session 143](https://github.com/OskarKrafft/political-sandbox/blob/91e702ae8005a1e20bf2e8d4d443742e914f1967/docs/sessions/session_log.md), [Sessions 144–153](https://github.com/OskarKrafft/political-sandbox/blob/b3bf9ace10b36391758ff1538f2b5568145855d1/docs/sessions/session_log.md), [Session 154](https://github.com/OskarKrafft/political-sandbox/blob/42114ccbd6845cc3f8c829a94a1128b14d458309/docs/sessions/session_log.md), [Session 155](https://github.com/OskarKrafft/political-sandbox/blob/e8b8585fc1dc2f4c523bfa858a7390919ca8eef8/docs/sessions/session_log.md), [Session 156](https://github.com/OskarKrafft/political-sandbox/blob/6fd9cd56a4fb6a8156f631b8b7d1310b81e3e2ad/docs/sessions/session_log.md), [Session 157](https://github.com/OskarKrafft/political-sandbox/blob/909b021e5fadc8301e241b963999b19b668f95c6/docs/sessions/session_log.md).

---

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

## Session 161: A Debate's Verdict Follows the Demand (December 23, 2026)
**Status**: COMPLETED
**Goal**: G55: every Aktuelle Stunde got the same verdict from each paper (its candour), whoever asked on whatever issue, and the advisers' forecast showed no cost for the government.
### Work Log
*   `applyActs` (`engine.ts`): a `communicate` act in the `accountability` frame about the government, from a party outside it, with a stance, gets today's course as `from` and the tone rule `{ criticTone, criticToneAgreement }` (new model values in `constants.ts`, labels in `settings.ts`).
*   Tones: the Greens on climate, taz −0.40 / FAZ +0.27 / BILD +0.34; the Left on rents, taz −0.33 / FAZ +0.32; the AfD on migration, BILD −0.17 / taz +0.37. Forecast (six months): government approval −0.15 to −0.32 (before 0 to −0.03).
*   Opposition self-play (Greens, Left, AfD; 12 runs): 0 errors, end polls without a clear direction; reward test green.
### Context Handoff
*   **Branch**: `fix/debate-tone` → PR, merge on green CI.
*   **Current State**: opposition fingerprints change; a governing party's own accountability keeps the candour rule.
*   **Next Step**: the Left's housing debate still eases the coalition (its quarrel with the Union helps the SPD): a debate could name whom it attacks; the own idea's carrier search in the worker; Art. 67 GG (G13), formation memory (G13), withdrawing a doomed draft (G24).

## Session 162: The Debate's Topic Is a Choice (December 23, 2026)
**Status**: COMPLETED
**Goal**: Every action meaningful: the Aktuelle Stunde was one button on the sorest issue, with no decision in it; the month turn left the shell behind it live.
### Work Log
*   `soreIssues` ranks the government's sore points for the player (`sorestIssue` is its first); `debateCard(world, issue)`, `debateTopics` (three), `debateForecasts` (one forecast each against a shared baseline); `GameLoop.holdDebate` plays the picked topic as the same card; store action `holdDebate`; worker request `debate` and client `debateFor`.
*   `OppositionMoves`: the topics as a radio group of pills under the debate card, the picked topic's own gain and price, its own forecast after the move.
*   `AppShell` takes `inert`; the dashboard sets it while `MonthTurn` shows.
*   Persona quick check on the branch (Murat, Selin, 7/10 each, $0.17): Selin's reason to stop was the talk after her wedge (the team proposed the CDU/CSU; the dialog said „SPD stimmt zu“; the harness could not pick a 60-character-cut option). `talkTargets` orders a motion's governing groups by their wish and leaves out the player's own party; `talkVerdict`/`talkPreview` judge a governing group by the Bundestag's vote with discipline; the harness selects options by value.
### Context Handoff
*   **Branch**: `feat/debate-topic` → PR, merge on green CI.
*   **Current State**: engine and screen tested (972 related tests, E2E 12/12), phone walk done.
*   **Next Step**: the advisers could weigh the topics too (they still recommend the sorest); the own idea's carrier search in the worker; Art. 67 GG (G13); formation memory (G13); withdrawing a doomed draft (G24).

## Session 163: A Motion Reads as a Wedge (December 23, 2026)
**Status**: COMPLETED
**Goal**: Seen on the phone after PR 138: Lage framed the Greens' wedge as a failing bill („keine Mehrheit“, „Es fehlen 166 Stimmen“, warning colours), and the team suggested a talk with the SPD that its own preview said would change nothing.
### Work Log
*   PR 138 merged on green CI.
*   `motionReading` in `wedge.ts`: an opposition motion's Bundestag preview read with `wedgeOutcomeOf` and the vote scene's words; behind the junior partner's firewall the chancellor's party in `firewallScene`'s words („Brandmauer hält“ for the AfD); null in government or once the Bundestag has voted. `FocusBill`: „Dein Antrag“, the outcome word and line, warning colours only for „Die Koalition steht“.
*   `suggestedTalk`: on a motion before its Bundestag vote only a talk that tips a governing group (measured: one talk 0.15–0.18 against 0.4–0.8 lacking, Greens and Left, five seeds each). `TeamProposal`: the opposition's empty state names Kleine Anfragen, not Ressortarbeit.
*   Tests: four for the reading (the AfD's firewall among them), one for the card, the talk tests rewritten (`parties.breakRanks` 0.8 for a talk that tips); related 963/963.
### Context Handoff
*   **Branch**: `feat/wedge-reading` → PR, merge on green CI.
*   **Current State**: opposition self-play changes (the advisers' moves no longer spend a person on a talk that changes nothing); government play unchanged.
*   **Next Step**: the Bundestag room under the card still says „Es fehlen … Stimmen“ in warning colours for a motion; the advisers could weigh debate topics; the own idea's carrier search in the worker; Art. 67 GG (G13); formation memory (G13); withdrawing a doomed draft (G24).

## Session 164: The Interpreter Reads the World First (December 23, 2026)
**Status**: COMPLETED
**Goal**: Selin's quick check after PR 139 (7/10, goal reached, $0.12): the largest friction was waiting while the chief of staff reads an own move.
### Work Log
*   PR 139 merged on green CI.
*   Measured live (about 20 calls, ~$0.06): with the intent first nothing after the system prompt was cached; with it last 10,368 of ~10,530 input tokens are. Latency follows the answer's length (3.9–8.3 s for 377–971 output tokens). `minimal` effort: 0.4 s quicker on average, but it proposed a card already played and scattered moves; kept `low`.
*   `gmInterpretUserPrompt`: the intent last; the cost note in `lib/server/model.ts` and now.md's cost rule 6 corrected.
*   Persona harness: `settle` waits until the month turn is gone (Selin's „missing Weiter button“ was the turn's overlay in the screenshot).
### Context Handoff
*   **Branch**: `perf/gm-cache` → PR, merge on green CI.
*   **Current State**: prompt order only; no contract or save change; old saves keep their recorded readings.
*   **Next Step**: shorter answers from the interpreter (rationales, routes) if the voice holds; the own idea's carrier search in the worker; Art. 67 GG (G13); formation memory (G13); withdrawing a doomed draft (G24).

## Session 165: A Talk Shows Where It Moved the Partner (December 23, 2026)
**Status**: COMPLETED
**Goal**: Selin's wish for more immediate effects of opposition moves: after the wedge, what the player does should visibly move the coalition, and the game should say what it did.
### Work Log
*   PR 140 merged on green CI.
*   Measured (Greens and Left, seeds 42 and 7): only a talk moves the SPD on a motion (52 → 62 %, 87 → 99 % of its edge); the debate, a group talk and the month turn do not. A talk's report said „SPD trägt … mit“ while the SPD voted no with its coalition; the Left's SPD tips after two talks, but the team suggested none.
*   „Dein Antrag“ on Lage draws the builder's coalition picture and edge bar (`CoalitionRift`, `EdgeBar`, the reading's `rift`); a talk with a bound group reports its Bundestag vote (`boundTalkOutcome`); the team suggests the first of two talks that tip (`followUpTalk`).
*   Bill warnings past the first stage were lost (`billInsights` sliced the preview twice); fixed with a regression test.
### Context Handoff
*   **Branch**: `feat/wedge-rift-lage` → PR, merge on green CI.
*   **Current State**: views and report texts; the suggestion changes the advisers' and the office's talks on motions; no contract or save change.
*   **Next Step**: more levers on a motion besides talks (unions, the SPD's own wing in public); shorter interpreter answers if the voice holds; the own idea's carrier search in the worker; Art. 67 GG (G13); formation memory (G13); withdrawing a doomed draft (G24).

## Session 166: An Exhausted Key Says So (December 23, 2026)
**Status**: COMPLETED
**Goal**: The next friction after PR 141 by a persona quick check, and the start page's wait.
### Work Log
*   PR 141 merged on green CI.
*   Shorter interpreter answers measured live (12 calls, ~$0.065): 32 % fewer visible tokens, but more reasoning, only 9 % less time; dropped.
*   The Gisela and Katrin quick check did not start: OpenAI answered 429 `api_key_spend_limit_exceeded` (type `insufficient_quota`) for the proxy's key. `classify` read it as a rate limit (wait, retry, „Gleich noch einmal versuchen“); now the quota. The owner was told; no model calls until he raises the key's limit.
*   The start page's reading steps and bar follow the 4–8 s of a cached reading.
### Context Handoff
*   **Branch**: `feat/reading-pace` → PR, merge on green CI.
*   **Current State**: no model calls possible until the key's spend limit is raised (check with one tiny call before any persona run).
*   **Next Step**: zero-cost audit work (screens with the Game Master stood in by a Playwright route); streaming the interpreter's summary; the own idea's carrier search in the worker; Art. 67 GG (G13); formation memory (G13); withdrawing a doomed draft (G24).

## Session 167: A Month Report That Is Right, and a Move That Says What It Does (December 23, 2026)
**Status**: COMPLETED
**Goal**: The owner's „jede Aktion meaningful“: play the SPD's first four months on a phone without the model and fix what reads wrong.
### Work Log
*   PR 142 merged on green CI.
*   Walk (seed 42, 390 px, model stubbed out): election night to the June budget, 0 page errors.
*   `finalVoteRound` (legislation): the month of the last vote as the stage track dates it; the report, the agenda, Karlsruhe, Lage's card, Vorhaben and the legislation panel name it.
*   `decisionsIn`: the month turn's outcomes (`decision:<n>:`, `decision:exit:`) are no player decisions; the chief of staff stops mourning other parties' failed motions.
*   `billVerdict` (bill-outlook) and `PlayedNote`: after „Spielen“ the note says whether the bill carries and when, then its contents, and „Zum Gesetz“ scrolls to Lage's card; a card's bill under another title is found by its log entry.
### Context Handoff
*   **Branch**: `fix/report-truth` (PR to main).
*   **Current State**: tests pin each fix and fail on the old code; phone walk checked; screenshots in `/mnt/project-files/screens/2026-12-23/gespielt-*.png`.
*   **Next Step**: the month report's headline („Ein Monat mit Licht und Schatten.“ every month) and the chief of staff's repeated line; then the items in `now.md`.

## Session 167a: Building Majorities Across Terms (December 23, 2026, Codex)
**Status**: COMPLETED (documentation)
**Goal**: Carry the owner’s decision on long-term political change into the vision and roadmap.
### Work Log
*   Added §7.1, litmus scenario L10, the player task, implementation steps T1–T6, a three-path acceptance test plan and G60.
*   Checked the existing campaign, housing, replay and foreign-policy paths. No gameplay or save changes.
### Context Handoff
*   **Branch**: Local patch prepared on `docs/majorities-over-time` against `6caca3f5`.
*   **Current State**: L10 is planned. The existing L1–L9 suite and the previous handoff’s work remain in place.
*   **Next Step**: At a clean branch boundary start [T1](../ai_context/roadmap.md#l10-implementation-plan). Cover draft, anticipated and live campaigns with one shared strength calculation. Keep old saves and L7 unchanged.

## Session 168: The Month Says What Moved (December 23, 2026)
**Status**: COMPLETED
**Goal**: The two language findings of the SPD month walk: one headline for every month, one sentence of the chief of staff for two.
### Work Log
*   `cockpit.ts`: `Kpi.moves` (words for a rise and a fall of each key number, both sides, each as once, again and strong) and `Kpi.deltaBefore`; `monthVerdict` names the best and the worst move („Die SPD legt zu, die Koalition knirscht.“, „legt weiter zu“, „legt kräftig zu“).
*   `briefing.ts`: `ReportLine.cleared` for a bill that cleared a stage; `chiefOfStaffLine` says it and varies its evening sentence by month.
### Context Handoff
*   **Branch**: `feat/month-headline` (PR 143 merged into main first).
*   **Current State**: tests for both sides and two months of the chief of staff; phone walk on seed 42 reads March and April „Die SPD legt weiter zu, die CDU/CSU grollt weiter.“, May „Die SPD legt kräftig zu …“, 0 errors.
*   **Next Step**: the items in `now.md`.

## Session 169: Organised Power That Changes (December 23, 2026)
**Status**: COMPLETED
**Goal**: Integrate the owner's decision on L10 (prepared as Session 167a) and build T1, starting from a failing multi-round test.
### Work Log
*   PR 145: the L10 patch applied cleanly on `6caca3f5`, then merged with PR 144.
*   `world/organisations.ts`: `campaignPower`, `organisationMonth`, the `organisations` mechanic (phase 76); `campaignStances` takes what a group has committed to other bills; `expectedCampaigns` is the one preview of campaigns (drafts, pending bills, workshop, builder's offers).
*   `WorldStart.model`: games begun earlier stay and rebuild without organisations.
*   Checked against the build before: two of its saves play 14 months to the same fingerprint; self-play of six runs in the changelog.
### Context Handoff
*   **Branch**: `feat/organised-power` → PR, merge on green CI after PR 145.
*   **Current State**: T1 done; L10 itself is open (G60). The player reads it only in a campaign's text and the new assumption.
*   **Next Step**: T2 as described in `now.md`.

## Session 170: Money Becomes Homes (December 23, 2026)
**Status**: COMPLETED
**Goal**: T2, first part (L10): homes as a stock by owner, starting from a failing multi-round test.
### Work Log
*   PR 146 (T1) merged on green CI.
*   `world/housing.ts`: the `housing` mechanic (phase 11), `problemUnits` for every reader of a rule's problem effect, `housingProgress`, `hastenProjects` for a minister who pushes implementation; `bindingYears`; the assumption `construction_capacity`.
*   `law-effects.ts`: homes a year before the vote; under construction, finished and still bound afterwards. No effect is claimed before a home stands.
*   Analyse › Haushalte: rented homes in Germany by owner, with the note that the model knows no single city.
### Context Handoff
*   **Branch**: `feat/housing-stock` → PR, merge on green CI.
*   **Current State**: T2 half done; sources and estimates are named in the changelog.
*   **Next Step**: T2, second part, as described in `now.md`.

## Session 171: Who Owns the Homes, Who Has a Say (December 23, 2026)
**Status**: COMPLETED
**Goal**: T2, second part (L10): transfers between owners and a tenants' right, starting from a failing multi-round test.
### Work Log
*   PR 147 (T2, first part) merged on green CI; self-play over all parties without errors.
*   `public_home_trade` and `tenant_councils` in the 2025 library; the `housing` mechanic moves homes between owners; `groupSay` and `joinsBySay` in `world/organisations.ts`; the assumption `tenant_say`.
*   `law-effects.ts`: lines of the kind `control`, in a neutral tone.
*   Finding: the right alone adds about 4.5 % members in four years. Left as it is and handed to T3.
### Context Handoff
*   **Branch**: `feat/tenant-councils` → PR, merge on green CI.
*   **Current State**: T1 and T2 done; sources and estimates are named in the changelog.
*   **Next Step**: T3, as described in `now.md`.

## Session 172: Groups Act on Their Own (December 23, 2026)
**Status**: COMPLETED
**Goal**: T3, first part (L10): interest groups choose where they organise and what they fight for, starting from a failing multi-round test.
### Work Log
*   PR 148 (T2, second part) merged on green CI.
*   `world/organisations.ts`: focus, the echo of laws won and lost, `groupStandings`; `world/distribution.ts`: `controlImpact`; assumptions `threat_mobilisation` and `victory_effect`.
*   Analyse › Haushalte: „Wer sich organisiert“.
### Context Handoff
*   **Branch**: `feat/organising-choices` → PR, merge on green CI.
*   **Current State**: T1, T2 and the first part of T3 done.
*   **Next Step**: T3, second part, as described in `now.md`.

## Session 173: The Start Belongs to Every Party (December 23, 2026)
**Status**: COMPLETED
**Goal**: What the first three months say wrong to a player who starts as the CDU/CSU, the Greens, the Linke or the AfD (phone walks, seed 42, no model).
### Work Log
*   `election.ts`, `ElectionNight.tsx`: the party's own venue, `ElectionNight.before` (2025 per party, later from the own term), asides for an absolute majority, the strongest party and a majority with a party ruled out.
*   `goals.ts`: up to four suggestions from the party's own programme (`courseLean` in `world/model.ts`); no AfD goal for the AfD or a party governing with it. `GoalSetup.tsx`: the opposition's header.
*   `budget-events.ts`: a partner drafts along its own line (`budgetLean`); the player's options name the partner only where its line asks for them. `briefing.ts` (`nextMoves` names the blocker), `insights.ts`, `glossary.ts`, `explain.ts` (three driver labels).
*   Docs: the owner's budget decision (no persona runs, the model only for changes to the Game Master) in `now.md`, `AGENTS.md`, `feedback-loop.md`, `testing_strategy.md`.
### Context Handoff
*   **Branch**: `fix/any-party-start`.
*   **Current State**: tests for all five parties; related tests, self-play and the phone walks in the changelog entry.
*   **Next Step**: the items in `now.md`; what was seen and left is in its paragraph *The start as another party*.

## Session 174: Alliances with Interest Groups (December 23, 2026)
**Status**: COMPLETED
**Goal**: T3, second part (L10): parties and interest groups sign alliances by the same rules, starting from a failing multi-round test.
### Work Log
*   PR 150 (T3, first part) merged on green CI and self-play.
*   `world/alliances.ts`: answer, demands, moves of other parties, the mechanic that settles a promise; the effort in `world/organisations.ts`.
*   Team assignment, „Eigener Zug“ (Game Master contract and keyword search), briefing reminder, Analyse › Haushalte.
*   First version drained the fund and cut the usual outreach, so an alliance cost members; a reserve fixed it.
### Context Handoff
*   **Branch**: `feat/group-alliances` → PR, merge on green CI.
*   **Current State**: T1, T2 and two of three parts of T3 done.
*   **Next Step**: T3, third part, as described in `now.md`.

## Session 175: People Learn from What Is Built (December 23, 2026)
**Status**: COMPLETED
**Goal**: T3, third part (L10): voter segments learn from homes announced and lived in, starting from a failing multi-round test.
### Work Log
*   PR 151 (T3, second part): self-play over all parties without errors.
*   `world/experience.ts`: announced against occupied homes, `expectation.*`, `wantedShift` for public opinion, `hope` for the organisations; assumptions `lived_experience` and `relief_organising`.
*   Analyse › Haushalte sets homes lived in against homes announced; assumptions about groups moved to the voters' theme in the settings.
### Context Handoff
*   **Branch**: `feat/lived-outcomes` → PR, merge on green CI.
*   **Current State**: T1, T2 and T3 done.
*   **Next Step**: T4, as described in `now.md`.

## Session 176: A Failed Bill's Second Attempt (December 24, 2026)
**Status**: COMPLETED
**Goal**: T4, first part (L10): keep what decided a defeat, compare it with today, try the same bill again.
### Work Log
*   `coalitionAssessment` and `oppositionAssessment` return the parts of their judgement; `world/attempts.ts` records them at a defeat and compares.
*   Vorhaben: „Seit damals“ under the player's failed bills (`RetryPanel.tsx`).
### Context Handoff
*   **Branch**: `feat/retry-bill` → PR, merge on green CI.
*   **Current State**: T1–T3 and the first part of T4 done.
*   **Next Step**: T4, second part, as described in `now.md`.

## Session 177: Which Law Made the Difference (December 24, 2026)
**Status**: COMPLETED
**Goal**: T4, second part (L10): a way for a changed society to reach every party, a run without one law, and the three housing paths through the ordinary procedure.
### Work Log
*   PR 151, 152 (T3) merged; PR 153 (T4, first part) opened.
*   `world/voters.ts`: what a party's own voters want against the start, and getting used to a course; `World.voters`, model 8.
*   `without-law.ts` and `RebuildOptions.withoutBill`; „Und ohne dieses Gesetz?“ in `RetryPanel.tsx`, computed in the worker.
*   Scan of some 65 laws that can pass today against 294 bills that cannot: money and red lines turn votes, tenants' members do not reach the CDU/CSU.
### Context Handoff
*   **Branch**: `feat/three-paths` → PR, merge on green CI after PR 153.
*   **Current State**: T1–T4 done; the rent law stays blocked on every housing path at the default assumptions.
*   **Next Step**: T5, worker representation: a law that changes how unions and employers organise, as described in `now.md`.

## Session 178: A Say at Work (December 24, 2026)
**Status**: COMPLETED
**Goal**: T5, first part (L10): the mechanisms of T1–T4 outside housing, starting with worker representation, for the library and for drafted rules.
### Work Log
*   PR 154 (T4, second part) merged on green CI.
*   `Institution.participation` in its own type file: homes or people, groups on both sides, its own assumption, words. `groupSays` replaces `groupSay`; what a right was at the start counts as already in the members, so today's rules are neutral.
*   `works_councils`, assumptions `workplace_say` and `works_council_firms`, model 9; `sayImpact` for campaigns, alliances and previews alike.
*   Rule smith: `participation` in the answer, the prompt, the validation and the world's second check; the draft brings an assumption where the world has none.
*   Sources read December 23, 2026: WSI-Mitteilungen 4/2025 (IAB-Betriebspanel 2024), DGB press release of April 6, 2022, Jirjahn and Smith 2017, Trier research paper 2013-03 on works councils and membership.
### Context Handoff
*   **Branch**: `feat/worker-say` → PR, merge on green CI.
*   **Current State**: no paid model call made; the new field of the drafts has only met synthetic answers.
*   **Next Step**: T5, second part: trade with China (roadmap, T5.2).

## Session 179: Cheap Goods, Lost Jobs (December 24, 2026)
**Status**: COMPLETED
**Goal**: T5, second part (L6, G51): trade with China that divides households and branches, duties with a price, and suppliers that take time.
### Work Log
*   PR 155 (T5, first part) merged on green CI.
*   `world/china-trade.ts`: the `industry` mechanic, second suppliers, and one step shared by simulation and preview; `eu_china_tariffs`, `china_shock`, the crisis `china-surge` with three answers, model 10.
*   „Handel mit China: an der Kasse und im Werk“ in Analyse › Atlas, a line on industrial jobs in every bill's effects.
*   The new crisis stands last in the list, so that a seed draws the same other crises as before.
*   Sources read December 23–24, 2026: Destatis (trade 2025, press release of February 2026; industrial employment, April 2, 2025), IW-Kurzbericht 2026 on China's part in deindustrialisation, ECB blog of July 30, 2025, KfW Research Fokus Nr. 516 (rare earths).
### Context Handoff
*   **Branch**: `feat/china-trade` → PR, merge on green CI.
*   **Current State**: no paid model call made.
*   **Next Step**: T5, third part: Ukraine and European security (roadmap, T5.3), with separate accounts of state capacity, competitiveness and people's safety and living conditions for Ukraine, Russia and China.

## Session 180: The War and Its People (December 24, 2026)
**Status**: COMPLETED
**Goal**: T5, third part, first half (L6, G51): separate accounts for Ukraine, Russia and China, and talks the affected governments decide.
### Work Log
*   PR 156 (T5, second part) merged on green CI.
*   `world/abroad.ts`: the `abroad` mechanic, talks, the truce and one step shared by simulation and preview; `stepFront` taken out of `geopolitics` so that the preview moves the front the same way; `ukraine_civil_aid`, the act `terms`, model 11.
*   „Der Krieg und die Menschen“ in Analyse › Atlas, a line on civilians in every aid bill's effects.
*   A first version tied a guarantee to 0.3 % of GDP for defence at once. It cost the coalition its budgets even when the talks failed, so the guarantee now only counts what stands behind it.
*   Comparing six seeds with main showed an old fault: a crisis or the budget pushed out the question about the partner's initiative, which then failed unanswered. The initiative now asks first (`nextDilemma`).
*   Sources read December 23–24, 2026: UN human rights monitors (civilian casualties 2024 and 2025), UNHCR fact sheet of February 2025, Bundesregierung (support for Ukraine), IMF Article IV 2025 on China, OSW on Russia's budget, Belfer Center on a possible attack.
### Context Handoff
*   **Branch**: `feat/ukraine-security` → PR, merge on green CI.
*   **Current State**: no paid model call made.
*   **Next Step**: T5, third part, second half (roadmap, T5.3), then T6.

## Session 181: Before and After an Attack (December 24, 2026)
**Status**: COMPLETED
**Goal**: T5, third part, second half (L6, G51): compare preparations before a possible Russian attack in Europe, and three answers after it from one save.
### Work Log
*   PR 157 (T5, third part, first half) merged on green CI.
*   `world/attack.ts`: the `attack` mechanic, the crisis `russia-attack`, rules `civil_protection` and `baltic_presence`, assumption `arms_spiral`, the act `response`, model 12; a card in Analyse › Atlas, lines in a law's effects, the course asked again every four months.
*   The first version weighed the two rules too heavily: the CDU/CSU took them as a price, and 24 tests lost the package that carries the wealth tax. Their weight now follows the defence budget's per euro, and the bargain search drops a price that a better one on the same course beats. No older package changed.
*   Sources: ZDF and Bundesregierung (10 bn € for civil defence until 2029), Reuters October 10, 2025 (evacuation plans of the Baltic states), Belfer Center (a limited incursion more plausible than a large offensive), Jervis 1978 on the security dilemma.
### Context Handoff
*   **Branch**: `feat/european-security` → PR, merge on green CI.
*   **Current State**: no paid model call made.
*   **Next Step**: T6 (roadmap): a change of government, repeal and what outlasts it, the legacy.

## Session 182: Power Changes Hands (December 24, 2026)
**Status**: COMPLETED
**Goal**: T6 (L10, G60): rivals take laws back after a change of office, and the player sees what outlasts a law.
### Work Log
*   PR 158 (T5, third part, second half) merged on green CI.
*   `world/reversal.ts` and `partyOptions`: the value before a rival's law is one more candidate; model 13.
*   `remains.ts`: a law's fate, the game without it, conditions moved since the start; scene „Was davon bleibt“, the same panel on Vorhaben, goals on the same quantities.
*   A first version let a coalition partner take back the other's law while both governed, and gave a word to keep to parties that had voted for it. Both are gone.
*   The run without one law first compared only bills that exist in both games; a bill that exists in one of them is now named too.
### Context Handoff
*   **Branch**: `feat/power-changes-hands` → PR, merge on green CI.
*   **Current State**: T1–T6 built; no paid model call made.
*   **Next Step**: see now.md, *Building majorities over time*.

## Session 183: The price of organising after a defeat (December 24, 2026)
**Status**: COMPLETED
**Goal**: Check L10 against the playable game, assess local fiscal choices and prepare an observed test.
### Work Log
* Verified PR 159 in Vercel and corrected the production URL. Added model 14's forecast of organised influence, an assignment from the failed bill and first-visit import.
* Added the common post-defeat comparison with actual completions and votes. Four synthetic save files imported in local mobile Chromium at 390 × 844, and the original demand reached the signed alliance on each. No paid calls.
### Context Handoff
* **Branch**: `feat/organised-power` from 6c40b89.
* **Current State**: G60 remains open. See the [review](../reviews/20261224_review_majorities-and-municipalities.md) for what the three branches establish and the municipal gap.
* **Next Step**: Observe human players on the same defeat and distinguish organised influence from fiscal necessity.

## Session 184: International majorities and ownership (December 25, 2026)
**Status**: COMPLETED
**Goal**: Extend L10 abroad and document the broader system-change direction.
### Work Log
* Model 15, national EU elections, one UN conflict, competition and public compute, shared receipts and interest sensitivity. New Atlas views with draft links. No paid model calls.
* The same infrastructure text wins after a French model ballot and loses after a Polish one with other inputs held fixed. This is a Council comparison only.
### Context Handoff
* **Branch**: `feat/political-choices` from PR 160.
* **Current State**: Subset of countries, simplified behaviour. See G8, G23, G51, G54, G60 and G62–65.
* **Next Step**: Observe players starting December 27. Trace changes of control through another government and test investors' alternatives.

## Session 185: From the failed bill to a demo (December 25, 2026)
**Status**: COMPLETED
**Goal**: Plan the playable introduction and the trailer with a common, reproducible case.
### Work Log
* PR 161 merged. Production mobile smoke test passed. All seven sample saves replayed with matching variables, including one further month. Twenty offline campaigns of 60 months passed.
* Added a demo sequence, shot list, evidence boundaries, references and first-viewer test. Verified the example through the majority builder in mobile Chromium, plus both rent retries from the saved games.
### Context Handoff
* **Branch**: `docs/demo-trailer` from PR 161.
* **Current State**: One proposed 60-second cut with German and English copy. No public demo or trailer release. In the mobile offline test „Eine Vermögensteuer einführen“ worked while „Warum führen die nicht einfach eine Vermögensteuer ein?“ did not lead to a draft.
* **Next Step**: Start with the player's own idea as requested. Keep the typed proposal and preset seat estimate separate. Test the bargaining loop. Use the rent case separately. Observe people from December 27.

## Session 186: A question is still open (December 25, 2026)
**Status**: COMPLETED
**Goal**: Start with the player's words without silently choosing a political position.
### Work Log
* PR 162 merged. Check for clarification before the interpreter. An explicit choice starts a normal typed proposal. No engine changes, saved fields, model calls for clarification or changes to the vision.
* 59 targeted tests, including old saves, replay and housing comparisons. Production browser checks at 320, 390 and 1440 pixels with model routes disabled. A phone regression covers the initial question.
* The English trailer title is *Majorities*. The roadmap distinguishes Simile's visual influence from technical inspiration. Marketing materials remain private.
### Context Handoff
* **Branch**: `fix/clarify-idea` from PR 162.
* **Current State**: Narrow German question pattern, broader requests for clarification. Direct wording still reaches the builder. No change to full-game interpretation.
* **Next Step**: From December 27, observe whether people can correct a reading in their own words, and distinguish a proposal, a forecast and a decision. Keep G31 and G60 open.

## Session 188: A playable world (December 26, 2026)
**Status**: COMPLETED
**Goal**: Preserve the owner's campaign direction for the coming months.
### Work Log
* Updated vision §§7.2, 9.4 and 11.5, the roadmap and G66. No runtime changes.
### Context Handoff
* **Branch** `docs/playable-world` · **Current State** Local documentation against PR 163. **Next Step** Define a regional comparison and observe whether players can identify a lasting change. Keep the renderer choice open.

## Session 189: From a phone to an investment bill (December 26, 2026)
**Status**: COMPLETED
**Goal**: Start and resume a local campaign from the Home Screen and compare a federal proposal from two places.
### Work Log
* Added bilingual manifests, icons, install help, a versioned offline shell, and a production Chromium test. Reopened the same campaign offline and reached the workshop. Physical-device checks remain open.
* Compared Duisburg and Leipzig via the existing Länder preview. Tested the provisional budget hold and subsequent implementation across months. No simulated city allocation, model calls, schema or vision changes.
### Context Handoff
* **Branch** `feat/mobile-alpha` · **Current State** Production build and narrow-screen route verified locally. **Next Step** Test installation and save transfer on physical phones, then reconcile a local project with the federal accounts (G66).

## Session 190: A place to revisit (December 26, 2026)
**Status**: COMPLETED
**Goal**: Let the player see how a federal investment changes two places and where a deal can fail.
### Work Log
* New campaigns keep a ledger for two fictional projects. Monthly delivery uses effective spending, the interest rate and operator terms. Existing starts keep their old Atlas.
* Added two illustrated sites, editable terms, a comparison in the workshop and a screen-reader description. Checked the offline phone route, conditional delivery, replay and the GM vocabulary ceiling. No paid calls.
### Context Handoff
* **Branch** `feat/ruhr-projects` · **Current State** Model 16, local production build and mobile case passed. **Next Step** Observe the return to Today and a failed financing offer, then follow the local effects into firms and households (G66).

## Session 191: One offer in two renderers (December 26, 2026)
**Status**: COMPLETED
**Goal**: Try a 3D place in the live Atlas and prepare an equivalent Unity test.
### Work Log
* Added an optional WebGL view, camera controls, a return to the operator and a one-tap threshold preview. Checked the offline switch including forced context loss. Saved campaigns and the engine are unchanged.
* Exported a synthetic ten-frame recording to a self-contained bilingual HTML viewer and Unity project. Tested all browser frames. No Unity Editor was installed, so no Unity performance or rendering claim.
### Context Handoff
* **Branch** `feat/harbour-3d` · **Current State** Web trial and comparison kit ready. **Next Step** Validate import in Unity and run both against the same recorded inputs before deciding on a renderer (G66).

## Session 192: Words before numbers (December 28, 2026)
**Status**: COMPLETED
**Goal**: the owner's playtest of December 27 (the Left, phone, „Einfach“, issue #169): he did not understand what his actions do, where a bill came from or what he should want. Plus the Left's colour (#166) and the zoom on the note.
### Work Log
* Rebuilt his game as saves and read every screen of the first months at 390 px, before and after.
* `plain-words.ts`: forecasts, the coalition's state, capacity and a bill's origin as sentences; used by the key numbers, the moves, the advisers, the action menu, decisions, the played note and the bills at „Einfach“.
* `OppositionMoves`: aims with a preview; the act has its own button. `moveBrief` in `opposition-cards.ts`. New names for the three moves; ids and acts unchanged.
* Month-report lines, the partner's answers, the hand-back and a talk's outcome fold their model numbers („wie viel?“).
* Tests: `plain-words.test.ts`, `KpiStrip.test.tsx`, the moves at „Einfach“ (no model number in the text, nothing played by the first tap); changed expectations for names and texts elsewhere.
### Context Handoff
* **Branch** `claude/project-thread-vkj8xg` · **Current State** Texts and views only; no world field, no save change. **Next Step** The owner's judgement, then the same look at the government's month (G67).

## Session 193: Writing a bill in words (December 28, 2026)
**Status**: COMPLETED
**Goal**: the same comprehensibility for governing (G67): the bill workshop and the team's assignments at „Einfach“ without model values.
### Work Log
* Walked an SPD government's first month at 390 px: workshop with one and three rules, bargain search, every assignment, a talk's answer, the Team screen.
* `plain-words.ts`: `settingWords`, `draftVerdict`, `draftPath`, `draftCapacityWords`, `budgetWords`; `partWords` in `reason-words.ts`. Used by `BillWorkshop`, `BargainFinder`, `AssignmentDialog`, `TeamMoves`, `GameMasterPanel`, `AemterView`.
* Capacity, reshuffles and a talk's answer fold their figures at every level. The bargain search named the SPD to every party.
### Context Handoff
* **Branch** `claude/project-thread-vkj8xg` · **Current State** Texts and views only; no world field, no save change. Self-play suite not run. **Next Step** The owner's judgement; then a governing player's actions as aims (G67). A talk's preview is slightly too pessimistic (technical debt).

## Session 194: The month on one desk (December 29, 2026)
**Status**: COMPLETED
**Goal**: the owner's request: review the player experience as a UX expert and a game developer would, and make the most important improvements; tangible origins and options, nothing taken out behind them.
### Work Log
* Walked and measured the game on a phone as the SPD in government and the Left in opposition; review in `docs/reviews/20261229_review_player-experience.md`.
* `desk.ts`, `aims.ts`, `play-preview.ts`, `month-moments.ts` (projections) with tests over months of play; `Desk`, `LageDesk`, `MonthAims`, `MonthMoments` (views). `DilemmaPanel`, `FocusBill`, `MotionsCard`, `OppositionMoves` and `TeamProposal` can stand inside a desk row.
* Fixed on the way: a play's preview left out its own gestures; the page grew wider than a phone when a hand of choices stood outside a positioned card.
### Context Handoff
* **Branch** `claude/project-thread-vkj8xg` · **Current State** „Einfach“ has the desk; „Fortgeschritten“ and „Experte“ keep the open layout. No world field, no save change. **Next Step** The owner's judgement on the desk; then the way in (contract, goals), options of a decision at a glance, faces and voices on the desk (review, findings 11 to 13).

## Session 195: Faces and voices on the desk (December 29, 2026)
**Status**: COMPLETED
**Goal**: finding 13 of the review: show who wants something of the player.
### Work Log
* `desk-voices.ts` picks the person and the line for each matter from the world's facts; `Desk` shows portrait, line and name. Read over 20 months of five saves (government and opposition).
### Context Handoff
* **Branch** `claude/project-thread-vkj8xg` · **Current State** Views and texts only; no world field, no save change, no model call. **Next Step** The owner's judgement on the desk; then the way in and a decision's options at a glance (review, findings 11 and 12).

## Session 196: A Shorter Way In (December 29, 2026)
**Status**: COMPLETED
**Goal**: findings 11 and 12 of the player-experience review: fewer screens before the first month, and a decision's options comparable at a glance.
### Work Log
*   `AgreementScene`: offices as faces, the others' share in one sentence, moods in words (`moodWord` in `cockpit.ts`), two folds; `VoteSummary` `brief`; `Fold` in `CoalitionFrame`.
*   `GoalSetup`: the chosen goal first, own words second, suggestions as single lines, targets behind a tap.
*   `DecisionTable`: every choice in view on a phone, with who it brings closer, who it costs, and the bill's verdict.
*   Phone walk (390 px, SPD, seed 42): mandate 2.8 → 2.3, contract 3.6 → 2.3, goals 3.1 → 1.8 screens; desktop walk at 1440 px.
### Context Handoff
*   **Branch**: `claude/project-thread-vkj8xg` → PR, merge on green CI.
*   **Current State**: UI and projections only; no world field, no save change.
*   **Next Step**: the owner's judgement; one new player observed through the first month.

## Session 197: The owner's key apart from the agents' (December 29, 2026)
**Status**: COMPLETED
**Goal**: the new OpenAI key on Vercel serves the owner's own play only.
### Work Log
* `lib/server/ai-access.ts`: guard on all five model routes; `/api/ai-access` unlocks a device; the KI-Einstellungen show the field; the game says why the AI is off.
* Tests: `npx vitest run lib/server/ai-access.test.ts components/settings app/api`.
### Context Handoff
*   **Branch** `claude/project-thread-vkj8xg` · **Current State** Built and tested without a model call. **Next Step** The owner has set `OPENAI_API_KEY_TESTING` and `AI_ACCESS_CODE` on Vercel (Production); he unlocks his devices once this is deployed.

## Session 198: Opposition is the player's to play (December 29, 2026)
**Status**: COMPLETED
**Goal**: no text presents toppling the government as the point of opposition (owner's note of the same day).
### Work Log
* Start page, tour, opposition moves, motion builder, campaigns, notes, advice, team, election night, new term, legacy; „Keil des Tages“ → „Antrag des Tages“. Texts only.
* Tests: `npx vitest run components "app/[locale]" lib/game-engine/wedge.test.ts lib/game-engine/election.test.ts lib/game-engine/opposition.test.ts`; e2e `any-party`, `idea-mode`.
### Context Handoff
*   **Branch** `claude/project-thread-vkj8xg` · **Current State** PR, merge on green CI. **Next Step** Second change of the same day: neutral key numbers, verdict, forecasts and decisions in opposition (`rival`, `aboutRival`). Then G68: the advisers' weights.

## Session 199: The fitting model for each task (January 1, 2027)
**Status**: COMPLETED
**Goal**: compare gpt-5.4-mini, gpt-6-luna and gpt-6.1-terra on the game's tasks for under 30 cents and set the better one per task.
### Work Log
* `IDEA_MODEL` for interpret and extend with a fallback in the Game Master route; `wireEffort` and the finer retry in `lib/server/model.ts`; the interpreter's rule on named values; the cards' exact effect in the vocabulary; `evals/roles.eval.ts`.
* Live calls with the session's capped key, about 25 cents. Tests: `npx vitest run lib/server app/api components/settings lib/modules lib/game-engine/game-master.test.ts`, `npm run eval`.
### Context Handoff
*   **Branch** `claude/project-thread-vkj8xg` · **Current State** PR, merge on green CI. **Next Step** The owner's own live test with his key; then G68, the advisers' weights in opposition.
