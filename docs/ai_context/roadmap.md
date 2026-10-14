# Roadmap — Political Sandbox

**Status:** October 14, 2026 (M3: the Game Master, persons and parties as actors). **Current maturity: Level 1** on branch `feature/m1-causal-core` (see [product_vision.md](product_vision.md), Section 11.3); `main` is still at Level 0 until the branch is merged.

Milestones are steps up the maturity ladder. Each one names the litmus scenarios (vision Section 11.1) it moves forward and ends with the definition of done (Section 11.4) plus an updated gap register in [technical_debt.md](../sessions/technical_debt.md).

**Player-experience amendment, October 12:** the owner's new vision pillar 10 and Section 11.5 apply across the existing milestones. See the cross-cutting track below; implementation status and the agreed milestone sequence are unchanged.

## Where we are

**Level 1 (causal core), complete.** The coalition talks are bargaining between agents that judge packages with the same preferences they later govern with, ratified by an SPD member vote and calibrated to the 2025 outcome. After forming the government the player sets their own goals in free text; the model translates them into checkable conditions, and the term ends with a balance per goal instead of a fixed win condition. The game from there to cabinet and 56 monthly rounds runs on a world model: twelve issues with policy positions and problem stocks, eight voter segments, three SPD wings, five media outlets, the coalition partner with red lines and its own agenda, 26 institutions and seven contested assumptions. Cards and situations are acts; approval, polls, member approval and stability are derived and explained ("Warum?"); every option carries an adviser forecast. Details in [architecture.md](architecture.md), Part A.

**Level 3 (free-text policy), begun.** First slice of M3 done: the Game Master. At the top of the player's move the player writes "Ich möchte …"; the GM reads it against a vocabulary of the world and answers with what it understood, the legal level and anchors it sees, a clarifying question where needed, and moves of every kind the game has — bills as up to three routes, cards (a press release with its draft), assignments for the team, reshuffles — each checked by the same rules as a hand-made move and previewed by the world before the player takes it. What the world cannot represent is shown and kept as a gap (the rule smith's work list for M4); the GM never answers "not supported". It also judges red lines where the rules see too little: how firm a party's line is for this bill in this situation, within ×0.25–×2 of the rule-based value, with its reason — in the preview on request, and before the month ends for every line crossed at a stage decided next (the owner chose "öfter fragen": also where the judgement cannot tip the vote; adjustable). Whether anything passes is still computed by actors and procedures. Readings and judgements are logged inputs; a campaign with the GM replays exactly without a model call. Without a model the keyword search answers and says so. Second slice: persons act on their own — the SPD's people and the other parties' leading figures speak on bills, break ranks with their followers in Bundestag votes, criticise or back their leadership, resign, challenge the chair (since October 14 the player is the party's manager, so a challenge targets the chair, not the player) and defect; the engine offers what each has a motive for, the GM chooses (owner: "immer KI"), the rules without a model. Third slice: parties act on their own — the partner tables initiatives the SPD must answer (they replace the authored agenda), the opposition tables motions in the Bundestag on which the player sets the SPD's line (with the coalition, with the opposition, a free vote), and every party campaigns against the government's course where it presses; the GM chooses in the same monthly call.

