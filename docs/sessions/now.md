# Now

One page, always current. Every agent (Claude, Codex, ChatGPT …) reads this and `git log --oneline -20 origin/main` first and updates it before stopping. Last update: **December 3, 2026, Claude**.

## Direction (owner, December 3, 2026)

Treat Mehrheiten like a startup: move fast, user-centred, appealing design that keeps people playing and exploring political ideas — "a political vision machine" for young and older people across Germany, to understand where politics breaks and what is possible, and to have fun. The [product vision](../ai_context/product_vision.md) stays the benchmark. The AI lead decides and merges on green CI (`AGENTS.md`, Decision rights); the owner reviews later and gives taste through the [ballot](../playtesting/feedback-loop.md).

## Priorities

1. **Feel over breadth.** The simulation is deep (maturity level 4–5); the experience reads like a policy tool. Next work goes into the first ten minutes, language, characters and pacing, not new world systems.
2. **Self-testing.** Self-play for every party; screenshot tours; next: AI playtester personas with the live Game Master.
3. **Performance.** A month takes ~1.3 s in Node, almost all of it the advisers' forecasts (`recommendations`), the world step ~50 ms.

## Findings from the first self-play (December 3)

- A month costs 1.3–1.5 s (p50) because `adviserMoves` → `recommendations` forecasts cards; the world step itself is ~50 ms.
- In opposition (Greens) the player meets **no political decisions** in 24 months: only 3 stops a year. Opposition is empty as a game.
- As the SPD: about 5–6 decisions a year, budget situations dominate.

## Waiting for the owner's ballot

The first nine cards (December 3): the idea as the main entrance, du or Sie, model values in words, faces and quotes for persons, the election-night scene, the mandate screen, the idea mode's routes and debrief, ministers speaking against their own government.

## In flight

- Branch `claude/lead-and-feedback-loop`: decision rights, self-play, tours, this page.
