# Data Model — Political Sandbox

**Status:** Canonical contract for engine, UI, AI and content. Last updated October 10, 2026.
**Governing document:** [product_vision.md](product_vision.md). Where this file and the vision disagree, the vision wins and this file is wrong.

## 0. The rule in one line

**The grammar is fixed; the vocabulary is open.**

The *meta-model* — the kinds of things that exist (variables, actors, institutions, procedures, proposals, mechanics, assumptions) and how each is described — is canonical, versioned and changed only by deliberate decision. The *instances* — which taxes, institutions, parties, actors, markets and mechanics exist in a given world — are open. Authors seed them; the AI Game Master (GM) extends them during play; saves carry them.

Agents must not invent new *kinds* or ad-hoc fields on existing kinds. They are expected to create new *instances* whenever the game needs them.

Sections 1–7 describe the target model. Section 8 describes what the code implements today (Level 1 on the maturity ladder, branch `feature/m1-causal-core`). Section 9 answers the open design questions that used to be TODOs in this file.

---

## 1. The world

A saved game is one `World`:

| Part | Content |
|---|---|
| `meta` | schema version, scenario id, RNG seed and state, current round, player seats (who controls which actor), governing parties, ministries, coalition agreement |
| `issues` | the policy dimensions of the scenario (Section 2.0) |
| `variables` | every quantity in the world (Section 2.1) |
| `actors` | everyone who decides anything (Section 2.2) |
| `institutions` | every rule that politics can change (Section 2.3) |
| `procedures` | how institutions and decisions are made and changed (Section 2.4) |
| `assumptions` | contested relationships with the player's current settings (Section 2.5) |
| `mechanics` | the logic that moves variables each round (Section 2.6) |
| `proposals` | ideas moving through the political process (Section 3) |
| `narratives` | the media and public story space (Section 9.1) |
| `goals` | the player's own vision, as checkable conditions (Section 2.8) |
| `shocks` | exogenous events the world can draw (Section 2.9) |
| `log` | the ordered record of decisions, changes, shocks and generated artefacts that makes replay possible (Section 6) |
| `trace` | the causal record behind every change, used to answer "why?" (Section 2.7) |

Nothing that affects play lives outside the `World`. The UI holds no game rules; the AI holds no hidden state.

## 2. Kinds of things

### 2.0 Issue (policy dimension)
*Added in Milestone 1; confirmed by the owner as a kind of the meta-model (October 10, 2026), together with the shock template (Section 2.9).*

The coordinate system in which actors hold positions and problems accumulate: `id`, `label`, the meaning of the two poles (0 and 1), a problem label, the policy cluster, the ministry most associated with it (for responsibility), and the scenario's problem trend per month. Each issue owns the variables `policy.<issue>` (government course), `problem.<issue>` (pressure) and `salience.<issue>` (public attention). The 2025 scenario has twelve issues; the GM may add more.

### 2.1 Variable
A quantity in the world: GDP, the policy rate, a Bund yield, a household group's disposable income, a faction's satisfaction, a voter segment's trust in a party.

- `id`, `label`, `unit`, `domain` (bounds, type), `scope` (e.g., Germany, EU, sector, household group, actor)
- `value` and `history`
- `derivedBy`: the mechanic(s) that compute it — or `state` if it is a stock that only mechanics and enacted changes move
- `provenance`: `core` | `scenario` | `generated` (with the proposal that created it)

Approval, polls, party cohesion and coalition stability are **derived variables**. Nothing writes to them directly except the mechanics that compute them.

### 2.2 Actor
Anyone who decides: parties, wings and factions, politicians, media outlets, interest groups, firms and wealthy individuals, Länder governments, courts, ministries and their civil service, EU institutions, member states, the ECB, markets, voter segments.

- `id`, `kind`, `displayName`
- `identity`: qualitative profile — core philosophy, motives, beliefs, red lines, rhetoric, strengths and weaknesses (for people)
- `resources`: money, seats, offices, attention, credibility, members — whatever this actor can spend
- `relationships`: to other actors, with memory of concrete interactions (promises, betrayals, concessions)
- `memory`: salient past events and how this actor interpreted them
- `actionSpace`: the actions this actor may take *right now*, derived from the institutions in force (e.g., only the government can introduce a budget bill; only the ECB — or whoever holds the power — can set the policy rate)
- `controller`: a player seat, an AI agent, or a behavioural rule (for mass actors such as markets and voter segments)

