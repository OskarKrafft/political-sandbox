# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here (AGENTS.md, Section 5). Earlier sessions (up to Session 123) are in git history: [Sessions 76–103](https://github.com/OskarKrafft/political-sandbox/blob/80938dc7052da90d177804bff3403a5711551eeb/docs/sessions/session_log.md), [Sessions 104–114](https://github.com/OskarKrafft/political-sandbox/blob/0ce15b5c5f3714bff665be735d83ab1e4e2e8e41/docs/sessions/session_log.md), [Sessions 115–116](https://github.com/OskarKrafft/political-sandbox/blob/d75a2406d03468ad10284b6faca836a5fc69b0a1/docs/sessions/session_log.md), [Session 117](https://github.com/OskarKrafft/political-sandbox/blob/42328b302d1af962da570fc75213d19ef33e299b/docs/sessions/session_log.md), [Session 118](https://github.com/OskarKrafft/political-sandbox/blob/8892200e8c67b7756f180e1ca48f9d08c193901d/docs/sessions/session_log.md), [Session 119](https://github.com/OskarKrafft/political-sandbox/blob/2b5b50b780bc27eddac37aed70c10503358d56fb/docs/sessions/session_log.md), [Session 120](https://github.com/OskarKrafft/political-sandbox/blob/e4aeab53c89d8eb1638ce05fc8025674154c8cfb/docs/sessions/session_log.md), [Session 121](https://github.com/OskarKrafft/political-sandbox/blob/d905478cef7e79b61ced35b0652e559e873e040f/docs/sessions/session_log.md), [Session 122](https://github.com/OskarKrafft/political-sandbox/blob/7b477b148b0148718daa212026048798737d9d06/docs/sessions/session_log.md), [Session 123](https://github.com/OskarKrafft/political-sandbox/blob/06892926f48c9ca40febe618e5146e53ba70028b/docs/sessions/session_log.md).

---

