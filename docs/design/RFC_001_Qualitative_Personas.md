# RFC 001: Qualitative AI Personas & Game Variables
**Date**: 2026-02-06
**Status**: Proposal

## 1. Context & Vision
Current implementation uses "RPG-style" stats (`Aggression: 80`, `Flexibility: 20`) to drive behavior.
**Challenge**: This feels mechanical and limits the "Clash of Personalities" vision.
**Proposal**: Move to **Qualitative Profiles** (Text/Prompting) as the primary source of truth for the AI Agents.

## 2. The "Text-First" Architecture
Instead of hardcoding behavior in numbers, we hardcode **Identity** in text. The AI Agent reads this identity to determine its behavior dynamically.

### A. Party Persona (Qualitative)
**Old**:
```typescript
{ baseAggression: 80, rhetoricStyle: 'populist' }
```
**New**:
```typescript
interface PartyPersona {
    id: Party;
    name: string;
    // The Soul
    corePhilosophy: string; // e.g. "Fiscal Responsibility above all."
    currentNarrative: string; // e.g. "We are fighting for our survival in the polls."
    // The Red Lines (Text)
    redLines: string[]; // e.g. ["No tax increases", "Adherence to Debt Brake"]
    // The Voice
    rhetoricGuidelines: string; // e.g. "Use academic language, cite economists."
}
```

### B. Politicians (Qualitative)
**Old**:
```typescript
{ stats: { orator: 80, technocrat: 40 } }
```
**New**:
```typescript
interface Politician {
    id: string;
    bio: string; // e.g. "A veteran dealmaker who prefers backroom talks to speeches."
    strengths: string[]; // e.g. ["Detail-Oriented", "Trusted by Unions"]
    weaknesses: string[]; // e.g. ["Uncharismatic", "Scandal-prone"]
}
```

### C. The Bridge (How Game Logic works)
Since the Game Engine (`GameState.ts`) still needs to know "Did the negotiation succeed?", the **AI Agent** acts as the bridge.
1.  **Input**: Game State + Qualitative Persona.
2.  **Processing**: AI evaluates the offer based on its Persona.
3.  **Output**: AI generates the Response Text *AND* determines the numeric outcome (e.g. "I am angry, so Trust decreases by 10").

**Benefit**: The stats emerge *from* the personality, rather than constraining it.

## 3. Game Variables Implementation
You asked: *"Where do we define the variables of the game?"*

We distinguish between **Static Identity** (Who they are) and **Dynamic State** (What is happening).

### A. Static Identity (The "DNA")
*Location*: `lib/game-engine/data/PartyData.ts` (Refactored)
*   Party Personas (Text)
*   Politician Bios (Text)
*   Manifestos (Text)

### B. Dynamic State (The "Save Game")
*Location*: `lib/game-engine/GameState.ts`
This file tracks the *consequences* of the simulation:
*   `turn`: Current Round.
*   `relationships`: Numeric scores representing the *current* feeling.
*   `government`: Who is in power.
*   `variables`: Global flags (e.g. `budget_crisis: true`, `meat_tax_passed: false`).

## 4. Next Steps
1.  Refactor `CoalitionTypes.ts` to adopt the Qualitative interfaces.
2.  Rewrite `PartyData.ts` with rich text descriptions for SPD, CDU, Greens, FDP.
3.  Update `AgenticNegotiator` to use these text fields (mocking the AI interpretation for now).