Politicians are actors with a few extra fields (roles, career, ambitions, popularity). Teams, cabinets and negotiation delegations are relations between actors and offices, not separate kinds.

### 2.3 Institution
A rule that politics can change: the ECB's mandate and independence, the debt brake, the electoral system, a tax, a social benefit, federal competences, a party's statute, a coalition agreement.

- `id`, `label`, `description`
- `legalLevel`: `party_statute` | `agreement` | `regulation` | `statute` | `constitution` | `eu_secondary_law` | `eu_treaty` | `convention`
- `parameters`: the adjustable numbers and options of the rule (a tax rate, a deficit limit, an exemption threshold)
- `powers`: which actor may do what because of this rule (e.g., `ECB → set_policy_rate`; `Bundesrat → veto(consent_laws)`)
- `amendment`: the procedure needed to change or repeal it
- `mechanics`: mechanics that only run while this institution is in force
- `history`: when and through which proposal it was created, amended or repealed

Abolishing ECB independence means amending institutions (`powers`, `mandate`) through their amendment procedures. From then on, the actor action spaces and mechanics that depend on those institutions behave differently. That is the whole trick: **rule changes are state changes.**

### 2.4 Procedure
How a decision is made: a party conference vote, a coalition committee, cabinet, Bundestag reading, Bundesrat consent, a two-thirds constitutional majority, a Constitutional Court review, Council unanimity, ratification in every member state.

- `steps`: ordered or parallel stages, each with the deciding actors, decision rule (majority, qualified majority, unanimity, consent, judicial review) and typical duration
- `vetoPlayers`, `exitPoints` (where a proposal can die)
- procedures are institutions too, so they can themselves be changed (e.g., abolish the Bundesrat veto, introduce referendums)

### 2.5 Assumption
A contested relationship in the world model.

- `id`, `question` (e.g., "How strongly do inflation expectations react to a loss of central bank credibility?")
- `options`: named schools or estimates, each with parameter values, short rationale and sources
- `default` and `current` setting, plus who changed it and when
- `usedBy`: the mechanics that read it

Players change assumptions in the settings. Every trace entry records which assumptions were used.

### 2.6 Mechanic
Logic that moves the world forward each round: an inflation equation, a tax revenue function, a voter-segment opinion update, a faction's patience, a market's reaction to announcements.

- `id`, `phase` (when in the round it runs), `reads`, `writes`, `assumptions`, `invariants`
- `kind`:
  - `core` — hand-written engine code, reviewed by humans
  - `declarative` — an equation, table or causal graph expressed as data
  - `generated` — code written by the GM, executed in the sandbox (vision Section 6.3); carries `source`, content `hash`, `tests` and validation status
- `gatedBy`: the institutions that must be in force for it to run
- `provenance`: core, scenario, or the proposal and GM rationale that created it

Prefer `declarative` over `generated`. A mechanic that writes outside its declared `writes`, or breaks an invariant, is rejected.

### 2.7 Trace entry
The answer to "why?":

- `round`, `variable`, `before`, `after`
- `cause`: the decision, enacted change, shock or upstream variable change
- `via`: the mechanic that computed it, and the assumptions it used

Trace entries are *records* of what happened. They are the only place where deltas exist, and they are never instructions.

### 2.8 Goal
A player's own aim, translated by the GM into checkable conditions over variables and institutions ("child poverty below 5 % by 2040", "ECB policy rate set by elected governments"). Goals have a deadline or are open-ended, and the game shows progress towards them.

- `text` (the player's words, verbatim), `summary` (how it is measured, in plain language), `conditions` (all must hold), `deadline`, `source` (`model`, `suggestion`, `legacy`), `createdRound`, and `interpretation` (the model's raw answer and model id, reused on replay).
- A condition is `measure op target` with `op` ∈ {`>=`, `<=`}. A measure is a world variable (`poll.SPD`, `problem.housing`, `policy.labour`, `members.SPD`, `coalition.stability`, …), an enacted institution parameter (`minimum_wage.hourlyEur`), or `term_completed` (the government is still in office at the deadline).
- The engine validates every condition against the world (known measure, target within its range). At the deadline the game draws a balance per goal; there is no fixed win condition.

