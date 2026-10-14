# Data Model — Political Sandbox

**Status:** Canonical contract for engine, UI, AI and content. Last updated October 13, 2026 (eighth slice of M2: people).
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

The coordinate system in which actors hold positions and problems accumulate: `id`, `label`, the meaning of the two poles (0 and 1), a problem label, the policy cluster, the ministry most associated with it (for responsibility), the scenario's problem trend per month and, optionally, its `level` (`eu`: the course is set by EU-level rules, so a national government cannot move it by itself and the coalition talks leave it out). Each issue owns the variables `policy.<issue>` (government course), `problem.<issue>` (pressure) and `salience.<issue>` (public attention). The 2025 scenario has thirteen issues — the thirteenth, `money` ("Geld & Preise": price stability and an independent central bank vs. growth first and politically steered monetary policy; problem: the cost of living, fed by inflation), is an EU-level issue; the GM may add more.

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

*Implemented:* Länder governments are actors of kind `land_government` with `weight` = their Bundesrat votes and `government` = the parties that form them; a Land votes yes or no only if its coalition agrees and abstains otherwise.

*Implemented (M2, third slice; kinds awaiting the owner's confirmation):*
- Voter segments that are households carry `household { netIncomeEur, exposure }`: their net household income per month and how strongly they are exposed to each distribution channel (2.3), relative to the other segments.
- Interest groups are actors of kind `interest_group` with `weight` (organisational strength), `interests` (how much each distribution channel matters to them, positive or negative) and `affinity` (how close they are to each party). The 2025 scenario has business associations, unions, social welfare associations, tenants' and owners' associations.
- The Federal Constitutional Court is an actor of kind `court` (`bverfg`); it decides the `court` stage of review procedures (2.4).

*Implemented (M2, fourth slice; kinds confirmed by the owner, October 11, 2026):*
- The European Central Bank is an actor of kind `central_bank` (`ecb`). It has no free will in the model yet: its reaction function is the `monetary_policy` mechanic, whose weights come from the `ecb_mandate` institution (independence, weight of growth and employment). It speaks up when a bill threatens its independence.
- The 26 other EU member states are actors of kind `member_state`, with `weight` = population (millions), preferences on EU-level issues (today `money`) and traits `euro` (member of the euro area), `treatyAversion` (the policy gain a treaty change must bring before a government agrees) and `ratificationRisk` (the extra hurdle at home: a parliament or a referendum).

*Implemented (M3, third slice; G15, G17; owner, October 14, 2026: the player decides the SPD's vote on opposition motions — "Sie, als Entscheidung" —, how much parties do follows the situation — "Nach Lage, wie bei Personen"; the kinds below await confirmation):* **parties act on their own.** Every party but the player's that sits in the Bundestag or polls at least `persons.defectMinPoll` (`actingParties` in `lib/game-engine/world/parties.ts`) may each month:
- **table a bill** (`PartyAction { kind: 'bill', institution, parameter, value }`): one rule moved towards its ideal, from every institution whose amendment procedure is open to it (the opposition: federal law, consent law, constitutional amendment; the partner also the government's own regulation), by a quarter or half of the parameter's range or a switch flipped; never the budget cycle's own parameters. Its motive (`partyOptions`): the policy gain (as in the coalition committee) minus `parties.billStake`; for the opposition plus `parties.wedgeWeight` × the gain of the player's most interested wing when the partner would lose (a motion that splits the coalition); for the partner minus 0.3 × the SPD's loss (it wants bills the SPD can carry). Paced by `parties.billCooldown`, `parties.retryCooldown` (no retabling the same rule soon), `parties.initiativeStart` (the partner lets the government settle in first) and rules already pending.
- **campaign** (`{ kind: 'campaign', issue }`): where the government's course is far from the party's ideal on an issue it cares about (salience share × distance × (1 + problem pressure) × (1 + ½ election closeness) above `parties.campaignStake`), a story against the government (the partner: "profiliert sich gegen die SPD") that sharpens the party's profile on the issue as any message does. Paced by `parties.campaignCooldown`.
- **Who chooses:** the Game Master in the persons' monthly call (Section 5; `PartyChoice { party, action | null, reason }`, logged in the `persons` entry as `parties`), or without a logged answer the rules (each party's strongest motive above zero). At most one act per party and month and `partiesLimit` in all: `parties.actsPerMonth` × the coming election × a crisis × `parties.partnerTension` when the partner's satisfaction is below 40 (disposition × situation; shown in "Verhalten nach Lage").
- **Where a bill goes** (`firstStageFor` in `legislation.ts`): the partner's initiative enters the coalition committee and waits for the SPD's answer (a situation: agree, soften to half, block; the answer is a `line` act, Section 4); the opposition's motion goes straight to the Bundestag stage of its procedure ("Antrag der Grünen: …").
- **Votes on motions** (Section 3): the coalition rejects them together; the partner breaks ranks only if its gain × its cooperation with the author exceeds `parties.breakRanks`; the SPD only by the player's decision. Firewalls are actor traits `cooperation_<party>` (0 = never: CDU/CSU towards AfD and Linke, SPD, Grüne, Linke, SSW and FDP towards AfD; the FDP towards the Linke), binding the party's line, free votes, its members' dissent and their public statements.
- **What a vote leaves behind** (`voteConsequences`, called when a stage is decided): a governing party whose initiative was blocked remembers who blocked it; when the SPD votes no on a motion, its wings that wanted it by at least `parties.wingStake` remember; when it votes with the opposition against the partner (a shifting majority) the partner remembers a unilateral act of size 2, a free vote that helped the motion size 1.

The partner's former authored agenda (`PARTNER_AGENDA`) is no longer used (vision 11.2, shortcut 4); it stays in `campaign-events.ts` as legacy until the owner decides to delete it.

Politicians are actors with a few extra fields (roles, career, ambitions, popularity). Teams, cabinets and negotiation delegations are relations between actors and offices, not separate kinds.

*Implemented (M2, eighth slice; a stepping stone awaiting the owner's confirmation):* the player party's politicians live in `World.people` (Section 2.10), not yet among the actors. They do not decide anything on their own today — they carry out the player's assignments, and their effects run through acts, memories and narratives of existing actors. When persons act by themselves (votes against the group, defection, an AI agent with motives, M3), they become actors of kind `politician` and `World.people` keeps only offices and assignments. Gap G29.

### 2.3 Institution
A rule that politics can change: the ECB's mandate and independence, the debt brake, the electoral system, a tax, a social benefit, federal competences, a party's statute, a coalition agreement.

- `id`, `label`, `description`
- `legalLevel`: `party_statute` | `agreement` | `regulation` | `statute` | `constitution` | `eu_secondary_law` | `eu_treaty` | `convention`
- `parameters`: the adjustable numbers and options of the rule (a tax rate, a deficit limit, an exemption threshold)
- `powers`: which actor may do what because of this rule (e.g., `ECB → set_policy_rate`; `Bundesrat → veto(consent_laws)`)
- `costs` and `revenues`: what the rule costs the federal budget and which level of government receives the revenue it raises (Art. 106 GG), as declarative mechanics (2.6). *Implemented.*
- `incidence`: who gains or loses from the rule beyond the federal budget, as € per average household and year per unit of a parameter on a distribution channel (a higher minimum wage raises low wages; rent regulation moves money from owners to tenants). Costs and revenues can name a channel too, so that a VAT increase reaches households through consumption and a wealth tax through wealth. Channels are vocabulary: `consumption`, `top_income`, `wealth`, `business`, `low_wages`, `wages`, `pensions`, `transfers`, `per_capita`, `rent`, `families`, `public_services`. *Implemented.*
- Rules at EU treaty level work like any other: `ecb_mandate` (Art. 127, 130 TFEU; Art. 88 GG) has parameters `independence` (1 = bound by no instructions) and `outputWeight` (0.5 = price stability first, today; 1 = a dual mandate); its amendment procedure is the treaty change (2.4). *Implemented.*
- `review`: the constitutional limits the Federal Constitutional Court has drawn for the rule, as `ReviewRule { id, when (parameter conditions), unless ('recent_crisis'), basis, precedent, voids (parameters reset if the court voids the law), concrete (whether courts can refer it in an individual case) }`. *Implemented.*
- `amendment`: the procedure needed to change or repeal it, and `amendmentBasis`, the legal reason when it differs from the legal level's default (e.g., the wealth tax needs the Bundesrat's consent under Art. 105(3) GG). *Implemented.*
- `mechanics`: mechanics that only run while this institution is in force
- `history`: when and through which proposal it was created, amended or repealed

Abolishing ECB independence means amending institutions (`powers`, `mandate`) through their amendment procedures. From then on, the actor action spaces and mechanics that depend on those institutions behave differently. That is the whole trick: **rule changes are state changes.**

### 2.4 Procedure
How a decision is made: a party conference vote, a coalition committee, cabinet, Bundestag reading, Bundesrat consent, a two-thirds constitutional majority, a Constitutional Court review, Council unanimity, ratification in every member state.

- `steps`: ordered or parallel stages, each with the deciding actors, decision rule (majority, qualified majority, unanimity, consent, judicial review) and typical duration
- `vetoPlayers`, `exitPoints` (where a proposal can die)
- procedures are institutions too, so they can themselves be changed (e.g., abolish the Bundesrat veto, introduce referendums)

*Implemented (M2, first slice):* `Procedure { id, label, legalBasis, stages[] }`, each stage `{ kind, label, rule, months }`. Stage kinds: `coalition` (coalition committee), `cabinet`, `bundestag`, `bundesrat`, `party_conference`. Decision rules: `unanimity`, `formal`, `majority_cast`, `absolute_majority`, `two_thirds_members`, `objection` (the Bundesrat objects with an absolute majority; the Bundestag overrides with an absolute majority of its members), `consent`, `two_thirds_votes`. Veto players follow from the stage kinds; exit points are every stage. The 2025 scenario defines the federal law (objection), the consent law, the constitutional amendment, executive action (regulation or budget execution) and the party statute change (`lib/game-data/scenario-2025/parliament.ts`). Procedures cannot be amended yet.

*Implemented (M2, third slice):* stage kind `court` with decision rule `judicial_review`, and two procedures: abstract review (Art. 93 Abs. 1 Nr. 2 GG, nine months) and concrete review (Art. 100 GG, eighteen months). A case is a proposal whose author is the applicant and whose changes reset the voided parameters to their value before the law; "enacted" means the court voided the law. An enacted rule that meets a review rule's conditions becomes a case when an applicant wants it voided — opposition parties with a quarter of the Bundestag's members (they co-sign only with parties they would cooperate with; nobody co-signs with the AfD), or a Land government without the federal governing parties — or, for rules that affect individuals, when a court refers it. Without either, the law stands. Each law is reviewed once. The court voids the law if it still violates the rule when the case is decided (an emergency credit stands if a crisis occurred in the year before it).

*Implemented (M2, seventh slice):* composed procedures (review R1). A bill whose changes need different procedures needs all their decisions: `procedureFor` drops a procedure another one covers (every stage present there with a rule at least as hard and as long), merges the rest stage by stage (kind and occurrence; the harder rule and the longer duration) and inserts missing stages in the order coalition → cabinet → member states → Bundestag → Bundesrat → party conference → court. The composite's id joins the parts' ids with `+` (`federal_law+party_statute`), its label adds the others' `Procedure.addendum` ("Einspruchsgesetz mit Satzungsänderung auf dem Parteitag"); the engine registers it in `World.procedures` when the bill is introduced so that replay and saves find it. A stage with `months: 0` is decided in the same month as the previous one. The supplementary budget with an emergency resolution (`emergency_budget`) is an expedited procedure: coalition committee 1 month, cabinet 0, Bundestag with the majority of its members 1, Bundesrat 0; emergency credit has no implementation lag. The workshop computes a bill's timing (`billTiming`: decided round, effective round, the year an emergency credit is valid for) and refuses one that would come too late.

*Implemented (M2, fourth slice):* stage kind `member_states` (the other EU member states decide) with the rules `unanimity` (intergovernmental conference) and `ratification` (every member state ratifies at home; the state's `ratificationRisk` adds to its hurdle). The procedure `eu_treaty` (Art. 48 TEU; in Germany Art. 23 Abs. 1 Satz 3 with Art. 79 Abs. 2 GG) runs coalition committee → cabinet → intergovernmental conference (6 months) → Bundestag and Bundesrat with two-thirds majorities → ratification in all member states (12 months); it is the strictest procedure. A member state agrees if its policy gain clears its `treatyAversion` (reasons: "gegen ihre Linie bei …", "keine Vertragsänderung ohne zwingenden Grund", "scheitert im Referendum"). The ordinary legislative procedure, qualified majorities, the Commission, the European Parliament and the Court of Justice are not modelled yet.

### 2.5 Assumption
A contested relationship in the world model.

- `id`, `question` (e.g., "How strongly do inflation expectations react to a loss of central bank credibility?")
- `options`: named schools or estimates, each with parameter values, short rationale and sources
- `default` and `current` setting, plus who changed it and when
- `usedBy`: the mechanics that read it

Players change assumptions in the settings. Every trace entry records which assumptions were used.

*Implemented (M2, seventh slice): model values.* Besides the contested assumptions, every number the model computes with can be inspected and, at the expert level, set by the player (owner, October 2026: "Anzeige und Einstellbarkeit", "jederzeit, protokolliert"). `lib/game-engine/world/settings.ts` lists 284 values as `SettingDefinition { id, kind, group, label, actor?, min, max, step, standard, value, changed }` in 14 groups: actors' dispositions (`kind: 'disposition'`, id `trait.<actor>.<trait>`, stored in the actor's traits), the weights of disposition × situation (`situation`, id `situation.<name>`) and the model's coefficients (`coefficient`, id = path in `MODEL`). Coefficient overrides live in the optional `World.settings: Record<path, number>`; mechanics and helpers read `model(world)` (the scenario's `MODEL` with the overrides) instead of the constant. `setModelValue(world, id, value)` clamps to the range, removes an override equal to the standard and appends a log entry `{ kind: 'setting', setting, value, from }`; replay applies it like an assumption change. The final balance lists the values that differ from the scenario's. Assumptions keep their named options (schools of thought); model values are numbers without a school. Not yet settable: stage durations and the effects declared on institutions. *Eighth slice:* 500 values in 16 groups — the team's coefficients (`people.*`, 27) and seven attributes per person (`person.<id>.<negotiation|media|expertise|organisation|potential|ambition|loyalty>`, kind `disposition`, stored on the person).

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

*Implemented declarative tables:* institutions declare what they mean for the world — `positionEffects`, `problemEffects`, `costs` (€ bn per unit on a budget line, optionally per percent of GDP, optionally on a distribution channel), `revenues` (€ bn per unit for the Bund or the Länder, optionally scaled by an assumption, by `factors` — other parameters of the same rule that widen or narrow the base, such as the wealth tax's allowance, business relief and valuation — and on a channel) and `incidence` (2.3). The `monetary_policy` mechanic is a declarative-in-spirit core mechanic: the rest of the euro area is a second small economy next to Germany; the ECB sets one rate for both by a Taylor rule whose weights the `ecb_mandate` institution sets; credibility and long-term inflation expectations follow independence, doubts about it and the track record (assumption `central_bank_credibility`). The `distribution` mechanic turns them into each household segment's change in net income: a channel's amount per average household is shared among segments by their exposure relative to the population average, so that the shares add up to the total. The federal budget is a table of lines in `World.fiscal.lines` (id, label, spending or revenue, start value, growth rate or "with GDP", whether the debt brake counts it or a special fund carries it, whether a provisional budget may raise it); the `public_finances` mechanic evaluates it. The debt brake's formula is a mechanic gated by the `debt_brake` institution, whose parameters (limit, defence threshold, investment rule, in force) decide what is allowed.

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

### 2.10 People, offices and assignments
*Implemented (M2, eighth slice; owner's direction October 13, 2026: "Football Manager für die Politik", "deine Leute sind dein Budget", real 2025 roster with fictional talents; the kinds await the owner's confirmation).* Vision pillar 5: the party is a squad. Types in `lib/types/world/people.ts`, optional `World.people: PeopleState { persons, offices, assignments, talentPool?, figures?, contest? }`; worlds without it run as before.

- **Person:** `id`, `name`, `party`, `real` (a real politician as of the scenario's start, or a fictional talent), `background` (public record for real people; the game invents no scandals or private matters), `wing?`, `fields` (policy clusters), `startOffice?` (the game office matching what they held at the start), `skills` (`negotiation`, `media`, `expertise`, `organisation`, 1–20, fractional), `initialSkills`, `potential`, `ambition`, `loyalty`, `popularity`/`basePopularity`, `satisfaction`, `monthsInOffice`, `lastCriticism?`, `history[]`. Abilities of real people are game estimates, labelled as such and adjustable (`person.<id>.<attribute>` model values, Section 2.5).
- **Office:** `party_chair` (the party chair; since October 14, owner: the player is the party's manager, not a person in the squad, so the chair is a squad position), `minister:<Ministry>` for every ministry the player's party holds (`WorldMeta.ministries`), `group_leader` (parliamentary group) and `general_secretary` (party headquarters); `holder`, `since`, `appointed?` (filled by a reshuffle, still settling in), `slots` (assignments per month: 2 for the party offices, 1 for ministers). The manager fills the chair at the start (Saskia Esken, co-chair in 2025, by default) and when it falls vacant; a chair in office is elected by the party conference and cannot be dismissed or moved, only challenged.
- **Assignment:** `{ round, person, office, task, outcome, tone, price? }`. Tasks: `talk` (with an actor who decides a stage of the player's pending bill), `appearance` (a TV appearance on an issue: a `communicate` act whose intensity follows the media skill; one per month for the party, `appearancesPerMonth`), `base` (a consultation of a wing, sized by organisation and closeness, or mobilising the members, once a month, `mobilisationsPerMonth`), `ministry` (brings the ramps of enacted rules in the ministry's fields forward by `ministryPush` months). Practice grows the skill used, in proportion to the room up to the potential.
- **Talk and amendment** (on the proposal, Section 3): `Proposal.talks[] { actor, person, round, value }` weighs in that actor's judgement of that bill only; `Proposal.amendments[] { round, actor, person, scale, before }` records a pending bill scaled towards the status quo.
- **Appointments** are the party leadership's own decisions, not proposals: a swap keeps both people in office; a dismissed person loses satisfaction and their wing remembers it (`unilateral`), the appointee's wing remembers a concession; a reshuffled minister's expertise counts × `settlingFactor` for `settlingMonths`.
- **Effects on the world:** the ministers' average expertise (in their fields) scales the government's capacity (Gestaltungskraft factor 1 ± `capacitySpread` × (average − `capacityCenter`) / 8, clamped to 0.8–1.2); everything else runs through acts, actor memory and narratives. No person changes a metric directly.
- **The `personnel` mechanic** (phase 95, capability `people`): office holders grow in the skills their office trains and settle towards contentment; ambitious people without office grow restless (`passedOver` × ambition above 10); a fictional talent comes up each January from the second year (name and abilities from a hash of the seed and round, no draw from the RNG). Popularity drifts back to its base. Public criticism of the leadership is now the person's own choice (below).
- **Log inputs** (replayed by `rebuildWorld`): `assignment { person, office, task }`, `appointment { office, person, from }`, `amendment { proposal, actor, person, scale }`, `backing { person | null }` (the manager backs a side in a pending contest or stays neutral, once; the side not backed loses satisfaction and its wing remembers, the backed side's wing sees a concession).
- **Start:** the scenario lists persons (`ScenarioDefinition.people`) and the talent pool; the player picks the team when forming the government (`WorldStart.team`); offices left open are filled by the suggestion: incumbents keep their start office, every other office goes to the best remaining fit, strongest pairs first.

#### Persons as actors
*Implemented (M3, second slice; G29; owner, October 13, 2026: actions "Alles", persons of "Alle" parties, convictions "Flügel und Schätzung. Game Master entscheidet für Nachwuchs (einstellbar)", decisions "Immer KI"; kinds confirmed October 14 ("so festschreiben"); the same day the owner set the player's role: the party's manager, whom only the members can dismiss, with the chair a squad position and challenges announced a month ahead — `Contest` and the `backing` input follow from that and await confirmation).* Every person acts on their own initiative. Types in `lib/types/world/people.ts`, logic in `lib/game-engine/world/persons.ts`.

- **Who:** the player's party (`PeopleState.persons`) and the other parties' leading figures (`PeopleState.figures`, from `ScenarioDefinition.figures`: 16 people of CDU/CSU, Grüne, Linke, AfD and BSW with their role at the start). Figures hold none of the player's offices.
- **New person fields:** `convictions?` (offsets from the ideal of their wing, or without one their party, per issue on the 0–1 scale; for real people a labelled game estimate from their public profile, for talents set by the Game Master or, with `persons.talentsByGm` at 0 or without a model, by deterministic rules within `persons.talentSpread`), `role?` (a public role outside the player's offices), `leads?` (chairs their party), `seat?` (holds a Bundestag seat), `followers?` (members of parliament who follow them when they break ranks; a game estimate), `left? { round, from }`, `lastAct?`, `lastVoice?`.
- **`PersonAction`:** `statement { proposal, stance }` (speaks for or against a pending bill), `leadership { stance: support | criticise }`, `dissent { proposal }` (breaks ranks at the bill's Bundestag vote due in the step), `resign`, `challenge` (for the chair), `defect { party }`. `PersonChoice { person, action | null, reason }`.
- **Motives (the engine offers, it does not choose):** `personOptions(world, round)` lists, per person, the actions they have a motive for with the rules' estimate of its strength: the bill's gain or loss on their convictions (salience-weighted, as a party's policy gain) and their standing, more where their party decides the bill now; loyalty (a cost to go against the line), office (cabinet and group discipline bind; a budget bill demands three times the discipline), the wing's mood, being passed over, ambition and popularity against the members' approval (challenge), satisfaction and a governing party's drift from the person's convictions (half its ideal, half the government's course) against the closest national party (defection; `persons.defectMinPoll`). Cooldowns pace each person. Nobody speaks up for, or breaks ranks to pass, a motion of a party their own party refuses to work with (firewall, Section 2.2); at most one group per party breaks ranks on a bill.
- **Who chooses (owner: "immer KI"):** at the end of each month the game asks the model which offered action each person takes (Section 5); the answer, validated, is logged as `persons { choices, convictions?, model, hash, raw? }` and applied at the start of the next step (an answer in which nobody acts counts too). Without a logged answer the rules choose: each person's strongest motive above zero. Both are held to the month's limits, which follow the situation (owner, October 14: "vom Kontext und den Entwicklungen in der Welt abhängig"; `personsLimits`, disposition × situation as in Section 3): statements (base `persons.statementsPerMonth` × contested bills on the table, the coming election, a crisis; one voice per party and side on a bill), public criticism (base `persons.criticismsPerMonth` × the members' mood against the start, the party's polls, the election; one per wing or party), dramatic acts (base `persons.dramaticPerMonth` × unrest near the statute's threshold, parties in a poll slump, the election), rounded to whole acts; for a model's answer its order counts.
- **Consequences (the `persons` mechanic, phase 6, before the legislation):** a statement adds a `Voice` to the bill, which weighs `persons.voiceWeight` × standing (×1.5 for a chair) in their party's (or, at a party conference, their wing's) judgement of that bill (`voicePressure`, part of `pressure()`), and makes a story; dissent adds a `Dissent { person, party, seats, vote }`: those seats vote apart from their group at that Bundestag vote; criticism or support makes a story and, in the player's party, the wing remembers it; a resignation leaves the office vacant; a challenge in the player's party targets the chair and is announced: `PeopleState.contest { office, challenger, challengerOffice, holder, announced, decides, backing? }`; in the next step the party conference decides (`decideContest`, also the forecast the player sees): each wing by its mood towards the leadership (the status quo), the wings of both candidates (`persons.challengerWing`), their difference in popularity (`persons.challengerPopularity`) and the manager's backing (`persons.backingWeight`); the winner holds the chair, the loser loses satisfaction; a challenger who has meanwhile received an office withdraws. The campaign goes on either way. In another party the more popular of challenger and chair leads at once; a defection moves the person (to `figures`, or into the player's party) and, with a wing in revolt (`persons.splitMood`), their followers' seats. No person writes a metric.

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

*Implemented (M2, first slice):* `Proposal { id, title, author, changes, procedure, stage, stageStartedRound, status: pending | enacted | failed, createdRound, sourceLogId, agreedBy, record[] }` in `World.proposals`. A `propose` act creates one; the procedure follows from the changed institutions — the strictest of compatible procedures (executive < federal law < consent law < constitutional amendment), composed when the changes need independent decisions such as a party conference and parliament (Section 2.4). The `legislation` mechanic decides a stage once its months have passed and appends a `StageRecord { stage, kind, round, passed, note, votes? }`, where `votes` holds every deciding actor's `{ vote, weight, reason }`, the tally, the votes required and the body's size. How actors decide:

- **Coalition committee:** each governing party that has not yet consented judges the change by its policy gain (salience-weighted distance to its ideal), a red line it would cross (veto), the coalition agreement (a field the agreement gives the author lowers the weight of the loss and binds the partner — but only for bills that move the field's main issue no further than the reforms its priority unlocks: 0.2 at a high, 0.12 at a medium, 0.06 at a low priority; beyond, the bill "geht über den Koalitionsvertrag hinaus"; a field the agreement gives the decider raises it), its satisfaction with the coalition, and its memory of the author (concessions, conflicts). A blocked bill leaves a dispute in the blocker's memory.
- **Fiscal red line:** a party with the trait `taxIncreaseLimitPct` treats a bill whose higher taxes raise more than that share of GDP in a year at all levels (CDU/CSU and AfD 0.2 %, FDP 0.05 %, before the situation) as crossing a red line; revenue from enforcing existing law (`RevenueEffect.enforcement`) does not count.
- **Rule-based red lines:** a `RedLine` names either an issue (`issue`, `direction`, `threshold` on `policy.<issue>`) or a parameter of a rule (`institution`, `parameter`, `direction`, `threshold`), e.g. "Keine Wiedereinführung der Vermögensteuer" (`wealth_tax.ratePct` above 0) for CDU/CSU, FDP and AfD. A bill that moves the value towards and beyond the threshold crosses it (`redLineValue`, `beyondRedLine` in `model.ts`). Red lines are firm, not absolute (owner, October 2026): crossing one costs `redLineCost` (1) × its firmness now (`redLineFirmness`: 1, × 0.6 in a crisis, ÷ (1 + 0.5 × gap in % of GDP) for lines on the budget, up to × 1.5 before the election); the tax limit costs the same × its overshoot (up to 2). A party crosses a line only if what it gains outweighs the cost (`lineCrossings` in `legislation.ts`, used in the coalition committee and the Bundestag); the coalition climate counts once, in the general willingness, not in the firmness. A crossed line keeps lowering the partner's satisfaction by its firmness, halved if the party carried the law itself (`consentedCrossing`).
- **Disposition × situation (M2, sixth slice):** behavioural parameters are not constants. `lib/game-engine/world/situation.ts` scales each disposition by what the world shows and returns `Situational { base, value, factors[{ label, value }] }`, so every factor can be shown:
  - fiscal discipline (`fiscalDisciplineNow`): budget pressure (`problem.budget_taxes` against its start, ×0.5–1.5), holding the finance ministry ×1.2, a recent crisis ×0.6, the coming election down to ×0.7;
  - the tax limit (`taxIncreaseLimitNow`): ×(1 + gap under the debt brake in % of GDP), crisis ×1.5, the coming election down to ×0.5;
  - the agreement's reach (`agreementBandNow`): the coalition climate (goodwill from the partner's satisfaction, remembered concessions; ×0.5–1.5), the coming election down to ×0.6;
  - the firmness of red lines (`redLineFirmness`, above);
  - the pocketbook weight (`pocketbookWeight`): the household budget (√(average income ÷ the segment's income)), losses ×2, the cost of living (`problem.money` against its start, ×0.5–2), the coming election up to ×1.5.

  The election's closeness rises from 0 a year before `WorldMeta.electionRound` (56 in the 2025 scenario) to 1 in its month. Reasons name the factors ("toleriert 11,8 Mrd. € – Lücke unter der Schuldenbremse ×1,33"; "geht über den Koalitionsvertrag hinaus (Spielraum enger: Wahl naht ×0,7)"). The situation report (`lib/game-engine/situation-report.ts`) lists every situational value with its disposition and factors.
- **Cabinet:** formal once the committee has agreed.
- **Bundestag:** seats (`seats.*` variables, the 2025 result); governing parties vote with the coalition, opposition parties by their policy gain with some reluctance to hand the government a success. *Since M3, third slice:* a party votes yes on its own motion ("eigener Antrag"); a firewall (`cooperation_<author>` = 0, `refusesCooperation`) means no; a line the party's leadership set on the bill (`Proposal.lines[party]`: `yes`, `no`, or `free` — a free vote in which each wing's share of the group votes by the bill's gain to it, rows `free:<party>:yes|no`) decides; on an opposition motion the governing parties vote no ("Koalitionsdisziplin"), the partner yes only when it wants the motion more than `parties.breakRanks`, the player's party only by the player's line.
- **Bundesrat:** the Länder governments' votes (69); a Land votes yes or no only if all its governing parties agree, otherwise it abstains.
- **Party conference:** the author party's wings by policy gain and mood.

Only an enacted proposal changes institutions (`applyChange`, recorded in the institution's `history` with the proposal's source). `extensions` (the rule smith) are M4; costs come from the institutions' declared costs and revenues (fiscal core).

*Implemented (M3, first slice):* the player's idea and the GM's judgements on proposals. A `propose` act may carry `intent { id, text }` — the player's words when the GM drafted the bill (the target's `rawIntent`; the GM's structured reading lives in the log entry the id names). `Proposal.judgements[] { actor, line, factor, reason, round, ruleFirmness, model }` holds the GM's judgements of red lines the bill crosses; the latest per actor and line enters every decision on the bill as a factor on the rule-based firmness (`redLineFirmness`, factor "Einschätzung des Game Masters"), held within `gm.minFactor`–`gm.maxFactor` (owner: ×0.25–×2). The judgement on the law that crossed a line also sets how much the crossing rankles with the partner afterwards.

*Implemented (M3, third slice):* `Proposal.lines?: Partial<Record<ActorId, PartyLine>>` with `PartyLine = 'yes' | 'no' | 'free'` — a party leadership's line on a pending bill where it decides next, set by a `line` act (Section 4). In the coalition committee a line decides instead of the party's own judgement ("Entscheidung der Parteiführung: zugestimmt/abgelehnt"); in the Bundestag as above. A party's own bill carries its name in the title ("Initiative der CDU/CSU: …", "Antrag der Linken: …").

*Implemented (M3, second slice; G29):* persons' voices and dissent. `Proposal.voices[] { person, actor, stance, weight, round }` — persons who spoke for or against the bill in public; each weighs in the judgement of their party (or wing) on that bill, named in the reason ("Stimmen aus den eigenen Reihen"). `Proposal.dissent[] { person, party, seats, vote, round }` — members who break ranks at the bill's Bundestag stage; the vote records them as their own row (`dissent:<person>`) and lowers their group's weight.

*Implemented (M2, eighth slice):* talks and amendments. A talk about a pending bill (an assignment, Section 2.10) adds `Talk.value` to that decider's judgement of that bill — `talkWeight` × (`talkFloor` + (1 − `talkFloor`) × negotiation / 20), × `fieldBonus` when the bill is in the negotiator's fields, each further talk with the same decider × `repeatDecay` — together with lobby pressure (`pressure()` in `legislation.ts`) in the coalition committee, the Bundestag and the Bundesrat. The answer comes at once with the decider's price: the largest share of the bill's changes (binary search over `scaleChanges`) at which they would agree. Paying it is an amendment: the pending bill's changes are scaled towards the status quo (switches and years are not scaled), and the next decision judges the amended text. A bill cannot be withdrawn yet, and there are no side payments (G24).

*Implemented (M2, third slice):* `Proposal.campaigns[] { actor, stance: for | against, strength, round }`. An interest group whose stake in a pending bill (the change on each distribution channel, weighted by its `interests`) passes a threshold campaigns once: in public (a story the media frame as conflict or mobilisation) and towards the parties it is close to, whose stance in the coalition committee, the Bundestag and the Bundesrat moves with the campaign's strength and their affinity ("Druck von …", "Rückenwind von …"). Court cases (Section 2.4) are proposals too.

## 4. Who may change the world

The engine is the only writer. It accepts changes from exactly four sources:

1. **Actor actions**, validated against the actor's current `actionSpace`.
2. **Enacted proposals**, applying their `WorldChange`s after the procedure completes.
3. **Mechanics**, each round, within their declared `writes`.
4. **Shocks**, exogenous events whose consequences then flow through the mechanics.

The UI dispatches actions and renders projections. Language models never write state directly; their output becomes one of the four sources above only after validation.

*Implemented (M2, fifth and sixth slice):* the bill workshop lets the player draft a `propose` act directly: any parameter of any institution with an amendment procedure, within its range (`lib/game-engine/bills.ts`); the annual budget law (`budget_law`) is drafted only through the budget situation. A supplementary budget with an emergency (`emergency_borrowing.amountBn`) can be drafted for the current year; the workshop sets `validForYear` itself ("Nachtragshaushalt 2025 mit Notlagenbeschluss"). A draft is clamped, stripped of no-ops, titled after its procedure ("Gesetz zur Änderung …", "Gesetz zur Änderung des Grundgesetzes (…)", "Initiative zur Änderung der EU-Verträge (…)") and accompanied by a `communicate` act announcing the course it would set. A drafted bill does not use the month. It binds part of the government's capacity (Gestaltungskraft, `agendaCapacity` in `situation.ts`) while it is pending: 100 × (0.6 + 0.9 × the player's share of ministries) × (0.6 + 0.4 × stability ÷ 70, bounded 0.4–1.2); each pending bill of the player's party binds its procedure's weight (executive and party statute 15, federal and budget law 25, emergency budget 30, consent law 35, constitutional amendment 50, EU treaty 60) plus 100 × its largest course change (at most 30). A draft that binds more than is free, or that changes a parameter a pending bill already changes, is refused.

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
| **GM Interpreter and Pathfinder** (live since M3, first slice) | the player's intent in free text; a vocabulary of the world: rules in force with unit, range and current value, the action menu with its state, the team with free assignments, offices, the player's pending bills with their deciders, issues, wings; the situation in a few lines | a reading `{ summary, level, anchors, question?, moves[], gaps[], note }`; moves are `bill` (up to three routes of rule changes, optionally marked `approximate`), `card` (with a press text where the card takes one), `assignment` (talk, appearance, base work, ministry work) or `appointment` | decide whether anything passes; invent references; set a number other than a rule's parameter; answer "not supported" (it approximates and names the gap) |
| **GM Judge of red lines** (live since M3, first slice) | a bill's changes, its procedure and stage, the situation, each crossed line with its rule-based firmness and situational factors, the actor's identity, how the actor would vote if the line were soft | a factor per actor and line within the bounds, with a one- or two-sentence reason | decide the vote (the model computes it from the factor and everything else); judge the bill politically |
| **Persons' choices** (an actor agent for persons; live since M3, second slice) | the situation; per person (up to 40, the most motivated first) a profile in words (role, wing and its mood, ambition, loyalty, popularity, satisfaction, where their convictions stand apart, what they did lately) and the actions the engine offers with the rules' estimate; the talents whose convictions are open with their most salient issues and the wing's position; the month's limits | `choices[{ person, ref, reason }]` (at most one offered ref per person; most persons do nothing) and `convictions{ talent: { issue: offset } }` within the spread | choose an action not offered; compute a consequence; write about private matters; present what real people do in the game as fact |
| **Parties' choices** (an actor agent for parties; in the same call as the persons since M3, third slice) | per party other than the player's: name, role (partner or opposition), a profile (self-image, poll, seats, satisfaction, its last acts) and up to five offered acts with the rules' estimate; the month's limit | `parties[{ party, ref, reason }]` (at most one offered ref per party) | choose an act not offered; decide the vote on its bill; set a number other than the offered rule value |

Numbers in model output are allowed only as **parameters of rules** (a tax rate the player asked for, an estimate inside an assumption with a source) or as **actor choices** (a negotiator's counter-offer). A number that says how much a metric moves is a contract violation.

Every model call is logged with its input hash and output. On replay the logged output is reused.

*Implemented (M3, first slice):* `lib/modules/game-master.ts` (schemas, prompts, validation, request hash), `app/api/game-master/route.ts` (`GET` says whether a model is configured — no model call; `POST` with `task: 'interpret' | 'judge'`), `lib/game-engine/game-master.ts` (vocabulary, resolving moves against the live game, keyword search without a model, which judgements are due), `lib/game-master-client.ts` (calls, fallbacks, the judgements before a month ends). Every answer is validated twice: by the route against the vocabulary, by the engine against the game (a move faces the same block reasons as one made by hand). Two log entries record the GM: `intent { text, reading, model, hash, raw? }` for every reading (also the keyword search's, with `model: 'local'`) and `judgement { proposal, judgements[], model, hash, raw? }`. Raw answers are kept up to 6,000 characters. **When a judgement is asked for** (owner: first "wann es Sinn ergibt", then "öfter fragen"): before the month ends for every line crossed at a stage the bill reaches in the coming step (and in the GM's preview on request), with each crossing marked `matters` where the stage's outcome differs between every crossing judged soft and judged firm, or where the partner would carry a crossing in the coalition committee (its firmness then sets the resentment); with the model value `gm.judgeAll` at 0 only those that matter are asked. A judgement is renewed only when the rule-based firmness has moved by more than `gm.rejudgeShift` (25 %) since, or the bill was amended. Without a model nothing is asked and the rule values hold.

*Implemented (M3, second slice):* `POST` with `task: 'persons'` (`gmPersonsRequestSchema`, `parseGmPersons`): the request is built by `personsRequest(world)` in `lib/game-engine/game-master.ts`, sent by `decidePersons` in the client before the month ends (together with the judgements), and recorded as the log entry `persons { choices, convictions?, model, hash, raw? }`; the engine checks every choice once more against the actions it offers when the step begins and against the month's limits (Section 2.10). Without a model the rules choose and the month report says so.

*Implemented (M3, third slice):* the same request carries `parties[]` and `limits.parties`; the answer's `parties[]` is held to the offered refs (one per party), turned back into `PartyChoice`s (`toPartyChoices`) and logged in the `persons` entry as `parties`; the `parties` mechanic checks them again against `partyOptions` and `partiesLimit` when the step begins. A month in which only parties have something to decide is asked too.

*Implemented (October 14; owner: "Yes" to an AI narrator; the full game's months the same day):* `POST` with `task: 'narrate'` (`gmNarrateRequestSchema`, `parseGmNarration`): the facts of a month or of an idea's end as the world computed them, where the SPD stands, the narrator's last lines → `{ aside, headlines[] }`: one or two sentences of the chief of staff ("Ihre Büroleiterin") and at most one headline each from BILD, taz and FAZ. Text only — nothing in the world reads it, so it is not a logged input of the world; the idea mode keeps the answers beside the run (`narrations` by month, `epilogue`, with the model's name), the full game in `narrationStore` (keyed by seed, round and log length, the latest twelve months; facts from the month report, `monthFacts`), and both show them marked as written by the Game Master; election night asks with `occasion: 'election'`. The route drops a line or headline that is too long or uses a number the facts and the standing do not contain (besides 16, 69, 630 and the term's years); without a model, or when the line is dropped, the game's own line stands, and there are no headlines.

## 6. Determinism, persistence and versioning

- A save is an initial world state plus an ordered log (decisions, enacted changes, shocks, generated artefacts), optionally with periodic snapshots. Today the save holds the current world together with `meta.start` and a log whose inputs (acts, assumption changes, model values) rebuild it exactly; shocks, actor decisions and every stage of every proposal are outputs that a replay regenerates. Worlds saved before the legislative process (no `procedures`) keep enacting proposals at once and cannot be replayed under the current rules.
- All randomness comes from the seeded game RNG. Mechanics have no clock, network or file access.
- Replaying a log with the same seed reproduces the world exactly, without calling a model for anything already generated. The Game Master's readings and judgements and the persons' and parties' choices are logged inputs (`intent`, `judgement`, `persons`); a campaign with the GM rebuilds exactly from its log (tests `game-master.test.ts`, `persons.test.ts`, `parties.test.ts`). Forecasts pin the other actors' own initiatives: the baseline's rule choices (persons and parties) are given to every branch as a `persons` entry (model `forecast`), so a card's forecast shows what its acts do, all else equal.
- The meta-model carries a schema version. Every change to it needs a migration and a test with an old save.

## 7. The starting library

Authored content is the *starting vocabulary* of a scenario, not a closed list:

- **Parties:** SPD, CDU/CSU, Grüne, FDP, Linke, AfD, BSW, SSW — new parties can be founded during play.
- **Ministries:** the 17 federal ministries of 2025 — ministries can be merged, split or created.
- **Policy clusters (5) and fields (16):** a navigation and prompting aid for the UI and the GM, not a boundary on what policies can exist.
- **Factions:** SPD (Jusos, Seeheimer Kreis, Parlamentarische Linke), Grüne (Grüne Jugend, Realos, Linker Flügel), CDU/CSU (Junge Union, MIT, CDA), AfD (Junge Alternative, Flügel network, Alternative Mitte), Linke (Linksjugend, fds, AKL, Bewegungslinke). Wings can emerge, merge or split.
- **Europe:** the ECB and the 26 other member states of 2025 (authored positions on monetary policy, treaty aversion, ratification risk; population as weight).
- **Household groups:** low / middle / high income, pensioners, youth, families, rural, urban — refined as the distribution model grows. *The 2025 scenario models its eight voter segments as households (authored net incomes and channel exposures).*
- **Starting data:** the 2025 Bundestag result, the 2025 manifestos (`docs/assets/01_coalition_formation/`), qualitative party and politician profiles.

In code, these become registered instances with string ids. TypeScript unions over them (e.g., `type Party = 'SPD' | …`) are a Level 0 convenience that blocks vision scenario L5 and must give way to registries.

---

## 8. Current implementation (Level 1)

What the code contains on `feature/m1-causal-core`. "Implemented" means used by the running game; the rest of Sections 1–7 is target.

| Kind / part | Where | Status |
|---|---|---|
| World, issues, variables (families), actors, institutions, assumptions, narratives, shocks, log, trace, history | `lib/types/world/` | Implemented |
| Procedures, proposals as staged objects, Bundestag seats, Länder governments | `lib/types/world/procedures.ts`, `lib/game-engine/world/legislation.ts`, `lib/game-data/scenario-2025/parliament.ts` | Implemented (M2, first slice): Sections 2.4 and 3. Optional `World.procedures` and `World.proposals`; no schema bump (older worlds enact at once) |
| Legislation mechanic | `mechanics.ts` (`legislation`, phase 8) | Reads `policy.*`, `seats.*`, `satisfaction.*`, `wing.*`; capabilities `proposals`, `institutions`, `log`, `memory` |
| Procedure previews | `legislation.ts` (`previewActs`, `previewProcedure`) | Every card and choice shows the procedure it starts and how it would fare if every stage were decided today |
| Generated mechanics | — | Not yet (M5) |
| Macroeconomy and federal budget | `lib/types/world/fiscal.ts`, `lib/game-engine/world/fiscal.ts`, `lib/game-data/scenario-2025/finances.ts` | Implemented (M2, second slice): variables `macro.*` (GDP, potential, output gap, growth, inflation, unemployment, bond yield), `line.*` (budget lines), `budget.*` (spending, revenue, balance, borrowing, allowed, gap, room, planned room, provisional), `debtBrake.*` (components), `debt.*` (debt, ratio, average rate); optional `World.fiscal` (calendar year of round 0, budget lines). Older worlds run without it |
| Debt brake, emergency credit, budget law | `scenario-2025/institutions.ts` | Institutions `debt_brake` (constitution), `emergency_borrowing` (Art. 115 Abs. 2 GG, its own procedure), `budget_law` (Art. 110 GG; `enactedForYear`); new taxes `vat`, `solidarity_surcharge` |
| Fiscal judgement of bills | `legislation.ts` (`fiscalJudgement`) | Party traits `fiscalDiscipline` and `taxAversion` weigh what a bill does under the debt brake; Länder governments weigh their revenue |
| Budget situation | `lib/game-data/budget-events.ts`, `Campaign.budgetSituation` | Every summer the finance ministry's holder drafts next year's budget from the world's projection; `PendingDilemma.params` stores the projected amounts so the situation reads the same until it is resolved |
| Bill workshop | `lib/game-engine/bills.ts`, `GameLoop.introduceBill`, `components/game/BillWorkshop.tsx` | Implemented (M2, fifth slice): drafts of any parameter within its range; preview of procedure and verdict, constitutional risk, budget effect, winners and losers, expected campaigns and the adviser forecast — all computed. Since October 14 a draft proposal (`draftProposal`) carries the interest groups' campaigns it will certainly draw, so every preview counts their pressure; `FiscalImpact.borrowing` is the whole change in federal borrowing, including what the debt brake exempts |
| Election night | `lib/game-engine/election.ts` (`allocateSeats`, `majorities`, `compatibleBy`, `electionNight`, `openingNight`, `closingNight`), `lib/game-data/election-2025.ts` (`PREVIOUS_ELECTION_2021`), `components/election/ElectionNight.tsx` | Implemented (October 14): a projection, no state. The opening uses the official 2025 result and seats and the 2021 shares; the end of the term the campaign result's vote shares (the normalised polls), seats by Sainte-Laguë among parties at or above 5 % (the SSW exempt; no basic-mandate clause, no separate CSU list) — it reproduces the 21st Bundestag from the 2025 shares. Majorities of two or three parties leave out combinations in which a party rules out another (`cooperation_<party>` traits) and three-party majorities that do not need their third party |
| Länder map | `lib/game-engine/laender-view.ts` (`landsView`, `bundesratBlocs`, `bundesratPreview`), `lib/game-engine/world/legislation.ts` (`previewEveryStage`), `lib/game-data/geo/laender.ts`, `components/map/GermanyMap.tsx` | Implemented (October 14): a projection of the `land_government` actors and of a Bundesrat stage's record (decided, or today's with every earlier stage taken as passed); no state, no new kinds. The Länder governments are the scenario's of spring 2025 and do not change in the game |
| Idea mode | `lib/game-engine/idea.ts` (`startIdea`, `ideaRoutes`, `ideaStances`, `nextFork`, `choose`, `withWords`, `stepMonth`, `monthFeed`, `debrief`), `lib/game-engine/quick-start.ts`, `lib/store/ideaStore.ts`, `components/idea/` | Implemented (October 14; vision Section 10): `IdeaRun` is a client-side container, not world state and not a new kind: two ordinary `GameState`s (with the idea; without it, stepped in lockstep by the rules), the idea's bill ids, a derived feed, the open fork, the player's decisions and a history of polls, partner satisfaction and stability. The narrator's answers (`monthNarration`, `withNarration`, `narratedFeed`, `debriefNarration`, `epilogueOf`) are an overlay on the feed, kept in the store beside the run. A Bundesrat vote in the feed carries the Länder for the map (`lands`, from `landsView` over the stage's record). Everything that changes the world goes through `GameLoop` as in the full game (introduceBill, assignTask, amendBill, setLine, resolveAction, the Game Master's readings, judgements and persons' choices as logged inputs), so a run's world replays from its log and the full game can take it over (`adoptState`). Persisted under its own key (`mehrheiten-idea-v1`) |
| Grand bargain (Tauschgeschäft) | `lib/game-engine/bargains.ts` (`findBargains`, `bargainCost`, `describeBargain`), `components/game/BargainFinder.tsx` (workshop and the Game Master's bill moves); `legislation.ts` (`coalitionAssessment`, `oppositionAssessment`, `conferenceScore`, `judgeMargin`, `landsInterest`) | Implemented (October 14): a preview, no state and no new kinds. For a draft that fails (or passes only just), a bounded, deterministic search adds prices — rules the blocking deciders want, from their own preferences — at the first failing stage and each later one, judges each package with the full procedure (all stages, each as if the earlier passed), offers only packages with a cushion (model values `bargains.*`: partner 0.1 above a yes, Bundestag 2 % of seats, Bundesrat 3 votes; also the largest share of a range a price may take and how many prices a package has), lowers each price as far as the package holds, and ranks by the cost to the player's party (wings' policy gain against the idea alone, its red lines, its fiscal judgement). A package is adopted as an ordinary draft |
| Model values | `lib/game-engine/world/settings.ts`, `components/game/ModelSettingsPanel.tsx` | Implemented (M2, seventh slice): Section 2.5; optional `World.settings`, log entry `setting` |
| People, offices, assignments | `lib/types/world/people.ts`, `lib/game-engine/world/people-core.ts` (offices, fit, suggestion, capacity factor, talk weight), `people-model.ts` (`personnel` mechanic, phase 95), `people.ts` (assignments, talks and prices, appointments, amendments), `lib/game-data/scenario-2025/people.ts` | Implemented (M2, eighth slice): Section 2.10; optional `World.people`, `Proposal.talks`, `Proposal.amendments`; log entries `assignment`, `appointment`, `amendment`; model values `people.*` and `person.<id>.<attribute>` |
| Persons as actors | `lib/game-engine/world/persons.ts` (`personOptions`, `ruleChoices`, `validChoices`, `persons` mechanic, phase 6), `lib/game-data/scenario-2025/people.ts` (`FIGURES_2025`, convictions and followers) | Implemented (M3, second slice; G29): Section 2.10; `PeopleState.figures`, `Person.convictions` and further fields, `PersonAction`, `Proposal.voices`, `Proposal.dissent`, the `party_chair` office, `PeopleState.contest`; log entries `persons` and `backing`; model values `persons.*` (group "Personen als Akteure"), situational limits in "Verhalten nach Lage" |
| Parties as actors | `lib/types/world/parties.ts`, `lib/game-engine/world/parties.ts` (`partyOptions`, `partiesLimit`, `rulePartyChoices`, `validPartyChoices`, `parties` mechanic, phase 6.5, `voteConsequences`), `lib/game-engine/motions.ts`, `components/game/MotionsCard.tsx`, `lib/game-data/scenario-2025/parties.ts` (`COOPERATION`) | Implemented (M3, third slice; G15, G17): Section 2.2; `PartyAction`, `PartyChoice`, `PartyLine`, the `line` act, `Proposal.lines`, `parties` in the `persons` log entry, traits `cooperation_<party>`; model values `parties.*` (group "Parteien als Akteure"); the partner's initiatives replace `PARTNER_AGENDA` |
| Briefing, month report, recommendations | `lib/game-engine/briefing.ts`, `components/game/MonthBriefing.tsx`, `MonthReportDialog.tsx`, `AdviserPanel.tsx` | Projections of the world for the player (no state of their own): what is on the desk, the goals' state, what a month did (laws, numbers with their largest drivers, events, rules now in force, possible responses to a setback) and up to three suggested moves scored by the player's goals, today's procedures and goal-weighted forecasts |
| Situational behaviour and capacity | `lib/game-engine/world/situation.ts`, `lib/game-engine/situation-report.ts`, `components/game/WorldPanel.tsx` ("Verhalten nach Lage") | Implemented (M2, sixth slice): fiscal discipline, the tax limit, the agreement's reach and the pocketbook weight as disposition × situation; the government's capacity for bills; `WorldMeta.electionRound` (optional; without it the election plays no part) |
| Distribution by household group | `lib/game-engine/world/distribution.ts`, `mechanics.ts` (`distribution`, phase 75), `scenario-2025/society.ts` | Implemented (M2, third slice): variables `income.<segment>` (€ per household and month, from the start) and `incomeShare.<segment>` (% of net income); the opinion mechanic lets a segment judge the government by its income (assumption `pocketbook_voting`); previews on cards, choices and pending bills show the biggest winner and loser |
| Constitutional Court | `legislation.ts` (`newCourtCases`, `reviewApplicant`, `constitutionalRisk`), `scenario-2025/parliament.ts`, `scenario-2025/institutions.ts` | Implemented (M2, third slice): review rules on the wealth tax (equal valuation, 1995), basic income support (subsistence minimum, 2010/2019) and emergency credit (2023); previews warn when a bill is constitutionally vulnerable |
| The ECB and the euro area | `lib/game-engine/world/monetary.ts`, `mechanics.ts` (`monetary_policy`, phase 26), `scenario-2025/europe.ts`, `scenario-2025/finances.ts` (`monetary`) | Implemented (M2, fourth slice): variables `ecb.policyRate`, `ecb.credibility`, `ecb.doubt`, `macro.inflationExpectations`, `euro.inflation`, `euro.outputGap`, `euro.restInflation`, `euro.restOutputGap`; `calibration.neutralRate`, `calibration.germanyShare`. The economy takes the rate (real rate gap on the output gap), expectations (anchor of the Phillips curve) and credibility (inflation risk premium in yields); without them a world keeps the fixed anchor and the former yield formula |
| EU treaty change and member states | `legislation.ts` (`memberStateStance`), `scenario-2025/europe.ts` | Implemented (M2, fourth slice): procedure `eu_treaty`, 26 member states, institution `ecb_mandate`, two cards (dual mandate, curtailing independence) as stepping stones for L1 |
| Interest groups and campaigns | `mechanics.ts` (`lobbying`, phase 7), `legislation.ts` (`lobbyPressure`), `scenario-2025/society.ts` | Implemented (M2, third slice): five groups, rule-based (stake over a threshold) |
| Goals: conditions over variables, institution parameters and `term_completed`; deadline is the end of the term | `lib/types/world/goals.ts`, `lib/game-engine/goals.ts` | Implemented; `World.goals` (schema 5). Old saves get the former win condition as a `legacy` goal |
| Game Master: interpreter, pathfinder, judge of red lines | `lib/types/world/game-master.ts`, `lib/modules/game-master.ts`, `app/api/game-master/route.ts`, `lib/game-engine/game-master.ts`, `lib/game-engine/world/gm-records.ts`, `lib/game-master-client.ts`, `components/game/GameMasterPanel.tsx` | Implemented (M3, first slice): Section 5; log entries `intent` and `judgement`; `Proposal.intent`, `Proposal.judgements`; `propose` act `intent`; model values `gm.minFactor`, `gm.maxFactor`, `gm.rejudgeShift`, `gm.judgeAll`. Second slice: the persons' choices (task `persons`, log entry `persons`) |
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
| Situations (dilemmas) | `lib/game-data/campaign-events.ts`, `lib/types/campaign.ts` | Choices are acts; triggers are calendar, issue pressure, crisis metrics or a partner's initiative waiting in the coalition committee (`awaitingAnswer`; the situation is generated from the bill: agree, soften, block) |
| Media simulation contract | `lib/types/ai-contracts.ts` | Returns an `interpretation` (issue, stance, frame); no metric deltas |
| Negotiation contracts | `lib/types/negotiation.ts` | `CoalitionPackage`, `NegotiationTurn` (move, package, computed reasons, vote), `NegotiationSession`, `MemberVote`, `AgreementAssessment`; the mandate (`NegotiationPrepData`) carries the negotiating line `stance` (0, 50, 100). No mood, trust or aggression numbers |
| Negotiation voice contract | `lib/types/ai-contracts.ts` | `NegotiationVoiceInput/Output`: a model may word a move the engine decided; returns text only. Not wired yet |
| Coalition negotiation logic | `lib/game-engine/negotiation/` | Bargaining on the scenario's actors: expected course, utilities, Nash reference, partner and delegation agents, member vote (module spec 01, Section 5) |
| `CoalitionAgreement` | `lib/types/game-state.ts` | Package plus `protocol`, `memberVote` and `assessment`; the store recomputes the assessment (`lib/game-engine/government.ts`) and the world starts from it |
| `GameState.partyStates`, `GameState.negotiation` | — | **Removed** (schema 4 migration drops them) |
| `enums.ts` | `lib/types/enums.ts` | Open vocabulary: `Party`, `Ministry`, `PolicyCluster`, `PolicyField`, `SPDFaction` are `Known… \| string`; the scenario's maps are checked with `satisfies`; polls, vote shares and wing moods follow the world's actors |
| Replay from the log | `lib/game-engine/world/counterfactual.ts` | `World.meta.start` plus logged inputs (acts, assumption changes, model values, the team's actions, the GM's readings and judgements, the persons' and parties' choices) rebuild the exact world; the same replay with one assumption held at another option answers "which assumption made the difference?" |

### Acts (data model, Section 4, source 1)
`ActorAct` = `propose` (world changes: `set_parameter`, `adjust_parameter`; optional `author` when the player backs another party's initiative, `title`, and `intent` when the GM drafted it; it creates a proposal, see Section 3), `communicate` (issues, stance, frame, intensity, channel, subject), `interact` (target actor or the party's wings, interaction kind, size), `mobilise`, or `line { proposal, vote: yes | no | free, scale? }` (M3, third slice: the acting party's line on a pending bill; `scale` below 1 softens the bill first, "(Kompromiss)"). The player sets the SPD's line on an opposition motion in "Ihr Zug" (`GameLoop.setLine`, blocked by a firewall) and answers a partner's initiative in its situation; the act is logged like any other and does not end the month. Sizes and intensities are words or small integers; the receiving actor's traits decide what they mean.

### Variable families
Definitions are stored per family (`poll.*`, `competence.*`, `reference.*`, …) to keep saves small; the longest matching family wins. Calibration constants (`calibration.*`) and starting references (`reference.*`) are variables of kind `calibration`. The fiscal core defines exact ids with their own labels and units (`macro.gdp`, `line.social`, `budget.gap`, `debt.ratio`, `calibration.debtBrakeOther` — the residual allowance calibrated so that the 2025 budget complies). Distribution defines the families `income.*` (€ per month) and `incomeShare.*` (% of net income). The euro area defines exact ids under `ecb.*`, `euro.*` and `macro.inflationExpectations`; `macro.bondYield`, `ecb.policyRate` and `macro.inflationExpectations` keep a monthly history.

## 9. Design questions resolved

These were open TODOs in the previous version of this file.

### 9.1 Media: ongoing coverage vs. reactions to explicit actions
Both are behaviour of media actors, writing into one narrative space:

- **Ongoing coverage** runs every round: each outlet picks stories from salient events according to its editorial line and its engagement incentive; social media dynamics amplify or dampen them.
- **Reactive coverage** responds to explicit communication actions (a press release, a speech, a leak).
- Both produce or update `Narrative`s: topic, frame, involved actors, salience, sentiment by outlet, lifecycle (emerging, dominant, fading). Opinion mechanics read narratives; they never read a model-generated "impact" number.

### 9.2 `aggressionModifier` and `patience`
Remove them. (Done, including the coalition negotiation: the partner's behaviour follows from its preferences, red lines, seat share and a concession curve, see module spec 01.) An actor's behaviour follows from its identity, relationships, memory of concrete interactions and current state. If an actor needs a disposition, it is part of its qualitative identity or a derived variable with a documented mechanic, never a free-floating modifier. The owner's rule (October 2026): every behavioural parameter is a disposition times the situation, and both the disposition and each situational factor are visible where they shape play (Section 3, `situation.ts`).

### 9.3 Government vs. opposition
One model for both. Roles derive from institutions and offices: whoever holds the chancellery, ministries and a parliamentary majority has the powers to initiate bills, draft the budget and run ministries. The opposition has other powers: votes, Bundesrat majorities via Länder governments, court challenges, inquiries, agenda setting. Information visibility is per player seat: nobody sees another side's internal deliberations unless leaked or reported.

### 9.4 What UI view models are
Read-only projections of the world for a specific screen (e.g., "latest polls with change since last round"). They are derived on demand, never persisted, never written back. They keep components simple and stop UI code from computing game logic.

### 9.5 How the file structure scales
- `lib/types/world/` — the meta-model kinds (Sections 1–6), one file per kind.
- Module-specific state disappears over time: coalition formation becomes procedures, proposals and actor behaviour, not a separate state tree.
- `lib/game-data/` (or `data/`) — the starting library per scenario, as data.
- Generated variables, institutions and mechanics live in saves, not in the repository, unless a human promotes them into the core.
