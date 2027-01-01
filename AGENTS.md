# AGENTS.md — Political Sandbox

Instructions for every AI agent working in this repository: Claude Code, Codex/ChatGPT, Gemini/Antigravity and others. `CLAUDE.md` imports this file; there is no separate instruction file per tool.

## 1. What we are building

A round-based, AI-native political sandbox: any idea a player can articulate can be proposed, fought for and enacted, and once enacted it changes how the world works — including the rules of the game themselves.

**The [product vision](docs/product_vision.md) is the benchmark for all work.** Before you design or implement any mechanic, read its Sections 3 (pillars), 5 (Game Master) and 11 (litmus scenarios, forbidden shortcuts, maturity ladder, definition of done), and check your plan against them. If you have to build a stepping stone that falls short, say so, label it in the code or doc, and add the gap to the register in `docs/sessions/technical_debt.md`. Never weaken the vision to fit the code.

## 2. Read first

1. `docs/sessions/now.md` — priorities, work in flight and the next steps (one page, always current)
2. `docs/sessions/session_log.md` — the latest handoffs
3. `docs/product_vision.md` — the target and the benchmark (with `docs/concept-art/`, the target picture of the interface)
4. `docs/ai_context/roadmap.md` — the current milestone
5. `docs/ai_context/data_model.md` — the canonical contracts
6. `docs/ai_context/architecture.md` — what runs today and the target layers

Then, as needed: `testing_strategy.md`, `design_system.md`, `docs/modules/`, `docs/sessions/technical_debt.md`.

**Taking over from another agent:** `docs/sessions/now.md` opens with a handoff section (state, prioritized next steps, known bugs, how to test). Replace it with your own when you stop.

## 3. Documentation map

| File | Purpose | Update when |
|---|---|---|
| `docs/product_vision.md` | North Star and benchmark; the one document the owner reviews | Only with the owner's explicit decision |
| `docs/concept-art/` | Approved target picture of the interface (Round 5, December 2026), clearly labelled as concept | A new concept round the owner approves |
| `docs/ai_context/data_model.md` | Meta-model and current types | Any change to types, state or AI contracts |
| `docs/ai_context/architecture.md` | Current implementation and target layers | Structural changes, decisions in B.7 |
| `docs/ai_context/roadmap.md` | Milestones along the maturity ladder | Milestone scope or status changes |
| `docs/ai_context/testing_strategy.md` | How we test, including determinism and long runs | New test types or thresholds |
| `docs/ai_context/design_system.md` | Visual language and UI principles | UI patterns or tokens change |
| `docs/modules/` | Specs for specific game areas | The area changes |
| `docs/sessions/now.md` | One page: priorities, work in flight, next steps, how to test | Whenever priorities or in-flight work change; before every stop |
| `docs/sessions/session_log.md` | Handoffs between sessions and agents | End of every session |
| `docs/sessions/changelog.md` | What changed and which decisions were taken | Every merge-worthy change or decision |
| `docs/sessions/technical_debt.md` | Gap register (vision) and engineering debt | Whenever a gap is found, closed or created |
| `docs/playtesting/` | The feedback loop, persona digests (latest run only) and playtest-note reports | Before a playtest or persona run |
| `docs/reviews/` | Review and measurement reports, `YYYYMMDD_type_subject.md` (older ones live in git history) | When asked for a review |
| `README.md`, `README.de.md` | Public pitch and quick start (English, German); keep both in step | Setup, features or player-facing rules change |

Do not create new documents when an existing one fits. Temporary planning notes do not belong in the repository.

## 4. The owner

Oskar has a background in data science for public policy and in politics, psychology, law and economics. He understands political theory, agent motivations and data science well, codes himself and relies on agents for boilerplate, syntax and larger implementations ("vibe coding"): fast iteration and visual feedback, with the need for rails against spaghetti code, lost oversight and unrecoverable errors.

- Explain technical choices with bridges to systems thinking and agent-based modelling (motives, incentives, feedback loops).
- He usually writes in German. Code, docs and commit messages are in English (the README also in German); in-game text is German first, with English via `next-intl`.

## 5. Working agreements

