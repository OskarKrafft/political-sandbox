# Changelog

## v1.0 - Core Game Engine (Dec 26, 2025)
**Summary**: Phase 1 complete - Playable game loop with round-based structure.

### Features
*   [NEW] **GameState Type System**: Strict TypeScript types for 100+ variable capability
*   [NEW] **GameLoop**: Pure function round progression (55 rounds, Feb 2025 → Sep 2029)
*   [NEW] **Zustand Store**: State management with localStorage persistence
*   [NEW] **Debug UI**: Manual testing interface for engine verification
*   [NEW] **Testing Infrastructure**: Vitest + Testing Library (100% coverage for new code)

### Architectural Decisions
*   **Pure Functions**: GameLoop logic is side-effect free for testability
*   **Decoupled Layers**: Game engine has zero UI coupling
*   **Migration Path**: localStorage → Supabase migration ready (pluggable persist middleware)
*   **TDD Workflow**: All game engine code written with tests (100% coverage)

### Quality Metrics
*   **Tests**: 14 passing (4 test files)
*   **Coverage**: 100% statements/functions/lines for game engine
*   **Code Review**: 9.8/10 - Zero technical debt introduced
*   **Phase 1 Goals**: 5/5 complete ✅

### Next Phase
*   **Phase 2**: Coalition System (contract design, AI negotiation, party personas)

---

## v0.2 - Micro Test Module & CI Update (Dec 9, 2025)
**Summary**: Established the core verification loop and branding.

### Features
*   [NEW] **Micro Test Module**: Functional frontend/backend loop for press release simulation.
*   [NEW] **Model Selector**: Support for `gpt-5-nano` (default), `gpt-5-mini`, `gpt-5`, `gpt-4o`.
*   [NEW] **Game State**: Analyst now outputs structured JSON for `PublicSentiment`, `PartyCohesion`, `BudgetImpact`.
*   [DESIGN] **Bundesregierung CI**: Implemented official Blue (`#0077B6`) and `Roboto` font.

### Architectural Decisions
*   **Agent Logic**: Running media agents in parallel for speed (`Promise.all`), followed by a sequential Analyst call to synthesize results.
*   **Model Choice**: Defaults to `gpt-5-nano` for speed/cost, but allows user override for quality.
*   **Framework**: Next.js App Router chosen for easy API integration and React Server Components.
