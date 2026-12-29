# Architecture — Political Sandbox

**December 26, 2026 · Renderer trial.** `YardView` lazy loads the WebGL renderer when requested and falls back to the existing SVG on context loss. It reuses the saved or projected site supplied by the Atlas. Tapping the view focuses the real financing controls. The minimum-grant action modifies only the draft. The local comparison command bakes meshes for a separate Unity 6 project and bundles a standalone browser player. Neither player writes saves or sends requests.

**December 26, 2026 · Visible projects.** After public finances, phase 27.5 runs `advanceFreight` on the effective infrastructure flow and this month's bond yield. Its sole ledger writer is the freight capability. Unused offers remain in the wider programme. A provisional budget holds new starts. The fictional Duisburg railway costs €80m with at most €8m of work per month, Leipzig €60m with at most €7.5m. The next section needs an annual operating surplus sufficient to cover the private share times the required return (Bund yield plus a premium). Both margins and the premium are configurable. The Atlas and workshop call `freightProjection` on isolated rules using the same ramps and monthly calculation, conditional on passage now, a budget in force and a constant yield. Only the campaign advances saved delivery. No new fiscal charge or opinion effect.

**December 24, 2026 · L10.** Party initiatives and legislative votes read `organisingStake` from `world/organisations.ts` (membership, funds, homes and participation assumptions). This is a read-only estimate shared with forecasts, distinct from current campaigns. Phases 6.5 and 8 gain no writes. On Vorhaben, `retryAlliances` → `AssignmentDialog` passes the specific promise to the normal assignment preview and submit path. Import on a fresh browser opens the same SavesDialog.

**Status:** October 23, 2026 (the experience redesign with the cockpit and the idea mode, M4's rule smith at the data level, and the Game Master asked in the background and reading with the world's law, on one branch). Part A describes what runs today (Level 1 on the maturity ladder, Level 2 in progress, Level 3 begun). Part B describes the target architecture that the [product vision](../product_vision.md) requires. The data contracts are in [data_model.md](data_model.md); the order of work is in [roadmap.md](roadmap.md).

---

## Part A — Current implementation (Level 1, Level 2 in progress, Level 3 begun)

### A.1 Stack
- **Next.js 16** (App Router, Turbopack), **React 19**, **TypeScript** (strict). One language for client, server and engine.
- **Zustand 5** with `localStorage` persistence (key `political-sandbox-v5`, schema version 5 with migration from versions 1–4) for the game in play, and a **library of saves in IndexedDB** (database `mehrheiten`, October 28): every game under its own id, kept current by itself, with save points and playtest notes beside it.
- **OpenAI SDK** in server-side API routes; model selectable in settings. The provider sits behind a small interface and can be swapped.
- **Tailwind CSS 4** with `@theme` tokens, **shadcn/ui**, **Recharts** and custom SVG (hemicycle). See [design_system.md](design_system.md).
- **next-intl** for German and English UI.
- **Vitest** + Testing Library for unit, simulation and component tests, **Playwright** for browser tests. See [testing_strategy.md](testing_strategy.md).

**Installed web app (December 26).** The production build renders `/sw.js` from the generated JS, CSS and font filenames, including the simulation worker. Recheck that list on a bundler upgrade. Both language manifests share the same app id. The service worker installs clean, unsigned-in launch documents for both locales and their files as one version. A failed install discards only its own cache. New versions wait for older tabs to close. Online navigation goes to the server first. Only the two game entry paths have offline fallback. Previously viewed local images can be reused. API requests, private query strings, saves and model output never enter the shell cache. The existing game store and save library own continuity within one storage context.

### A.2 Layers and files

