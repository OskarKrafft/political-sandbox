# Coalition Formation Module - Overview

## 1. Core Vision and Design Principles
### **"AI powered dynamic negotiation with consequences"**

This module simulates the formation of a government as a turn-based negotiation. The player reviews election results, decides to enter or reject coalition negotiations. If the player decides to enter, they define a mandate and wrestle with a coalition partner (e.g., CDU, Greens, FDP) who has their own demands, rhetoric, and voters to satisfy.

The result is a **Coalition Contract** that defines the government's agenda and ministry distribution, directly impacting the player's position (Government vs. Opposition) and relationship with the partner.

### Design Principles & Learning Objectives
*   **Negotiation, not Optimization**: It plays like a conversation, not a math puzzle. Players must make painful trade-offs.
*   **Challenge & Progress**: Hard but fair. Even partial wins feel rewarding.
*   **Consequences**: The deal shapes the entire game.
    *   *Ministry Constraints*: Losing the Finance Ministry disables "Fiscal Expansion" cards later.
    *   *Policy Locks*: Agreeing to "No New Debts" sets a hard cap on the Budget stat.

---

## 2. AI Persona System: "Text-First" Architecture

AI partner behavior is driven by **Qualitative Profiles** (text descriptions) rather than numeric stats. The AI Agent reads this identity to determine behavior dynamically.

### Party Persona
Each party has a qualitative identity defined in `lib/game-data/parties.ts`:

| Field | Purpose | Example |
|-------|---------|---------|
| `corePhilosophy` | The Soul - fundamental worldview | "Fiscal responsibility above all. The Swabian housewife is our model." |
| `rhetoricGuidelines` | The Voice - how they speak | "Academic language, cite economists, avoid populism" |
| `redLines[]` | Hard constraints that cannot be crossed | ["No tax increases", "Strict debt brake adherence"] |
| `preferredMinistries` | Static wishlist | [Finance, Economy] |

### Politician Profiles
Individual negotiators have qualitative traits:

| Field | Purpose | Example |
|-------|---------|---------|
| `bio` | Character description | "A veteran dealmaker who prefers backroom talks to speeches." |
| `strengths[]` | What they excel at | ["Detail-Oriented", "Trusted by Unions"] |
| `weaknesses[]` | Vulnerabilities | ["Uncharismatic", "Scandal-prone"] |

### The Bridge: How Game Logic Works
The **AI Agent** bridges qualitative identity and game mechanics:
1.  **Input**: Game State + Qualitative Persona
2.  **Processing**: AI evaluates offer based on Persona text
3.  **Output**: Response Text *AND* numeric outcome (e.g., "Trust decreases by 10")

> **Key Insight**: Stats *emerge from* personality, rather than constraining it.

---

## 3. The User Journey (Module Flow)

### Phase 1: The Setup
1.  **Election Results**: View final seat distribution (Bar Chart).
2.  **Partner Selection**: Choose a mathematically viable coalition (e.g., "GroKo") or choose Opposition.
3.  **The Mandate (Prep)**: Defines the player's starting position.
    *   **Context**: View current Relationship Score and Manifesto Summaries.
    *   **Personnel**: Select Lead Negotiators (Politicians).
    *   **Framing**: Free-text narrative of the general position.
    *   **Guidelines**: Arguments for each specific policy field.
    *   **Ministry Wishlist**: Desired ministries with free-text justification.

### Phase 2: The Negotiation (The Core Loop)
The player chooses between **Manual Negotiation** or **AI Delegation**.

#### Option A: Player Negotiates (Manuel)
*   **Proposal**: Submit the offer defined in Prep.
*   **Agent Analysis**: The Partner Agent compares offer against their position and information.
*   **Reaction**:
    *   *Accept*: If alignment matches the Relationship Score threshold.
    *   *Counter-Offer**: The Agent modifies specific terms (e.g., demands Finance) and provides a text explanation.
    *   *Walk Away*: If "Red Lines" are crossed or Relationship Score drops too low.
*   **Loop**: Player accepts, counters, or walks away.

#### Option B: AI Negotiates (Delegation)
*   The Player's Agent negotiates automatically based on the Mandate.
*   Follows the same logic, updating the Relationship Score dynamically.

### Phase 3: The Result
4.  **The Coalition Contract**: Signed agreement on policies and ministries.
5.  **Cabinet Selection**: Assign specific politicians to secured ministries.
6.  **Action Card Minting**:
    *   **Static Rewards**: Ministries unlock standard cards (e.g., Labor = `Pension Reform`).
    *   **Dynamic Compromises**: A "Game Master AI" mints special cards based on unique contract clauses (e.g., "Meat Tax for Education").

---

## 4. Inputs, Module specific Variables, and Outputs

### Inputs
*   **Election Results**: Seat distribution.
*   **Party Manifestos**: Static data defining positions (`lib/game-data/election-2025.ts`).
*   **Global State**: Current Government Status, Polls.

### Module specific Variables
*   **Negotiation Partner**: The selected party.
*   **Relationship Score**: Dynamic 0-100 value tracking trust during talks.
*   **Current Offer**: The state of the deal on the table.

### Outputs
*   **Coalition Contract**: Final Policy Levels + Ministry Distribution.
*   **Action Cards**: New cards added to the player's deck.
*   **Game State Update**: Player moves to "Government" phase; coalition agreement and cabinet assignments are persisted in the canonical `GameState`.

---

## 5. Technical Architecture

# COMMENT: yet to be finalized
