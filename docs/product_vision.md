# Mehrheiten — Product Vision

**Status:** North Star and benchmark. This document describes the target, not the current state. It is the one document to read and review; everything else in `docs/` is working material for the agents who build the game.
**Owner:** Oskar
**Last updated:** December 26, 2026. Oskar approved a playable world across scales and a mobile app alongside desktop play (§§7.2, 9.4 and 11.5). December 23, 2026. New campaign goal and benchmark for building and losing majorities (Sections 7.1 and 11.1, L10). December 16, 2026. A start that explains itself replaces the guided start (Section 9.4, owner's decision). December 15: The game on screen (Section 9.4), the third choice (Section 5), party structures (Section 4.1) and the ways in (Section 10) added from the December 2026 concept art the owner approved; **awaiting the owner's review**. Earlier: saves and continuity (9.1) and look and feel as part of done (9.2) on October 28, player-experience ambition on October 12. Replaces the December 2025 vision ("Progressive Politics Sandbox" / "Digital Decision Room").

> **To every AI agent working in this repository (Claude, Codex/ChatGPT, Gemini, others):**
> This document is the bar your work is measured against. Do not lower it to match what is easy to build.
> Stepping stones are fine, but label them as stepping stones, name the gap to this vision, and record it in the gap register (`docs/sessions/technical_debt.md`).
> Never reinterpret the vision to fit the implementation. If a design choice trades away one of the pillars in Section 3, stop and ask the owner.

---

## At a glance

*A one-page summary for review. The numbered sections below are the full text and the benchmark.*

**What it is.** *Mehrheiten* ("majorities") is a political sandbox set in Germany from 2025. Any idea a player can put into words can be proposed, fought for and enacted, and once enacted it changes how the world works, including the rules of the game. The core verb is **finding a majority**: who agrees, what it costs, and where it breaks. A second question carries a campaign across elections. **What can you change today to make a different majority possible tomorrow?**

**Who it is for.** People of all ages across Germany who want to explore political ideas and set-ups, see what is possible and where things break, understand how politics works, and enjoy trying to make the world better. A newcomer must never feel overwhelmed; an expert must never hit a floor.

**What you do.** Lead a party (start: the SPD in the 2025 Schwarz-Rot coalition) month by month through a legislative period and beyond, or come with one idea and play it through. You manage people, wings and structures from the federal level down to the town hall; steer bills through coalition committee, cabinet, Bundestag, Bundesrat and court; and face the press, the party conference and the world outside.

**What makes it different.**
1. **There is always a third choice.** Every decision offers the game's options *and* "Eigener Zug": say in your own words what you want to do, and the Game Master turns it into rules, proposals and actors the world understands (Section 5).
2. **Nothing is scripted.** Effects flow through actors, institutions and the economy, never through "+5 approval". Every number can be asked "why?" (Pillars 3 and 8).
3. **The rules are part of the world.** The debt brake, the electoral law or the ECB's independence can be changed in play, by you and by every other actor (Pillar 2).
4. **Contested assumptions are settings.** Where experts disagree, you choose the school the model follows, and the game shows which assumption drove an outcome (Pillar 4).

**The world you leave behind.** Zoom from the globe to a neighbourhood, meet the people who can change it and act through your party. Come back ten years later. Which buildings are still there? Who owns them, who decides what happens inside, and whose support do you need now? [The playable world](#72-a-playable-world) is central to the campaign.

**How it looks** (Section 9.4 and the [concept art](concept-art/README.md)). A calm app of tabs instead of one crowded cockpit: **Lage** (what needs you this month), **Kalender**, **Vorhaben** (coalition agreement and party plans), **Analyse** (figures and comparisons), **Atlas** (the playable world, also reachable from a decision), **Team** (offices, structures, wings, relations, the next generation), **Presse**, and **Einstellungen** behind the gear. Big moments, such as the TV interview, the party conference or a vote, open as their own full screens with photos and drama. The start explains itself, without a tutorial. Dark, calm base, one sage accent, serif headlines; the abstract Bundestag mark as logo.

**What is not negotiable.** The ten pillars (Section 3), the Game Master's prohibition on deciding outcomes (Section 5) and the forbidden shortcuts (Section 11.2).

**People are fictional, parties are real** (owner's decision, December 15, 2026; Section 12).

---

## 1. The vision in one sentence

A political sandbox in which any idea a player can articulate can be proposed, fought for and enacted — and, once enacted, changes how the world works, including which majorities can form in the future.

## 2. The player fantasy

You lead a political party through decades of German and European politics. You build the team, hold the wings together, fight for the narrative, survive crises, negotiate coalitions and govern. Above all, you get to try *your* politics. Whatever you believe should be done — or whatever you fear might be done — you can put to the test:

- Abolish the independence of the ECB because you think it holds you back.
- Introduce a wealth tax, a four-day week, a citizens' chamber chosen by lot, a sovereign wealth fund, voting at 14.
- Merge the Länder, leave the euro, double defence spending, socialise housing, abolish the debt brake — or tighten it.
- Watch what happens when an authoritarian party gets to rewrite the rules of the game.

The game never answers "not supported". It works out what your idea means, what it would take to make it real, who will fight it, and what it does once it exists. The fun is in the fight and in the consequences: your idea may survive the party conference and die in the Bundesrat, win you an election, crash the bond market, or work far better than anyone expected.

Play is round-based (one round ≈ one month) and runs across multiple legislative periods. On the surface it is accessible — cards, people, headlines, charts. Underneath it is as deep as we can make it.

Imagine leading a party in opposition. Your rent bill loses. You can bargain away part of it, spend your next months helping tenants organise, or back a rival’s construction bill in exchange for tenant representation. Years later, the same proposal comes back. An ally you helped build might now campaign against you. The pleasure is in discovering who moved, why, and what you can still do.

## 3. Design pillars (non-negotiable)

### Pillar 1 — AI-native: the game understands any idea
Free-form player intent is a first-class input. An AI Game Master turns "I want X" into a concrete, mechanically real proposal. If the game cannot yet represent X, the Game Master extends the game until it can (Sections 5 and 6). Authored content (cards, events, scenarios) is a convenience layer and a starting library, never the boundary of what is possible.

### Pillar 2 — The rules are part of the world
Everything that is a political choice in reality is a political choice in the game. Central bank independence, the debt brake, the electoral system, federalism, EU treaties, the powers of the Constitutional Court, party financing law, the Bundesrat veto: none of these are engine constants. They are institutions in the game state, and institutions can be changed — by the player *and by every other actor* — through the procedures that apply to them (Section 6).

What politics cannot change is the "physics" of the world: accounting identities, demographic ageing, the calendar, the fact that other actors have a will of their own. The line between physics and institutions is itself documented and visible to the player.

### Pillar 3 — Effects emerge, they are never assigned
No author and no language model ever writes "approval +5". A policy changes rules, parameters or institutions. Actors perceive the change and respond according to their motives, resources and beliefs. Aggregate outcomes — growth, inflation, prices, employment, polls, media narratives, party cohesion — result from those responses. Every number on screen has a causal history.

### Pillar 4 — A real world model with contestable, adjustable assumptions
The world has an economy, public finances, money, markets, distribution, Europe and the wider world, and they are internally consistent. Where research is settled, the model follows it. Where serious experts disagree — the effect of central bank independence on inflation, fiscal multipliers, how capital responds to a wealth tax, whether a higher minimum wage costs jobs — the competing assumptions are explicit, named and **adjustable by the player**. After the fact, the game shows which assumption drove the outcome. Players can play in the world they believe in, but they always know they chose it.

### Pillar 5 — Politics as management (Football Manager × Ultimate Team)
A party is a squad. You manage people with traits, ambitions, loyalties, careers and scandals; wings with their own agendas; members, the youth organisation, local chapters, finances and the programme. Team chemistry matters: who runs which ministry, who leads the negotiations, who goes on TV. People grow, age, defect, retire and plot.

### Pillar 6 — A living ecosystem of actors with motives
Every relevant actor pursues its own goals and acts on its own initiative: rival parties and their wings, media outlets (driven by journalism *and* by engagement), social media dynamics, unions, business associations, NGOs, think tanks, wealthy individuals and firms, Länder governments, courts, the civil service, EU institutions, other member states, financial markets, foreign governments and a segmented electorate. They react to you, and they act when you don't.

### Pillar 7 — Process is the game
An idea is not yet a law. It has to survive the real path: the wings, the party conference, the coalition committee, interministerial coordination, Bundestag, Bundesrat, the Constitutional Court, EU law and treaty procedures, the administration that must implement it, and the public that must live with it. Whether something passes is decided by the game's actors and rules — never by the Game Master's goodwill and never by the player's eloquence alone.

### Pillar 8 — Deep but legible
Maximal complexity underneath, clarity on the surface. The player can ask "why?" of any outcome and gets a causal trace in plain language. Players can go deep (read the model, tune assumptions, micromanage a budget line) or stay high-level (delegate to advisers, play cards, read the briefing). Understanding the complexity is optional for the player; the complexity itself is not optional for the game.

### Pillar 9 — Reproducible and fair
The same world, the same decisions and the same seed yield the same outcome. Everything the AI generates — interpretations, new rules, new code — becomes part of the saved world and is reused, not regenerated, on replay. This is what makes saves, multiplayer, debugging and benchmarking possible.

### Pillar 10 — Excellent player experience and game design
The ambition is **state of the art for its category** in player experience, user-centred design and enjoyment, with the same seriousness as the simulation's depth. Playing should feel purposeful, engaging and rewarding: players understand their options, make consequential choices, develop mastery and see their own political stories unfold. Every mechanic and interface is designed and reviewed from the player's point of view.

Design for a diversity of players: different political knowledge, strategy-game experience, motivations, available time and accessibility needs. A newcomer following advisers, a role-player building a party and an expert exploring the model must each have a coherent way to play. Guidance, delegation and progressive disclosure give access to the same underlying world; presentation detail does not silently change its rules.

Reward comes from agency, discovery, growing competence, relationships and meaningful progress towards the player's own goals. Setbacks can be compelling when their causes are legible and players can understand their remaining options. Enjoyment never licenses fabricated metric bonuses, guaranteed success or a preferred political ideology. The quality claim must be earned through observed playtests with varied players and explicit comparison with relevant contemporary games and interaction practices (Sections 9 and 11.5).

## 4. What the player manages

### 4.1 The party (the squad)
- **Politicians** as collectible cards with qualitative profiles (strengths, weaknesses, convictions, ambitions, networks) and only the few numbers that matter (e.g., popularity). Profiles evolve through what happens to them.
- **Roles:** leaders, general secretary, parliamentary group leader, spokespeople, ministers, candidates, negotiators.
- **Wings and factions** as actors with demands, red lines, memories of betrayal and the power to rebel, split or take over.
- **Members and base:** mood, mobilisation, generational change, recruitment.
- **Organisation:** finances, donors, youth organisation, Länder associations, programme commissions, the party conference.
- **Structures by level** (added December 15, 2026, from the owner's concept-art feedback): a party is not one body. The player sees and works with its **government** posts (where it governs), its **parliamentary groups**, the **party** organisation and its **youth organisation**, each at the **federal, Land and municipal** level: cabinet and Land governments down to town halls and district councils; Bundestag group, Landtag groups and local councils; executive board, Land associations and local branches; the youth organisation's own boards, motions and campaigns. Wings and personal relationships run across this matrix and stay as important as before.
- **The next generation:** young politicians rise through these structures. Who is promoted grows; who is passed over leaves or turns against you.

### 4.2 Government — or opposition
- **Coalition formation** and the coalition agreement as a living contract that can be renegotiated or broken.
- **Cabinet and ministries** with their own bureaucracies, capacities and institutional views; the Chancellery; the coalition committee.
- **The legislative pipeline:** draft → interministerial coordination → cabinet → Bundestag → Bundesrat → (court) → implementation.
- **The budget cycle** as a recurring annual drama: benchmark figures, budget preparation, national and EU fiscal rules, special funds, Länder finances.
- **Opposition is a full role, not a failure state:** blocking via Bundesrat majorities in the Länder, court challenges, agenda setting, building alliances, preparing to govern. An opposition party can spend limited time and people on organising, local experiments, public arguments or a rival’s proposal. An ally can refuse, take credit, set its own conditions or outlast the party in office.

### 4.3 The public arena
- **Media ecosystem:** outlets with editorial lines and engagement incentives, journalists with relationships, social media dynamics, narrative battles that persist and evolve over months.
- **Interest groups and civil society:** lobbying, campaigns, strikes, money.
- **Voters** as segments with interests, values, information diets and memories. Polls and election results are derived from them, not set directly.

### 4.4 The world
- The economy and public finances (Section 7).
- Europe: Commission, Council, Parliament, ECB, Court of Justice, and the other member states with their own domestic politics.
- The wider world: geopolitics, trade, energy, migration, climate.
- **Shocks**, both endogenous (bank stress from rising spreads, a housing crunch) and exogenous (pandemic, war, tariffs). Both kinds propagate through the model.

## 5. The AI Game Master

The Game Master (GM) is the AI layer between the player's imagination and the simulation. It has five jobs and one prohibition.

1. **Interpreter.** Turns free-form intent into a structured proposal: instruments, targets, parameters, legal level (statute, constitution, EU law, treaty), costs, administrative requirements, timeline. Asks back when the intent is ambiguous ("Do you mean the Bundesbank's role in the euro system, or Germany leaving the monetary union?").
2. **Pathfinder.** Determines which procedures apply and who holds a veto, and lays out the realistic routes (e.g., full treaty change, political pressure, appointments), each with its hurdles.
3. **Rule smith.** If the game cannot yet represent what a proposal needs — a new institution, a new tax base, a new actor, a new behavioural channel, a new market — the GM builds it: new state variables, actors, institutions, causal mechanisms and, where needed, new executable simulation logic (Section 6.3). Every extension states its assumptions, its evidence and its uncertainty, and plugs into the existing world rather than sitting beside it.
4. **Voices of the world.** Speaks for advisers, civil servants, journalists, rival politicians, lobbyists and citizens — in character, grounded in each actor's state and motives.
5. **Explainer.** Answers "why did this happen?" by walking the causal trace.

**The prohibition: the GM never decides outcomes by fiat.** It does not decide whether a law passes, how voters react or what inflation will be. It shapes the rules and gives the world a voice; the simulation computes what happens. A GM that assigns effects directly is a bug, not a shortcut.

**There is always a third choice** (added December 15, 2026, owner's decision). Wherever the game offers options — a situation in the month, a question in a TV interview, a vote at the party conference, a move in the majority builder, a structure in the team — the player can also answer in their own words ("Eigener Zug"). The GM translates that answer into the game's dynamics: a proposal, an actor's decision, a new rule, a talk, a statement. The authored options are shortcuts, never the limit (Pillar 1). The GM's translation obeys the same prohibition as everything else it does: it shapes what is attempted, and the world decides what happens. The player sees what the GM made of their move, and how much freedom the GM has is a setting (Section 9.4, Einstellungen).

**AI-controlled actors are not the GM.** A coalition partner's negotiator or a rival party may use a language model to choose among its legal actions, grounded in its identity, memory and state. That is an actor's decision, just like a player's, not GM fiat. It is recorded so that replays reuse it.

## 6. Rules as a living part of the world

### 6.1 Three kinds of rules

| Kind | Examples | Who can change it | How |
|---|---|---|---|
| **Physics** | Accounting identities, demographic ageing, the calendar, other actors having their own will | Nobody | — |
| **Institutions** | ECB mandate and independence, debt brake, electoral law, federal competences, EU treaties, court powers | Any actor with the procedural power to do so | Through the procedure the institutional order defines (e.g., two-thirds majorities, unanimity, ratification) |
| **Assumptions** | Contested behavioural and economic relationships (multipliers, inflation expectations, tax elasticities, migration responses) | The player, as world settings | Assumptions panel; named in every explanation they affect |

### 6.2 Changing an institution
1. Someone proposes a change — the player or any AI-controlled actor.
2. The GM interprets the proposal and maps the procedure.
3. The political process plays out through the actors (Pillar 7). Expectations react *immediately*: markets, media and partners respond to announcements, not only to laws.
4. If the change is enacted, the institution in the world state is replaced or amended. Behaviour that depended on it changes from then on; new levers may appear and old ones disappear.
5. The change is recorded with its history and can later be reversed through the same kind of procedure.

### 6.3 AI-authored mechanics (generated code)
When the data-level vocabulary of the world model cannot express a new mechanic, the GM writes executable simulation logic. To keep the game playable, testable and fair, generated code is treated as content of the world, not as part of the engine:

- **Sandboxed:** runs in isolation with access only to a defined world-state API. No network, no file system, no clock, no randomness except the seeded game RNG.
- **Contract-bound:** declares what state it reads and writes, which assumptions it encodes, and which invariants it respects (budgets balance, shares sum to 100 %, values stay within their domain).
- **Self-tested:** ships with tests and sanity checks (bounds, expected monotonicity, no explosions over long runs). The engine rejects mechanics that fail them, and the GM revises.
- **Persisted and versioned:** stored in the save together with its origin (which proposal created it, and why), reused on replay, inspectable by the player, comparable across games.
- **Data first, code second:** extend the world through data when data can express it; write code only when it cannot. Generated mechanics that prove useful across many games are candidates for promotion into the core engine through human review.

## 7. The world model

The minimum scope of the target model is set out below. Depth grows over time; the scope does not shrink.

- **Macroeconomy:** output, employment, wages, prices, interest rates, investment and trade, with expectations and lags. Stock-flow consistent: money comes from somewhere and goes somewhere.
- **Public finances:** a federal budget with real line items, Länder and municipal finances, social insurance funds, national and EU fiscal rules, public debt and its financing costs.
- **Money and markets:** the ECB as an actor whose mandate and reaction function are defined by the institutions currently in force; bond markets and spreads; banks; inflation expectations; the exchange rate.
- **Contested sectors:** energy, housing, industry, labour market, care, transport, agriculture.
- **Distribution:** households by income, wealth, age, region and family type. Every change shows who wins and who loses.
- **Climate and environment:** emissions, the energy transition, physical climate risk.
- **Europe and the world:** member states with their own politics, EU budget and law, trade partners, geopolitical shocks.
- **Society and opinion:** voter segments with values, interests, media diets and trust; elections derived from them.

The model is calibrated on real data where data exists (election results, budget figures, macro data at the scenario's start date), and it represents uncertainty instead of hiding it.

### 7.1 Power across terms

A policy can change the conditions for the next policy. Follow the whole path from a rule through implementation, material conditions, the people who organise around them, and the next contested decision. This works in either direction, for every party and for actors outside parliament. A policy can improve lives, stabilise the current order, build an independent constituency and provoke resistance at the same time.

Four things can change over a campaign.

- **Ownership and control.** Track who owns assets, who makes decisions and who receives the income. A subsidy can expire while the homes built with it remain. A sale can change control without creating a single new home.
- **Organised power.** Membership, resources, access and the capacity to act shape what associations, unions, firms and movements can do. Campaigning takes effort. Organisations can grow, lose members, bargain, form alliances and mobilise against their former sponsors.
- **Political beliefs.** People can revise what they think is possible or desirable as they experience policy, hear competing explanations and see others act. Distinguish a changed conviction from a moment of attention or a vote for a party.
- **Dependencies.** Reliance on a few employers, creditors, suppliers or security partners matters when one withdraws. A council may own its homes yet depend on private builders for every new project. Building alternatives takes resources and time. A new arrangement can shift dependence elsewhere.

Players may manage the existing order, redistribute within it, expand markets, build alternative institutions, contest the system from opposition or concentrate power. They can mix strategies. Whether reforms widen future choices, absorb opposition or strengthen opponents is an open question. Where evidence is contested, vary individual mechanisms under Pillar 4 and trace their contribution. No ideology selector or universal transformation score decides the answer.

**Whose security and prosperity?** Track a government’s ability to act separately from the safety, freedom, income and time of affected people, including those abroad. Let them pursue their own aims. Ukraine can reject proposed terms. Military aid, civilian protection and diplomacy have distinct consequences. If Russia attacks, an earlier investment in defence may have failed to deter the attack yet still help protect people. Deterrence and reciprocal escalation can coexist. In trade with China, households may gain from cheaper goods while workers, firms and regions face different prospects for employment, production and access to critical inputs. Show the cost of inaction as well as action.

### 7.2 A playable world

**Owner decision, December 26, 2026.** A place is somewhere you can act, revisit and recognise. Follow a political question continuously across five scales in the same round-based campaign. Keep the selected issue, actors and history as you move.

| Scale | What a player can investigate and change |
|---|---|
| Globe | Follow trade, capital, conflict, alliances and technological competition to a supplier or investor your strategy depends on. |
| Europe | Find the governments behind a blocking minority and seek allies as elections change the negotiating table. |
| Germany | Compare constituencies, industrial clusters, infrastructure and regional inequalities. Decide where to spend political capital. |
| Cities and regions | Trace a municipal shortfall to housing, schools, hospitals or transport. Negotiate with the authorities who hold the money and the powers. |
| People and organisations | Follow households, firms, unions, party branches and movements. They can cooperate, bargain, refuse or organise against you. |

**A campaign in the Ruhr.** You win backing for an investment fund. A disused factory site might reopen. Workers may organise, rents may rise and your local branch may split over the next proposal. Return to that site after an election. Compare it with the same starting world without the intervention. A delayed project, a gain elsewhere at this region's expense or a rival taking credit are all possible stories.

**Make system change visible.** Two streets can look identical while tenants on only one have a binding say over modernisation. Let players inspect who owns an asset, controls investment, receives income and can reverse a decision. Show how a new institution affects the next real choice, even when the original bill still fails (§7.1). Players judge progress against their own commitments.

## 8. Shape of a game

- **Rounds:** one round ≈ one month. Each round: briefing → decisions (several actions, constrained by time, political capital, personnel and attention) → the world reacts → news.
- **Horizon:** multiple legislative periods, decades if the player wants. Elections are milestones, not the end. Big projects — treaty change, the energy transition, constitutional reform — need that time.
- **Goals:** at the start, players define their own vision with the GM's help ("by 2040 I want a Germany with X, Y and Z"), alongside optional classic goals (win elections, lead the government). The game tracks progress towards *the player's* goals, and at the end it gives an honest account of what changed, for whom and at what cost. In “Dein Vermächtnis”, show who gained influence, which dependencies changed, what survived a change of government and which proposals became easier or harder to pass. Attribute credit only where the history supports it.
- **Scenarios:** curated starting points (collapse of the traffic-light coalition 2024 and the 2025 Bundestag election; later historical starts such as Weimar 1928) plus custom worlds. A scenario is a starting world state, not a script.
- **Losing** is possible and interesting: you can lose the party leadership, the coalition, the majority — or democracy itself.

## 9. Player experience, game design and interaction

### 9.1 The experience of playing

The core experience is **orient → choose → act → experience consequences → reflect and adapt**. Every new system must strengthen this loop and explain what makes its decisions worth playing.

- **Orientation and onboarding:** make the current situation, the player's aims and the next meaningful choices clear. Introduce concepts when they become relevant, in plain language, with optional deeper explanations. Players should be able to start making informed choices without studying the model or receiving developer coaching.
- **Meaningful agency:** show the stakes, trade-offs, available levers and constraints before commitment. Distinguish forecasts and uncertainty from known rules. A blocked proposal explains who or what blocks it and what feasible responses remain, including changing course or accepting defeat; success is never promised.
- **Feedback and reward:** connect the player's action to what changes in the world and to their own goals. Make announcement, political decision and implementation distinct and show progress during long processes. Achievements, compromises, relationships and losses deserve proportionate feedback grounded in actual events; small accomplishments and long-term ambitions both matter.
- **Pacing and attention:** prioritise decisions over undifferentiated statistics. Vary the rhythm of choices, developments and reflection; give long projects visible milestones. Delegation and useful summaries should reduce repetitive administration while preserving strategic control. Waiting, scrolling and repeated confirmations need a purpose.
- **Diverse ways to play:** support high-level direction, narrative role-play and detailed experimentation through layered information and optional assistance. Let players resume after a break with a useful recap. Respect different reading speeds and session lengths without requiring one optimal play style or political goal.
- **Saves and continuity** (added October 28, 2026, owner's decision): a game is never lost. It saves itself after every change; the player can set named save points and return to any of them, keep several games side by side and switch between them without losing the one in play, and carry a game to another device or another person as a file. A save is the whole world with its history and every record of the AI, so a loaded game continues exactly as it would have — the same replay that makes the game reproducible (Pillar 9). Returning opens with a recap: where the player stands, what happened last, their goals and what waits. The target beyond the browser: saves that follow the player across devices with an account, and shared saves for co-op, versus and workshop sessions (Section 10).
- **Accessible and responsive interaction:** readable text and charts, keyboard operation with visible focus, screen-reader semantics, information that does not rely on colour alone, usable zoom and layouts, and reduced-motion support belong to the experience. Actions, loading, errors and recovery must give clear feedback and preserve player intent.

### 9.2 Presentation and tools

- **Cards are the surface, not the rules.** Cards are the most accessible way to present options, people and events, and they remain the primary visual grammar for now. But a card is a *view* onto an action in the world model, not a container of hardcoded effects. The GM can mint new cards from free text, and the player can always type "I want to…" instead of picking a card. The card metaphor may be replaced later if a better one emerges.
- **Premium, tactile, never a spreadsheet:** collectible politician cards, living poll charts, the hemicycle, headlines, satisfying feedback on wins and losses.
- **Look and feel are part of done** (added October 28, 2026, owner's decision): every screen reads at a glance — a number carries its meaning in a word and the line at which things turn dangerous; the language is plain, short and consistent; motion has a purpose (numbers count to their new value, the month turns, a decision lands) and gives way to reduced motion; the game introduces its dynamics while it is played, not in a manual; and the same quality holds in light and dark themes and on a phone. A mechanic is not finished while its screen is merely correct.
- **The briefing:** each round opens with an adviser-style summary of what matters, with drill-down into data, causal traces and assumptions.
- **Transparency tools:** "why?" on every number; an assumptions panel; a history of institutional changes; a comparison between your world and the real one. For a proposal tried twice, “Warum?” can compare the same draft at both dates, name the affected decision-makers and separate a new electoral majority from changed pressure on the same representatives. Players can revisit an assumption in a separate replay.

### 9.3 The player's view in every design and review

For each substantial mechanic or flow, state **who is playing, what they are trying to do, what they need to understand, what choice they can make, and why its consequences should be interesting or rewarding**. Review cognitive load, pacing, feedback and accessibility alongside the causal model. Test both guided and expert paths; the developer's familiarity cannot stand in for a player's understanding.

Keep the category benchmark current: when designing a major flow, examine relevant contemporary strategy, political-simulation and management games and accessible interaction practices. Record the references, the specific experience they solve well and the reason a pattern fits this game. Compare by player task rather than copying a surface style. "State of the art" is an ongoing ambition to substantiate, not a claim that the current build already meets it.

### 9.4 The game on screen (added December 15, 2026, from the approved concept art)

The [concept art of December 2026](concept-art/README.md) (Round 5) is the target picture of the interface. It is concept, not specification: texts, people and numbers in it are placeholders. What it established, and the owner endorsed:

- **An app of tabs, not one cockpit.** Complexity is split by the question the player has, so no screen shows everything at once:
  - **Lage** — the day-to-day: the two or three things that need a decision this month, each with its stakes and its third choice; what runs in the background without needing you ("Das läuft gerade", with how much attention it draws); this week's dates; a proposal from your team; today's press. "Monat beenden" ends the round.
  - **Kalender** — the real rhythm of politics: sitting weeks of Bundestag and Bundesrat, cabinet, party events, TV dates, Land elections; what lies ahead and what it is for.
  - **Vorhaben** — long-term strategy: the coalition agreement as an expandable list, each project with its path through the gates (coalition committee, cabinet, Bundestag, Bundesrat, court); the party's own plans; long lines to the end of the term; and new ideas the GM has translated. From here the **majority builder** ("Mehrheit finden") opens: share of the idea, concessions, whom to send into talks, every gate answering live.
  - **Analyse** — numbers only: polls, party base, coalition, government, the economy, the budget, who gains and loses by household group, each with its trend and a link to the affected places.
  - **Atlas** — enter from Lage, Analyse or a proposal. Keep the map calm, with a muted satellite layer and the decisive places highlighted. Select a place, inspect who can act and initiate a move through the usual political procedures. Return to the same place to see what happened. Provide an equivalent list for players navigating without the map.
  - **Team** — offices (who holds which post), structures (Section 4.1, as a matrix of government, group, party and youth organisation by level), wings, relationships (with the cause of a conflict and actions on it) and the next generation.
  - **Presse** — what the papers and channels say about you, in their own voices and tones, and what you can do about it.
  - **Einstellungen** (behind the gear) — the contested assumptions with their options, reasons and sources (Pillar 4); a picture of the game's dynamics (how parliament, laws, money, households, opinion, parties and media feed each other each month, and where an assumption acts); the Game Master's room for own moves, its log and its model; the seed; presentation.
- **Events are their own screens.** The TV interview, the party conference, a vote in the Bundestag or Bundesrat and other moments of drama leave the tabs and fill the screen, with photos, a clock and numbered answers plus the third choice. The party conference shows delegates and wings as bars, never as a parliament.
- **Calm by default, flashy when it matters.** The everyday screens are quiet: a dark, soft-contrast base, one sage accent, warm amber for warnings, light paper cards only for what needs a decision, serif headlines with one italic word, plain UI type. Colour carries meaning, never decoration; party colours appear as small marks. The big moments — an event, a vote, a milestone, the era's end — are allowed to be loud: photos, motion, sound in future.
- **A start that explains itself** (owner's decision, December 16, 2026, replacing the guided start of the concept art: *"es muss den Weg nicht aktiv zeigen sondern es sollte so gut sein das man es direkt versteht … Intuitiv design"*). No tutorial, coach marks, locked tabs or welcome dialog: every screen on the way from the start page to the first month and on to the end has one obvious next action, named by what it does, and says what is at stake in its own content. Explanations of the world (a shock, a fight over the rules) come when the world makes them matter; explanations of the interface are a design failure to fix, not a text to add.
- **The third choice is always visible** as a dashed "Eigener Zug" next to the given options (Section 5).
- **Desktop and mobile.** On PC and Mac, keep the world in view beside the decision. Follow the same issue through party development, alliances, press coverage and public opinion. Distinguish attention, support for a proposal and voting intention. On phones, aim for an installable iOS and Android app with bottom tabs, touch navigation, short sessions and the same political choices. Every screen must work on a phone. Keep a browser entry point. Players should be able to resume the same campaign across devices.
- **Brand.** The logo is the abstract Bundestag mark (arcs and the majority line), black-red-gold in spirit, fitted to the calm palette.

`docs/ai_context/design_system.md` turns this into tokens and components; where the two disagree, this section and the concept art lead until the design system is updated.

## 10. Players and modes

- **Ways in** (added December 15, 2026): the start page leads with one field — "Jede Idee braucht eine Mehrheit." — where a player types an idea and plays it through; beside it, the game in progress ("Weiterspielen") and two daily puzzles, the same for everyone, model-free and shareable: **Mehrheit des Tages** (find a majority for one idea) and **Keil des Tages** (split the governing coalition from the opposition). The full legislative period is one tap away.
- **Single player** as any party. Start with the SPD; the target is every party in the Bundestag, plus new parties founded during play.
- **Idea mode** (added October 14, 2026, owner's decision): a second way into the same world for players who come with one idea rather than a whole programme — "Why doesn't the SPD just introduce a wealth tax?", "abolish the debt brake", "what if a minister said X tomorrow?". The Game Master reads the idea; the game plays it forward in the full world on autopilot — reactions of parties, persons, media, interest groups and markets, the procedure stage by stage, the effects over time compared with a world without the idea — and stops at the forks where the idea is at stake (blocked, compromise, going public, waiting for the election), with the options previewed. It ends with a debrief: who or what stood in the way, what it would take, the second-order effects. Same world, same rules, same actors as the full game; nothing is simplified underneath, only the player's attention is focused. The player can continue in the full game from where the idea left the world.
- **Co-op:** several people share one party (e.g., chancellor, party leader, general secretary) or play coalition partners.
- **Versus:** rival parties, first locally, then online; simultaneous turns and hidden information (nobody sees the other side's internal negotiations).
- **Workshop mode:** facilitated sessions in which party staff, NGOs, students or ministries wargame a policy rollout or a strategy, with a structured debrief at the end. The game is ideologically open; workshop use is a mode on top of it, not its identity.
- **AI-controlled parties are full players** with the same rights, including the right to change the rules.

## 11. Benchmark: measuring the repository against this vision

### 11.1 Litmus scenarios
Each scenario must work end-to-end in the game **without a developer writing scenario-specific code or content.**

**L1 — Abolish the independence of the ECB.** The player types the idea. The GM identifies the legal anchors (Art. 127 and 130 TFEU, Art. 88 GG) and explains that this requires a treaty change under Art. 48 TEU — unanimity and ratification by every member state — and, in Germany, an amendment to Art. 88 GG with two-thirds majorities in Bundestag and Bundesrat. It offers routes. Party wings, the coalition partner, the Bundesbank, media, markets and other governments react; markets react on announcement (spreads, inflation expectations, the euro). If the change passes against the odds, monetary policy becomes a lever of whichever body the enacted design names, and from then on inflation expectations, the political business cycle and conflicts between member states behave differently. The game is permanently different. If the attempt fails, it still leaves traces in trust, relationships and market memory.

**L2 — Wealth tax.** Revenue goes to the Länder (Art. 106 GG). The Constitutional Court's 1995 ruling constrains the design. Valuation rules, exemptions for business assets, and avoidance and relocation responses depend on adjustable assumptions. Distributional effects are visible by household group. Lobby campaigns and framings emerge from the actors, not from a script.

**L3 — The debt brake.** Reform or abolish it (Art. 109 and 115 GG, two-thirds majorities). The change interacts with EU fiscal rules, interest costs, investment and growth — and politically with the base, the coalition, the Länder and the media. The 2025 amendment showed that this rule can change in reality; the game must allow it too.

**L4 — The unforeseen idea.** An idea nobody on the team thought of, such as a citizens' chamber chosen by lot with a suspensive veto, or a public digital currency for transfers. The GM must create the institutions, actors and mechanics that did not exist, wire them into the world, and the game must stay stable over a long run.

**L5 — Emergent party split.** With no authored "split" event, a sustained conflict between a wing and the leadership can end in a split, a new party or a leadership coup, purely out of actor motives and history.

**L6 — An unplayed shock.** An external shock (energy price spike, US tariffs) propagates through the economy, the budget, public opinion and the parties, and creates political pressure the player must respond to. Nothing about its effects is hardcoded.

**L7 — The fear scenario.** An AI-controlled authoritarian party in government starts changing the rules (court appointments, public broadcasting, electoral law). The same institutional machinery that lets the player pursue a dream lets others dismantle. Checks and balances hold or fail through their actors.

**L8 — Contested assumptions.** Replaying L1 or L2 under different assumption settings produces different outcomes that can be explained, and the explanation names the assumption that made the difference.

**L9 — Replay.** Reloading a save after L4 and replaying with the same seed reproduces the same outcomes, without asking the AI again for rules or code it already generated.

**L10 — A reform that changes the next majority.** Start with a proposal that lacks a majority. Keep the text, author and concessions fixed. Win an intermediate reform through the ordinary process, let it take effect and try the original proposal again. A change in control, resources, beliefs or dependence alters an actor’s choices and can turn a blocking vote. Show the player the chain, the cost and a possible response. A comparable run without the intermediate reform must help explain the difference. Demonstrate a case where resistance keeps the proposal blocked or reverses the gain. The same rules apply to rival parties and to initiatives begun in opposition. See the [implementation plan](ai_context/roadmap.md#l10-implementation-plan).

### 11.2 Forbidden shortcuts
An implementation that does any of the following does not meet this vision, no matter how many tests pass:

1. Effects as hardcoded deltas on metrics (`approval +5`, `stability −3`) in cards, events, dilemmas, reforms or scenarios.
2. A language model returning metric deltas directly (e.g., `publicApproval: +4`) instead of rules, parameters or actor decisions that the simulation evaluates.
3. Scripted events with fixed effects at fixed dates. Historical facts may seed the starting state or arrive as exogenous shocks, but their consequences must flow through the model.
4. Closed lists for things a player could plausibly want to change: policies, institutions, taxes, actors, parties. Enums are fine for the grammar of the model, not for its vocabulary.
5. "This isn't supported" as an answer to a player's idea. If an idea cannot yet be represented faithfully, the GM represents it approximately, says so, and logs the gap.
6. Outcomes decided by the GM's judgement ("the law passes") instead of by actors and procedures.
7. Mechanics that exist only in the UI, or numbers the player cannot trace back to causes.
8. Rules that the real world treats as political (central bank independence, debt brakes, electoral law) baked into the engine as constants.
9. Any ideological truth — progressive, conservative or otherwise — built into the world model. Contested assumptions are player settings, not defaults hidden in code.
10. Shrinking this document to match the code.
11. Declaring a feature complete from technical correctness, feature count or visual polish alone while its intended players cannot make informed choices, understand feedback or find a reason to engage with it.

### 11.3 Maturity ladder

| Level | Name | What is true at this level |
|---|---|---|
| 0 | Authored deltas | Cards and events apply fixed numbers to metrics. |
| 1 | Causal core | Metrics are derived from world state and actor reactions; no direct deltas remain. |
| 2 | Parametric policy | Players set real instruments (rates, spending, rules); the world model computes the consequences; assumptions are visible and adjustable. |
| 3 | Free-text policy | The GM translates free text into existing mechanics and maps procedures; the political process decides. |
| 4 | Growing world | The GM creates new variables, actors, institutions and sandboxed mechanics that persist and replay deterministically. |
| 5 | Mutable institutions everywhere | Any actor can change any institution through due process; multiplayer and AI parties operate on the same footing; all litmus scenarios pass. |

**Current status:** see [roadmap.md](ai_context/roadmap.md) — the roadmap records which level the code has reached and which gaps remain.

The ladder describes simulation capabilities. Player-experience quality is a requirement at **every level**, with the playable scope and remaining experience gaps stated explicitly; it is not postponed until Level 5.

### 11.4 Definition of done for any new mechanic
A mechanic is done when:

- its effects flow through world state and actors, with none of the shortcuts in 11.2;
- the player can ask "why?" and get a causal trace;
- the procedures and actors that would block or shape it in reality exist in the game;
- its assumptions are named, and contested ones are adjustable;
- it persists, replays deterministically, and is covered by tests, including at least one simulated multi-round run;
- its intended player experience is stated, and the player can discover the choice, understand its stakes and follow its consequences through the relevant interface;
- observed playtests of the affected flow provide evidence of comprehension, agency and engagement for the intended players; missing validation or unresolved friction is recorded as a gap rather than claimed as done;
- it moves at least one litmus scenario closer to passing, and the remaining gap is written down.

### 11.5 Player-experience acceptance scenarios

Use these alongside the simulation litmus scenarios. Observe actual players on the supported scope, including different levels of political and gaming experience, play motivations and accessibility needs. Not every small change requires a new broad study; each milestone needs evidence across its intended player groups, and a materially changed flow needs renewed observation.

1. **First meaningful decision:** a newcomer can start, identify a personal aim and make a deliberate choice using the game's guidance. They can explain the main trade-off without help from a developer.
2. **Consequences and a next move:** after a proposal succeeds or fails, the player can distinguish the political decision from implementation, explain a relevant consequence and identify a feasible response. Uncertainty remains visible where the world is uncertain.
3. **Depth by choice:** a player directing at a high level and an expert inspecting assumptions can both pursue their goals. Deeper inspection is available without becoming compulsory; switching presentation detail preserves the world and its history.
4. **A rewarding stretch of play:** across several rounds, players can identify decisions they cared about, moments of progress, tension or discovery, and reasons to continue or change strategy. Record boredom, overload and frustration as carefully as enthusiasm; winning alone is not evidence of enjoyment.
5. **Return and access:** a returning player — after a break, or after loading a save — can recover their aims, pending commitments and next choices. The critical path remains usable with the supported input and accessibility settings, including keyboard navigation, zoom and reduced motion.
6. **A different majority.** After a defeat, a player can choose between a compromise now and an attempt to change the conditions for a later vote. On retry they can identify who changed position or held firm, how an earlier choice contributed, and what a rival could do next.

7. **A place worth revisiting.** After several rounds, players can find a place they acted on, show a material change or a change in decision rights, identify who gained or lost influence and choose a next move. Ask what surprised them and why they would return. Check on desktop and phone.

Record the build, player context, expectations, unaided actions, points of confusion, assistance and the player's own account of the experience. Capture feedback where it arises: players and observers can write or speak a note inside the game, and the note keeps its moment — the game, the month, the screen and a save point of that state — so that every observation can be reloaded and examined in the world the player saw. Separate observation from interpretation and proposed fixes. Automated tests establish functional behaviour; observed play establishes whether people can understand and enjoy it. Use [testing_strategy.md](ai_context/testing_strategy.md) and the guides in `docs/playtesting/`; track unmet criteria in the gap register.

## 12. Boundaries

- **Not a forecast.** The game models plausible dynamics under explicit assumptions. It does not predict real elections or real policy outcomes, and it says so.
- **Open on goals, honest on facts.** Every political goal is playable. Empirical facts and accounting identities are not negotiable; contested assumptions are.
- **Real parties and institutions** appear as they are at the scenario's start date. Everything they do in the game is fiction and is presented as such.
- **People are fictional** (owner's decision, December 15, 2026). Politicians, journalists and other persons are invented — names, faces, biographies — and act inside real parties, institutions, Land governments and procedures. This frees persons to grow, fail and scheme without putting words in real people's mouths, and matches the concept art. (Until then real politicians appeared as at the start date; the game's cast is being switched, gap register.)
- **Simulation, not instruction.** The game can simulate democratic backsliding, violence or crime as political processes and consequences. It does not produce operational guidance for real-world harm.

## 13. Related documents

This vision supersedes any conflicting statement elsewhere.

- [`concept-art/`](concept-art/README.md) — the target picture of the interface (December 2026), clearly concept.
- [`design_system.md`](ai_context/design_system.md) — tokens and components that implement Section 9.4.
- [`data_model.md`](ai_context/data_model.md) — the meta-model that implements Sections 3–6: the grammar is fixed, the vocabulary is open.
- [`architecture.md`](ai_context/architecture.md) — what runs today (Level 0) and the target layers.
- [`roadmap.md`](ai_context/roadmap.md) — milestones as steps on the maturity ladder.
- [`testing_strategy.md`](ai_context/testing_strategy.md) — how determinism, invariants, long runs and litmus scenarios are tested.
- [`technical_debt.md`](sessions/technical_debt.md) — the gap register.
- [`AGENTS.md`](../AGENTS.md) — working rules for every AI agent in this repository.