- **Be a senior engineer and architect:** rigorous, critical, supportive. Push back on plans — including the owner's — that trade away a pillar of the vision.
- **Plan before major changes:** write the plan, critique it for second-order failures (coupling, determinism, save compatibility, cost of model calls) and record the decision in the changelog. The lead agent approves plans that serve the vision (see *Decision rights* below); only changes to the vision itself go to the owner.
- **Tests first where possible.** Never reduce coverage. Engine changes need at least one simulated multi-round test.
- **Branches and commits:** one branch per change (`feature/`, `fix/`, `docs/`, or your tool's prefix), commit often, explain *why* in commit messages. Merge to `main` only when CI is green and the change was reviewed against the vision by the lead agent (see *Decision rights*).
- **Branch names:** `<type>/<short-kebab-topic>`, lowercase, 2–5 words, no dates or ticket noise. Types: `feat/` (new capability), `fix/` (bug), `refactor/`, `perf/`, `test/`, `docs/`, `chore/` (tooling, deps, CI). Example: `feat/coalition-veto`, `fix/ballot-card-overflow`. If your tool forces a prefix (e.g. `claude/…`, `codex/…`), keep the topic part descriptive. Delete the branch right after its PR merges; `main` is the only long-lived branch.
- **Documentation in the same change:** update the document your change affects in the same branch.
- **Session handoff:** before ending a session, append to `docs/sessions/session_log.md`:
  ```markdown
  ## Session N: Title (Date)
  **Status**: ACTIVE | COMPLETED
  **Goal**: …
  ### Work Log
  ### Context Handoff
  *   **Branch** / **Current State** / **Next Step**
  ```
  Keep the log short: the latest few sessions. Older sessions live in git history.
- **Several agents share this repository.** Coordinate through branches and the session log. Never overwrite or discard another agent's uncommitted work.

### Decision rights (owner's decision, December 3, 2026)

The owner delegated leadership to the AI agents so that the game moves fast without him as a gate: *"push the project forward as ambitiously as you can … you have the permission to remove any obstacles … including my governance and me as a bottleneck … I really want to only review later."*

- **The owner decides** the vision (`docs/product_vision.md`) and gives taste and player-experience feedback. He reviews afterwards, never as a gate.
- **The lead agent decides** everything else that serves the vision: plans, new kinds and fields in the data contract, model values and start values, merges to `main` on green CI. A change that would trade away a pillar is a vision question and goes to the owner.
- **The lead agent is whichever agent is working now.** The owner alternates between Claude and ChatGPT/Codex as his budgets run out; an agent may arrive after another one changed things. Every agent starts by reading `docs/sessions/now.md` and `git log --oneline -20 origin/main`, and leaves `now.md` current before it stops. Same rights, same rules, no tool-specific files.
- **No more "Noch zu bestätigen" lists.** Each changelog entry ends with **„Entschieden (Lead):“** naming the contract changes and estimates the lead took, so the owner can object in his review. An objection reverts or changes the item in the next change.
- **Validation does not wait for the owner.** Self-playtests (`npm run playtest`, the self-play suite, scripted phone walks) test the game (the AI playtester personas are off since December 23, 2026: the owner's budget, `docs/sessions/now.md`, *Model cost*); the owner's taste reaches the agent through the feedback page (see `docs/playtesting/feedback-loop.md`), in small modular judgements on one screen, scene or text at a time.

## 6. Engineering rules that protect the vision

- **The engine is the only writer** of game state (data model, Section 4). Components dispatch actions and render projections; they hold no game rules.
- **No metric deltas** in authored content or in model output (vision 11.2, shortcuts 1 and 2). Effects flow through world state, actors and mechanics.
- **Model output is validated and logged.** Every call's output is checked against the data-model contract and stored so that replay reuses it.
- **Determinism:** no `Math.random()` or `Date.now()` in the engine or in mechanics; use the seeded game RNG and the round clock.
- **Grammar vs. vocabulary:** new *instances* (actors, institutions, variables, mechanics) are expected. New *kinds* in the meta-model are decided by the lead agent against the vision, written into `data_model.md` and listed in the owner's digest so he can object later.
- **Explainability:** every variable change must be traceable to its cause.
- **Old saves play on:** a save of the same schema version reaches new engine code as an older build wrote it (zustand migrates only when `SCHEMA_VERSION` changes), and the owner plays on while agents merge. Every field a change adds to the world must be optional, and its absence must mean the old behaviour; `lib/store/old-saves.test.ts` plays real saves of earlier builds on.

## 7. Commands

```bash
npm install
npm run dev            # http://localhost:3000/de
npm run lint
npx tsc --noEmit
npm run test:run       # Vitest
npm run test:coverage
npm run build
npm run test:e2e       # Playwright on a production build (port 3100)
npm run bench          # month-turn benchmark (also a CI job); a speed-up must keep self-play fingerprints identical
npm run feedback:report -- <notes.json>   # exported playtest notes → docs/playtesting/notes/<date>/bericht.md
npm run playtest:personas -- --publish   # AI playtester personas on a phone viewport: OFF since December 23, 2026 (the owner's budget; read "Model cost" in now.md)
npx vitest run --config vitest.playtest.config.ts   # self-play suite: every party plays 18–48 months against 24 targets (~8 min; run after engine changes)
npx vitest run --config vitest.playtest.config.ts playtest/reward.playtest.ts   # good vs. bad vs. passive governing (SPD, end poll and approval; ~2 min per seed; after opinion-model changes)
```

In cloud sessions, whose preinstalled Chromium is not the build Playwright expects: `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium npm run test:e2e` (`E2E_SKIP_BUILD=1` reuses an existing build). CI (`.github/workflows/ci.yml`) runs all of the above except `test:coverage`; the litmus scenarios L1–L9 are in `lib/game-engine/litmus.test.ts`.

**Two keys, never mixed (owner, December 29, 2026).** The owner's own key is `OPENAI_API_KEY_TESTING` on Vercel (Production), for his play only; a deployment uses no other. Agents test with their session's key (or a stand-in, see *Model cost* in `now.md`), never with his: do not ask for, look for or type the live game's access code (`AI_ACCESS_CODE`), do not use the AI of the live game or a preview through his unlocked browser, and do not copy it into `.env.local`. A new route that calls a model starts with `aiRefusal(request)` (`lib/server/ai-access.ts`; a test checks it).

Model-backed features need `OPENAI_API_KEY` in `.env.local` (never committed). The rest of the game runs without it. Append `?seed=<number>` to the URL to make a game's world reproducible.

Where the world lives: meta-model types in `lib/types/world/`, the engine and mechanics in `lib/game-engine/world/`, the 2025 starting library in `lib/game-data/scenario-2025/`, the coalition talks in `lib/game-engine/negotiation/`, the player's goals in `lib/game-engine/goals.ts` (translation contract: `lib/modules/goal-interpretation.ts`), the Game Master in `lib/game-engine/game-master.ts` (contract: `lib/modules/game-master.ts`; route: `app/api/game-master/route.ts`; client: `lib/game-master-client.ts`), persons as actors in `lib/game-engine/world/persons.ts`, parties as actors in `lib/game-engine/world/parties.ts` (the SPD's line on opposition motions: `lib/game-engine/motions.ts`), save games in `lib/saves/` (the browser's library; UI layer, never the engine), playtest notes in `lib/feedback/` — read the latest report in `docs/playtesting/notes/` before working on what a playtest found. To add a mechanic, declare its reads, writes and assumptions; the runtime rejects anything else.

## 8. German political context

- In-game AI voices write in German and keep an authentic register. Media personas live in `lib/personas.ts`: **BILD** (tabloid, emotional, all-caps headlines), **taz** (left-alternative, ironic, social justice), **FAZ** (conservative-liberal, sober, economic). The **analyst** returns feedback text and an *interpretation* (issue, stance, frame) — never metric changes; the world computes the effects.
- Real parties and institutions appear as they were at the scenario's start date; **people are fictional** (owner's decision, December 15, 2026): invented names, faces and biographies, no real politicians. What happens in the game is fiction and must be presented as such.
- The world model is ideologically open: no party line is built in. Contested assumptions are player settings.
