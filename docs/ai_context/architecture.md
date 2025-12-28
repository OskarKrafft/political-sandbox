# Architecture & Tech Stack

**Current State**: v0.3 (Loveable UI Integration) - Phase 2 (Coalition System) In Progress
**Last Updated**: December 28, 2025
**Branch**: `feature/coalition-loveable-port`

## Game Timeline

- **Start**: February 2025 (post-Bundestagswahl, post-Ampel collapse)
- **End**: September 2029 (next Bundestagswahl)
- **Structure**: 55 rounds, 1 month per round
- **Format**: Round-based political strategy game

## Technology Stack

### Core Stack
*   **Framework**: Next.js 16 (App Router) with Turbopack
*   **Language**: TypeScript (strict mode)
*   **React**: 19.2.1 (latest)
*   **State Management**: Zustand 5.0 with localStorage persistence
*   **Database**: localStorage (MVP) → JSON files (Beta) → Supabase (Production)
*   **AI Integration**: OpenAI API (`openai` SDK) - User-provided API keys
    *   **Models**: `gpt-5-nano` (Default), `gpt-5-mini`, `gpt-5`, `gpt-4o`
*   **Visualization**: Recharts 3.6 (charts), Custom SVG (hemicycle parliament diagram)
*   **Styling**: Tailwind CSS v4.1.18 + shadcn/ui components
    *   **Design System**: Premium Loveable UI (German gold accents, party colors)
    *   **Fonts**: Sora (display), DM Sans (body), JetBrains Mono (code)

### Key Architecture Decisions (See `tech_decisions.md`)
- **Single language**: TypeScript for frontend + backend (no Python)
- **Reversible storage**: localStorage → Supabase migration path with zero game logic changes
- **Pluggable AI**: Modules can swap OpenAI for other providers
- **Component-based UI**: Recharts/SVG visualizations are swappable
- **Loveable Integration**: Premium UI system ported from Loveable.ai (Dec 28, 2025)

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

## Current Features & Modules

### Press Release Module (v0.2 - Fully Functional ✅)

**Status**: Backend complete, UI integration pending (will be added as Action Card in Phase 3)

**Components**:
1. **API Endpoint** (`app/api/simulate/route.ts`):
   - Handles OpenAI API calls for media simulation
   - Runs 3 media personas in parallel (BILD, TAZ, FAZ)
   - Runs analyst persona sequentially (aggregates media responses)
   - Returns structured JSON with game state changes

2. **AI Personas** (`lib/personas.ts`):
   - **BILD**: Sensationalist tabloid (emotional, populist, "der kleine Mann")
   - **TAZ**: Left-alternative newspaper (critical, intellectual, social justice)
   - **FAZ**: Conservative-liberal paper (sober, economic analysis, establishment)
   - **Analyst**: Strategic advisor (generates JSON with game state deltas)

3. **Testing** (`lib/personas.test.ts`, `app/api/simulate/route.test.ts`):
   - 98% test coverage
   - Mocked OpenAI integration
   - Tests for all media personas and analyst

**How It Works**:
```
User Input: "Die Bundesregierung plant eine Vermögenssteuer."
    ↓
POST /api/simulate
    ↓
Parallel: BILD, TAZ, FAZ agents (OpenAI GPT-4/5)
    ↓
Sequential: Analyst (aggregates responses, outputs JSON)
    ↓
Response: {
  bild: "STEUER-HAMMER! SPD schröpft Reiche...",
  taz: "Endlich: SPD traut sich...",
  faz: "Umstrittene Vermögenssteuer könnte...",
  analyst: { summary, strengths, weaknesses, recommendation },
  gameState: { publicSentiment: +5, partyCohesion: -3, budgetImpact: +2 }
}
```

**Current Status**: Not visible in UI (will be integrated as Action Card in GameDashboard)

### Coalition Formation Module (v0.3 - Active ✅)

**Status**: Fully functional, integrated into game flow

**Components**:
1. **Coalition UI** (`components/modules/coalition/CoalitionFormationLoveable.tsx`):
   - Election results display with hemicycle visualization
   - Coalition option cards with strength indicators
   - AI-generated negotiation text
   - Ministry distribution agreement

2. **Business Logic** (`lib/game-engine/modules/CoalitionModule.ts`):
   - Generates coalition options based on election results
   - Calculates coalition strength
   - Validates party combinations

3. **AI Integration** (`lib/modules/CoalitionNegotiator.ts`):
   - Calls OpenAI to generate coalition agreement text
   - Creates realistic German political negotiation documents

**How It Works**:
```
Round 1: Coalition Formation
    ↓
Display election results (from GameState.election)
    ↓
Player selects coalition (e.g., SPD + Greens)
    ↓
AI generates negotiation text
    ↓
Player approves agreement
    ↓
GameState.coalition updated
    ↓
Advance to Round 2 (Game Dashboard)
```

### Game Dashboard (v0.3 - Partial ⚠️)

**Status**: UI complete, uses mock data (needs integration with game state)

**Components**:
- Action Deck system (card drawing mechanic)
- Metrics Sidebar (resources, approval, capital)
- Event Feed (game events)
- News Ticker (scrolling headlines)
- Poll Trend Chart (party polling over time)

**Issue**: Currently displays mock data instead of real game state
**Fix Needed**: Connect to `useGameStore` for real-time game state
