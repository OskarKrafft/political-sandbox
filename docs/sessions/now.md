# Now

One page, always current. Every agent (Claude, Codex, ChatGPT …) reads this and `git log --oneline -20 origin/main` first and updates it before stopping. Last update: **December 4, 2026, Claude**.

## Direction (owner, December 3, 2026)

Treat Mehrheiten like a startup: move fast, user-centred, appealing design that keeps people playing and exploring political ideas — "a political vision machine" for young and older people across Germany, to understand where politics breaks and what is possible, and to have fun. The [product vision](../ai_context/product_vision.md) stays the benchmark. The AI lead decides and merges on green CI (`AGENTS.md`, Decision rights); the owner reviews later and gives taste through the [ballot](../playtesting/feedback-loop.md).

## Live

- Hosted on Vercel (owner's account, Hobby plan): latest `main` at https://political-sandbox-git-main-oskar-kraffts-projects.vercel.app/de (branch alias, follows every push). The link the owner first shared (`…-cvnseybmb-…`) is pinned to one old deployment: never use it for feedback. Branch previews: `political-sandbox-git-<branch-slug>-oskar-kraffts-projects.vercel.app`. Model routes need `OPENAI_API_KEY` in the Vercel project; keep Vercel Authentication on so the key is not open to the world. `maxDuration` must stay ≤ 300 on Hobby.
- Ballot cards take an optional `link` (https) that shows a „Live ausprobieren“ button: point it at the screen the card asks about.

## Priorities

1. **Feel over breadth.** The simulation is deep (maturity level 4–5); the experience reads like a policy tool. Next work goes into the first ten minutes, language, characters and pacing, not new world systems.
2. **Self-testing.** Self-play for every party; screenshot tours; next: AI playtester personas with the live Game Master.
3. **Performance.** Done for now (December 3): a month turn ~0.4 s in Node (was ~1.0–1.3 s), the advisers compute in a Web Worker so the screen never freezes, `npm run bench` guards it in CI. A speed-up must keep self-play fingerprints identical.

## Findings from the first self-play (December 3)

- A month costs 1.3–1.5 s (p50) because `adviserMoves` → `recommendations` forecasts cards; the world step itself is ~50 ms.
- In opposition (Greens) the player meets **no political decisions** in 24 months: only 3 stops a year. Opposition is empty as a game.
- As the SPD: about 5–6 decisions a year, budget situations dominate.

## The owner's ballot answers (December 3)

- **The idea as the main entrance:** Ja. The start page asks first what the player would change; the campaign is the second way.
- **Du or Sie:** Du.
- **Model values in decisions:** in words ("fest entschlossen"), numbers only on tap.
- **Faces and voices** (portraits, short AI-written quotes marked as fiction): Ja.
- **Election-night scene with countdown:** Ja, more scenes with this mood.
- **Mandate screen in minute two:** Nein, "Überfordernd als Spieler".
- **Idea mode's three routes:** Nein (not clear at a glance what to do).
- **Idea mode's debrief:** Nein (could not read the screenshot; show phone shots).
- **Ministers speaking against their own government:** allowed, with a noticeable price in coalition and party.
- **Worte statt Zahlen live (c10):** Nein, but he judged the old pinned deployment ("deployment has failed apparently"); retired, ask again on the live link.
- **Price of a deal (c11):** "Wie im Vorschlag, Zahlen auf Antippen" — built (December 4).
- He wants to give feedback by voice, not typing: the ballot takes voice memos (uploaded audio, transcribed by the lead).

## Persona playtest fixes (December 3)

On `claude/words-first`: model values in words with numbers on tap (`lib/text/model-numbers.ts`, folded by `GlossaryText`), "Deine Entscheidung wartet ↓" instead of a dead fast-forward, a progress bar while an idea is read, a clear jump to the campaign on the start page. Du everywhere is on `main` (fc23f64).

## In flight

- Branch `claude/lead-and-feedback-loop` (Claude, main thread): decision rights, self-play, tours, this page; forecast cache and shared definitions (step 40 → 31 ms); **AI-led budgets** drafted on the coalition's seat-weighted line and moving towards the partner after each failure (before: an AI government never passed a budget); **opposition situations** (`oppositionBillDilemma`, `governmentBillToVote`): a government bill in the Bundestag asks the opposition player how to vote and fight. Parallel threads on opposition and performance: build on these, do not redo them.
- Known: AI coalition partners block each other's initiatives in the coalition committee almost always (self-play, 24 months as the Greens): a government that passes only budgets.
