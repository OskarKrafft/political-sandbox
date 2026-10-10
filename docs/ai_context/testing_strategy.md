# Testing Strategy — Political Sandbox

**Status:** October 10, 2026. 54 Vitest tests and 2 Playwright tests pass on the private alpha.

Tests protect two things: that the game works, and that it stays true to the [product vision](product_vision.md). The second matters more as the game becomes AI-native, because a model that quietly returns metric deltas, or a mechanic that drifts over 200 rounds, will pass naive tests.

## 1. Tools and commands

| Tool | Use |
|---|---|
| Vitest + Testing Library (jsdom) | unit, integration and component tests (`*.test.ts(x)` next to the code) |
| `@vitest/coverage-v8` | coverage with thresholds in `vitest.config.ts` |
| Playwright (Chromium) | browser tests in `e2e/` against a fresh production build on port 3100 |

```bash
npm run test           # watch mode
npm run test:run       # once
npm run test:coverage
npm run test:e2e       # builds, starts its own server, fresh browser storage
npm run test:e2e:report
```

Browser tests block API calls and never seed or bypass game state. Failure screenshots and traces land in `playwright-report/`.

## 2. Test layers

| Layer | What it proves | Examples today | Required as the vision grows |
|---|---|---|---|
| **Unit** | pure functions behave | `GameLoop`, `Campaign`, coalition logic | every mechanic, procedure rule and validator |
| **Invariants** | the world never becomes impossible | bounds on metrics | budgets balance, stocks and flows reconcile, shares sum to 100 %, no NaN or explosion |
| **Simulation runs** | the game holds up over time | complete simulated campaigns | many seeded runs of 50–500 rounds; distributions of outcomes stay plausible; no actor or variable runs away |
| **Determinism and replay** | same seed + same log → same world | save migration tests | replay from log with the artefact cache and zero model calls; old saves load after schema changes |
| **Contracts** | model output fits the data model | API validation and bounds | every AI role's output is schema-validated; outputs carrying metric deltas are rejected |
| **Sandbox** | generated mechanics are safe | — | isolation (no network, file, clock), declared reads/writes enforced, generated tests executed before attachment |
| **Litmus scenarios** | the vision works end to end | — | vision L1–L9 as scripted scenarios with recorded model outputs; run in CI |
| **Component and browser** | players can use it | dashboard, coalition, full alpha path in Chromium | free-text input, "why?" panel, assumptions panel |

## 3. Testing model-backed features

- **Unit and integration:** mock the provider; feed recorded outputs from fixtures.
- **Recorded scenarios:** litmus scenarios run on recorded model outputs, so CI is deterministic and free. Re-record deliberately when prompts change, and review the diff.
- **Live evaluations:** run occasionally against real models, outside CI, to check interpretation quality (does the GM map the ECB idea to the right legal anchors and procedure?). Store results with date and model.
- **Never** assert on exact prose. Assert on structure, validation and the resulting world state.

## 4. Coverage

- Engine and mechanics: ≥ 90 % lines. Today `lib/game-engine` is at about 97 % lines.
- API routes and AI layer: ≥ 80 %.
- UI: critical paths through integration and browser tests rather than shallow render tests.
- The global threshold in `vitest.config.ts` is a regression floor and only goes up.

## 5. Workflow

1. Write the failing test first where the behaviour is clear (red).
2. Implement the minimum to pass (green).
3. Refactor.
4. For engine changes, add or extend a simulated multi-round run.
5. Before handing off: `npm run lint`, `npx tsc --noEmit`, `npm run test:run`, `npm run build`, and `npm run test:e2e` when the UI path changed.
