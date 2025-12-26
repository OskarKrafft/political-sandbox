# Technical Stack Decisions

**Date**: December 26, 2025
**Status**: Approved
**Principle**: All MVP decisions must be reversible and scalable

---

## Core Stack

### Language: TypeScript
**Decision**: Use TypeScript for all code (frontend + backend)

**Rationale**:
- Type safety prevents bugs in complex game state (100+ variables)
- Excellent IDE support (autocomplete, refactoring)
- Already in use (press release module works)
- Single language for full stack (simpler than TypeScript + Python)

**Migration Risk**: None - This is the foundation

---

### Framework: Next.js 16
**Decision**: Use Next.js (React) for UI and API

**Rationale**:
- Already implemented and working
- Built-in API routes (no separate backend needed)
- Industry standard for web apps
- Easy deployment (Vercel)
- File-based routing

**Migration Risk**: None - Core framework

---

### State Management: Zustand
**Decision**: Use Zustand for game state management

**Rationale**:
- Simplest option (10-minute learning curve)
- Perfect TypeScript support
- Built-in persistence middleware
- No provider boilerplate (unlike Redux)

**Migration Risk**: **LOW** - Can swap to Redux later if needed (state structure stays same)

**Reversibility**: ✅ Easy (just change store implementation)

---

## Database Strategy (Phased)

### Phase 1 (MVP): localStorage
**Decision**: Use browser localStorage for save/load

**Rationale**:
- Zero setup
- Works offline
- Free
- Perfect for single-player testing

**Migration Risk**: **NONE** - Easiest to migrate from

**Migration Path**: localStorage → JSON files → Supabase
```typescript
// Phase 1 (MVP)
localStorage.setItem('game', JSON.stringify(state));

// Phase 2 (Beta) - SAME state structure
fs.writeFileSync(`saves/${id}.json`, JSON.stringify(state));

// Phase 3 (Production) - SAME state structure
await supabase.from('games').insert({ state });
```

**Reversibility**: ✅ Perfect - just swapping storage layer

---

### Phase 2 (Beta): JSON Files
**Decision**: Save game states as JSON files on server

**Rationale**:
- Simple (familiar from Python: pickle → JSON)
- Version control friendly (can commit saves for testing)
- Easy debugging (just open the JSON file)
- No database setup

**Migration Risk**: **NONE**

**Reversibility**: ✅ Easy - migrate to database by reading JSON files and inserting

---

### Phase 3 (Production): Supabase
**Decision**: PostgreSQL via Supabase for production

**Rationale**:
- Proper database (SQL queries, indexes)
- Built-in auth (user accounts)
- Real-time subscriptions (for workshop mode)
- Free tier (50k rows)
- Easy Next.js integration

**Migration Risk**: **LOW** - Game state structure unchanged, just store location

**Reversibility**: ⚠️ Moderate - Can export back to JSON, but auth needs rebuilding

---

## Visualization

### D3.js for Custom Visualizations
**Decision**: Use D3.js for parliament diagrams and custom charts

**Rationale**:
- Industry standard (used by legacy game)
- Full control over visualization
- Interactive (hover, click, animations)
- Required for semicircle parliament diagram

**Migration Risk**: **NONE** - Swappable with other viz libraries

**Reversibility**: ✅ Easy - Components are isolated

---

### Recharts for Standard Charts
**Decision**: Use Recharts for line/bar charts

**Rationale**:
- Simpler than D3 for standard charts
- React-native (better integration)
- Good defaults (less code)

**Migration Risk**: **NONE**

**Reversibility**: ✅ Easy - Can swap to Chart.js or D3

---

## AI Integration

### OpenAI API with User-Provided Keys
**Decision**: OpenAI API, users bring their own API keys

**Rationale**:
- Already working (press release module)
- Cost control (user pays for their usage)
- Open-source friendly (no backend API key to secure)
- Supports GPT-4/5 models

**Migration Risk**: **LOW** - Can add other providers (Anthropic, Google) later

**Reversibility**: ✅ Easy - AI modules are pluggable

---

## What We're NOT Using (and Why)

### ❌ Python Backend
**Why Not**: Would require two languages, two deployments, more complexity

**Decision**: TypeScript for everything

**Reversibility**: If needed later, can add Python microservice (e.g., for ML models)

---

### ❌ Game Engine (Unity, Unreal, Godot)
**Why Not**: Those are for 3D graphics/physics. This is a turn-based strategy game with DOM-based UI.

**Decision**: Web technologies (HTML/CSS/React)

**Reversibility**: N/A - Wrong tool for the job

---

### ❌ Redux
**Why Not**: More complex than Zustand, steeper learning curve, more boilerplate

**Decision**: Zustand (can migrate to Redux later if needed)

**Reversibility**: ✅ Easy - state structure is the same

---

### ❌ MongoDB
**Why Not**: Game state is structured (better fit for SQL)

**Decision**: PostgreSQL (via Supabase) in Phase 3

**Reversibility**: ✅ Can migrate to MongoDB if needed (unlikely)

---

## Migration Safety Checklist

**Critical Principle**: All data structures are **storage-agnostic**

✅ **GameState is pure JSON** → Can store anywhere (localStorage, file, DB, cloud)

✅ **Game logic is pure functions** → `(state, action) => newState` works regardless of storage

✅ **UI components are stateless** → Render from GameState, don't know about storage

✅ **AI modules are pluggable** → Can swap OpenAI for Anthropic/Google

✅ **Visualization is component-based** → Can swap D3 for other libraries

**Result**: No technical debt, all decisions reversible

---

## Development Environment

### Required Tools
```bash
npm install zustand          # State management
npm install d3 @types/d3     # Visualizations
npm install recharts         # Charts
npm install openai           # AI SDK (already installed)
```

### Optional (for later)
```bash
npm install @supabase/supabase-js  # Phase 3: Database
npm install vitest                 # Testing
npm install playwright             # E2E testing
```

---

## Summary

| Component | Phase 1 (MVP) | Phase 2 (Beta) | Phase 3 (Prod) | Reversible? |
|-----------|---------------|----------------|----------------|-------------|
| **Language** | TypeScript | TypeScript | TypeScript | N/A (core) |
| **Framework** | Next.js | Next.js | Next.js | N/A (core) |
| **State** | Zustand | Zustand | Zustand | ✅ Yes |
| **Storage** | localStorage | JSON files | Supabase | ✅ Yes |
| **Viz** | D3 + Recharts | D3 + Recharts | D3 + Recharts | ✅ Yes |
| **AI** | OpenAI (user key) | OpenAI | OpenAI | ✅ Yes |

**All components are decoupled and reversible.**

---

## Next Steps

1. ✅ Initialize Zustand store
2. ✅ Create GameState type definition
3. ✅ Implement localStorage persistence middleware
4. ✅ Build basic UI with round display
5. ✅ Test save/load functionality
6. ✅ Add first action card (non-AI)
7. → Iterate
