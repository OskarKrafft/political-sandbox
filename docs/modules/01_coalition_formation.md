# Module 01 — Coalition Formation

**Status:** Level 1. Both modes (quick delegation and negotiating in person) run on a bargaining model built on the world's actors (Section 5). This spec describes the target behaviour in line with the [product vision](../ai_context/product_vision.md). Where the current code differs, the gap is listed in Section 6.

## 1. Vision and design principles

### "AI-powered negotiation with consequences"
The player reviews the election result and decides whether to enter coalition talks or go into opposition. In talks, the player sets a mandate and negotiates with a partner (e.g., CDU/CSU, Greens, FDP) that has its own demands, rhetoric, red lines and voters to satisfy.

The result is a **coalition agreement** that sets the government's agenda and the distribution of ministries. It decides whether the player governs or opposes and shapes the relationship with the partner for the rest of the legislative period.

### Design principles
- **Negotiation, not optimisation:** it plays like a conversation, not a maths puzzle. Players must make painful trade-offs.
- **Hard but fair:** even partial wins feel rewarding.
- **The deal shapes the game:**
  - *Offices grant powers.* Ministries are offices with powers. Whoever holds the Finance Ministry drafts the budget; without it, the player's fiscal ideas must go through the partner or the coalition committee.
  - *Commitments are institutions.* Clauses such as "no new debt" become institutions of the coalition (legal level `agreement`, see [data_model.md](../ai_context/data_model.md)). They can be broken, but breaking them costs trust and can end the coalition.
- **Opposition is a full option**, not a failure state (vision Section 4.2).

## 2. Actors: text-first identities

Partner behaviour comes from **qualitative identities**, not numeric stats. The negotiator reads these and decides.

### Party identity (`lib/game-data/parties.ts`)

| Field | Purpose | Example |
|---|---|---|
| `corePhilosophy` | Fundamental worldview | "Fiscal responsibility above all. The Swabian housewife is our model." |
| `rhetoricGuidelines` | How they speak | "Academic language, cite economists, avoid populism" |
| `redLines[]` | Constraints they will not cross | ["No tax increases", "Strict debt brake adherence"] |
| `preferredMinistries` | Wishlist | [Finance, Economy] |

### Politician profiles

| Field | Purpose | Example |
|---|---|---|
| `bio` | Character | "A veteran dealmaker who prefers backroom talks to speeches." |
| `strengths[]` | What they excel at | ["Detail-oriented", "Trusted by unions"] |
| `weaknesses[]` | Vulnerabilities | ["Uncharismatic", "Scandal-prone"] |

### How decisions turn into game state
1. **Input:** the partner's identity, its memory of past interactions, the election result, its manifesto, the current offer.
2. **Decision:** the partner's negotiator is an **actor agent** (data model, Section 5). It chooses from its action space — accept, counter with a concrete offer, or walk away — and states its reasons.
3. **State:** the engine records the decision. Trust is not set by the model: it is **derived** from the history of offers measured against the partner's priorities and red lines, and from the partner's memory of how the player behaved.

> Behaviour emerges from identity and memory. Numbers are derived by the engine, never chosen by the model.

## 3. Player journey

### Phase 1 — Setup
1. **Election result:** seat distribution (bar chart and hemicycle).
2. **Partner selection:** choose a mathematically viable coalition or opposition. *Today (stepping stone, G12):* the 2025 result has one majority without ruled-out partners, so the phase opens with the Union's invitation; the chamber stays playable and shows which other majorities add up and why they do not count. There is no choice of partner or opposition yet.
3. **Mandate (preparation):**
   - *Context:* current relationship and manifesto summaries.
   - *Personnel:* lead negotiators per policy cluster.
   - *Framing:* free-text description of the general position.
   - *Guidelines:* arguments per policy cluster.
   - *Ministry wishlist:* desired ministries with justification.

### Phase 2 — Negotiation
The player chooses between negotiating personally or delegating.

**A. Player negotiates**
- *Proposal:* submit the offer defined in preparation.
- *Partner decides* as an actor agent:
  - *Accept* if the offer is acceptable given its priorities, red lines and relationship.
  - *Counter-offer* that changes specific terms (e.g., demands Finance) with an explanation.
  - *Walk away* if red lines are crossed or trust collapses.
- *Loop:* the player accepts, counters or walks away.

**B. Delegation**
- The player's own negotiator, also an actor agent, negotiates within the mandate. The same rules apply.

### Phase 3 — Result
1. **Coalition agreement:** policy priorities, commitments and ministry distribution, stored as institutions of the coalition.
2. **Cabinet:** assign politicians to the secured ministries; chemistry and competence matter.
3. **Powers and proposals:**
   - Holding a ministry adds that ministry's actions to the player's action space.
   - Distinctive clauses (e.g., "meat tax to fund education") become proposals that the GM can present as cards.

## 4. Inputs and outputs

**Inputs:** election result, party identities and manifestos (`lib/game-data/election-2025.ts`, PDFs in `docs/assets/01_coalition_formation/`), relationships and actor memory, the state of the world (economy, polls).

**Module state:** negotiation partner, current offer, round, history of offers and decisions.

**Outputs:** coalition agreement (priorities, commitments, ministries), cabinet, the player's role (government or opposition), new powers and proposals, and the partner's memory of the talks.

## 5. Current implementation (Level 1)

The talks run before the world exists, but on **the same actors**: the CDU/CSU and the three SPD wings judge a package with the ideal points, salience and red lines they later govern with (`lib/game-data/scenario-2025/parties.ts`, `society.ts`). Everything is pure and deterministic.

