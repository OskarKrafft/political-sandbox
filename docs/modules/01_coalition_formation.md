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

## 2. The User Journey (Module Flow)

The module follows a linear process:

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
*   **Agent Analysis**: The Partner Agent (Persona) compares the offer against their `ElectoralManifesto`.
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

## 3. Inputs, Variables, and Outputs

### Inputs
*   **Election Results**: Seat distribution.
*   **Party Manifestos**: Static data defining positions (`Election2025.ts`).
*   **Global State**: Current Government Status, Polls.

### Temporary Variables (Module Scope)
*   **Negotiation Partner**: The selected party.
*   **Relationship Score**: Dynamic 0-100 value tracking trust during talks.
*   **Current Offer**: The state of the deal on the table.

### Outputs
*   **Coalition Contract**: Final Policy Levels + Ministry Distribution.
*   **Action Cards**: New cards added to the player's deck.
*   **Game State Update**: Player moves to "Government" phase.

## 4. Technical Architecture

The module relies on specific data structures and files:

*   **Manifesto Data**: [`lib/game-engine/data/Election2025.ts`](file:///Users/oskarkrafft/Desktop/Projects/political-sandbox/lib/game-engine/data/Election2025.ts)
    *   Contains the static "Truth" for each party's positions.
*   **Party Logic & State**:
    *   *New File needed*: `lib/game-engine/modules/PartyLogic.ts`
    *   **PartyPersona**: Defines the "Personality" (Aggression, Rhetoric) of the partner agent.
    *   **PartyState**: Tracks dynamic values like `RelationshipScore` and `CurrentLeader`.
*   **Coalition Types**: [`lib/game-engine/modules/CoalitionTypes.ts`](file:///Users/oskarkrafft/Desktop/Projects/political-sandbox/lib/game-engine/modules/CoalitionTypes.ts)
    *   Defines shared interfaces like `Ministry`, `PolicyDomain`.
