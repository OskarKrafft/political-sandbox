# Changelog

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
