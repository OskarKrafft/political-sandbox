# Testing Strategy

**Version**: 1.3
**Date**: October 10, 2026 (Updated)
**Purpose**: Guide for implementing tests across the entire game
**Current Tests**: 54 Vitest tests and 2 Chromium browser tests passing

**Browser coverage**: Playwright tests in `e2e/private-alpha.spec.ts`, separate from Vitest and its coverage calculation. The Chromium suite exercises the real production build in German, including custom ministry priorities, policy budget guards, unique cabinet assignments, card effects, poll history, save reload, module cancellation and reset. It uses fresh browser storage, never seeds or bypasses game state, and blocks API calls in the full-flow test.

---

## Overview

**Philosophy**: Test what matters, don't test implementation details

**Long-term Coverage Targets**:
- Game Engine (core logic): 90%
- API Routes: 80%
- AI Modules: 80%
- UI Components: 70%
- Utilities: 90%

The Private Alpha uses the current global coverage as a regression floor while retaining the stricter targets above as the direction of travel. Core state transitions must remain above 90% line coverage; UI coverage is expanded by critical-path integration and end-to-end tests rather than shallow render tests.

---

## Testing Pyramid

```
         /\
        /  \    E2E Tests (10%)
       /____\   - Critical user flows
      /      \   - Full game sessions
     /        \
    /__________\ Integration Tests (30%)
   /            \ - API routes with mocked AI
  /              \ - Module integration
 /                \
/                  \ Unit Tests (60%)
/____________________\ - Pure functions
                       - State transformations
                       - Game logic
```

---

## Tech Stack

### Testing Tools

**Test Runner**: Vitest
- Fast (uses Vite)
- TypeScript native
- Compatible with Jest API
- Built-in coverage

**React Testing**: Testing Library
- User-centric testing
- No implementation details
- Accessible queries

**API Mocking**: MSW (Mock Service Worker)
- Intercepts network requests
- Works in tests and browser
- Realistic API mocking

**Installation**:
```bash
npm install -D vitest @testing-library/react @testing-library/jest-dom @vitejs/plugin-react msw @vitest/ui
```

---

## Configuration

### 1. Create `vitest.config.ts`

```typescript
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './vitest.setup.ts',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      exclude: [
        'node_modules/',
        '**/*.config.ts',
        '**/*.d.ts',
        '__tests__/',
      ],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
});
```

### 2. Create `vitest.setup.ts`

```typescript
import { expect, afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import * as matchers from '@testing-library/jest-dom/matchers';

expect.extend(matchers);

afterEach(() => {
  cleanup();
});
```

### 3. Update `package.json`

```json
{
  "scripts": {
    "test": "vitest",
    "test:ui": "vitest --ui",
    "test:coverage": "vitest --coverage",
    "test:run": "vitest run"
  }
}
```

---

## Test Organization

### Directory Structure

```
__tests__/
├── unit/
│   ├── game-engine/
│   │   ├── GameState.test.ts
│   │   ├── GameLoop.test.ts
│   │   └── CardRegistry.test.ts
│   ├── lib/
│   │   ├── personas.test.ts
│   │   └── utils.test.ts
│   └── cards/
│       └── pressRelease.test.ts
│
├── integration/
│   ├── api/
│   │   └── simulate.test.ts
│   └── modules/
│       └── PressReleaseModule.test.ts
│
└── e2e/
    └── game-flow.test.ts
```

---

## Testing Patterns

### 1. Unit Tests (Pure Functions)

**What**: Test pure functions in isolation

**Example**: GameLoop.advanceRound()

```typescript
// __tests__/unit/game-engine/GameLoop.test.ts
import { describe, it, expect } from 'vitest';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { createInitialState } from '@/lib/game-engine/GameState';

describe('GameLoop', () => {
  describe('advanceRound', () => {
    it('should increment round number', () => {
      const gameLoop = new GameLoop();
      const state = createInitialState();

      const newState = gameLoop.advanceRound(state);

      expect(newState.round.number).toBe(state.round.number + 1);
    });

    it('should not mutate original state', () => {
      const gameLoop = new GameLoop();
      const state = createInitialState();
      const originalRound = state.round.number;

      gameLoop.advanceRound(state);

      expect(state.round.number).toBe(originalRound);
    });

    it('should transition from December to January', () => {
      const gameLoop = new GameLoop();
      const state = createInitialState();
      state.round.month = 12;
      state.round.year = 2025;

      const newState = gameLoop.advanceRound(state);

      expect(newState.round.month).toBe(1);
      expect(newState.round.year).toBe(2026);
    });

    it('should reset actions to 3 each round', () => {
      const gameLoop = new GameLoop();
      const state = createInitialState();
      state.resources.actions = 0;

      const newState = gameLoop.advanceRound(state);

      expect(newState.resources.actions).toBe(3);
    });

    it('should decrement all timers', () => {
      const gameLoop = new GameLoop();
      const state = createInitialState();
      state.timers = { media: 3, coalition: 5 };

      const newState = gameLoop.advanceRound(state);

      expect(newState.timers.media).toBe(2);
      expect(newState.timers.coalition).toBe(4);
    });

    it('should not decrement timers below 0', () => {
      const gameLoop = new GameLoop();
      const state = createInitialState();
      state.timers = { media: 0 };

      const newState = gameLoop.advanceRound(state);

      expect(newState.timers.media).toBe(0);
    });
  });
});
```