**Package.** Portfolios (16 negotiable ministries; the Chancellery goes to the larger party) and, per policy cluster, the leading party and its strength (high/medium/low).

**Expected course.** A package becomes a course per issue: inherited course + priority shift × (leading party's position − inherited course) + ministerial discretion × (minister's party's position − inherited course). Shifts: high 0.45, medium 0.25, low 0.1; discretion 0.1 (`scenario-2025/negotiation.ts`).

**Utility.** (1 − office seeking) × policy score + office seeking × (office share)^0.5. The policy score is the weighted quadratic loss, normalised between "the counterpart gets everything" (0) and "we get everything" (1). Wings use their party's span so that their judgements share one currency. The concave office term reflects that the first portfolios matter most. Office seeking: SPD 0.5, CDU/CSU 0.4. Office shares weigh each portfolio by its general value and by the party's revealed interest in it (SPD: Finance ×3, Defence ×2; CDU/CSU: Economy, Foreign Office, Interior ×2, Agriculture and Research ×1.5).

**Calibration to 2025.** Office seeking, discretion and portfolio interests were grid-searched so that the talks land near the real outcome: the SPD held 7 of the 16 negotiable portfolios (Finance, Labour, Defence, Environment, Housing, Justice, Development; 44 % of the office value at 37 % of the seats), and 84.6 % of its members approved. The fair package now gives the SPD 7 portfolios worth 44 % of the office value, 5 of them the real ones (Transport and Health instead of Environment and Development); the default quick game ends with 7 SPD portfolios and 83 % approval. Because the scenario is calibrated to this outcome, reproducing it is not evidence for the model.

**Fair reference.** The asymmetric Nash bargaining solution with seat shares as bargaining weights (SPD 120, CDU/CSU 208 → 37 %), found by deterministic local search. Where nothing can be traded it reproduces Gamson's law; where preferences differ the parties trade what matters little to them for what matters a lot.

**Partner agent.** Aspiration starts 0.12 above its fair utility and falls to it by round 5 (Boulware curve, concedes late). It accepts an offer that reaches the aspiration and crosses none of its red lines. Otherwise it counters with the package that gives the SPD the most (by the SPD's public platform) while reaching its aspiration, staying close to the SPD's offer, respecting public red lines, the SPD's declared ministry and the member vote it expects. Its last offer is final.

**Delegation (quick mode).** The same kind of agent, driven by the player's mandate: ministry priorities raise the office value of those ministries (×3 … ×1.4), the first one is declared non-negotiable; cluster ambitions scale the salience of the cluster's issues (70 = neutral). The default mandate holds five of the portfolios the SPD got in 2025, Finance first. Guidelines, strategy and the team are not interpreted yet (Game Master, M3).

**Negotiating line.** The player decides how the delegation weighs the mandate against the members: *Mandat durchsetzen* (stance 0), *Ausgewogen* (50), *Basis mitnehmen* (100). The delegation's utility is (1 − stance) × mandate + stance × the wings' size-weighted utility. Its reference package is the Nash solution between the partner and this utility; the solutions for the pure mandate and the pure members' view seed the search (with portfolio swaps), so that changing the line moves the result along the trade-off rather than between local optima. The line only matters where mandate and wings disagree: with the default mandate all three lines end in the same deal; with an office mandate the wings care little about, *Basis mitnehmen* buys a higher member vote at the cost of the mandate. Three positions instead of a slider, because the discrete package space makes small steps noisy.

**Member vote.** Each wing votes yes with probability sigmoid(logit(0.846) + 6 × (its utility − its utility of the fair package)); 0.846 is the 2025 result. If the deal fails, the partner renegotiates once (best package for itself that passes); if none passes, the talks fail.

**Starting conditions.** Partner satisfaction = sigmoid(logit(0.55) + 6 × (partner utility − fair)); each wing's mood shifts the same way from its pre-talks level; stability follows from both with the coalition mechanic's weights and a fresh-coalition base of 0.55. The store recomputes this from the package (`lib/game-engine/government.ts`), so the UI cannot pass in its own numbers. The world is calibrated to these values.

**Explanations.** Every move carries computed reasons: the changes against the previous package, valued by the mover; red lines touched; the member vote. The protocol is stored with the agreement.

## 6. Code

- UI: `components/modules/coalition/` (one frame from election night to the team: invitation, preparation with the bargaining situation, interactive or delegated negotiation, protocol and vote, agreement, cabinet).
- Engine: `lib/game-engine/negotiation/` (model, protocol and agents, statements); `lib/game-engine/government.ts` (forming the government).
- Scenario: `lib/game-data/scenario-2025/negotiation.ts` (offices, seats, parameters, default mandate).
- Types: `lib/types/negotiation.ts`; the agreement in `lib/types/game-state.ts`.
- Tests: `lib/game-engine/negotiation/negotiation.test.ts`, `components/modules/coalition/*.test.tsx`, a long-run campaign from a negotiated start in `lib/game-engine/world/simulation.test.ts`.

## 7. Gaps to the target

- Ministries do not grant powers, and commitments are not institutions; after formation the agreement shapes the partner's judgement, gates reforms and decides bills in the coalition committee: a bill in a field the agreement gives its author is covered by the contract, a bill in the partner's field weighs heavier (G12; data model, Section 3).
- The partner never walks away and there is no opposition path (G12, G13).
- Guidelines, strategy and the negotiating team have no effect yet; free text needs the Game Master (G11).
- The partner's words are assembled from computed reasons; a model voice (`NegotiationVoiceInput`) is specified but not wired (G16).
- Only CDU/CSU + SPD; parameters are authored estimates (G14).
