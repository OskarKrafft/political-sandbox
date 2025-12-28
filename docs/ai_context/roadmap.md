# Roadmap: Vision vs. Reality

**Goal**: A "Digital Decision Room" for political wargaming.
**Current Status**: v0.3 - Core Engine + Coalition UI (Phase 1-2 Partial)
**Last Updated**: December 28, 2025

## Game Scope

**Timeline**: February 2025 → September 2029 (55 rounds)
**Format**: Round-based political strategy game
**Perspective**: Single-player MVP → Workshop mode (multiplayer) later
**Tech Stack**: Next.js 16 + TypeScript + Zustand + Tailwind v4 + shadcn/ui → Supabase

## Feature Matrix

| Feature | Status | Notes |
| :--- | :--- | :--- |
| **Core Game Loop** | 🟡 Partial | Round progression works. Needs action card execution integration. |
| **Coalition System** | 🟡 Partial | Round 1 coalition formation UI complete. GameDashboard not integrated with state. |
| **Press Release Module** | 🟡 Partial | Backend API complete (BILD, TAZ, FAZ, Analyst). No UI integration yet. |
| **Agent-Based Model** | 🟡 Partial | Media agents (3) + Analyst working. Coalition negotiator added. Needs expansion. |
| **Game Dashboard** | 🟡 Partial | UI complete with action deck, metrics, events. Uses mock data (needs state integration). |
| **Policymaker Agents** | 🔴 Planned | For legislative negotiation simulations. |
| **Advocacy/Lobby Agents** | 🔴 Planned | To simulate external pressure groups. |
| **Public Segments** | 🔴 Planned | Voter reaction simulation (Sinus-Milieus). |
| **Design System** | 🟢 Complete | Premium Loveable UI (German gold, party colors, professional typography). |
| **State Management** | 🟢 Complete | Zustand + localStorage persistence working. |
| **Model Selection** | 🟢 Complete | Dynamic switching between GPT-4/5 models in API. |

## Development Phases

### Phase 1: Core Engine (Week 1-2) - **COMPLETED**
**Goal**: Playable game loop with round-based structure

- [x] Create GameState type system (TypeScript)
- [x] Implement GameLoop (round progression logic)
- [x] Build Zustand store with localStorage persistence
- [x] Create basic UI (round display, resource counter)
- [x] Test: Can play 10 rounds with save/load (Debug UI)

**Deliverable**: Minimal playable game engine (UI + Logic + Persistence)

---

### Phase 2: Coalition System (Week 3-4) - **PARTIALLY COMPLETED**
**Goal**: Test coalition mechanics early (user priority)

- [x] Design coalition contract data structure
- [x] Create CoalitionNegotiationModule (AI)
- [x] Build coalition UI (party selection, ministry allocation, hemicycle viz)
- [x] Implement Round 1 coalition formation
- [x] Add coalition negotiator AI persona
- [x] Loveable UI integration (premium design system)
- [ ] **PENDING**: Integrate GameDashboard with real game state (uses mockData currently)
- [ ] Playtest: Full coalition → dashboard → round progression flow

**Deliverable**: AI-driven coalition negotiation working ✅ (UI not fully integrated with game state)

---

### Phase 3: Action Cards (Iterative - Ongoing)
**Goal**: Build out action library one card at a time

**Process**: Design → Implement → UI → AI (if needed) → Playtest → Balance → Next

**Priority Cards**:
1. ✅ Press Release (done)
2. Coalition Negotiation (Phase 2)
3. Media Campaign
4. Policy Proposal
5. Crisis Response
6. Rally / Party Conference
7. Budget Proposal
8. Inter-party Negotiation
9. Public Debate
10. Legislative Initiative
... (expand as needed)

**Deliverable**: 10+ action cards, diverse gameplay

---

### Phase 4: Events & Narrative (Week 6-8)
**Goal**: Add dynamic events and storylines

- [ ] Event system architecture
- [ ] 10 scripted events (timeline-based)
- [ ] 5 triggered events (threshold-based)
- [ ] Event UI with player choices
- [ ] AI-generated event narratives
- [ ] Test event cascades

**Deliverable**: Rich narrative layer, emergent stories

---

### Phase 5: Win Conditions & Polish (Week 9-10)
**Goal**: Complete game experience

- [ ] Achievement system (15-20 achievements)
- [ ] Win/loss condition checking
- [ ] End-game summary screen
- [ ] Tutorial/onboarding
- [ ] Help system (tooltips, glossary)
- [ ] Balance pass (playtest data analysis)

**Deliverable**: Polished v1.0 ready for beta testing

---

### Phase 6: Workshop Mode (Future - Month 3+)
**Goal**: Multiplayer workshop sessions

- [ ] Migrate to Supabase (database)
- [ ] User authentication
- [ ] Multi-party architecture
- [ ] Real-time synchronization
- [ ] Session management UI
- [ ] Facilitator controls

**Deliverable**: Workshop-ready platform

---

## Current Priority: Technical Debt Cleanup

**Branch**: `feature/coalition-loveable-port`
**Status**: Ready for technical debt cleanup before proceeding

### Immediate Next Steps (Assigned to Antigravity)

**Phase 2.5: Technical Debt Cleanup** (1-2 sessions)
1. [ ] **GameDashboard State Integration** (HIGH PRIORITY)
   - Connect GameDashboard to `useGameStore` (remove mockData dependency)
   - Add missing game state fields: mediaAttention, partyUnity, pollHistory, cabinet, activeEvents
   - Verify data flows from coalition formation → dashboard
   - Test full game loop: Landing → Coalition → Dashboard → Round progression

2. [ ] **Component Cleanup** (MEDIUM PRIORITY)
   - Audit which shadcn/ui components are actually used (~8 of 48)
   - Remove unused UI components (~40 files)
   - Delete deprecated Antigravity components (CoalitionScreen.tsx, NegotiationView.tsx)
   - Document remaining components

3. [ ] **Dependency Cleanup** (MEDIUM PRIORITY)
   - Remove unused Radix UI packages (~17 packages)
   - Run `npm prune` to clean node_modules
   - Target: Reduce from 676MB → <300MB

4. [ ] **Testing** (REQUIRED)
   - Add tests for GameDashboard state integration
   - Verify full game flow works end-to-end
   - Maintain 90%+ coverage

**After Cleanup** → Claude Code reviews → Merge to main → Continue Phase 3

### Then: Phase 3 - Action Cards

**Goal**: Integrate press release module as first action card

1. [ ] Create ActionCard base component
2. [ ] Integrate Press Release as first action card in GameDashboard
3. [ ] Wire Press Release API → Game State updates
4. [ ] Add 2-3 more simple action cards
5. [ ] Test action card execution flow

**Deliverable**: Playable game with action cards affecting game state