---

### 2. Integration Tests (API Routes)

**What**: Test API endpoints with mocked external services

**Example**: /api/simulate route

```typescript
// __tests__/integration/api/simulate.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from '@/app/api/simulate/route';
import { NextRequest } from 'next/server';

// Mock OpenAI
vi.mock('openai', () => ({
  default: vi.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: vi.fn().mockResolvedValue({
          choices: [{
            message: { content: 'Mock response' }
          }]
        })
      }
    }
  }))
}));

describe('POST /api/simulate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OPENAI_API_KEY = 'test-key';
  });

  it('should return 400 if pressRelease is missing', async () => {
    const request = new NextRequest('http://localhost/api/simulate', {
      method: 'POST',
      body: JSON.stringify({ model: 'gpt-5-nano' })
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toContain('required');
  });

  it('should return 500 if API key is missing', async () => {
    delete process.env.OPENAI_API_KEY;

    const request = new NextRequest('http://localhost/api/simulate', {
      method: 'POST',
      body: JSON.stringify({ pressRelease: 'Test', model: 'gpt-5-nano' })
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toContain('API key');
  });

  it('should return valid response structure', async () => {
    const request = new NextRequest('http://localhost/api/simulate', {
      method: 'POST',
      body: JSON.stringify({
        pressRelease: 'Test press release',
        model: 'gpt-5-nano'
      })
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toHaveProperty('bild');
    expect(data).toHaveProperty('taz');
    expect(data).toHaveProperty('faz');
    expect(data).toHaveProperty('analyst');
    expect(data).toHaveProperty('gameState');
  });

  it('should use default model if invalid model provided', async () => {
    const request = new NextRequest('http://localhost/api/simulate', {
      method: 'POST',
      body: JSON.stringify({
        pressRelease: 'Test',
        model: 'invalid-model'
      })
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
    // Should default to gpt-5-nano
  });
});
```

---

### 3. Component Tests (React)

**What**: Test user interactions and rendering

**Example**: Press release page

```typescript
// __tests__/unit/components/page.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Home from '@/app/page';

// Mock fetch
global.fetch = vi.fn();

describe('Home Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render title and input', () => {
    render(<Home />);

    expect(screen.getByText('Progressive Politics Sandbox')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/paste your press release/i)).toBeInTheDocument();
  });

  it('should disable button when input is empty', () => {
    render(<Home />);

    const button = screen.getByRole('button', { name: /run simulation/i });

    expect(button).toBeDisabled();
  });

  it('should enable button when input has text', () => {
    render(<Home />);

    const textarea = screen.getByPlaceholderText(/paste your press release/i);
    const button = screen.getByRole('button', { name: /run simulation/i });

    fireEvent.change(textarea, { target: { value: 'Test press release' } });

    expect(button).not.toBeDisabled();
  });

  it('should show loading state during simulation', async () => {
    (global.fetch as any).mockImplementationOnce(() =>
      new Promise(resolve => setTimeout(resolve, 100))
    );

    render(<Home />);

    const textarea = screen.getByPlaceholderText(/paste your press release/i);
    const button = screen.getByRole('button', { name: /run simulation/i });

    fireEvent.change(textarea, { target: { value: 'Test' } });
    fireEvent.click(button);

    expect(screen.getByText(/simulating media echo/i)).toBeInTheDocument();
  });

  it('should display results after successful simulation', async () => {
    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        bild: '# BILD Article',
        taz: '# TAZ Article',
        faz: '# FAZ Article',
        analyst: {
          summary: 'Test summary',
          strengths: 'Test strengths',
          weaknesses: 'Test weaknesses',
          recommendation: 'Test recommendation'
        },
        gameState: {
          publicSentiment: 5,
          partyCohesion: 3,
          budgetImpact: 100
        }
      })
    });

    render(<Home />);

    const textarea = screen.getByPlaceholderText(/paste your press release/i);
    const button = screen.getByRole('button', { name: /run simulation/i });

    fireEvent.change(textarea, { target: { value: 'Test' } });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText('BILD')).toBeInTheDocument();
      expect(screen.getByText('TAZ')).toBeInTheDocument();
      expect(screen.getByText('FAZ')).toBeInTheDocument();
      expect(screen.getByText('+5')).toBeInTheDocument(); // Public sentiment
    });
  });
});
```

---

## Test-Driven Development (TDD) Workflow

**For all game engine code, use TDD**:

### Step 1: Write Test First (Red)

```typescript
it('should calculate coalition cohesion', () => {
  const state = createMockState();

  const cohesion = calculateCoalitionCohesion(state);

  expect(cohesion).toBe(75);
});
```