**Level 2 (world model and parametric policy), in progress.** Eighth slice done: the party as a squad, and a new face. Forming the government ends with choosing the team — who runs the SPD's ministries, the parliamentary group and the party headquarters: the real people of early 2025 and fictional talents, each with skills, potential, ambition and loyalty. Between the cards the team is the player's budget of moves: talks with whoever decides a pending bill (they count in that decision and reveal the price of a compromise, which an amendment can pay), one TV appearance a month, base work, ministry work. The ministers' expertise shapes the government's capacity, people grow in office, the passed-over grow restless, reshuffles have consequences in the wings. The game is now called *Mehrheiten*, with a landing page that lets visitors build a majority in the 2025 Bundestag; the start uses the 2025 vote shares (it used the seat shares). Seventh slice done: the player experience the owner asked for after playing, and the core of "everything adjustable". The game screen is a situation room (Lagezentrum): each month opens with a briefing, then the player's move with suggestions from the advisers and an action menu instead of drawing cards; ending the month opens a month report of what the moves did and why. Three detail levels show the same world with more or less machinery; 284 model values can be inspected and, by experts, set at any time, logged and replayed. The review's findings are fixed: a bill keeps every decision it needs (composed procedures), the supplementary budget has an expedited procedure, cabinet chemistry is labelled a preview. Sixth slice done: behaviour as disposition × situation (the owner's rule). How strictly parties insist on fiscal discipline, how much tax they accept, how far the coalition agreement reaches and how strongly voters judge by their own wallet now move with budget pressure, the finance ministry, crises, the coalition climate, the cost of living and the coming election; every value is shown with its factors. Bills from the workshop no longer use the month: they bind the government's capacity (Gestaltungskraft) until decided, and a supplementary budget with an emergency can be drafted. Fifth slice: the bill workshop — the defining capability of Level 2. Players set real instruments themselves: any parameter of any rule in force within its range (tax rates and bases, programme budgets, regulation, the debt brake, the ECB's mandate), alone or combined in one bill. Before introducing a bill they see what the world computes: the procedure and how it would fare today, constitutional risk, the effect on federal and Länder budgets, winners and losers, the interest groups that would campaign and the adviser forecast. The coalition partner is bound by the agreement only for moderate bills in a field, and the Union rejects large tax increases outright. Fourth slice: money and Europe. The ECB is an actor whose rate follows a reaction function defined by its treaty mandate (independence, weight of growth and employment); the rest of the euro area moves next to Germany; inflation is anchored by long-term expectations that rest on the ECB's credibility (a contested assumption) and feeds a thirteenth issue, the cost of living. Changing the mandate is an EU treaty change: an intergovernmental conference of the 26 other member states (each with its own monetary culture), two-thirds majorities at home and ratification everywhere. Markets react on announcement, the ECB warns, and doubts outlive a failed attempt (L1 as far as cards can carry it). Third slice: who wins and who loses, Karlsruhe and the lobbies. Every rule declares which households it reaches through distribution channels (consumption, wealth, low wages, rents, transfers, public services, …); eight household groups calibrated to 2025 net incomes show their gain or loss per month on every card, bill and in the budget panel, and voters judge the government by their own income (a contested pocketbook assumption). The wealth tax has a design (allowance, business relief, valuation) whose yield and incidence follow from it. The Federal Constitutional Court reviews enacted laws that cross the lines it has drawn (equal valuation 1995, subsistence minimum 2010/2019, emergency credit 2023) when an applicant or a referring court brings them; five interest groups campaign for and against bills and press the parties close to them. Second slice: a macroeconomy and the federal budget. Growth, inflation, unemployment and bond yields follow an output gap that fiscal impulses (a contested multiplier) and shocks move; the federal budget has real lines calibrated to 2025, interest follows the debt and its refinancing; the debt brake is a constitutional institution with the March 2025 exemptions; every summer the finance ministry drafts next year's budget, and without a budget law the provisional budget holds new spending back. Parties judge bills by what they do under the debt brake, the Länder by what they do to their revenue. First slice: the legislative process. A card or choice no longer enacts anything; it introduces a bill that moves month by month through the procedure the changed institutions require – coalition committee, cabinet, Bundestag (seats of 2025), Bundesrat (the 16 Länder governments of 2025) or the party conference – and every actor decides by its own interests, red lines, the coalition agreement and its memory. Cards and choices preview the procedure and today's verdict; the dashboard follows each bill and shows who voted how and why.

An observed playtest is now useful for **both** the interface and the model's plausibility: do the consequences feel right, and can players explain them?

## Planning rules

- Do not add new Level 0 content (cards, dilemmas or events with authored deltas). Small fixes that keep the alpha playable during migration are fine.
- Each milestone keeps the game playable end to end. Migrate, don't rebuild from scratch.
- Breadth is cheap to fake and expensive to fix. Prefer one mechanic done properly over five done as deltas.

---

## Milestone 1 — Causal core → Level 1 *(done)*

**Goal:** no metric is written directly any more. Approval, polls, member satisfaction and coalition stability are derived from actors and their states.

**Done:** meta-model types, event log, seeded RNG, trace and replay; actors with identities and memory; derived metrics with explanations; cards, reforms and situations as acts; situations from world state and the partner's agenda; press release as interpretation; first assumptions panel; coalition talks as bargaining between agents on the scenario's actors (Nash reference by seat share, partner concession, member vote), with the agreement setting the government's starting moods; a negotiating line the player chooses; calibration of the talks to 2025; player-defined goals translated by the model, with a balance at the end (pulled forward from M5 by the owner's decision); explanations that name the assumptions behind each driver, and a replay of the whole game from its log under every alternative assumption (L8, L9 for the current scope); open vocabulary instead of closed unions.

- Introduce the meta-model kinds from [data_model.md](data_model.md) in `lib/types/world/`, next to the current `GameState`, with an event log, seeded RNG and trace entries.
- First actors with qualitative identities and memory: the SPD and its wings, the coalition partner, rival parties, a handful of media outlets, voter segments built on the household groups.
- Mechanics that derive opinion, party mood and coalition stability from actor states, relationships and narratives.
- Convert the existing cards, reforms and dilemmas into actor actions and proposals that change parameters or institutions. Their consequences then flow through mechanics. Remove `GameEffect` deltas.
- Press release: the model classifies and voices coverage (topic, frame, sentiment by outlet) into the narrative space; opinion mechanics compute the effect. Remove numeric `impacts`.
- Negotiation: remove `trustChange` and mood numbers from model output; the partner judges offers against its priorities and red lines, and the result sets its starting satisfaction. *(Done.)*
- "Why?" panel, first version.

**Litmus progress:** groundwork for L5 (wings as actors); L8 for the seven Level 1 assumptions (the replay names the assumption that made the difference); L9 for all Level 1 content (exact rebuild from start and log).

## Milestone 2 — World model and parametric policy → Level 2 *(in progress)*

**Goal:** policies are real instruments, and the world computes what they do.

**Done:** procedures and proposals as world objects (data model 2.4 and 3): party conference, coalition committee, cabinet, Bundestag by seats, Bundesrat by Länder votes with objection and consent laws, two-thirds amendments; which procedure a change needs follows from the institution and its legal basis; previews on cards and choices; a legislation panel with stages, votes and reasons; failed bills can be reintroduced after a cooling-off period; the term's legislative record in the final balance.

**Done (second slice):** the macro-fiscal core: federal budget with line items, revenue by level of government, debt and interest costs, the debt brake as an institution with parameters (limit, defence exemption, investment rule, in force), emergency credit (Art. 115 Abs. 2 GG), the annual budget cycle with the provisional budget (Art. 111 GG), a small output-gap economy with two new contested assumptions (multiplier, risk premia). L3 (reform or abolish the debt brake, two-thirds majorities) is playable as a card and through the procedures.

**Done (third slice):** distribution by household group (channels, incidence, pocketbook voting; L2: who pays a wealth tax, who gains), the wealth tax's design as parameters, the Federal Constitutional Court as an actor with abstract and concrete review and review rules on three institutions, interest groups that campaign on bills and press their allies.

**Done (fourth slice):** the ECB as an actor with a reaction function from its mandate, inflation expectations and central bank credibility (new assumption), the euro area beyond Germany, the EU treaty procedure with the 26 other member states, announcement effects and market memory, the cost of living as an issue (L1 groundwork).

**Done (fifth slice):** the bill workshop (instruments the player sets directly, with a computed preview), agreement coverage limited to moderate bills, a fiscal red line against large tax increases.

**Done (sixth slice):** disposition × situation for fiscal discipline, the tax limit, the agreement's reach and the pocketbook weight, with every factor visible ("Verhalten nach Lage"); rule-based red lines (e.g. no wealth tax); the government's capacity for bills instead of one bill per month; the supplementary budget in the workshop.

**Done (seventh slice):** the Lagezentrum (briefing, the player's move, dossiers; month report; action menu; advisers' recommendations; detail levels with a welcome; terms explained in context; mobile layout); model values: dispositions, situational weights and coefficients inspectable and settable by experts, logged and replayed, marked in the final balance; composed procedures (review R1); the expedited supplementary budget with a timing check (R2); cabinet chemistry labelled a preview (R3).

**Done (eighth slice):** people, offices and assignments (data model 2.10): the team chosen at government formation (real 2025 roster, fictional talents), assignments between the cards (talks with a price and amendments, one TV appearance a month, base work, ministry work), the ministers' expertise in the government's capacity, growth, restlessness, public criticism, new talent each January, reshuffles with consequences; a Team dossier; the advisers suggest talks. The landing page "Mehrheiten"; the 2025 start on vote shares.

**Started ahead of the remaining M2 work (owner, October 13):** the Game Master (M3, first slice, done — see Milestone 3) and persons as actors (G29, second slice, done) — the owner did not want the squad to stay a stepping stone. Observed playtests of the loop, the team and the GM (G27) run alongside.

**Afterwards:** Länder budgets (so that a wealth tax's revenue and the Länder's debt brake matter to the Bundesrat beyond revenue), EU legislation beyond treaty change (Commission proposal, qualified majority in the Council, European Parliament), the remaining adjustable values (stage durations, institution effects), calibration of the remaining authored estimates.

- Stock-flow consistent macro and fiscal core: federal budget with line items, debt and interest costs, the debt brake as an institution with parameters *(done)*, household groups for distribution *(done: authored profiles, no microsimulation)*, the ECB as an actor with a reaction function *(done)*, a bond market *(yields from the expected policy rate, expectations, an inflation risk premium and a debt risk-premium assumption; no market actor yet)*.
- Institutions and procedures, first version: party conference, coalition committee, cabinet, Bundestag, Bundesrat, two-thirds amendments, Constitutional Court review *(done)*.
- Instruments the player can set through proposals: tax rates and bases, spending lines, transfers, regulation parameters *(done: the bill workshop)*.
- Extend the assumptions panel (eleven assumptions now, including the fiscal multiplier, risk premia, pocketbook voting and central bank credibility *(done)*); explanations that name the assumption behind a driver.
- The annual budget cycle as a recurring event. *(Done.)*
- Calibration data for the 2025 start. *(Budget 2025, growth, inflation, unemployment and debt done; household net incomes by group authored from 2025 orders of magnitude; Länder open.)*

**Litmus progress:** L1 (ECB independence: procedure, member states, markets on announcement; the GM is missing), L2 (wealth tax), L3 (debt brake), L6 (unplayed shock), L8 (contested assumptions).

## Milestone 3 — The Game Master → Level 3 *(in progress)*

**Goal:** the player can type any policy idea that existing mechanics can represent, and the political process decides its fate.

**Done (first slice, October 13; owner's choices: "Alles, was ein Zug sein kann", judgements "wann es Sinn ergibt", then "öfter fragen", bounds ×0.25–×2, a local search without a model):** free text "Ich möchte …" into moves of every kind (bills as up to three routes, cards, assignments, reshuffles), validated against a vocabulary and again against the live game, previewed by the world; clarifying questions; approximations and gaps instead of "not supported"; the GM as judge of red-line firmness for every line a bill crosses at a decided stage; readings and judgements logged and replayed; the keyword search when no model answers.

**Done (second slice, October 13–14; owner's choices: actions "Alles", persons of "Alle" parties, convictions "Flügel und Schätzung, Game Master entscheidet für Nachwuchs (einstellbar)", decisions "Immer KI"):** persons as actors (G29) — statements on bills that weigh in their party's judgement, dissent with followers in Bundestag votes, criticism and support of the leadership, resignations, challenges for the chair, defections; 16 leading figures of the other parties act too; motives from convictions (wing or party plus an estimate), ambition, loyalty, satisfaction and the situation; the GM chooses among the actions the engine offers each month, the rules without a model; convictions, followers and the figures' dispositions adjustable; logged and replayed.

**Done (third slice, October 14; owner's choices: next step "Parteien als Akteure", the SPD's vote on opposition motions "Sie, als Entscheidung", the pace "Nach Lage, wie bei Personen"):** parties as actors (G15, G17) — bills from the whole rule set towards each party's ideal (the partner's into the coalition committee, answered by the player; the opposition's straight to the Bundestag, motives including how much a motion splits the coalition), campaigns against the course; coalition discipline, the partner breaking ranks for a large gain, the SPD's line from the player, free votes by wings, firewalls as adjustable traits; what each vote leaves in memories; the GM chooses in the persons' call, the rules without a model; forecasts pin other actors' initiatives.

**Done (October 14, for the idea mode; owner: "Union gets an SPD red line … for a wealth tax", "really make sure that this is an AI-centric game"):** the grand bargain search — for a failing draft, what the blocking deciders would want in return (from their preferences, over the whole rule set), every package judged through the whole procedure with a cushion, its cost to the SPD (wings, red lines, party conference, budget), adopted as an ordinary draft in the workshop or from the GM's moves (G24, G25 narrowed); previews count the lobby campaigns a bill will draw; the AI connection classifies failures and can be tested in the game.

**Next in M3 (proposed):** advisers as model-backed actors (G28); parties that bargain on their own — the partner trading initiatives against the SPD's bills, the opposition coordinating, bills of several rules with their costs in the motive (G17); wings and interest groups choosing from their action spaces; the GM's routes beyond parameter changes (procedural routes: party conference first, the Bundesrat's consent avoided, a treaty route vs. political pressure); voices for advisers, journalists and politicians on the computed contracts (G16); more situational values judged by the GM where the owner finds fixed numbers too rigid.

- Free-text "I want to…" input. GM interpreter and pathfinder produce proposals, ask clarifying questions, flag approximations and log gaps. *(First version done: moves within the existing vocabulary; routes are variants of parameters, not yet alternative procedures.)*
- The GM as judge of situational values that should not be fixed numbers (owner, October 13: "maybe something for the game master to decide?"), first the firmness of red lines: a proposed value within the model's bounds, with reasons the player sees, logged and replayed like any input; the rule-based value stays the fallback without a model. *(Done for red lines.)*
- Persons as actors (G29): politicians with motives who can act on their own — vote against the group, go public, defect. *(Done: each person acts alone among offered actions; factions, deals and relationships between persons are open, G29.)*
- AI actor agents choose from their action spaces: coalition partner, rival parties, wings, interest groups. Voices for advisers, journalists and politicians. *(Done for the partner and rival parties: bills and campaigns among offered acts; wings and interest groups still follow rules.)*
- EU layer: Council, Commission, Parliament, ECB, member states with their own politics; treaty procedures.
- GM-minted cards as views onto proposals and actions. *(Partly: the GM's moves are shown as cards with previews; it does not yet mint new acts beyond the menu, the workshop and the team.)*

**Litmus progress:** L1 up to the point where new mechanics are needed; L2 and L3 entered as free text *(possible since the first slice: "Ich möchte die Vermögensteuer wieder einführen" or "… die Schuldenbremse reformieren" become routes through the existing institutions)*; L4 begins as recorded gaps.

## Milestone 4 — Growing world → Level 4

**Goal:** when the game cannot represent an idea, the GM extends it.

- Rule smith, data level: new variables, actors, institutions and declarative mechanics, with assumptions and sources.
- Rule smith, code level: sandboxed generated mechanics with contracts, tests, persistence and versioning (sandbox decision in [architecture.md](architecture.md), B.7).
- Artefact cache and replay without model calls.
- Long-run stability tests: many simulated rounds with generated mechanics attached.

**Litmus progress:** L1 complete, L4, L9.

## Milestone 5 — Mutable institutions everywhere → Level 5

**Goal:** everyone plays by the same rules, and the rules are in play.

- AI parties propose and enact institutional changes; courts, Länder, media and civil society act as checks.
- Multiple legislative periods; elections derived from voter segments; parties founded, split and taken over during play.
- Player-defined goals and an honest end-of-game account. *(First version done in M1: free-text goals over the world's measures, balance at the end of one term. Open: goals with their own deadlines and across several terms, an account of what changed for whom and at what cost.)*
- Any party playable; co-op; online versus with a server-authoritative world; workshop mode with debrief.
- Scenarios: 2024/2025 start, later Weimar 1928 and custom worlds.

**Litmus progress:** L5, L7, and all scenarios passing.

---

## Cross-cutting tracks

- **Player experience and game design:** vision pillar 10 and Section 11.5 apply at every milestone. Design and observe the full decision loop for varied player knowledge, motivations and accessibility needs: onboarding, agency, feedback, pacing and enjoyment. G27 records the current shortfall. Pair the agreed detail-level work with evaluation of the player's actual choices and attention; new controls alone do not close this gap.
- **Interface:** briefing *(done: Lagevortrag and month report)*, "why?" panel, assumptions panel, model values *(done)*, institution history, cards as views *(done: action menu)*, premium feel; English UI, mobile layout *(first pass: no horizontal scrolling at 390 px)*. Judge these tools by the player experience they enable.
- **Data:** start-date data per scenario, sources documented next to the data.
- **Quality:** determinism, invariants and long-run tests grow with every milestone ([testing_strategy.md](testing_strategy.md)).
- **Infrastructure:** server-side saves, cost limits and logging for model calls, privacy, deployment.
- **Calibration:** replace authored platform, segment and competence estimates with survey and expert data; check opinion inertia against poll time series.