### 2.9 Shock template
*Confirmed by the owner (October 10, 2026).* An exogenous event the world can draw each month with the seeded generator: `id`, `issue`, title, description, relative weight. A shock only raises a problem stock and starts a crisis story; everything else follows from the mechanics.

## 3. Proposals and world changes

A **proposal** is how anything new enters the world:

- `author` (player or AI actor), `rawIntent` (free text, kept verbatim), `interpretation` (GM's structured reading: instruments, targets, parameters, legal level, administrative requirements)
- `procedure` and current `stage`, with the actors' positions at each stage
- `changes`: the `WorldChange`s that apply if and when the proposal is enacted
- `extensions`: new variables, actors, institutions or mechanics the proposal needs, created by the GM's rule smith
- `assumptions` referenced, `costs`, `implementationLag`

A **`WorldChange`** is a structural change, never a metric delta:

| Change | Example |
|---|---|
| `set_parameter` | wealth tax rate to 1 % above €2m |
| `create_institution` / `amend_institution` / `repeal_institution` | create a citizens' chamber; amend the ECB mandate; repeal the debt brake |
| `transfer_power` | policy-rate setting moves from ECB to the Council |
| `create_variable` / `create_actor` | a new tax base; a new sovereign wealth fund as actor |
| `attach_mechanic` / `detach_mechanic` | wire the new tax into revenue and household mechanics |
| `appoint` / `dismiss` | put a politician into an office |
| `allocate` | move budget between line items |

The consequences of a change — revenue, behaviour, polls, cohesion — are computed by mechanics in later phases. A proposal never carries "approval +3".

## 4. Who may change the world

The engine is the only writer. It accepts changes from exactly four sources:

1. **Actor actions**, validated against the actor's current `actionSpace`.
2. **Enacted proposals**, applying their `WorldChange`s after the procedure completes.
3. **Mechanics**, each round, within their declared `writes`.
4. **Shocks**, exogenous events whose consequences then flow through the mechanics.

The UI dispatches actions and renders projections. Language models never write state directly; their output becomes one of the four sources above only after validation.

## 5. AI roles and contracts

| Role | Input | Output (validated against the meta-model) | Never |
|---|---|---|---|
| **GM Interpreter** | free-text intent, world summary | proposal draft: instruments, parameters, legal level, clarifying questions | decide whether it passes |
| **GM Pathfinder** | proposal draft, institutions | procedure mapping, veto players, alternative routes | invent procedures that do not exist in the world |
| **GM Rule smith** | proposal needing new mechanics | new variables, actors, institutions, declarative or generated mechanics, assumptions, tests | write directly to derived variables |
| **Actor agent** | one actor's identity, memory, state and action space | a choice from the action space plus its reasoning | act outside its action space; set any metric |
| **Voice** | actor state, situation (e.g. a negotiation move with its computed reasons) | text (headlines, speeches, adviser notes, a negotiator's words) | carry numbers that change the state |
| **Explainer** | trace entries | plain-language explanation | speculate beyond the trace |
| **Goal translator** (part of the GM, live) | the player's goal in free text, the world's measures with unit, range and current value | conditions over those measures plus a one-line summary, or "not measurable" with a reason and a measurable alternative | invent measures; judge the goal politically |

Numbers in model output are allowed only as **parameters of rules** (a tax rate the player asked for, an estimate inside an assumption with a source) or as **actor choices** (a negotiator's counter-offer). A number that says how much a metric moves is a contract violation.

Every model call is logged with its input hash and output. On replay the logged output is reused.

## 6. Determinism, persistence and versioning

- A save is an initial world state plus an ordered log (decisions, enacted changes, shocks, generated artefacts), optionally with periodic snapshots. Today the save holds the current world together with `meta.start` and a log whose inputs (acts, assumption changes) rebuild it exactly; shocks and actor decisions in the log are outputs that a replay regenerates.
- All randomness comes from the seeded game RNG. Mechanics have no clock, network or file access.
- Replaying a log with the same seed reproduces the world exactly, without calling a model for anything already generated.
- The meta-model carries a schema version. Every change to it needs a migration and a test with an old save.

## 7. The starting library

Authored content is the *starting vocabulary* of a scenario, not a closed list:

- **Parties:** SPD, CDU/CSU, Grüne, FDP, Linke, AfD, BSW, SSW — new parties can be founded during play.
- **Ministries:** the 17 federal ministries of 2025 — ministries can be merged, split or created.
- **Policy clusters (5) and fields (16):** a navigation and prompting aid for the UI and the GM, not a boundary on what policies can exist.
- **Factions:** SPD (Jusos, Seeheimer Kreis, Parlamentarische Linke), Grüne (Grüne Jugend, Realos, Linker Flügel), CDU/CSU (Junge Union, MIT, CDA), AfD (Junge Alternative, Flügel network, Alternative Mitte), Linke (Linksjugend, fds, AKL, Bewegungslinke). Wings can emerge, merge or split.
- **Household groups:** low / middle / high income, pensioners, youth, families, rural, urban — refined as the distribution model grows.
- **Starting data:** the 2025 Bundestag result, the 2025 manifestos (`docs/assets/01_coalition_formation/`), qualitative party and politician profiles.

In code, these become registered instances with string ids. TypeScript unions over them (e.g., `type Party = 'SPD' | …`) are a Level 0 convenience that blocks vision scenario L5 and must give way to registries.

---

## 8. Current implementation (Level 1)

What the code contains on `feature/m1-causal-core`. "Implemented" means used by the running game; the rest of Sections 1–7 is target.

| Kind / part | Where | Status |
|---|---|---|
| World, issues, variables (families), actors, institutions, assumptions, narratives, shocks, log, trace, history | `lib/types/world/` | Implemented |
| Procedures, proposals as staged objects, generated mechanics | — | Not yet (M2–M5) |
| Goals: conditions over variables, institution parameters and `term_completed`; deadline is the end of the term | `lib/types/world/goals.ts`, `lib/game-engine/goals.ts` | Implemented; `World.goals` (schema 5). Old saves get the former win condition as a `legacy` goal |
| Goal translation contract | `lib/modules/goal-interpretation.ts`, `app/api/goals/route.ts` | The model returns `{understood, summary, conditions[{ref, op, target}], note}`; validated against the measures the client sent, then again by the engine; raw answer stored with the goal. Without a model: suggestions |
| Campaign result | `lib/types/campaign.ts` | `reason`, `voteShares` and `goals` (an evaluation per goal). The former `won` flag is gone |
| Engine: creation and calibration, acts, monthly step, invariants, replay | `lib/game-engine/world/engine.ts` | Implemented |
| Mechanic runtime with enforced reads, writes, assumptions, randomness and capabilities | `lib/game-engine/world/context.ts` | Implemented |
| Core mechanics: clock, implementation lag, shocks, problems, policy, media cycle, message decay, perceived stances, competence, opinion, party wings, coalition | `lib/game-engine/world/mechanics.ts` | Implemented |
| Forecasts and explanations | `forecast.ts`, `explain.ts` | Implemented; each driver names the contested assumptions it rests on |
| Starting library of the 2025 scenario | `lib/game-data/scenario-2025/` | Implemented (authored estimates) |
| `GameState.world` | `lib/types/game-state.ts` | The world is part of the save |
| Metrics in `GameState` (`publicApproval`, `polls`, `memberApproval`, `factionApproval`, `coalition.stability`, `partyRelationships`) | `GameLoop.syncProjections` | **Projections** of world variables, written only there |
| `GameEffect` (metric deltas) | — | **Removed** |
| Cards, reforms | `lib/game-data/action-cards.ts`, `reforms.ts` | Acts (`ActorAct[]`); `preview` lists facts, the dashboard shows a computed forecast |
| Situations (dilemmas) | `lib/game-data/campaign-events.ts`, `lib/types/campaign.ts` | Choices are acts; triggers are calendar, issue pressure, crisis metrics or the partner's agenda |
| Media simulation contract | `lib/types/ai-contracts.ts` | Returns an `interpretation` (issue, stance, frame); no metric deltas |
| Negotiation contracts | `lib/types/negotiation.ts` | `CoalitionPackage`, `NegotiationTurn` (move, package, computed reasons, vote), `NegotiationSession`, `MemberVote`, `AgreementAssessment`; the mandate (`NegotiationPrepData`) carries the negotiating line `stance` (0, 50, 100). No mood, trust or aggression numbers |
| Negotiation voice contract | `lib/types/ai-contracts.ts` | `NegotiationVoiceInput/Output`: a model may word a move the engine decided; returns text only. Not wired yet |
| Coalition negotiation logic | `lib/game-engine/negotiation/` | Bargaining on the scenario's actors: expected course, utilities, Nash reference, partner and delegation agents, member vote (module spec 01, Section 5) |
| `CoalitionAgreement` | `lib/types/game-state.ts` | Package plus `protocol`, `memberVote` and `assessment`; the store recomputes the assessment (`lib/game-engine/government.ts`) and the world starts from it |
| `GameState.partyStates`, `GameState.negotiation` | — | **Removed** (schema 4 migration drops them) |
| `enums.ts` | `lib/types/enums.ts` | Open vocabulary: `Party`, `Ministry`, `PolicyCluster`, `PolicyField`, `SPDFaction` are `Known… \| string`; the scenario's maps are checked with `satisfies`; polls, vote shares and wing moods follow the world's actors |
| Replay from the log | `lib/game-engine/world/counterfactual.ts` | `World.meta.start` plus logged inputs (acts, assumption changes) rebuild the exact world; the same replay with one assumption held at another option answers "which assumption made the difference?" |

### Acts (data model, Section 4, source 1)
`ActorAct` = `propose` (world changes: `set_parameter`, `adjust_parameter`), `communicate` (issues, stance, frame, intensity, channel, subject), `interact` (target actor or the party's wings, interaction kind, size) or `mobilise`. Sizes and intensities are words or small integers; the receiving actor's traits decide what they mean.

### Variable families
Definitions are stored per family (`poll.*`, `competence.*`, `reference.*`, …) to keep saves small; the longest matching family wins. Calibration constants (`calibration.*`) and starting references (`reference.*`) are variables of kind `calibration`.

## 9. Design questions resolved

These were open TODOs in the previous version of this file.

### 9.1 Media: ongoing coverage vs. reactions to explicit actions
Both are behaviour of media actors, writing into one narrative space:

- **Ongoing coverage** runs every round: each outlet picks stories from salient events according to its editorial line and its engagement incentive; social media dynamics amplify or dampen them.
- **Reactive coverage** responds to explicit communication actions (a press release, a speech, a leak).
- Both produce or update `Narrative`s: topic, frame, involved actors, salience, sentiment by outlet, lifecycle (emerging, dominant, fading). Opinion mechanics read narratives; they never read a model-generated "impact" number.

### 9.2 `aggressionModifier` and `patience`
Remove them. (Done, including the coalition negotiation: the partner's behaviour follows from its preferences, red lines, seat share and a concession curve, see module spec 01.) An actor's behaviour follows from its identity, relationships, memory of concrete interactions and current state. If an actor needs a disposition, it is part of its qualitative identity or a derived variable with a documented mechanic, never a free-floating modifier.

### 9.3 Government vs. opposition
One model for both. Roles derive from institutions and offices: whoever holds the chancellery, ministries and a parliamentary majority has the powers to initiate bills, draft the budget and run ministries. The opposition has other powers: votes, Bundesrat majorities via Länder governments, court challenges, inquiries, agenda setting. Information visibility is per player seat: nobody sees another side's internal deliberations unless leaked or reported.

### 9.4 What UI view models are
Read-only projections of the world for a specific screen (e.g., "latest polls with change since last round"). They are derived on demand, never persisted, never written back. They keep components simple and stop UI code from computing game logic.

### 9.5 How the file structure scales
- `lib/types/world/` — the meta-model kinds (Sections 1–6), one file per kind.
- Module-specific state disappears over time: coalition formation becomes procedures, proposals and actor behaviour, not a separate state tree.
- `lib/game-data/` (or `data/`) — the starting library per scenario, as data.
- Generated variables, institutions and mechanics live in saves, not in the repository, unless a human promotes them into the core.