```
app/
  [locale]/page.tsx            entry; switches landing → coalition → goals → dashboard → summary, or landing → idea mode
                               (→ goals → dashboard in the idea's world)
  api/simulate/route.ts        media voices (BILD, taz, FAZ) + GM interpretation of a press release
  api/goals/route.ts           translates a player's goal into conditions over the world's measures
  api/game-master/route.ts     the Game Master: GET whether a model is configured (no model call); POST `interpret`
                               ("Ich möchte …" → a reading with moves), `judge` (red lines → bounded factors) or
                               `persons` (which offered action each person takes; talents' convictions) or
                               `narrate` (the chief of staff's line and three papers' headlines: text only); every
                               call through `lib/server/model.ts`, reasoning effort `GM_REASONING` (default low),
                               part of the request hash and the logged provenance; since October 28 each request may
                               carry the player's `model`, `effort` and `timeoutMs` (`readAiOptions`, bounded and checked
                               against a model-name pattern), default limit five minutes (`GM_TIMEOUT_MS`), `maxDuration` 900 s
  api/models/route.ts          the models the key unlocks, for the AI settings (OpenAI's model list, text models only,
                               newest first, kept ten minutes; no model is called) and the server's defaults
components/
  landing/                     MajorityHemicycle (the landing's live chamber: pick a coalition, see 316 reached or missed)
  idea/                        IdeaMode (the idea, the majority builder — MajorityBuilder: share, concessions, every gate
                               live, a score; DailyCard and DailyResult for "Mehrheit des Tages" — the play: the
                               law's path, the feed with Stimmkarten and forks, with and without the idea; the debrief),
                               VoteCards (a vote as blue, red and white cards weighted by seats or Land votes)
  cockpit/                     the game screen's parts: KpiStrip (key numbers, change, trend from the third month),
                               PollsCard, BundesratCard, TeamOnDuty (the situation at a glance), LaenderPanel (the
                               Länder area), MonthVoice (the papers and the chief of staff on the month)
  press/PressReview.tsx        the papers' headlines (Pressespiegel) and the chief of staff (Narrator), shared
  people/                      Portrait (licensed photo, silhouette for real people, illustration for talents),
                               OfficeBoard (drag and drop of people onto offices: cabinet and team)
  election/ElectionNight.tsx   election night in scenes: countdown, result, seats with the majorities, on the 2025
                               night the Länder and the call into the talks; the evening's lines as a ticker
  map/GermanyMap.tsx           the sixteen Länder by government, by the Bundesrat's arithmetic or by their vote on a bill
                               (focus or hover for government, votes and reason); in the idea mode's routes, feed and
                               debrief and in the legislation panel
  ThemeSwitch.tsx              Hell, Dunkel, Wie das System
  common/Mark.tsx              the logo
  pages/                       LandingPage ("Mehrheiten"), GoalSetup, GameDashboard (the cockpit: header with the key
                               numbers, areas in a rail, the month as one stage with the situation at a glance),
                               CampaignSummary (CampaignEnd: election night, then the goal balance), NewTerm (after
                               an election: the night from the world's record, the term's balance, who forms with
                               whom, talks or opposition, the agreement and the team; or stop the game here)
  modules/coalition/           one frame (CoalitionFrame: the steps in words, SceneHead, Panel) from election night →
                               the invitation (InvitationScene: playable chamber, the majorities that do not count,
                               the partner, the wings) → preparation (bargaining situation, negotiating line) →
                               negotiation (in person or delegated: DelegationReplay; protocol, member vote) → the
                               agreement (AgreementScene) → the team (CabinetSelectionView: ministries and party
                               offices, team check, suggestion)
  game/team/                   PersonCard (monogram, skills as pips, mood, growth), ContestCard (a challenge for the chair:
                               forecast, the manager's options), TeamMoves (who still has assignments,
                               this month's results), AssignmentDialog (who, what, preview, the answer and a talk's
                               price)
  screens/                     The concept-art screens (round 5), one per tab, on shared parts (parts.tsx: ScreenHeader,
                               Panel, SubTabs, Segmented, NumberedChoice, GmMove, ShareBar). team/TeamScreen: Ämter
                               (faces on seats with links, a reshuffle tried first: TeamBoard, TrialPanel), Struktur (government,
                               group, party, youth × Bund, Länder, Kommunen; the Länder detail), Flügel, Beziehungen,
                               Nachwuchs; projection in lib/game-engine/team-screen.ts. press/PresseScreen: theme of
                               the week, the running stories as front pages, the outlets on a tone line, a statement tried
                               before it is sent (Newsroom; own move beside it), the TV request, line of the
                               week; press/TvInterview: the live interview as an event screen (portal over the app);
                               projection in lib/game-engine/press-screen.ts, headlines in each outlet's voice
                               without a model in press-headlines.ts. settings/SettingsScreen: assumptions,
                               the month's loop, the Game Master, the game, appearance. conference/ConferenceScreen:
                               the party conference as an event screen (motion, 600 delegates wing by wing, speakers,
                               the leadership's moves with their forecast) and MotionCard on the Lage tab; projection
                               in lib/game-engine/conference-screen.ts, mechanic in lib/game-engine/world/conference.ts
  game/                        GameMasterPanel ("Ich möchte …": the reading, routes and moves with the world's
                               previews, red lines with an optional judgement, gaps, earlier ideas; voiced by the
                               chief of staff), RuleSmith (GrowWorld, RuleDraftCard: a rule drafted for a gap, taken
                               into the world, then the idea's routes on it),
                               Desk (rows of matters), MonthAims (aim, move, preview), MonthMoments (a law, a goal, a loss
                               first in the report); screens/LageDesk composes them for Lage at „Einfach“,
                               MonthBriefing (Lagevortrag), AdviserPanel (suggested moves), ActionMenu (every
                               action by theme with today's procedure; forecast on request), MonthReportDialog
                               (Monatsbilanz), DetailLevel (switch and welcome), GlossaryText (terms explained
                               on hover and focus), ModelSettingsPanel (expert: every model value), event feed,
                               campaign panel (DilemmaPanel, ImplementationQueue, GameRules, GoalsProgress), BillWorkshop (draft any rule's parameters
                               with a computed preview), LegislationPanel (bills, stages, votes,
                               campaigns, rulings, member states' votes), BudgetPanel (economy, ECB policy,
                               debt brake, who wins and who loses, budget lines),
                               WhyPanel ("Warum?"), WorldPanel (Lagebild, assumptions), press release
  ui/                          shadcn/ui primitives
lib/
  types/world/                 meta-model: World, issues, variables, actors, institutions, acts, narratives,
                               procedures and proposals, people, the Game Master's records (moves, readings, judgements)
  types/                       game state, campaign, AI contracts, view models
  game-data/scenario-2025/     starting library: issues, parties, segments, wings, outlets,
                               institutions, assumptions, shocks, negotiation (offices, seats, parameters),
                               parliament (Bundestag seats, Länder governments, procedures, legal bases),
                               finances (2025 federal budget lines, economy at the start), society
                               (segments as households, interest groups), the Constitutional Court and review procedures,
                               europe (the ECB, the 26 other member states, the EU treaty procedure)
  game-data/                   cards, reforms, situations, the partner agenda and the annual budget (as acts)
  game-engine/world/
    people-core.ts             offices from the ministries, fit, the suggested team, the ministers' capacity factor, talk weight
    people-model.ts            the `personnel` mechanic (growth, satisfaction, new talent)
    persons.ts                 persons as actors (G29): convictions, the actions each person has a motive for, the rules'
                               choice, the month's limits, the `persons` mechanic (voices, dissent, criticism, resignation,
                               challenge, defection)
    people.ts                  assignments (talks with their price, appearances, base work, ministry work), appointments,
                               amendments, block reasons and previews
    engine.ts                  createWorld (calibration), applyActs, stepWorld, invariants, replay
    context.ts                 mechanic runtime: enforced reads/writes/assumptions/randomness
    mechanics.ts               the core mechanics (see A.3; twenty with `persons` and `personnel`)
    legislation.ts             which procedure a change needs; how actors decide each stage (incl. fiscal judgement and
                               lobby pressure); court cases (who applies, what the court voids); previews with risks
    fiscal.ts                  economy step, budget evaluation, debt brake, projection, what a bill costs
    distribution.ts            who wins and who loses: channels, household shares, income changes, interest groups' stakes
    monetary.ts                the ECB: reaction function from its mandate, credibility, expectations, threats to independence
    settings.ts                the model values the player can see and set: definitions, `model(world)`, setModelValue
    situation.ts               disposition × situation: fiscal discipline, tax limit, red-line firmness, the agreement's reach, pocketbook weight,
                               the election's closeness, what a bill binds and the government's capacity (each with its factors)
    changes.ts                 applyChange: the only way an enacted change reaches an institution
    elections.ts               the electoral law in force (threshold, size, the minority exemption), seats by Sainte-Laguë,
                               the `election` mechanic (phase 85): the record, the next election, a government to form
    formation.ts               applyFormation: a new government enters the world from one logged `formation` input
                               (governing parties, Chancellery, ministries, agreement, baselines, team)
    founding.ts                a new party during play (L5): its name, programme, seats and voters; `addParty` defines its
                               actor and variables in the step's working copy (the persons mechanic's `foundParty`)
    grown-issues.ts            a new policy dimension during play (M4, third slice): every actor's position on it (the
                               parties' as estimated, the rest projected), its variables, the neutral entry, the `agenda` mechanic
    laender.ts                 Landtag elections (G32): the Länder's party strength swung with the national polls, the
                               election on its round, the Land coalition (incl. the decisive ballot), the `laender` mechanic
    power.ts                   the rules of competition (L7): seats under a changed electoral law, the judges' election,
                               forbearance × situation, every party's power stake, the `court` mechanic (phase 96)
    model.ts                   shared formulas (salience, stances, utilities, media exposure)
    forecast.ts, explain.ts    adviser forecasts and "why?" explanations (with the assumptions behind each driver)
    counterfactual.ts          rebuild a world from meta.start + logged inputs; replay under another assumption
    gm-records.ts              the GM's readings, judgements and the persons' choices as logged inputs (record, apply on
                               replay, gaps)
    start.ts                   builds the 2025 world from the coalition agreement, or on election day for any party (openingWorld)
  game-engine/negotiation/
    model.ts                   package → expected course → utilities; Nash reference; member vote; reasons
    session.ts                 alternating offers: partner and delegation agents, ratification, assessment
    describe.ts                statements for moves, assembled from computed reasons
  game-engine/
    government.ts              forming a government: settle the agreement, calibrate the world
    formation.ts               after an election: the formateur, the majorities its firewalls allow, each party's utility
                               (course and offices) and outside option, what forms with and without the SPD, a minority
                               when nothing else does; the talks' scenario built from the world; the AI coalition's
                               ministries (d'Hondt by interest) and agreement
    goals.ts                   goal measures (vocabulary), validation, evaluation, suggestions, legacy goals
    GameLoop.ts                resolveAction / introduceBill / resolveDilemma / assignTask / appoint / amendBill /
                               advanceRound; syncProjections
    bills.ts                   the bill workshop: draftable rules, drafts, titles, capacity, timing, block reasons, previews
    bargains.ts                the grand bargain search: what blocking deciders would want for a failing draft, judged
                               through the whole procedure, with its cost to the SPD (a preview; nothing is written)
    idea.ts                    the idea mode: routes, the autopilot month, forks (route, before a losing decision, after
                               a defeat, a motion on the same rule), the player's words as moves, the feed, the debrief;
                               a parallel world without the idea for comparison
    world/extensions.ts        the rule smith (M4): catalog for the model, the draft checked against the world,
                               the generated institution, the extension log entry, routes and effects in words
    election.ts                election night: seats by Sainte-Laguë with the threshold, majorities without parties
                               others rule out (and the pairs ruled out, the nearest miss), the evening's lines, the
                               scenes' sentences (nightStory, landStory); the 2025 opening, each world election
                               (`termNight`: the world's record against the one before) and the end of the game
    plain-words.ts             the simple level's words for forecasts, the coalition, capacity, a bill's origin, a rule's setting and a draft's verdict (projection)
    desk.ts                    the month's matters: who put each there, what happens without the player; the lead goal (projection)
    desk-voices.ts             the person behind each matter on the desk and what they say, from the world's facts (projection)
    aims.ts                    the month's move as aims, read from the cards' acts, with each bill's chance today (projection)
    play-preview.ts            how a play's bills would fare, with the play's own gestures counted
    month-moments.ts           a law passed, a goal reached, a bill lost in the month just past (projection)
    cockpit.ts                 the cockpit's key numbers (change, trend only with history) and what waits on the desk
    insights.ts                the situation assessment ("Lagebeurteilung", October 28): findings read from the world —
                               goals against the pace they need, the lines at which actors act, own bills that fail today,
                               the debt brake, the Bundesrat, issues against competence — each with a picture and the
                               moves that answer it (a card by the advisers' six-month forecast, a talk, a draft, a
                               sentence for the Game Master, a dossier); `leverFor` for one number; `assess` makes the forecasts one at a
                               time for the screen and keeps them per world (`forecastBaseline`, `forecastAgainst`); read-only
    laender-view.ts            the Länder for the map: government, Bundesrat votes, bloc, a vote's record or today's
                               verdict on a draft (`previewEveryStage`)
    quick-start.ts             a government in one step (delegated negotiation, best-fitting team, calibrated world)
    briefing.ts                projections for the month: briefing, month report, the advisers' recommendations
    delegation.ts              the advisers play a month's routine (the card, a draft, a talk: each an ordinary logged
                               move) and the rules on when they hand back; `delegate` runs months without a model
    team.ts                    projections of the team: offices with free assignments (one diary per person: the chair
                               may hold two offices), bench, warnings (also what persons might do, vacant offices, an
                               office the party's statute makes the chair give up), moods, growth, convictions in words,
                               the other parties' figures and statutes on office and mandate, the advisers' suggested talk
    action-availability.ts     why a card cannot be played now; the action menu by theme
    game-master.ts             the GM's vocabulary of the world, moves checked against the live game, the keyword
                               search without a model, which red-line judgements are due and the judge's request,
                               the persons' and parties' request and their answer turned back into choices
    onboarding.ts              the chief of staff's lessons: which one the situation calls for now (one a month,
                               presentation only, kept per browser)
    situation-report.ts        "Verhalten nach Lage": every situational value with its disposition and factors
    Campaign.ts                calendar, situation triggers, the partner's initiatives awaiting the SPD's answer, endings;
                               the term (`termNumber`, `monthsUntilElection`, `forming`, `playerGoverns`) and the AI
                               government's budget when the SPD is in opposition
    motions.ts                 bills of others before their Bundestag vote (in government the opposition's motions, in
                               opposition every bill, the government's included) and, in opposition, the government's
                               bills at the Bundesrat where the SPD co-governs a Land: the SPD's three lines with today's
                               outcome and who would remember each, the firewall
  modules/press-interpretation parses the GM reading of a press release into acts
  modules/goal-interpretation  goal translation contract: prompt, validation of the model's answer
  modules/game-master          the GM's contract: vocabulary and answer schemas, prompts, validation, request hash
  modules/rule-smith           the rule smith's contract (task extend): catalog, answer schema, bounds, prompts
                               (tasks interpret, judge, persons, narrate)
  evals/                       the Game Master's eval (outside the unit tests, `vitest.eval.config.ts`): example ideas
                               through client, route and parsers, live or on recorded answers, with a report
  game-data/portraits.*        AI-generated portraits of the fictional cast (public/portraits/, made by scripts/images/generate-portraits.py)
  game-data/scenes.ts          scene photos for the screens (public/scenes/, key → src and alt; scripts/images/generate-scenes.py)
  game-data/geo/laender.ts     the Länder outlines (deutschlandGeoJSON, public domain), projected once to SVG paths
  game-master-client.ts        calls from the game screen (availability once per session, fallbacks, the judgements
                               and the persons' choices); network and time live here, never in the engine
  game-master-month.ts         GameMasterMonth: asks the GM in the background when a month opens and after the
                               player's moves (only what is new), so the month end waits only for answers on their way
  delegation-run.ts            delegation on the screen: the advisers' months through the store, the GM settled in between,
                               progress and "Anhalten" (the engine's `delegate` with time and the model added)
  engine-worker.ts             the engine worker (workers/engine.worker.ts; messages workers/engine-protocol.ts, handler
                               workers/engine-handler.ts): the same engine functions on a copy of the game, off the
                               screen's thread; `askEngine` answers null where no worker runs and the caller computes itself
  advisers-client.ts           the advisers' recommendations, month moves and the assessment's forecasts (`insightsFor`,
                               the cards' forecasts handed to this thread's world) through the engine worker
  idea-prepare.ts              the start page's example and the day's challenge prepared in the engine worker while the
                               visitor reads (December 23, 2026): the run, the coalition deal and the bargain searches on its
                               world, taken once by the tap (the day's run only when finished; the tap never waits for it);
                               the day's best package searched there while the player builds (`searchDailyBest`); the
                               builder's first frame comes along (`builder`: offers, boards, the carrying package); the
                               player's own words are read against the example's government (`preparedGovernment`) and
                               start there once read (`startInWorker`)
  store/narrationStore.ts      the Game Master's words on the full game's months (beside the save, keyed by world and month)
  store/                       gameStore (dispatches to GameLoop, persists, picks the seed; `adoptState` takes over a
                               world the idea mode played); ideaStore (the idea mode's run, the months on autopilot with
                               the Game Master's decisions, the player's words at forks; persisted apart from the game);
                               uiPreferences (detail level, welcome and the notes button, per browser, not part of the save);
                               aiSettings (October 28: per role — Game Master, narrator, press office, goals, voice
                               notes — a model and a thinking effort, and how long a model may answer; per browser,
                               sent with each request, never part of the save: what a model answered is in the log)
  saves/library.ts             the library of saves in IndexedDB (October 28): `SaveMeta` (what the list shows) apart from
                               `SavePayload` (the whole GameState with the narrator's words), each game's autosave under its
                               id, save points under their own; the save file (`mehrheiten-spielstand`, version 1) and its checks
  saves/session.ts             useAutosave (mirrors every change into the game's autosave 0.8 s later and at once when the
                               page is hidden), save points, loadSave (saves the game in play first), leaveGame, the recap
                               after loading or after three hours away
  feedback/notes.ts            playtest notes (October 28): text, labels, voice, the moment (game, month, role, screen, the
                               last log entries) and a save point of it; the export file (`mehrheiten-playtest-notizen`)
  feedback/screen.ts           where in the game the player is, for a note's moment
  theme.ts, theme-script.ts    light and dark theme: the choice per browser, the attribute set before the first paint
components/saves/             SavesDialog ("Spielstände"), ContinuePanel (landing page), ResumeRecap ("Wo Sie stehen")
components/feedback/           PlaytestNotes: the "Notiz" button on every screen and Alt+N, voice notes, the list and export
app/api/feedback/transcribe/   transcribes a voice note on request (OpenAI, `TRANSCRIBE_MODEL`, German); the note keeps the audio
app/api/feedback/notes/       files a playtest note as a GitHub issue (label `playtest-note`, `FEEDBACK_GITHUB_TOKEN`); updates it when the transcript arrives
scripts/feedback-report.mjs    `npm run feedback:report`: an exported notes file → bericht.md, audio files and save files
e2e/private-alpha.spec.ts      full browser path on a production build (seeded)
```

