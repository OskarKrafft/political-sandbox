# Module 01 — Coalition Formation

**Status:** Playable at Level 0 (quick simulation; interactive negotiation experimental). This spec describes the target behaviour in line with the [product vision](../ai_context/product_vision.md). Where the current code differs, the gap is listed in Section 6.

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
2. **Partner selection:** choose a mathematically viable coalition or opposition.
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

## 5. Code

- UI: `components/modules/coalition/` (preparation, negotiation, cabinet).
- Logic: `lib/game-engine/modules/` (coalition options, party logic, agentic negotiator); `lib/modules/CoalitionNegotiator.ts` (agreement text).
- Types: `lib/types/negotiation.ts`.
- Architecture and contracts: [architecture.md](../ai_context/architecture.md), [data_model.md](../ai_context/data_model.md).

## 6. Gaps to the target

- The model returns `trustChange` and mood numbers that the code applies (forbidden shortcut 2). Trust should be derived.
- Interactive negotiation does not yet use all mandate inputs and counter-offers; it is marked experimental.
- Ministries do not yet grant powers, and commitments are not yet institutions; after formation, the agreement mainly gates reforms.
- The opposition path is not yet playable.
