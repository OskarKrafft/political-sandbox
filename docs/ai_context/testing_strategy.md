# Testing Strategy — Political Sandbox

**Status:** Automated baseline from October 13, 2026: 242 Vitest tests in 40 files (including seeded simulations, replay, the legislative process with composed and expedited procedures, the fiscal core, distribution, the Constitutional Court, interest groups, the ECB, the bill workshop, situational behaviour, model values, the briefing and the month report, the team: offices, talks and prices, amendments, appointments, the personnel mechanic, monthly caps and their replay; the landing's hemicycle) and 3 Playwright tests pass on `feature/m2-people`. Player-experience validation requirements added October 12; the rebuilt game screen, the team and the landing page have not been observed with players yet.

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
| **Unit** | pure functions behave | the squad (`world/people.test.ts`: the suggested team keeps incumbents, a talk weighs in one decision only and names its price, an amendment meets it, monthly caps on TV slots and mobilisation, ministers push implementation, reshuffles leave memories and settle in, growth, restlessness, criticism, a new talent each January), `GameLoop`, `Campaign`, world engine, negotiation engine (fair package and its 2025 calibration, partner agent, negotiating line, member vote, assessment), goals (vocabulary, validation, evaluation, balance), legislation (procedure choice by legal basis, stage by stage enactment, seat and Länder counts, two-thirds rules, the partner's reasons, fiscal judgement, Länder revenue, emergencies, party statutes, partner initiatives, legacy worlds), fiscal core (2025 calibration, debt accumulation and refinancing, revenue by level of government, exemptions, debt brake parameters, provisional budget, multiplier assumption, projection), budget situations, distribution (channel shares average one, totals match revenue, the wealth tax's design and avoidance, minimum wage incidence, pocketbook voting with its assumption), the Constitutional Court (concrete and abstract review, who applies, voiding and upholding, crisis exception, preview risk), interest groups (campaigns, stories, pressure on allies, once per bill), the ECB (the June 2025 cut, rule responses to inflation and slack by mandate, de-anchoring after a loss of independence under each credibility assumption, announcement effects and market memory, the intergovernmental conference and ratification with referendums), the bill workshop (draftable rules, clamping, titles, the supplementary budget's year, previews, capacity bound by pending bills and freed when they are decided, no clash with a pending bill, replay of a drafted bill), agreement coverage and the fiscal red line, composed procedures (a party statute and a law in one bill keep the party conference: a multi-round run refuses enactment without it) and the expedited supplementary budget (decided within two months, effective at once; too-late drafts refused with their timetable), model values (definitions within range, clamping, logged and replayed, an override changes behaviour), the briefing and month report (what is on the desk, goals, laws with responses after a setback, numbers with their drivers) and the advisers' recommendations (goal-aligned cards first, drafts for goals on a rule, none after the month's card), situational behaviour (the election's closeness; fiscal discipline, the tax limit, the agreement's reach and the pocketbook weight under each factor; capacity and bill costs; the firmness of red lines and when the Union swallows a wealth tax, consent to a crossing; the situation report; a multi-round run in which the same tax increase turns from tolerated into a red line as the election nears, deterministically) | every mechanic, procedure rule and validator |
| **Invariants** | the world never becomes impossible | every variable within its family bounds, polls sum to 100 %, 200-month mixed-act run (`world/engine.test.ts`) | budgets balance, stocks and flows reconcile |
| **Mechanic contracts** | mechanics touch only what they declare | undeclared reads, writes, randomness and capabilities throw; only opinion/party/coalition write headline metrics | generated mechanics in the sandbox |
| **Simulation runs** | the game holds up over time | seeded campaigns per strategy (`world/simulation.test.ts`): passivity is punished, confrontation breaks the coalition (blocked bills escalate into disputes), cooperation keeps it and passes a budget every year with a plausible debt ratio, interest groups campaign and household incomes move within plausible bounds, also from a negotiated start; every card and choice goes through the legislative process | many seeds and longer horizons; outcome distributions |
| **Determinism and replay** | same seed + same log → same world | identical worlds from identical inputs, replay from start + inputs, a 20-month game with cards, choices and an assumption change rebuilt exactly from `meta.start` and the log (`world/counterfactual.test.ts`), a game with model values changed mid-term replayed (`world/settings.test.ts`), a game with assignments, a reshuffle and an amendment rebuilt exactly (`world/people.test.ts`), identical negotiations from identical mandates, save migrations v1→v5 (legacy goals) | replay with the artefact cache and zero model calls |
| **Contracts** | model output fits the data model | press release interpretation is validated; numeric impacts are ignored; goal translations may only use listed measures within their ranges (`goal-interpretation.test.ts`, `api/goals/route.test.ts`) | every AI role's output |
| **Sandbox** | generated mechanics are safe | — | isolation (no network, file, clock), declared reads/writes enforced, generated tests executed before attachment |
| **Litmus scenarios** | the vision works end to end | — | vision L1–L9 as scripted scenarios with recorded model outputs; run in CI |
| **Component and browser** | players can use it | the landing's hemicycle (pick a coalition, the verdict announced), the team (forming it with a suggestion, an assignment with its preview and a talk's price paid, reshuffle consequences, the Team tab; `components/game/team/Team.test.tsx`), the Lagezentrum (briefing, suggestions, action menu with forecast on request, played and introduced confirmations, the menu folding after the card, month end blocked by a pending decision, month report, dossier tabs, detail levels and the welcome, model values for experts, the final balance marking own values), terms explained on focus, dashboard, coalition (quick and interactive talks, negotiating line), goal setup (suggestions, model translation, no model), legislation panel (stages, preview, votes and reasons), budget panel (economy, ECB policy and doubts about its independence, debt brake components, projection, who wins and who loses, lines), member states' votes on a treaty change, the bill workshop (setting parameters, preview of procedure, risk, budget, winners, campaigns; capacity with its factors and a draft too large for it; introducing a bill in the browser without using the month), the situation panel (dispositions, values now and factors), the budget situation, campaigns and rulings in the legislation panel, rulings and household incomes in the final balance, procedure lines on cards and choices, reform status and reintroduction, the legislative record in the final balance, full alpha path in Chromium following the computed agreement and a stubbed goal translation (the team formed with one choice by hand and the rest suggested, welcome, briefing, playing from the menu, an appearance and a reshuffle between the cards, ending the month and reading its report, simple and expert levels, a model value set in the browser), a complete campaign ending each month through the report | free-text input, "why?" panel, assumptions panel |

## 3. Testing model-backed features

- **Unit and integration:** mock the provider; feed recorded outputs from fixtures.
- **Recorded scenarios:** litmus scenarios run on recorded model outputs, so CI is deterministic and free. Re-record deliberately when prompts change, and review the diff.
- **Live evaluations:** run occasionally against real models, outside CI, to check interpretation quality (does the GM map the ECB idea to the right legal anchors and procedure?). Store results with date and model.
- **Never** assert on exact prose. Assert on structure, validation and the resulting world state.

## 4. Coverage

- Engine and mechanics: ≥ 90 % lines. Today `lib/game-engine` is at about 98 % lines.
- API routes and AI layer: ≥ 80 %.
- UI: critical paths through integration and browser tests rather than shallow render tests.
- The global threshold in `vitest.config.ts` is a regression floor and only goes up.

## 5. Workflow

1. Write the failing test first where the behaviour is clear (red).
2. Implement the minimum to pass (green).
3. Refactor.
4. For engine changes, add or extend a simulated multi-round run.
5. Before handing off implementation changes: `npm run lint`, `npx tsc --noEmit`, `npm run test:run`, `npm run build`, and `npm run test:e2e` when the UI path changed. For documentation-only changes, check consistency, links and the diff; do not report earlier implementation checks as a new run.
6. For materially changed player flows, observe the affected journey as described below. If observation is pending, record the experience gap and do not claim player-experience validation from automated checks.

## 6. Observed player experience

**Owner decision, October 12, 2026:** evaluate the player-experience scenarios in vision Section 11.5 alongside functional and causal correctness. Passing a browser script proves that a path can execute; it does not establish that people understand it or enjoy playing it.

- Use the existing guide in `docs/playtesting/private-alpha.md`. Begin with a self-chosen goal and an unprompted next choice before introducing task instructions that teach where controls are. Record moderator assistance separately from unaided success.
- Across milestone playtests, include different political knowledge, strategy-game experience, play motivations, session lengths and accessibility needs. Record which profiles and access paths were actually tested and which remain untested. Owner and agent playtests are useful initial evidence, not substitutes for this range.
- Observe comprehension and agency: can the player explain the stakes, predict a plausible consequence, distinguish a forecast from a rule, understand a setback and choose a next move? Also observe pacing, repeated work, overload, meaningful accomplishments, curiosity and loss of interest. Ask what made a moment rewarding and whether they want to continue, without prescribing the answer.
- Record the build/seed, player context, intended task, expectations, actions, assistance and direct feedback. Separate observed facts, interpretations and proposed fixes in `docs/reviews/`. Link findings to the affected journey and gap register; repeat that journey after changes before closing its experience gap.
- Verify critical paths with keyboard, zoom, non-colour cues, reduced motion and supported screen readers. Automated checks can supplement observed use. State the actual scope; do not infer accessibility compliance from the design-system checklist.
- For major flows, document dated category references and the specific player tasks used for comparison. Use these to form hypotheses, then test whether the chosen patterns serve this game's players. Avoid arbitrary completion-time or enjoyment targets before collecting a baseline.