## Session 124: Previews Anticipate the Pushback (December 22, 2026)
**Status**: COMPLETED
**Goal**: The advisers called „Gemeinnütziger Wohnungsbau“ „heute mehrheitsfähig“ in every quick start, and in seven of twelve the coalition committee rejected it a month later. Every preview should judge a bill as it will be decided.
### Work Log
*   Cause: persons speak (phase 6) and groups campaign (phase 7) before a stage is decided (phase 8); the preview judged the bill before both. A CSU member's voice (−0.057) tipped the Union's +0.056; a tabled bill carries no campaigns until its first month.
*   `world/persons.ts`: `statementMotive` (the statement rule, shared by the month's options and the anticipation; the party's line judged last and only when it can matter), `anticipatedVoices`, salience weights memoised per person. Persons' options and choices byte-identical on 27 saved states.
*   `world/legislation.ts`: `withReactions` (campaigns not yet under way, anticipated voices; memoised per world and bill content), used by `previewProcedure`, `previewEveryStage`, `coalitionChance`. `world/people.ts`, `team.ts`: talk preview, price, outcome and the advisers' suggested talk judge it too (the outcome on a snapshot of the world under construction).
*   Tests: `world/anticipation.test.ts` (the housing card names the CSU member and fails as foretold; the talk goes to the Union; one voice per party and side, cooldown, no double counting; four months of advised cards fail only by the form on the day). Adjusted: the CO2 price is a coin toss in the committee (`majority.test.ts`), the wealth tax bargain is put to the vote despite the warning (`idea.test.ts`), the idea store picks a route that starts clean.
*   Found on the way, separate PR 97: the press offered the transport minister for a housing story (`responders` took the first ministry of the field).
*   Follow-up after the idea mode's browser test failed in CI: the first anticipation (one voice per party and side, the month's cap left out) heard 807 voices in 185 idea packages where the months raised 389 (the wealth tax bargain: five instead of one). `anticipatedVoices` now runs `ruleChoices` on the month's options with the bill's statements among them (options memoised per world; who prefers something else is not judged further; a bill already carrying the month's voices draws none): 389 of 389, Brier 0.013 → 0.008. The wing's conference motion (`motionToFile`) judges the bill as it stands (`previewEveryStage(…, { reactions: false })`): a mechanic decides with what happened, and it had rebuilt the month's options in every adviser forecast (SPD month turn +100 ms, now as before).
*   The browser test: the bargain is on a knife's edge (the Union −0.015 today, Gruber for it, the business associations against); a month later old grievances have faded and it carries. The test lets the bill vote where the autopilot stops before a stage.
### Context Handoff
*   **Branch**: `fix/preview-reactions` → PR 99, merged on green CI.
*   **Current State**: the preview foresees exactly the voices the month raises (389 of 389 in 185 idea packages; committee verdicts Brier 0.008). Advice truth over twelve quick starts: 0 of 24 advised cards fail the next month (before 7 of 36). Reward test, end of term: best 22.4, first 20.4, worst 17.5, passive 11.8 (before 22.8, 19.2, 17.5, 11.8); month 12: 23.8, 22.7, 21.4, 15.9. Self-play 20/20 without errors, none tips. Bench SPD p50 638–681 ms (old code 580–701 in the same session); e2e 10/10, unit 989/989.
*   **Next Step**: a change of government without an election where a majority stands (Art. 67 GG, G13); the formation reads what parties remember (G13).

## Session 125: Rules in Words, the Numbers on Tap (December 22, 2026)
**Status**: COMPLETED
**Goal**: Oskar's wish of December 3 (model values in words, numbers on tap) held only in some places: talks, the other parties' motions, the partner's initiatives, bargains, the term's record and the chronicle still read „Regulierungsstärke 0,4 → 0,45 (Index 0–1)“.
### Work Log
*   `world/changes.ts`: `parameterChangeText` says a rule on an abstract scale (an index or a share from 0 to 1) in words, the numbers on tap („etwas höher (0,4 → 0,45, Index 0–1)“); rules in their own unit (€, %, years, yes/no) keep their numbers, which already speak. `game-master.ts`: the judge's request lists every change on its own line.
*   Tests: `Campaign.test.ts`, `statutes.test.ts`.
### Context Handoff
*   **Branch**: `fix/changes-in-words` → PR 100, merged on green CI.
*   **Current State**: the places named above say rule changes through `parameterChangeText`.
*   **Next Step**: see Session 126.

## Session 126: Previews Judge as the Coming Month Will (December 22, 2026)
**Status**: COMPLETED
**Goal**: After a defeat, the idea mode's preview called the wealth tax bargain on the start page „scheitert“ in five of six seeds, and the committee carried it a month later.
### Work Log
*   Cause: the preview judged the partner with today's memory; the committee meets a month later, when the grudge from the defeat has faded by a month (the Union −0.0155 today, +0.0009 in the coming month). The anticipation of the month's voices was already exact (PR 99).
*   `world/legislation.ts`: `inComingMonth(world)` (the world with the round a month on, one view per world); previews judge in it: `previewProcedure`, `previewEveryStage` (not for mechanics, `reactions: false`), `coalitionChance`, `judgeMargin`. `world/people.ts`, `team.ts`: talk preview, price, outcome and the advisers' suggested talk.
*   Test: `world/anticipation.test.ts` plays the wealth tax bargain after a defeat over two months (seeds 2 and 3; it fails on the code before) and checks the view (one per world, variables and actors as they stand).
*   Checks: 71 second attempts after a defeat (eight ideas, six seeds): 1 miss, before 6. First attempts unchanged (185 packages, Brier 0.008, 389 of 389 voices); advice truth 0 of 24; unit 990/990; e2e 10/10.
### Context Handoff
*   **Branch**: `fix/preview-coming-month` → PR, merged on green CI.
*   **Current State**: previews judge as the coming month will; a second attempt after a defeat is foretold right in 70 of 71 cases. Reward test unchanged (end of term: best 22.4, first 20.6, worst 17.5, passive 11.8; month 12: 23.8, 22.7, 21.4, 15.9). Self-play 20/20 without errors; four runs take another path once an adviser's move changes, none tips (SPD seed 42 varied ends at 21.7 instead of 27.2, SPD seed 7 first at 16.1 instead of 19.9, after the election); p95 at most 1,005 ms.
*   **Next Step**: a change of government without an election where a majority stands (Art. 67 GG, G13); the formation reads what parties remember (G13); the bargain search could measure its margins with the reactions a package draws (today only its records do).

## Session 127: What the Persona Players Stumbled Over (December 22, 2026)
**Status**: COMPLETED
**Goal**: Six AI personas played main (PR 101) on a phone; fix what made an action look as if nothing happened or do something else than shown.
### Work Log
*   Persona run: quick check (Murat, $0.06), full run (six personas, $0.63); digest `docs/playtesting/personas/2026-12-22/digest.md`.
*   Idea mode: the words being read stand read-only in the field (`ideaStore.pending`, not saved; the start page's „Hol sie dir“ had read the wealth tax under an empty-looking field for four of four players); „Andere Idee“ in the builder; the own words at a decision stay in the field while she reads, the status stands there, and her answer takes the focus.
*   Builder: `gateFix` (`majority.ts`) names the one lever that carries the failing gate (share, offer, talk, else the chief of staff's package via `officePackages`, moved from the builder) with a button that sets it; only the daily searches the best package, in slices (`bestBoardSteps`; „Einbringen“ took 3.5 s of boards for the wealth tax).
*   Start page: the first tap on „Abstimmen lassen“ calls the vote („Abstimmung läuft …“). Opened „wie viel?“ numbers wrap.
*   Party conference: phone order motion → vote and move → speakers; the player's move joins the speakers list (`Speaker.yours`, `ConferenceView.responder`); conference and TV studio make the page behind inert (`components/shell/useEventScreen.ts`).
*   Cards: „Nächsten Monat“ on a card once the month's card is played; a pending bill's reason names it.
*   Phone check (production build, 390 px; seeded save with a pending motion): found that the conference's moves and Presse's statements took taps and did nothing while a decision of the month waited (the studio dropped a whole interview); the dashboard now hands both the team's block reason (conference: „Zur Entscheidung“).
### Context Handoff
*   **Branch**: `fix/persona-findings` → PR, merged on green CI.
*   **Current State**: the four recurring findings of the run are fixed, each with a test; open from the run: an offer's effect is hard to read before it is chosen (Lena, Gisela).
*   **Next Step**: a quick persona check of the fixes (one persona, ~$0.06); then Art. 67 GG (G13) and the formation's memory (G13).

## Session 128: Every Concession Says What It Does (December 22, 2026)
**Status**: COMPLETED
**Goal**: The persona run's last open finding (Lena, Murat, Gisela): the builder's offer cards said what a concession costs, not what it brings; players tapped to find out.
### Work Log
*   `leverEffect` (`majority.ts`): the package without a lever against the package with it, in one line and a kind (`carries`, `opens`, `closer`, `weaker`, `none`, `hurts`); a decider that moves without turning reads from `PackageJudgement.blockers[].margin` (new: the search's blocker margins on the judgement; `Board.blockers` optional). A count at a gate that passes either way counts from a tenth of the votes it needs.
*   `boardMemo`: each package built once per builder (cards, `gateFix`, the next tap); `gateFix` takes it.
*   Builder: every offer card and talk card shows the line (success, bright, muted, warning); a chosen card says what taking it out would lose; the talk card's old local `talkEffect` is gone (talks that only bring a party closer now stay in the list).
*   Tests: the asylum price carries the minimum wage, a second price then changes nothing, an association's offer would fail it; every Union price for the wealth tax brings the Union closer and none suffices; an invariant over 50 offer cards of twelve daily ideas; the memo equals `buildBoard` and `gateFix` reads through it; the builder's cards.
### Context Handoff
*   **Branch**: `fix/offer-effects` → PR 103, merged on green CI (a test that builds about 60 boards got its own time limit after 5.5 s on CI).
*   **Current State**: all findings of the December 22 persona run are answered. No world field, no change to the world or self-play. A quick check with one persona afterwards (Murat, $0.09) found new friction in the play-through on a phone: Session 129.
*   **Next Step**: a change of government without an election where a majority stands (Art. 67 GG, G13); the formation reads what parties remember (G13).

## Session 129: The Play-Through on a Phone (December 22, 2026)
**Status**: COMPLETED
**Goal**: A persona quick check after PR 103 (Murat, 16 steps, 390 px, $0.09): four times he stood at the panels beneath the story after a decision and scrolled up; the fast-forward vanished under his thumb when the decision came; he let the committee vote „out of duty“ on a card whose other option, a talk, said it changed nothing.
### Work Log
*   Cause of the scrolling: the story scrolled its end into view (`nearest`) on every change, after the new decision had taken the focus, and won; after an answer the page shrank by the card and left the phone at the panels.
*   `IdeaMode.tsx`: `showFork` brings a decision into view title first below the head (`scroll-mt-16`) and focuses it without a second scroll; the story's end is scrolled to the bottom of the screen only when out of view and no decision waits. The head sticks (`overflow-clip` on the card) with the month (the Stand panel goes) and the controls; the first button keeps its place; on a phone an icon pause and „Zur Entscheidung“ keep it one row (61 px). On a phone the principle panel and the narrator's repeat are left out; her model-written line carries „KI“ in the story.
*   `nextFork`: the talk only when it moves the decider (yes, price, abstention); no card when only the vote is left. Probe over twelve daily ideas, three seeds, two routes: the card stays wherever a talk names a price or a yes; it goes over the Union's red line (wealth tax) and once for the CO₂ price.
*   Tests: idea engine (the principle, multi-round with the defeat card first), the idea screen (focus, scroll, head, the AI mark), E2E idea mode. Phone check on a production build: head sticks, the defeat card's title below it with the focus, the newest line in view after a tap and while the story runs.
### Context Handoff
*   **Branch**: `fix/play-on-phone` → PR, merged on green CI.
*   **Current State**: no world field, no change to the world or self-play; saved idea runs with an open brink card still play (`choose` takes „Abstimmen lassen“ as before).
*   **Next Step**: withdrawing a doomed draft as a move of its own (G24); Art. 67 GG (G13); the formation reads what parties remember (G13).

## Session 130: After a Defeat, Build the Next Package Yourself (December 22, 2026)
**Status**: COMPLETED
**Goal**: The quick check's last finding (Murat, finding 5): the routes after a defeat „felt like the same step“; he took an uncertain bargain „to see whether such a deal does anything“ and could only find out months later. The builder, where every gate answers at once and every concession says what it does, was out of reach after the first bill.
### Work Log
*   `idea.ts`: the defeat card offers `rebuild` („Selbst ein Paket schnüren“) between the routes that carry today and those that would fail too; `choose` turns it into a route fork on the world after the defeat; the defeat card keeps all routes (the idea as drafted included, no option again), and the builder reuses them (the bargain search was ~230 ms of the tap).
*   `ideaStore.ts`: the choice opens the routes phase; `IdeaMode.tsx`: the builder starts at the top after a defeat; `MajorityBuilder.tsx`: „Neuer Anlauf“ and the defeat's reason (`failureSentence`) above the explanation.
*   Found in review: the day's result scored the first plan against the run's last bill (already after „Neu ansetzen“). `IdeaPlan.bill` (optional) names the plan's bill; the daily keeps its first plan („Für den Tag zählt dein erstes Paket.“ in the builder and the result); „Deine Mehrheit“ shows only when the plan's bill ended the story. The two defeat screen tests pin their world (`?seed=42`; `chooseSeed` is random without it, and one world had no „Übernehmen“).
*   Tests: idea engine (multi-round, seed 42: defeat, the card's order, rebuild, the office's bargain carries today, introduced, enacted, three decisions), the idea screen (Mehrheit step, reason, „Übernehmen“, „Einbringen“, the story keeps the defeat), E2E idea mode through the builder. Phone check on a production build: builder at the top 0.5 s after the tap, „Trägt heute – aber knapp“, enacted after 6 months, no errors.
### Context Handoff
*   **Branch**: `feat/rebuild-after-defeat` → PR, merged on green CI.
*   **Current State**: no world field, no change to the world or self-play; a saved run with an open defeat card has no rebuild option and plays as before; a saved plan without `bill` scores the last bill as before.
*   **Next Step**: Art. 67 GG (G13); the formation reads what parties remember (G13); withdrawing a doomed draft (G24).

## Session 131: „Trägt heute“ Holds What It Says (December 23, 2026)
**Status**: COMPLETED
**Goal**: Murat's quick check on PR 105 (16 steps, $0.09, 6/10): the builder said „Trägt heute, mit Puffer“, and three steps later the coalition committee failed it: the live Game Master read the Union's line on the wealth tax ×1.3, asked only before the vote, after the player had committed. A promise the decision breaks makes every lever meaningless.
### Work Log
*   `game-master.ts`: `readingsDue` (the crossings of the bill a package would become, by the month's own test, less the lines with a reading that still holds) and `packageCrossings`.
*   `ideaStore.ts`: „Einbringen“ asks first where a reading could decide a stage (never in the day's challenge, never without a model); busy text „Die CDU/CSU prüft deinen Entwurf …“; a reading that turns the verdict (carries → not, or the chance −5 points) keeps the builder open on the run (`IdeaRun.judgedAhead`), otherwise the bill goes in and takes it with its provenance.
*   `idea.ts`: `knownReadings`, `withJudgedAhead`, and on introduction the asked reading is logged and the idea's earlier readings are carried to the new bill (`carryJudgements` in `gm-records.ts`, hash `carried:<bill ids>`); the defeat card's routes weigh them. `majority.ts`: `buildBoard`/`boardMemo`/`ideaRoutes` take `readings`; `readingNotes` in words, the factor on tap.
*   `MajorityBuilder.tsx`: the reading as a note under the head (AI pill, reason in quotes, scrolled into view), the verdict waits with a spinner, the package holds still meanwhile (inert); after a defeat „Was hilft“ no longer sends the player back to the routes they just left.
*   Tests: idea engine (multi-round, seed 42: a soft reading passes as the builder said; a hard one turns it, the bill takes it, the month's judge does not ask again, the committee fails it; after the defeat the reading is carried, logged, the committee fails it again; replay from the log); idea screen with a stubbed model (hard: busy, disabled, held, note and reason, second tap, no second question; soft: in at once). Related tests 852/852, E2E 10/10, build green. Live with the model on a phone build: the reading in 5.5 s, the package went in; after a defeat the builder named both Union readings with reasons and said „Scheitert“, and the committee decided so; one judge call fewer than before. Model cost of the live checks ≈ $0.10.
### Context Handoff
*   **Branch**: `fix/red-line-reading` → PR, merged on green CI.
*   **Current State**: one optional run field (`IdeaRun.judgedAhead`); carried readings are ordinary `judgement` entries, so saves and replays play on; without a model nothing changes.
*   **Next Step**: the persona's open findings (goal and progress visible sooner, feedback after a decision, actions that sound alike); Art. 67 GG (G13); formation memory (G13); withdrawing a doomed draft (G24).

## Session 132: Goal and Progress in View (December 23, 2026)
**Status**: COMPLETED
**Goal**: Murat's quick check on PR 105, findings 1, 2 and 4: after a few minutes he still did not see how to win („oben einen simplen Fortschrittsbalken“), waited for the next real decision without feedback, and read too much text per effect.
### Work Log
*   `idea.ts`: `billPath` (the latest bill's stations and one line: „Station 1 von 4: Koalitionsausschuss im April“, „Gescheitert im Koalitionsausschuss“, „Beschlossen: Deine Idee ist Gesetz“); `introductionLine` (a package's line: the idea in full, the concessions once by name, their numbers on tap; `plainNumbers` keeps the tap's detail flat); „Abstimmen lassen“ says what follows instead of repeating the card's reason.
*   `IdeaMode.tsx`: `PathStrip` in the story's sticky head on a phone (segments up to „Gesetz“; the station under way lighter and breathing, since accent and success share a colour); the path panel above the story only from `lg`; story lines and vote results through `GlossaryText` (numbers on tap).
*   `majority.ts`: a builder package with concessions is titled „<idea> und weiterer Regeln“, as the office's routes are (the full title stood in every campaign line).
*   Tests: idea engine (the way at introduction, defeat, the new package and the law; the package's line with one tap of numbers; the vote option's text), idea screen (the head after a new attempt, the package's line). Related 905/905, build, E2E 10/10. Phone check (390 px, seed 42): the head from „Station 1 von 4“ through the defeat and the new attempt to „Beschlossen nach 6 Monaten“, one line throughout.
### Context Handoff
*   **Branch**: `feat/progress-in-view` → PR, merged on green CI.
*   **Current State**: projections and texts only; no world field, no change to self-play or saves.
*   **Next Step**: a persona quick check of the play-through (~$0.10); Art. 67 GG (G13); formation memory (G13); withdrawing a doomed draft (G24).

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
