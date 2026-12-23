# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here (AGENTS.md, Section 5). Earlier sessions (up to Session 127) are in git history: [Sessions 76–103](https://github.com/OskarKrafft/political-sandbox/blob/80938dc7052da90d177804bff3403a5711551eeb/docs/sessions/session_log.md), [Sessions 104–114](https://github.com/OskarKrafft/political-sandbox/blob/0ce15b5c5f3714bff665be735d83ab1e4e2e8e41/docs/sessions/session_log.md), [Sessions 115–116](https://github.com/OskarKrafft/political-sandbox/blob/d75a2406d03468ad10284b6faca836a5fc69b0a1/docs/sessions/session_log.md), [Session 117](https://github.com/OskarKrafft/political-sandbox/blob/42328b302d1af962da570fc75213d19ef33e299b/docs/sessions/session_log.md), [Session 118](https://github.com/OskarKrafft/political-sandbox/blob/8892200e8c67b7756f180e1ca48f9d08c193901d/docs/sessions/session_log.md), [Session 119](https://github.com/OskarKrafft/political-sandbox/blob/2b5b50b780bc27eddac37aed70c10503358d56fb/docs/sessions/session_log.md), [Session 120](https://github.com/OskarKrafft/political-sandbox/blob/e4aeab53c89d8eb1638ce05fc8025674154c8cfb/docs/sessions/session_log.md), [Session 121](https://github.com/OskarKrafft/political-sandbox/blob/d905478cef7e79b61ced35b0652e559e873e040f/docs/sessions/session_log.md), [Session 122](https://github.com/OskarKrafft/political-sandbox/blob/7b477b148b0148718daa212026048798737d9d06/docs/sessions/session_log.md), [Session 123](https://github.com/OskarKrafft/political-sandbox/blob/06892926f48c9ca40febe618e5146e53ba70028b/docs/sessions/session_log.md), [Session 124](https://github.com/OskarKrafft/political-sandbox/blob/7b1521c2dc82348f34930d6d28c08f2bc8bdc4d1/docs/sessions/session_log.md), [Session 125](https://github.com/OskarKrafft/political-sandbox/blob/c05482a7e62a2c82c9658b5c79fc6278eb02e74e/docs/sessions/session_log.md), [Session 126](https://github.com/OskarKrafft/political-sandbox/blob/7f9a3fc675c308efa639e9ea9b172a04776eb977/docs/sessions/session_log.md), [Session 127](https://github.com/OskarKrafft/political-sandbox/blob/1fb55d1ec7a9e30ea1eee093523fc1505c97dd63/docs/sessions/session_log.md).

---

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