### Step 2: Implement Minimum Code (Green)

```typescript
export function calculateCoalitionCohesion(state: GameState): number {
  // Simple implementation to pass test
  return 75;
}
```

### Step 3: Refactor (Refactor)

```typescript
export function calculateCoalitionCohesion(state: GameState): number {
  const baseC ohesion = 100;
  const dissent = state.politics.coalition?.dissent || 0;
  const timeInOffice = state.round.number;

  return Math.max(0, baseCohesion - dissent - (timeInOffice * 0.5));
}
```

### Step 4: Add More Test Cases

```typescript
it('should decrease cohesion over time', () => { /*...*/ });
it('should not go below 0', () => { /*...*/ });
it('should account for dissent', () => { /*...*/ });
```

---

## Coverage Requirements

### Enforce Coverage Thresholds

Update `vitest.config.ts`:

```typescript
coverage: {
  provider: 'v8',
  thresholds: {
    statements: 80,
    branches: 75,
    functions: 80,
    lines: 80,
  },
  exclude: [
    '**/*.config.ts',
    '**/*.d.ts',
    'types/',
    '__tests__/',
  ],
},
```

### Critical Paths Require 90%+

- GameLoop.advanceRound()
- Card execute() functions
- Event trigger logic
- Win/loss condition checks

---

## Mocking Strategies

### 1. Mock OpenAI API

```typescript
vi.mock('openai', () => ({
  default: vi.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: vi.fn().mockResolvedValue({
          choices: [{ message: { content: 'Mock AI response' } }]
        })
      }
    }
  }))
}));
```

### 2. Mock Zustand Store

```typescript
vi.mock('@/lib/store/gameStore', () => ({
  useGameStore: vi.fn(() => ({
    state: mockState,
    advanceRound: vi.fn(),
    playCard: vi.fn()
  }))
}));
```

### 3. Mock Next.js Router

```typescript
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    pathname: '/',
  }),
}));
```

---

## Running Tests

### Development Workflow

```bash
# Watch mode (re-runs on file changes)
npm run test

# UI mode (visual interface)
npm run test:ui

# Run once (CI mode)
npm run test:run

# Coverage report
npm run test:coverage

# One-time browser installation
npx playwright install chromium

# Build and test the production app on an isolated local server (port 3100)
npm run test:e2e

# Inspect the most recent browser report (failure screenshots and traces)
npm run test:e2e:report
```

### Pre-Commit Hook (Future)

```json
// package.json
{
  "husky": {
    "hooks": {
      "pre-commit": "npm run test:run"
    }
  }
}
```

---

## Testing Checklist

### For Every New Feature

- [ ] Write tests first (TDD)
- [ ] Test happy path
- [ ] Test error cases
- [ ] Test edge cases (empty input, max values, etc.)
- [ ] Test state immutability (no mutations)
- [ ] Check coverage (80%+ for critical code)
- [ ] Run full test suite before committing

---

## Common Patterns

### Testing Pure Functions

```typescript
it('should be pure (no side effects)', () => {
  const input = { value: 10 };
  const result = pureFunction(input);

  expect(input.value).toBe(10); // Input unchanged
  expect(result).not.toBe(input); // New object returned
});
```

### Testing Async Functions

```typescript
it('should handle async operations', async () => {
  const result = await asyncFunction();

  expect(result).toBeDefined();
});
```

### Testing Error Handling

```typescript
it('should throw error for invalid input', () => {
  expect(() => functionThatThrows()).toThrow('Invalid input');
});

it('should handle errors gracefully', async () => {
  const result = await functionThatCatches();

  expect(result.error).toBe('Something went wrong');
});
```

---

## Next Steps

### Current Priority: Observed Private Playtest

- [x] Dashboard integration tests for real state fields and card drawing/playing.
- [x] Browser coverage of Landing → Coalition → Cabinet → Dashboard → Rounds.
- [x] Browser assertions for saved government, cabinet, card effects, polls, reload and reset.
- [ ] Add explicit old-save fixtures when complex schema migrations are implemented.
- [ ] Expand coverage for interactive negotiation and live AI integration once their behavior is defined.
- [ ] Add mobile and other-browser coverage based on observed playtest issues.

The browser suite intentionally does not change the Vitest coverage thresholds. `vitest.config.ts` is the source of truth for the active regression floors; the examples above describe patterns, not the current schema or required configuration.

### Ongoing

- All new features require tests BEFORE implementation (TDD)
- Review coverage in every session
- Refactor tests as code evolves
- Never merge with reduced coverage

---

## Resources

**Vitest Docs**: https://vitest.dev/
**Testing Library**: https://testing-library.com/
**MSW**: https://mswjs.io/

---

## Summary

**Philosophy**: Test behavior, not implementation
**Priority**: Core game logic > API > UI
**Coverage**: 80%+ overall, 90%+ for critical paths
**Workflow**: TDD for all game engine code
**Tools**: Vitest + Testing Library + MSW

**Goal**: Build confidence in code, enable fearless refactoring
