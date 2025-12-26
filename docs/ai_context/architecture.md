# Architecture & Tech Stack

**Current State**: v0.2 (Micro Test Module) → Transitioning to v1.0 (Full Game Engine)
**Last Updated**: December 26, 2025

## Game Timeline

- **Start**: February 2025 (post-Bundestagswahl, post-Ampel collapse)
- **End**: September 2029 (next Bundestagswahl)
- **Structure**: 55 rounds, 1 month per round
- **Format**: Round-based political strategy game

## Technology Stack

### Core Stack
*   **Framework**: Next.js 16 (App Router)
*   **Language**: TypeScript (strict mode)
*   **State Management**: Zustand with localStorage persistence
*   **Database**: localStorage (MVP) → JSON files (Beta) → Supabase (Production)
*   **AI Integration**: OpenAI API (`openai` SDK) - User-provided API keys
    *   **Models**: `gpt-5-nano` (Default), `gpt-5-mini`, `gpt-5`, `gpt-4o`.
*   **Visualization**: D3.js (custom), Recharts (standard charts)
*   **Styling**: CSS Modules with Global CSS Variables.
    *   **Design System**: Bundesregierung Corporate Identity (Blue `#0077B6`, Font `Roboto`).

### Key Architecture Decisions (See `tech_decisions.md`)
- **Single language**: TypeScript for frontend + backend (no Python)
- **Reversible storage**: localStorage → Supabase migration path with zero game logic changes
- **Pluggable AI**: Modules can swap OpenAI for other providers
- **Component-based UI**: D3/Recharts visualizations are swappable

---

## New Architecture: Round-Based Game Engine

### System Layers

```
┌────────────────────────────────────────┐
│        PRESENTATION LAYER               │
│  React Components + D3 Visualizations   │
└────────────────────────────────────────┘
                  ↕
┌────────────────────────────────────────┐
│        GAME ENGINE LAYER                │
│  GameState + GameLoop + CardRegistry   │
│  (Pure TypeScript - No UI coupling)    │
└────────────────────────────────────────┘
                  ↕
┌────────────────────────────────────────┐
│        AI SIMULATION LAYER              │
│  Pluggable Modules (Press Release,     │
│  Coalition, Crisis Response, etc.)     │
└────────────────────────────────────────┘
                  ↕
┌────────────────────────────────────────┐
│        PERSISTENCE LAYER                │
│  Zustand Store + localStorage           │
│  (Migrates to Supabase later)          │
└────────────────────────────────────────┘
```

### Game Loop Structure

**Round Flow**:
1. **ACTION PHASE**: Player selects action card → executes → state updated
2. **EVENT PHASE**: Check triggers → execute events → state updated
3. **RESOLUTION PHASE**: Calculate derived metrics (approval, cohesion, etc.)
4. **END ROUND**: Save state → decrement timers → advance month → reset actions

**Implementation**: `lib/game-engine/GameLoop.ts`

---

## File Structure

```
lib/
├── game-engine/
│   ├── GameState.ts          # Type definitions (100+ variables)
│   ├── GameLoop.ts           # Round progression logic
│   ├── CardRegistry.ts       # Action card management
│   ├── EventRegistry.ts      # Event system
│   └── utils.ts              # Helper functions
│
├── cards/
│   ├── index.ts              # Export all cards
│   ├── pressRelease.ts       # (existing)
│   ├── coalitionNegotiation.ts
│   └── ...                   # One file per card
│
├── modules/
│   ├── AIModule.ts           # Base interface
│   ├── PressReleaseModule.ts # (existing, refactored)
│   ├── CoalitionModule.ts    # Priority for Phase 2
│   └── ...
│
├── personas/
│   ├── media.ts              # Media agents (existing)
│   ├── parties.ts            # Party negotiators
│   └── analysts.ts
│
└── store/
    ├── gameStore.ts          # Zustand game state + actions
    └── settingsStore.ts      # API key, preferences
```

---

## Core Components
### 1. Frontend (`app/page.tsx`)
*   Single-page React application.
*   Manages user input (Press Release) and simulation state.
*   Displays separate "Cards" for each agent response.
*   Renders Markdown content using `react-markdown`.

### 2. Backend API (`app/api/simulate/route.ts`)
*   **Orchestration**: Receives requests and manages parallel calls to OpenAI.
*   **Media Simulation**: Runs 3 parallel agents (Bild, Taz, FAZ) with distinct system prompts.
*   **Analyst Simulation**: Aggregates media responses and generates a structured JSON analysis (Sentiment, Cohesion, Budget).

### 3. Agent Personas (`lib/personas.ts`)
*   **Bild**: Emotional, sensationalist, "little guy" focus.
*   **Taz**: Critical, intellectual, social/ecological focus.
*   **FAZ**: Factual, sober, economic/policy focus.
*   **Analyst**: Strategic, analytical, provides quantitative game state data.