**The world is the only source of the metrics.** `GameLoop.syncProjections` copies approval, polls, member approval, wings, stability and partner trust into `GameState` for the UI; nothing else writes them.

### A.3 One month in the world
`stepWorld` runs the mechanics in phase order; each declares what it reads and writes, and the runtime enforces it. Declared assumptions are matched like reads: the mechanics that evaluate institutions' declarative effects declare `gen_*`, the assumptions rules grown by the rule smith bring (M4, second slice).

| Phase | Mechanic | What it does |
|---|---|---|
| 5 | clock | months in office |
| 6 | persons | persons act on their own (G29): the choices a model logged for this step (all of the month's entries, in log order), or the rules' choices (each person's strongest motive), held to the actions on offer and the month's limits (from the situation: contested bills, election, crisis, the members' mood, polls) — statements on bills (a voice in their party's or wing's judgement, a story), dissent with followers at a Bundestag vote, criticism or support of their leadership (a story; the wing remembers), resignations (the office falls vacant), challenges for the chair (in the player's party announced, and decided a month later by the party conference: the wings' moods, the candidates' wings and popularity, the manager's backing; an office makes the challenger withdraw), defections (seats move with a wing in revolt); talents get convictions (the GM's or the rules') |
| 6.5 | parties | the other parties act on their own (M3, third slice; G15, G17): the choices a model logged for this step, or the rules' (each party's strongest motive), at most one act per party and the month's limit from the situation (election, crisis, an unhappy partner) — a bill moving one rule towards the party's ideal (the partner's initiative enters the coalition committee and waits for the SPD's answer; the opposition's motion goes straight to the Bundestag, where the player sets the SPD's line) or a campaign against the government's course (a story; the party's profile sharpens). Since December 24 (L10, T6, `reversal.ts`) a rule's value before a rival's law is one more candidate; what outlasts a law is a projection (`lib/game-engine/remains.ts`), rerun without it in the engine worker (`remains`) |
| 7 | lobbying | interest groups judge every pending bill by what it does to the distribution channels they care about; above a threshold a group campaigns once — a story in the media and pressure on the parties close to it, which the legislation mechanic weighs; civil society judges by the advantage the bill gives its author in the rules of competition and protests the stronger, the larger it is (L7); its strength follows the group's members and fund (L10, T1), and bills of one month share the fund in the order they were introduced (`expectedCampaigns` gives previews the same strengths) |
| 9.5 | promises | stamps each law enacted this or last month, once, with the promises (red lines) it broke for the parties that authored it or voted for it; logs and tells each break; each party's record (`promises.*`) fades by half-life and grows by one per break |
| 9 | norms | stamps each bill that touches the rules of competition, once, with its author's gain; each party's norm-breaking record (`norms.*`) from its bills, fading (L7) |
| 8 | legislation | files court cases against enacted rules that break a review rule (an applicant with a quarter of the Bundestag or a Land government, or a referring court); decides every bill whose stage is due: coalition committee (partner's policy gain, red lines on issues and on rules and the tax limit — firm, not absolute —, the coalition agreement's reach, fiscal discipline under the debt brake — all as disposition × situation —, lobby pressure, mood, memory; a line the player set decides for the SPD), cabinet, Bundestag (seats, lobby pressure; on an opposition motion coalition discipline, the partner breaking ranks only for a large gain, the SPD's line from the player, free votes by wings, firewalls; what the vote leaves in memories), Bundesrat (Länder votes and Länder revenue; Land governments tolerate less loss while their budgets are under stress; a treaty of the Länder needs all sixteen), party conference (wings), Constitutional Court (voids the law if it still breaks the rule); enacts a bill that passed its last stage; a bill blocked by the partner leaves a dispute in its memory; a voided law becomes a story |
| 8 | (legislation, cont.) | EU stages (October 26): the Commission proposes what serves its majority's goals, the Parliament's groups vote as blocs, the Council decides by qualified majority with Germany voting as its government decided — EU actors judging national issues as their German analogues |
| 8 | (legislation, cont.) | a `body` stage (M4): an assembly's members vote by their segment's or party's ideals; a suspensive objection delays the next stage by the months the rule in force sets, a full veto stops the bill |
| 10 | implementation | enacted parameters become effective over the institution's lag; under a provisional budget new discretionary spending waits |
| 11 | housing | rules whose money builds homes (`Institution.delivery`; L10, T2): a project a month, paid over the lag, finished at its end; bindings that end. Homes bought and sold between owners (`Institution.transfer`). The only writer of `housing.*` and of these rules' effective amount, before the budget reads it |
| 20 | shocks | seeded draw of an exogenous event (always three draws, so forecasts stay aligned); a persistent shock raises a state variable (US tariffs, energy prices) that its mechanic lets fade |
| 22 | geopolitics | the world outside (December 14, G51): Ukraine, Russia's pressure, hybrid attacks, the US's commitment and pressure, China's tension and export controls move towards targets set by Germany's rules (defence spending, aid and Taurus, EU counter-tariffs, de-risking), the governments' memory of Berlin's gestures and two contested assumptions; the US tariff follows Washington's pressure; at most one crisis a month drawn with `seededHash` from chances the state sets (`lib/game-engine/world/geopolitics.ts`) |
| 22.5 | abroad | Ukraine, Russia and China with separate accounts (December 24, T5.3, `abroad.ts`): state, economy and people per country, never added up; civilian toll, displacement, occupation and services in Ukraine; talks that Kyiv and Moscow each answer (`talksOutlook`), the truce and its breakdown (seeded hash). Ukraine's state and Russia's economy feed back on the front in phase 22 (`stepFront`) a month later |
| 22.7 | attack | A possible Russian attack in the Baltic states (December 24, T5.3, `attack.ts`): the risk (defence on the spot, Moscow's pressure, `arms_spiral`), civil protection being built, and once it has come the month's fight on Berlin's course. The crisis is drawn in phase 22 from last month's risk. Previews (`attackForecast`, `attackOutlook`) run the same step |
| 23 | industry | trade with China (December 24, T5.2, `china-trade.ts`): the wave of cheap goods and EU duties move import prices; competition, exports and missing raw materials move jobs in five branches (`china_shock`); impulses on output and inflation go to `trade`, prices and lost wages to `distribution`. Second suppliers are built in phase 22, which reads them for `geo.supplyHit` |
| 24 | trade | US tariffs and energy prices fade towards the start (China tension, export controls and EU counter-tariffs from `geopolitics` add to exports, output and prices); the euro moves with the ECB's rate and credibility; exports move towards what tariffs, the euro and the rest of the euro area allow; the month's impulses on the output gap (export value added, energy prices) and on inflation (import prices, energy) |
| 25 | economy | output gap from its persistence, fiscal impulses (multiplier assumption), the real policy rate and shocks; growth, inflation (Phillips curve anchored by expected inflation), unemployment (Okun), nominal GDP, bond yield (expected policy rate, inflation expectations, inflation risk premium, debt sensitivity assumption) |
| 26 | monetary_policy | the rest of the euro area next to Germany; doubts about the ECB's independence from announced bills and their memory; credibility and long-term expectations (credibility assumption); the ECB's rate by a Taylor rule whose weights the `ecb_mandate` institution sets; the ECB warns against bills that threaten its independence |
| 26.5 | pensions | the general pension insurance as a fund (G8): pensions with wages, demography and the guaranteed level, contributions with the wage bill and the rate, federal grants with wages and the rate; each January the § 158 SGB VI formula sets the rate (a cap in force holds it, the federal budget pays the rest) and the retirement age in force moves two months towards the rule's |
| 26.6 | health_funds | health and long-term care insurance as funds (G8): spending with the wage bill and a path above it, contributions with the wage bill; each January the additional contribution that covers the coming year; the care rate from its rule, the reserve down to its minimum, federal loans below it; the total of social contributions |
| 27 | public_finances | budget lines from baselines and the rules' costs and revenues, interest from debt and refinancing, borrowing and debt, the debt brake's allowance and gap, the planned room for next year, provisional budget when no budget law covers the year |
| 28 | subnational | the Länder and the municipalities as two budgets (G8): revenue with potential output, the cycle and what federal rules shift to the Länder (a fifth passed on to the municipalities), spending with potential output, municipal social benefits also with unemployment; deficit ratios against the start (`laender.stress`, `kommunen.stress`); the Länder debt brake: cuts within a year where a gap exceeds 0.35 % of GDP and the cyclical component |
| 29 | gen:<rule> | each mechanic the Game Master wrote (B.5): its updates and its outputs into the problem and course ports, in the order they were attached |
| 29 | eu_fiscal | the general government as the EU counts it (L3): the Bund, the Länder, the municipalities and the pension insurance with a reconciliation fixed at the start; Maastricht debt; each June the Commission judges the year before and opens or closes an excessive deficit procedure (log, press), which raises bond yields and the parties' fiscal discipline while it runs; defence above the start counts out up to the escape clause |
| 30 | problems | problem stocks: scenario trend + effects of effective rules (scaled by assumptions) + shocks; the budget problem follows the debt-brake gap and the interest burden, the economy problem the output gap, the labour problem unemployment, the cost of living inflation and expectations, infrastructure and education the municipalities' and the Länder's budget stress |
| 31 | emissions | greenhouse gases by sector (G42): each sector's trend, the output gap for energy and industry, the rules' declared effects working through over months; the year's account each January; the projection for the next target of the Climate Protection Act; the Umweltbundesamt's data each March (log, press) |
| 40 | policy | government course per issue from enacted rules |
| 45 | agenda | voters' attention for a policy dimension the rule smith opened (M4, third slice): towards all of it once a rule on it is in force, a share while a bill on it is pending or the media cover it, back slowly when it leaves the agenda |
| 48 | broadcasting | each outlet a rule governs: its dependence on whoever sends its boards' state members and its reach from its funding, from the rule as implemented (L7) |
| 50 | media | stories lose attention (news half-life assumption) |
| 55 | profiles | messages and mobilisation fade |
| 60 | stances | perceived party positions: platform, recent messages (discounted by the credibility gap) and the government record they are responsible for |
| 70 | competence | governing parties gain or lose issue competence with problem trends and coverage |
| 75 | distribution | each household segment's change in net income per month from the rules in force (costs, revenues and incidence on channels, shared by exposure) |
| 75.5 | alliances | each running alliance between a party and a group (L10, T3): kept once the party's bill is on its way, broken at the deadline without one (a press story), left after a law of the party's against the group. The only writer of an alliance's status; the parties mechanic and the player's assignment sign them |
| 75.7 | experience | what each voter segment learns from homes (L10, T3): homes that were announced to be ready this month against homes moved into, by how much rents touch the segment and the assumption `lived_experience`; fades slowly. The only writer of `expectation.*`; the opinion and organisations mechanics read it |
| 80.5 | voters | what each party has heard from its own voters by now, and the course people have lived with on each issue (L10, T4; assumptions `voter_responsiveness`, `reform_habituation`). The only writer of `World.voters`; every judgement of a bill reads it (`voterDemand`, `habituated`), so it changes votes from the next month on |
| 76 | organisations | each interest group with an organisation (L10, T1): the month's campaigns are paid from its fund, contributions refill it, outreach wins members at what joining costs, a share leaves; bounded a month and by who could join. Then the group shifts its outreach for next month, and the laws decided this month that it fought over begin to echo in who joins (T3). The only writer of `organisation.*` |
| 80 | opinion | per voter segment: salience (interest × problem × media), approval of the government (course, problems, media, honeymoon, household income by the pocketbook assumption × the situation: tight budget, losses, cost of living, the coming election), party utilities (proximity, competence, retrospective voting, cost of ruling, media, mobilisation, norm-breaking judged by each segment's commitment × the norm-punishment assumption) → polls by multinomial logit with opinion inertia |
| 90 | party | SPD wings: course of the party, profile against the partner, how the leadership treats the partner, inclusion, polls → member approval |
| 95 | personnel | the player's people: office holders grow in the skills their office trains and settle; ambitious people without office grow restless (whether they then speak out is their own choice, phase 6); a fictional talent each January from the second year; popularity drifts back to its base ; relations fade and a rival standing higher wears on satisfaction; careers are recorded from the office board; fictional talents may face a scandal (seeded) |
| 85 | election | in the election month: seats under the electoral law in force, the election's record, the next election 48 months on, a government to form (no month ends until it is formed); an early election three months after a coalition breaks |
| 86 | laender | every Land's party strength follows the national polls; a Land whose election has come votes — with its head of government's personal vote and, against a front-runner all others refuse, a rally behind an incumbent (G38) — and its parliament forms the government (and names its head) that decides its Bundesrat votes from then on; the result becomes national news (the strongest party's success as each outlet sees it, the defeat of a party that loses the Land) ; each month a head's approval follows their record (party's national polls, years in office, the Länder's cuts) |
| 87 | member_elections | National elections after the month's EU votes. Family shares respond to the euro area cycle and country-specific seeded swings. A new cabinet changes Council preferences. |
| 88 | international | The UN and the two conflict parties decide separately. Aid and access determine supply. Private labs react to their rivals and credit costs. Public capacity outlasts investment. |
| 96 | court | the constitutional judges' terms end a 144th a month; a governing majority that can elect alone in Bundestag or Bundesrat fills that half with its own judges as far as its forbearance lets it (`court.partisan.*`) |
| 100 | coalition | partner satisfaction (gains/losses vs. the start, loss aversion, legitimacy from the agreement, crossed red lines by their firmness (halved if the partner carried the law), memory, its own polls, SPD profiling) → stability; below the partner's exit line (its exit threshold, lower while an early election would cost it seats by today's polls, `exitLine`) the partner ends the coalition |

Calibration solves the constants so that the world reproduces the game's standing at government formation exactly (polls by iterative proportional fitting). Since October 26 (G14) the fit also reproduces how groups voted in February 2025 where surveys say so: a segment's offset for a party (`calibration.segment.<segment>.<party>`) and the national intercepts are fitted together, so each surveyed cell (`ScenarioDefinition.segmentVotes`) and the national polls hold at once; cells without data follow the model.

### A.4 Coalition talks before the world
- The negotiation runs on the scenario's actors before the world is created: the partner and the player's wings judge packages (portfolios, cluster leadership) with the preferences they later govern with. The fair reference is the asymmetric Nash bargaining solution by seat share; the partner concedes from above it in a Boulware curve; the player's party ratifies in a member vote. Details in [module spec 01](../modules/01_coalition_formation.md), Section 5.
- The agreement sets the starting partner satisfaction, wing moods and stability (recomputed by `government.ts`, not taken from the UI); the world is calibrated to them.
- The delegation maximises the mandate weighed against the members by the negotiating line the player chose (0, 50, 100). The scenario is calibrated to the 2025 outcome (7 SPD portfolios, 84.6 % member approval).

### A.5 The campaign around the world
- The product is called **Mehrheiten** (owner, October 13). The landing page starts with what the game is about: a live Bundestag of 2025 in which the visitor picks a coalition and sees whether it reaches 316 seats; one orchestrated animation, respecting reduced motion.
- Monthly rounds over several terms (vision Section 8: "Elections are milestones, not the end"). The first election comes in round 50 (March 2029: by Art. 39 GG between 26 January and 25 March 2029; saves from before December 22, 2026 keep round 56, `LEGACY_ELECTION_ROUND`), every later one 48 months after the last, an early one three months after a coalition breaks. After an election night the player sees the term's balance and may stop there; otherwise the strongest party that can lead a majority explores the coalitions (`formation.ts`) and the SPD leads the talks, is invited, or goes into opposition. In opposition the game screen is the same loop with the opposition's powers (data model 9.3). The game screen follows the loop of vision 9.1: the briefing (what is on the desk, what to watch, the goals), the player's move (a pending decision first, up to three suggested moves, the action menu, the workshop), "Monat beenden", then the month report. One card per month from the menu (no drawing); playing it does not end the month. Detail levels (simple, advanced, expert) change what is shown and what can be set, never what the world computes. Cards and situation choices are acts; the dashboard shows a 6-month adviser forecast for each (world with vs. without the act, same random draws) and, for proposals, the procedure they start and how it would fare if every stage were decided today.
- The budget: every June the holder of the finance ministry drafts next year's budget from the world's projection of the debt-brake gap (or room); the player chooses consolidation (cuts, taxes, a mix), an emergency or how to use room, or — if the partner holds Finance — agrees, renegotiates or blocks. The draft is a bill (budget law; tax changes as separate bills). Without a budget law at the start of a year the provisional budget applies.
- Who wins and who loses: every card, choice and pending bill names the household group that gains most and the one that loses most per month, and warns when the bill is constitutionally vulnerable; the budget panel shows each group's change in net income since the government took office, and the final balance lists it.
- Interest groups campaign for or against pending bills that touch their interests; the campaigns appear on the bill, in the event feed and in the media, and move the stance of the parties close to them.
- The ECB sets one rate for the euro area (it cuts to 2 % in June 2025, as it did); inflation, expectations and yields follow. Two cards in the economy deck — a dual mandate for the ECB and curtailing its independence — start an EU treaty change: coalition, cabinet, an intergovernmental conference of all member states, two-thirds majorities in Bundestag and Bundesrat, ratification everywhere. Markets react to the announcement, the ECB warns, and the doubts outlive a failed attempt.
- Karlsruhe: an enacted law that breaks a review rule can reach the Constitutional Court; months later the court upholds or voids it, and a voided law is reset. Rulings appear in the legislation panel and the final balance.
- The bill workshop ("Gesetzeswerkstatt"): besides the month's card the player can draft bills — any parameter of any rule within its range, several rules at once, or a supplementary budget with an emergency for the current year. Before introducing it the preview shows the procedure and today's verdict, constitutional risk, the effect on the federal and Länder budgets, winners and losers, which interest groups would campaign and the adviser forecast. A drafted bill does not use the month; it binds part of the government's capacity (Gestaltungskraft: the player's ministries and the coalition's stability) until it is decided.
- Behaviour as disposition × situation (owner's rule): how strictly parties insist on fiscal discipline, how much tax they accept, how firmly they hold their red lines, how far the coalition agreement reaches and how strongly voters judge by their own wallet depend on budget pressure, the finance ministry, crises, the coalition climate, the cost of living and the coming election. `situation.ts` computes each value with its factors; reasons name them, and the situation panel ("Verhalten nach Lage") lists them all.
- Laws: a `propose` act introduces a bill; nothing changes until the bill has passed its procedure, typically two to five months. Reform cards stay blocked while their bill is pending or once it is enacted; a failed bill can be introduced again after four months. The partner's initiatives go through the same procedures (and can fail in the Bundesrat).
- Parties as actors (M3, third slice; owner: "Sie, als Entscheidung", "Nach Lage, wie bei Personen"): every other party tables bills and runs campaigns of its own, chosen by the Game Master in the persons' call or by the rules. The partner's initiative waits in the coalition committee for the SPD's answer (a situation generated from the bill: agree, soften, block); the opposition's motions go to the Bundestag, and "Ihr Zug" shows each with the SPD's three lines (reject with the coalition — the default —, vote with the opposition, free vote), today's outcome for each and who would remember it; a firewall leaves only the coalition line. The month report has a section "Parteien"; the briefing puts motions on the desk. Forecasts pin the other actors' own initiatives so that a card's forecast shows what its acts do.
- Power (vision L7, October 25): every party weighs a change to the electoral law or the election of the constitutional judges by its own seats and by the court, restrained by its forbearance (disposition × situation); the court changes only as its judges' terms end, and once half of them owe their seat to the governing parties alone, it no longer voids their laws. The legislation panel says how the judges are elected and whose they are.
- Splits (vision L5, October 25): a person whose wing is in revolt and who wants to lead can found a party; it takes the wing's programme and the followers' seats, and the voters come to it through the opinion mechanic. From then on it acts and stands like any party.
- Situations arise from the calendar (first 100 days, midterm, campaign start, debate), from crises (stability or member approval ≤ 35), from a partner's initiative waiting for the SPD's answer and from issue pressure (salience × problem above a threshold, with cooldowns).
- Goals: after forming the government — and again after every election, with the unmet goals of the last term first — the player writes their own goals; the model translates each into conditions over world variables, enacted institution parameters or `term_completed`; the engine validates them and stores them in `World.goals` with the model's raw answer. Without a model, suggestions are offered. The dashboard shows each goal's current state.
- Endings: the party statute removes the leadership at member approval ≤ 20; after any election night the player may stop. The partner leaves when stability falls below its exit line (its threshold 20, since December 22 lower while an early election would cost it seats, down to 10) — since October 25 that calls an early election instead of ending the game. Every ending draws a balance per goal (`CampaignResult.goals`); there is no fixed win condition.
- The team (vision pillar 5; owner: "Football Manager für die Politik", "deine Leute sind dein Budget"): forming the government ends with choosing who runs the SPD's ministries, the parliamentary group and the party headquarters — the real people of early 2025 and fictional talents, each with four skills, potential, ambition and loyalty (game estimates, adjustable). Between the cards each office holder has assignments per month: a talk with someone who decides one of the player's pending bills (it weighs in that decision, and the answer names the price — paying it amends the bill), one TV appearance per month for the party, base work with a wing or the members, ministry work that speeds up implementation. The ministers' expertise scales the government's capacity; reshuffles have consequences in the wings; people grow in office, the passed-over grow restless. The Team tab shows offices, development and history.
- The Game Master (M3, first slice; vision Section 5): at the top of the player's move the player writes "Ich möchte …". The GM answers with its reading (what it understood, the legal level and anchors it names), asks back when the intent is ambiguous, and proposes moves of every kind the game has: bills as up to three routes, a card (a press release opens with its draft), assignments for the team, reshuffles. Each move is checked by the same rules as a hand-made one and previewed by the world (procedure and today's verdict, budget, winners and losers, capacity; for talks, the decider's answer; for reshuffles, the consequences). What the world cannot represent is shown as a gap and kept. Since the fourth slice (October 22) the GM reads with the world's law: its vocabulary carries the procedures with their stages and legal basis, each rule's basis and the Constitutional Court's review standards, and which actors and processes the world models; the panel shows which anchors the world's law cites and which only the GM names. Red lines a draft crosses are listed with their rule-based firmness (the one that can decide first); the GM can be asked in the preview, and before a month ends the game asks it about every line crossed at a stage decided in the coming step (`judgeDueBills`; owner: "öfter fragen" — the preview says when a judgement could not tip the vote; model value `gm.judgeAll` restricts it to where it could). The GM's factor (×0.25–×2) enters the decision as one factor among the situation's; the vote is computed. Readings and judgements are logged inputs; a replay never asks again. Without a model the keyword search answers and says so, and the rule values hold. In the idea mode (December 22, 2026) the reading comes before the player commits: „Einbringen“ asks it where it could decide a stage („Die CDU/CSU prüft deinen Entwurf …“), and a reading that turns the builder's verdict keeps the builder open with the reading and its reason, so the player can still react; a later bill of the same idea carries the idea's readings over (logged, no model call). The call moves forward, it is not added: the month's judge then finds the line read. Since December 23 the builder asks it while the player builds (`readAhead` in the idea store, 0.8 s after the package on screen or the gate's remedy shows, one reading at a time, at most four per builder): a reading is a factor on the line, so the verdict, the office's package and the remedy know it before the tap; a dashed line says meanwhile who reads which line, „Einbringen“ during a reading waits for it, and a reading in the background never moves the page. The office's search then starts from the package that carried before (`carrierSteps(…, from)`): a softer line never makes it worth less, a slightly harder one mends it first.
- Persons as actors (M3, second slice; G29; owner: "Alles", "Alle", "Flügel und Schätzung, Game Master für den Nachwuchs", "immer KI"): the SPD's people and 16 leading figures of the other parties act on their own. The game asks the model which of the actions the engine offers each person they take (`decidePersons`, together with the judgements): since October 22 in the background when the month opens and again for what the player's moves open (`GameMasterMonth`; "Der Game Master wägt im Hintergrund ab."), so the month end waits only for answers still on their way ("Game Master wägt ab …"); the answers are logged and applied in the next step, without a model the rules choose. The month report has a section "Personen" that says who decided; bills show public voices and announced dissent; the team shows convictions and their source, warnings (a challenge, a defection, a resignation, a dissent, criticism; vacant offices) and the other parties' figures. The player is the party's manager (owner, October 14), not a person in the squad: the chair is a squad position the manager fills at the start and when it falls vacant; a challenge for it is announced in the month report and as a card in "Ihr Zug" with the conference's forecast and the manager's options (back the chair, back the challenger, stay neutral; an office for the challenger), and the briefing puts it on the desk. Only the members dismiss the manager (approval at the statute's threshold). How much persons do follows the situation; "Verhalten nach Lage" shows the month's limits with their factors.
- `?seed=` in the URL fixes the world's random draws (tests, shared scenarios); otherwise each government gets a fresh seed.

### A.6 Where Level 1 still falls short
Persons and parties act, but each alone, on motives the rules estimate, and only through the actions the engine offers (no factions, deals or relationships; G29); a party's bill moves one rule at a time and its motive ignores what the bill costs; the opposition does not coordinate, and the partner does not trade its initiatives against the SPD's (G17). The Game Master translates free text into what the world has and, since October 15, drafts rules it lacks on the data level (the rule smith, G11); party statutes on office and mandate bind only the player's party (G33, G34); the Länder and the municipalities are two aggregate budgets (no single Land, no fiscal equalisation; G8), EU legislation lacks the trilogue and directives (G23), generated mechanics have two ports (G11), and AI-driven actors and amendable procedures are not there yet; distribution rests on authored household profiles rather than a microsimulation, and interest groups follow a rule; coalition commitments are not institutions and ministries grant no powers. Several terms play out (October 25), but the AI parties form their coalitions by a plan rather than talks of their own, talks for coalitions of three or four (four only where no two or three make a majority) are held with the strongest partner only, the Länder elect on their own calendar but by a national swing (G38), and the opposition's powers stop at votes and bills from the parliamentary group (G12, G13, G32). Parties weigh the rules of competition by their power, but only two such rules exist; voters and civil society judge norm-breaking themselves since October 26, and public broadcasting is a rule of the Länder that shapes the ARD/ZDF outlet, but Landtage do not break with their governments and press freedom and the Federal President are missing (G36). See the gap register in [technical_debt.md](../sessions/technical_debt.md).

---

## Part B — Target architecture

### B.1 Principles
1. **The engine is the only writer.** Everything else proposes; the engine validates and applies (data model, Section 4).
2. **Language models sit at the boundary, never inside the arithmetic.** They interpret, map, author rules, choose for actors and speak. They do not compute outcomes.
3. **Event-sourced world.** A game is an initial state plus an ordered log. Snapshots are an optimisation, not the source of truth.
4. **Determinism.** Seeded RNG, fixed phase order, no wall clock in mechanics, logged model outputs reused on replay.
5. **Everything explainable.** Every variable change writes a trace entry.

### B.2 Layers

```
┌──────────────────────────────────────────────────────────────────────┐
│ PRESENTATION   cards · briefing · free-text "I want to…" · why? panel │
│                assumptions panel · institutions history · charts      │
│                (projections of the world + player intents, no rules)  │
├──────────────────────────────────────────────────────────────────────┤
│ SESSION        player seats · turn manager · visibility rules         │
│                (local single player → co-op → online versus)          │
├──────────────────────────────────────────────────────────────────────┤
│ AI LAYER       GM: interpreter · pathfinder · rule smith · explainer  │
│                actor agents · voices                                  │
│                schema validation · artefact cache (input hash → output)│
├──────────────────────────────────────────────────────────────────────┤
│ WORLD ENGINE   world store (event log + snapshots)                    │
│                action validation against action spaces                │
│                procedure engine (stages, veto players, decision rules) │
│                mechanics runtime: core · declarative · sandboxed      │
│                invariant checker · trace recorder · seeded RNG        │
├──────────────────────────────────────────────────────────────────────┤
│ PERSISTENCE    saves = initial state + log (+ snapshots)              │
│                browser library now → accounts and server storage      │
└──────────────────────────────────────────────────────────────────────┘
```

### B.3 Round phases
1. **Briefing:** news, narratives, adviser notes, pending procedures and deadlines.
2. **Decisions:** player seats and AI actors choose from their action spaces (simultaneously in multiplayer). Free-text intents go to the GM interpreter and become proposals or actions.
3. **Procedures:** proposals advance through their stages; deciding actors vote, negotiate or block.
4. **Enactment:** completed proposals apply their `WorldChange`s; the GM rule smith's extensions are validated and attached.
5. **Mechanics:** in a fixed order — economy and markets → public finances → distribution → narratives and opinion → party internals and relationships.
6. **Shocks:** exogenous events enter and propagate in the next round's mechanics.
7. **Close:** trace entries, projections for the UI, snapshot.

### B.4 The world model
Built bottom-up from mechanics over variables (data model, Section 2). The macro core should be **stock-flow consistent**, so that every flow has a source and a destination, with expectations and lags. Contested relationships read from assumptions. Calibration uses real data for each scenario's start date (budget, macro series, election results). The scope is fixed by vision Section 7; depth grows with each milestone.

### B.5 Sandbox for generated mechanics
Requirements from vision Section 6.3: isolation, a capability-limited world API, no network, file system or clock, only the seeded RNG, CPU and memory limits, identical results in browser and server, declared reads and writes enforced, tests run before attachment, and source stored in the save with a content hash.

Candidate technologies were a JavaScript engine compiled to WebAssembly (e.g., QuickJS) running in a worker, or a restricted expression language for declarative mechanics plus a WASM runtime for full code.

**Decided October 26 (owner: "be ambitious about the next steps"): a restricted expression language first, a WASM runtime only where it cannot express a mechanic.** Tier 1 is built: the Game Master writes a mechanic as formulas (`lib/game-engine/world/formula.ts`: numbers, arithmetic, comparisons, and/or/not, min, max, clamp, abs, exp, log, sqrt, sigmoid, if; no loops, recursion or assignment; at most 120 nodes and 600 characters), interpreted by the engine, so it always terminates, has no clock, network, file system or randomness, and gives the same result in browser and server (the same TypeScript evaluates it). A mechanic (`GeneratedMechanic`, `lib/game-engine/world/generated.ts`) belongs to a rule: its own bounded variables (`gen.<rule>.<name>`), updates and outputs in formulas over the names the engine supplies (its variables, the rule's parameters in force and before, the course and problems of known issues, four macro values, factor assumptions), and expected directions. It runs as an ordinary mechanic (phase 29, before the problems) whose reads, writes and assumptions are derived from its formulas and enforced by the runtime; it reaches the world only through two ports of the core mechanics (`port.problem.<issue>.<rule>`, a problem's change per month, at most ±0.025; `port.course.<issue>.<rule>`, a shift of the course, at most ±0.5), which the problems and policy mechanics add. Before attachment the engine runs it alone for ten years at today's value and at the idea's (the world's values held, a fed problem moving with what it is fed) and requires finite values and the expected directions; the client sends a failing mechanic back to the Game Master once with the reason, and a mechanic that still fails is not attached (the rule comes without it). It is stored with the rule in the `extension` entry and attached again on replay. Tier 2 — code in a QuickJS/WASM sandbox — waits for a mechanic formulas cannot express (G11).

### B.6 Where things run
- Model calls run server-side (API keys, cost limits, logging).
- The engine is pure TypeScript and runs wherever the authoritative world lives: in the browser for local single player, on a server for online multiplayer.
- In the browser, long computations whose answer the screen can take later run in the engine worker (the advisers' forecasts, the situation assessment's forecasts, the start page's example and its builder's first frame, the player's own idea once read, the day's best package, the forecast of each topic an Aktuelle Stunde may take): the worker gets a copy of the game and runs the same functions, so its answer is the screen's own; a search of seconds runs there in slices (`dailyBestSteps`), so that a request after it waits a slice, not the search; a cache the screen may share with it (the coalition deal, bargain searches) is handed over as a copy, never game state. The store stays the only writer: it takes the worker's answer as it would its own.
- The artefact cache and the save log make a game portable between the two.

### B.7 Open architectural decisions
Record each decision in the changelog when made.

| Decision | Options | Needed by |
|---|---|---|
| Accounts and saves beyond the browser (vision 9.1, Section 10) | sign-in provider (e.g. Auth.js with e-mail links, a hosted identity service) · storage (a managed Postgres with the save as JSON, object storage for audio) · sync model (the browser library as a cache that uploads, or the server as the only copy) · where the authoritative world runs for multiplayer | before playtests on several devices, co-op or versus; the owner decides hosting, provider and data protection |
| Sandbox runtime | ~~QuickJS/WASM in a worker~~ · **restricted DSL + WASM: decided October 26, the formula language first (B.5), WASM when it cannot express a mechanic** | Level 4 |
| Macro core design | own SFC model · adapt an existing open model · hybrid | Level 1–2 |
| Declarative mechanic format | equations as data · causal graph · table-driven | Level 1 — *interim: linear position and problem effects per institution parameter (data), core mechanics in code; since October 26 generated mechanics are equations as data (formulas, B.5)* |
| Authoritative world location | client (single player) · server (multiplayer) · both | Level 5 |
| Model provider strategy | single provider · provider-agnostic with per-role models | Level 3 |
