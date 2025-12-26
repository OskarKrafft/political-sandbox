# Roadmap: Vision vs. Reality

**Goal**: A "Digital Decision Room" for political wargaming.
**Current Status**: Micro Test Module (Proof of Concept).
**Last Updated**: December 26, 2025

## Game Scope

**Timeline**: February 2025 → September 2029 (55 rounds)
**Format**: Round-based political strategy game
**Perspective**: Single-player MVP → Workshop mode (multiplayer) later
**Tech Stack**: Next.js + TypeScript + Zustand + localStorage → Supabase

## Feature Matrix

| Feature | Status | Notes |
| :--- | :--- | :--- |
| **Digital Decision Room** | 🟡 Partial | Basic Web App implemented. Needs multi-user/collaborative features. |
| **Agent-Based Model** | 🟢 Done (Basic) | Media & Analyst agents working. |
| **Policymaker Agents** | 🔴 Planned | To be implemented for legislative negotiation simulations. |
| **Advocacy/Lobby Agents** | 🔴 Planned | To simulate external pressure groups. |
| **Public Segments** | 🔴 Planned | To simulate voter reaction (Sinus-Milieus etc.). |
| **Game Loop** | 🟡 Partial | Single-turn simulation only. No persistence or multi-turn logic yet. |
| **Design System** | 🟢 Done | Full Bundesregierung CI (Colors/Typography) active. |
| **Model Selection** | 🟢 Done | Dynamic switching between GPT-4/5 models. |

## Development Phases

### Phase 1: Core Engine (Week 1-2) - **IN PROGRESS**
**Goal**: Playable game loop with round-based structure

- [ ] Create GameState type system (TypeScript)
- [ ] Implement GameLoop (round progression logic)
- [ ] Build Zustand store with localStorage persistence
- [ ] Create basic UI (round display, resource counter)
- [ ] Implement first non-AI action card (test mechanics)
- [ ] Test: Can play 10 rounds with save/load

**Deliverable**: Minimal playable game without AI

---

### Phase 2: Coalition System (Week 3-4)
**Goal**: Test coalition mechanics early (user priority)

- [ ] Design coalition contract data structure
- [ ] Create CoalitionNegotiationModule (AI)
- [ ] Build coalition UI (party selection, ministry allocation)
- [ ] Implement post-election coalition event
- [ ] Add party negotiator AI personas
- [ ] Playtest: Form a coalition after mock election

**Deliverable**: AI-driven coalition negotiation working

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

## Immediate Next Steps (This Week)

1. ✅ Update documentation (product vision, roadmap, tech stack)
2. [ ] Create `lib/game-engine/GameState.ts` - Full type definitions
3. [ ] Create `lib/game-engine/GameLoop.ts` - Round logic
4. [ ] Create `lib/game-engine/CardRegistry.ts` - Action card system
5. [ ] Create `lib/store/gameStore.ts` - Zustand + localStorage
6. [ ] Create `app/game/page.tsx` - Basic game UI
7. [ ] Implement first simple card (e.g., "Rally" - increases party support)
8. [ ] Test full round loop
